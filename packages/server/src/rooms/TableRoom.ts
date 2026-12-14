import { Room, updateLobby, type Client, type AuthContext } from '@colyseus/core';
import {
  BOT_LEVELS, Director, LADDERS, MAX_PLAYERS, MIN_PLAYERS, createGame, ladderFor, rulesSummary, sanitizeTable, viewFor,
  type Action, type BotLevel, type GameState, type LadderId, type TableSettings,
} from '@frontier/rules';
import { randomUUID } from 'node:crypto';
import { verifyPlayerToken, type Player } from '../auth.js';
import { config } from '../config.js';
import { outbox, type DeliveryReply } from '../outbox.js';
import { seatRegistry } from '../registry.js';
import { buildResult } from '../results.js';

const BOT_NAMES = ['June', 'Walt', 'Rosie', 'Theo', 'Mila', 'Ozzie', 'Nova', 'Rex'];
const RECONNECT_SECONDS = 90;

interface Seat {
  id: string;
  name: string;
  bot: boolean;
  level: BotLevel;
  sessionId: string | null;
  connected: boolean;
  /** A bot is playing for this person (they left or were kicked). */
  autopilot: boolean;
  left: boolean;
}

interface ChatLine { at: number; id: string; name: string; text: string; sys?: boolean }

export interface TableMeta {
  name: string;
  ladder: string | null;
  ranked: boolean;
  status: 'waiting' | 'playing' | 'over';
  players: number;
  seated: { name: string; bot: boolean }[];
  host: string;
  summary: string[];
  round: number;
  goal: number;
  quick: boolean;
}

export interface CreateOptions { settings?: Partial<TableSettings>; quickLadder?: string; botLevel?: BotLevel | 'mix' }

const LEVELS = [1, 2, 3];
const asLevel = (v: unknown): BotLevel | null => (LEVELS.includes(Number(v)) ? (Number(v) as BotLevel) : null);

export class TableRoom extends Room {
  settings!: TableSettings;
  seats: Seat[] = [];
  hostId = '';
  status: TableMeta['status'] = 'waiting';
  game: GameState | null = null;
  director: Director | null = null;
  matchId = '';
  chat: ChatLine[] = [];
  kicked = new Set<string>();
  private lastMeta = '';
  botLevel: BotLevel | 'mix' = 2;
  quick = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private finished = false;
  private lastChat = new Map<string, number>();
  private onDelivered = (r: DeliveryReply) => { if (r.matchId === this.matchId) this.broadcast('ratings', r); };

  onCreate(options: CreateOptions) {
    const q = options.quickLadder && options.quickLadder in LADDERS ? (options.quickLadder as LadderId) : null;
    if (q) {
      const want = Math.round(Number(options.settings?.players));
      const fits = q === 'big' ? want >= 5 && want <= MAX_PLAYERS : want >= MIN_PLAYERS && want <= 4;
      const players = fits ? want : LADDERS[q].players;
      this.settings = { goal: 10, island: 'random', friendly: false, name: `${LADDERS[q].label} quick match`, players, ranked: true };
    } else this.settings = sanitizeTable(options.settings ?? {});
    this.quick = !!q;
    if (this.settings.ranked && !ladderFor(this.settings, this.settings.players)) this.settings.ranked = false;
    this.botLevel = options.botLevel === 'mix' ? 'mix' : asLevel(options.botLevel) ?? 2;
    this.maxClients = this.settings.players;
    this.autoDispose = true;
    outbox.on('delivered', this.onDelivered);

    this.onMessage('start', client => this.hostOnly(client, () => this.start()));
    this.onMessage('addBot', (client, m: { level?: number }) => this.hostOnly(client, () => this.addBot(m?.level)));
    this.onMessage('removeSeat', (client, m: { seat: number }) => this.hostOnly(client, () => this.removeSeat(m?.seat)));
    this.onMessage('kick', (client, m: { playerId: string }) => this.hostOnly(client, () => this.kick(m?.playerId)));
    this.onMessage('rematch', client => this.hostOnly(client, () => this.rematch()));
    this.onMessage('act', (client, a: Action) => this.act(client, a));
    this.onMessage('chat', (client, m: { text: string }) => this.say(client, m?.text));
    this.onMessage('report', (client, m: { playerId: string; reason?: string }) => this.report(client, m));
    this.onMessage('ping', client => client.send('pong', Date.now()));

    void this.publishMeta();
  }

  async onAuth(_client: Client, _options: any, context: AuthContext): Promise<Player> {
    const player = await verifyPlayerToken(context.token);
    if (this.kicked.has(player.id)) throw new Error('The host removed you from this table');
    return player;
  }

  onJoin(client: Client, options: { spectate?: boolean }, player: Player) {
    const existing = this.seats.find(s => s.id === player.id && !s.bot);
    if (existing && (!existing.left || this.status !== 'over')) {
      // Same person coming back (new tab, or after a drop): take the seat back from autopilot.
      existing.sessionId = client.sessionId;
      existing.connected = true;
      if (existing.autopilot && this.game) { const i = this.seats.indexOf(existing); this.game.players[i].bot = false; }
      existing.autopilot = false;
      existing.left = false;
      this.system(`${existing.name} is back at the table.`);
    } else if (options?.spectate || this.status !== 'waiting') {
      throw new Error(this.status === 'waiting' ? 'Watching is not allowed at a frontier table' : 'This game has already started');
    } else {
      if (this.seats.filter(s => !s.bot).length >= this.settings.players) throw new Error('This table is full');
      if (this.seats.length >= this.settings.players) this.seats.splice(this.seats.findIndex(s => s.bot), 1);
      this.seats.push({ id: player.id, name: this.uniqueName(player.name), bot: false, level: 2, sessionId: client.sessionId, connected: true, autopilot: false, left: false });
      if (!this.hostId) this.hostId = player.id;
      this.system(`${player.name} sat down.`);
    }
    client.send('chatHistory', this.chat.slice(-100));
    this.changed();
  }

  async onLeave(client: Client, consented: boolean) {
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat) return;
    seat.connected = false;
    if (this.status === 'waiting') {
      this.seats.splice(this.seats.indexOf(seat), 1);
      this.system(`${seat.name} left.`);
      if (seat.id === this.hostId) this.hostId = this.seats.find(s => !s.bot)?.id ?? '';
      return this.changed();
    }
    if (this.status === 'playing' && !consented) {
      this.system(`${seat.name} lost connection. Holding the seat for ${RECONNECT_SECONDS} seconds.`);
      this.changed();
      try {
        const back = await this.allowReconnection(client, RECONNECT_SECONDS);
        seat.sessionId = back.sessionId;
        seat.connected = true;
        this.system(`${seat.name} reconnected.`);
        return this.changed();
      } catch { /* timed out */ }
    }
    if (this.status === 'playing') {
      seat.left = true;
      this.autopilot(seat, `${seat.name} left. A Rookie bot plays their seat.`);
    }
    if (seat.id === this.hostId) this.hostId = this.seats.find(s => !s.bot && s.connected)?.id ?? this.hostId;
    this.changed();
  }

  onDispose() {
    outbox.off('delivered', this.onDelivered);
    seatRegistry.remove(this.roomId);
    this.stopTimers();
  }

  /* ---------------------------------------------------------------- host actions */

  private hostOnly(client: Client, fn: () => void) {
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat || seat.id !== this.hostId) return client.send('error', 'Only the host can do that');
    fn();
  }

  private uniqueName(name: string) {
    let n = name, k = 2;
    while (this.seats.some(s => s.name === n)) n = `${name} ${k++}`;
    return n;
  }

  private nextBotLevel(): BotLevel {
    if (this.botLevel !== 'mix') return this.botLevel;
    return ([3, 2, 1] as BotLevel[])[this.seats.filter(s => s.bot).length % 3];
  }

  private addBot(level?: number) {
    if (this.status !== 'waiting' || this.seats.length >= this.settings.players) return;
    const lv = asLevel(level) ?? this.nextBotLevel();
    const used = new Set(this.seats.map(s => s.name));
    const base = BOT_NAMES.find(n => !used.has(n)) ?? 'Bot';
    this.seats.push({ id: `bot-${randomUUID().slice(0, 8)}`, name: this.uniqueName(base), bot: true, level: lv, sessionId: null, connected: true, autopilot: false, left: false });
    this.changed();
  }

  private removeSeat(i: number) {
    const s = this.seats[i];
    if (this.status !== 'waiting' || !s || !s.bot) return;
    this.seats.splice(i, 1);
    this.changed();
  }

  private kick(playerId: string) {
    const seat = this.seats.find(s => s.id === playerId && !s.bot);
    if (!seat || seat.id === this.hostId) return;
    this.kicked.add(playerId);
    const client = this.clients.find(c => c.sessionId === seat.sessionId);
    if (this.status === 'waiting') { this.seats.splice(this.seats.indexOf(seat), 1); this.system(`The host removed ${seat.name}.`); }
    else { seat.left = true; seat.sessionId = null; seat.connected = false; this.autopilot(seat, `The host removed ${seat.name}. A Rookie bot plays their seat.`); }
    client?.leave(4001, 'The host removed you from this table');
    this.changed();
  }

  /** A bot takes over this person's seat, and plays on if the game was waiting on them. */
  private autopilot(seat: Seat, msg: string) {
    seat.autopilot = true;
    this.system(msg);
    const g = this.game, i = this.seats.indexOf(seat);
    if (!g || i < 0 || this.status !== 'playing') return;
    g.players[i].bot = true;
    g.players[i].level = 1;
    this.director?.kick();
  }

  private start() {
    if (this.status !== 'waiting') return;
    while (this.seats.length < this.settings.players) this.addBot();
    const ladder = this.settings.ranked ? ladderFor(this.settings, this.seats.length) : null;
    this.matchId = randomUUID();
    this.finished = false;
    this.stopTimers();
    const { goal, island, friendly } = this.settings;
    this.game = createGame({ rules: { goal, island, friendly }, ladder, players: this.seats.map(s => ({ id: s.id, name: s.name, bot: s.bot, level: s.bot ? s.level : 2 })) });
    this.director = new Director(this.game, { render: () => this.changed(), wait: (ms, fn) => this.later(ms, fn) });
    this.director.speed = config.botDelayMs / 900;
    this.status = 'playing';
    seatRegistry.set(this.roomId, this.seats.filter(s => !s.bot).map(s => s.id));
    this.system(`The game begins. ${rulesSummary(this.settings, this.seats.length)[0]}`);
    this.later(600, () => this.director?.start());
    this.changed();
  }

  private later(ms: number, fn: () => void) {
    // Plain timers, not the room clock: the clock only ticks with the patch rate, too coarse for a pawn hopping square by square.
    const t = setTimeout(() => { this.timers.delete(t); try { fn(); } catch (e) { console.error(`[table ${this.roomId}] step failed`, e); } }, Math.max(0, ms));
    this.timers.add(t);
  }
  private stopTimers() { this.timers.forEach(t => clearTimeout(t)); this.timers.clear(); }

  private rematch() {
    if (this.status !== 'over') return;
    this.stopTimers();
    this.seats = this.seats.filter(s => s.bot || (s.connected && !s.left));
    this.seats.forEach(s => { s.autopilot = false; });
    this.game = null;
    this.director = null;
    this.status = 'waiting';
    this.system('The host set up a rematch.');
    this.changed();
  }

  /* ---------------------------------------------------------------- play */

  private seatOf(client: Client) { return this.seats.findIndex(s => s.sessionId === client.sessionId); }

  private act(client: Client, a: Action) {
    if (!this.game || !this.director || this.status !== 'playing') return client.send('error', 'The game has not started');
    const seat = this.seatOf(client);
    if (seat < 0) return client.send('error', 'You are not seated at this table');
    const err = this.director.act(seat, a);
    if (err) client.send('error', err);
  }

  /** Called after every step: push views, finish the game when it ends. */
  private changed() {
    const g = this.game;
    if (g && this.status === 'playing' && g.over && !this.finished) {
      this.finished = true;
      this.later(config.botDelayMs > 0 ? 2500 : 0, () => this.finish());
    }
    this.pushViews();
    void this.publishMeta();
  }

  private finish() {
    if (this.status !== 'playing') return;
    this.status = 'over';
    const result = buildResult({ matchId: this.matchId, game: config.gameId, tableName: this.settings.name, state: this.game!, seats: this.seats });
    void outbox.enqueue(result).catch(err => console.error('[outbox] enqueue failed', err));
    this.broadcast('result', result);
    seatRegistry.remove(this.roomId);
    this.changed();
  }

  private tableInfo() {
    return {
      roomId: this.roomId, matchId: this.matchId, status: this.status, hostId: this.hostId, settings: this.settings,
      ladder: this.game ? this.game.ladder : this.settings.ranked ? ladderFor(this.settings, this.settings.players) : null, summary: rulesSummary(this.settings, this.settings.players),
      botLevel: this.botLevel,
      seats: this.seats.map(s => ({ id: s.id, name: s.name, bot: s.bot, level: s.bot ? BOT_LEVELS[s.level] : null, connected: s.connected, autopilot: s.autopilot, host: s.id === this.hostId })),
    };
  }

  private pushViews() {
    const info = this.tableInfo();
    for (const c of this.clients) {
      const seat = this.seatOf(c);
      c.send('table', { ...info, you: seat >= 0 ? seat : null, view: this.game ? viewFor(this.game, seat >= 0 ? seat : null) : null });
    }
  }

  private async publishMeta() {
    const meta: TableMeta = {
      name: this.settings.name, ladder: this.settings.ranked ? ladderFor(this.settings, this.settings.players) : null, ranked: this.settings.ranked, status: this.status,
      players: this.settings.players, seated: this.seats.map(s => ({ name: s.name, bot: s.bot })),
      host: this.seats.find(s => s.id === this.hostId)?.name ?? '', summary: rulesSummary(this.settings, this.settings.players), round: this.game ? Math.max(1, Math.ceil(this.game.turnNo / this.game.players.length)) : 0,
      goal: this.settings.goal, quick: this.quick,
    };
    const key = JSON.stringify(meta);
    if (key === this.lastMeta) return;
    this.lastMeta = key;
    await this.setMetadata(meta);
    updateLobby(this); // setMetadata alone does not refresh the lobby list
  }

  /* ---------------------------------------------------------------- chat and safety */

  private system(text: string) {
    const line: ChatLine = { at: Date.now(), id: '', name: '', text, sys: true };
    this.chat.push(line);
    if (this.chat.length > 300) this.chat.shift();
    this.broadcast('chat', line);
  }

  private say(client: Client, raw: unknown) {
    const text = String(raw ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300);
    if (!text) return;
    const now = Date.now();
    if (now - (this.lastChat.get(client.sessionId) ?? 0) < 700) return client.send('error', 'Slow down a little');
    this.lastChat.set(client.sessionId, now);
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat) return;
    const line: ChatLine = { at: now, id: seat.id, name: seat.name, text };
    this.chat.push(line);
    if (this.chat.length > 300) this.chat.shift();
    this.broadcast('chat', line);
  }

  private report(client: Client, m: { playerId: string; reason?: string }) {
    const from = this.seats.find(s => s.sessionId === client.sessionId);
    if (!from || !m?.playerId) return;
    const entry = { at: new Date().toISOString(), room: this.roomId, matchId: this.matchId, from: from.id, about: m.playerId, reason: String(m.reason ?? '').slice(0, 500), recentChat: this.chat.filter(c => c.id === m.playerId).slice(-20) };
    console.warn('[report]', JSON.stringify(entry));
    void reportToLauncher(entry);
    client.send('notice', 'Thanks. The report was sent to the family admins.');
  }
}

async function reportToLauncher(entry: object) {
  const { apiUrl, resultSecret } = config.launcher;
  const fs = await import('node:fs/promises');
  await fs.mkdir(config.dataDir, { recursive: true });
  await fs.appendFile(`${config.dataDir}/reports.jsonl`, JSON.stringify(entry) + '\n');
  if (!apiUrl || !resultSecret) return;
  const { signBody } = await import('../outbox.js');
  const body = JSON.stringify(entry);
  await fetch(`${apiUrl.replace(/\/$/, '')}/v1/reports`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-game-id': config.gameId, 'x-game-signature': signBody(body, resultSecret) }, body }).catch(() => {});
}
