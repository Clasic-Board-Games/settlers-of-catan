// Turn director: runs everything that happens on a turn, one step at a time, with pauses so the table can follow along
// (towns dropping in, dice tumbling, resources rising off the tiles). Bots and seats on autopilot play themselves.
// The server owns one Director per table; `render` pushes the state to everyone after each step.
import { DEV, RES, RNAME } from './data.js';
import {
  actor, afterRobber, bankTrade, bestRoadFor, botAccepts, botBankTrade, botDiscard, botOffer, botRobberHex, botSetupRoad, botSetupTown,
  buyVenture, canBuild, canBuildAny, canPlay, cardCount, checkWin, cleanCards, discard, endTurn, hasCards, legalCities, legalRoads,
  legalTowns, log, moveRobber, needs, pipsAt, placeCity, placeRoad, placeTown, playable, playCrew, playDrop, playGrant, playTakeover,
  rand, robberOk, roll, specialQueue, steal, swap, total, validDiscard, victims, vp,
  type Change, type Gain, type GameState, type Mode,
} from './engine.js';
import type { Build, Cards, DevKind, Res } from './types.js';

export interface Hooks {
  render(): void;
  /** Run fn after ms (the server uses timers; tests run it from a queue). */
  wait(ms: number, fn: () => void): void;
}

/** What a person can send. */
export type Action =
  | { t: 'roll' } | { t: 'end' } | { t: 'cancel' }
  | { t: 'vertex'; v: number } | { t: 'edge'; e: number } | { t: 'hex'; h: number } | { t: 'steal'; o: number }
  | { t: 'build'; w: Build }
  | { t: 'discard'; cards: Cards }
  | { t: 'play'; k: DevKind; a?: Res; b?: Res }
  | { t: 'bank'; give: Res; get: Res }
  | { t: 'offer'; give: Cards; get: Cards } | { t: 'withdraw' } | { t: 'accept'; pi: number } | { t: 'reply'; yes: boolean }
  | { t: 'answer'; yes: boolean };

const MS = {
  start: 900, setupBot: 800, setupRoad: 700, setupNext: 500, botStart: 700, dice: 1000, glow: 1300, seven: 900,
  robber: 700, steal: 900, afterSteal: 800, card: 1500, botStep: 850, botTrade: 800, finish: 500, special: 700,
  pops: 1500, drop: 900, flash: 1700, award: 2200, cardShow: 2400,
};
const BUILD_MODES: Mode[] = ['town', 'road', 'city'];

export class Director {
  private n = 0;
  private sbq: number[] = [];
  private botSteps = 0;
  private botOffered = false;
  /** Multiplies every pause (0 in tests). */
  speed = 1;

  constructor(public s: GameState, private hooks: Hooks) {}

  private P(i = this.s.turn) { return this.s.players[i]; }
  private bot(i = this.s.turn) { return this.s.players[i].bot; }
  private R() { this.s.ui.n++; this.hooks.render(); }
  private W(ms: number, fn: () => void) { this.hooks.wait(Math.round(ms * this.speed), fn); }
  private over() { if (this.s.over) { this.s.ui.mode = null; this.s.ui.trade = null; this.s.ui.offer = null; this.R(); return true; } return false; }
  private id() { return ++this.n; }

  /** Big text over the board. `per` gives some seats their own wording (the thief and the victim see what moved). */
  private flash(text: string, tone: 'good' | 'bad' | 'info' = 'good', per: Record<number, string> = {}) {
    const id = this.id();
    this.s.ui.flash = { id, text, tone, for: per };
    this.W(MS.flash, () => { if (this.s.ui.flash?.id === id) { this.s.ui.flash = null; this.R(); } });
  }
  private pop(list: Gain[]) {
    const ui = this.s.ui;
    const ids = list.map(g => { const id = this.id(); ui.pops.push({ id, h: g.h, v: g.v, r: g.r, n: g.n, pi: g.pi }); return id; });
    this.W(MS.pops, () => { ui.pops = ui.pops.filter(p => !ids.includes(p.id)); this.R(); });
  }
  private dropAnim(key: string) {
    const id = this.id();
    this.s.ui.drop[key] = id;
    this.W(MS.drop, () => { if (this.s.ui.drop[key] === id) { delete this.s.ui.drop[key]; this.R(); } });
  }
  private award(ev: Change | null | undefined, what: string) {
    if (!ev || ev.to < 0 || ev.to === ev.from) return;
    const id = this.id();
    this.s.ui.award = { id, what, pi: ev.to };
    this.W(MS.award, () => { if (this.s.ui.award?.id === id) { this.s.ui.award = null; this.R(); } });
  }
  private showCard(k: DevKind | 'back', pi: number, bought: boolean, lm: string | null = null, r?: Res) {
    const id = this.id();
    this.s.ui.card = { id, k, pi, bought, lm, r };
    this.W(MS.cardShow, () => { if (this.s.ui.card?.id === id) { this.s.ui.card = null; this.R(); } });
  }

  /* ---------------------------------------------------------------- what a seat may do */

  /** Is the game waiting on this seat right now (and not on a timer)? */
  waitingOn(seat: number) {
    const s = this.s, ui = s.ui;
    if (s.over) return false;
    if (s.phase === 'discard' && s.discards[seat]) return true;
    if (ui.offer?.to === seat) return true;
    if (ui.trade?.asks.some(a => a.pi === seat && a.state === 'wait')) return true;
    return actor(s) === seat && ui.mode !== null && ui.mode !== 'wait';
  }

  /** A person's move. Returns an error message, or null when it was done. */
  act(seat: number, a: Action): string | null {
    const s = this.s, ui = s.ui;
    if (s.over) return 'The game is over';
    if (!a || typeof a !== 'object') return 'Unknown move';
    if (this.P(seat).bot) return 'A bot is playing this seat';
    // Things other seats can do out of turn.
    if (a.t === 'discard') return this.doDiscard(seat, a.cards);
    if (a.t === 'answer') return this.answerOffer(seat, !!a.yes);
    if (a.t === 'reply') return this.replyTrade(seat, !!a.yes);
    if (actor(s) !== seat) return 'It is not your turn';
    const m = ui.mode;
    switch (a.t) {
      case 'roll': if (m !== 'roll') return 'Not time to roll'; this.roll(); return null;
      case 'vertex': return this.vertex(seat, Math.floor(Number(a.v)));
      case 'edge': return this.edge(seat, Math.floor(Number(a.e)));
      case 'build': return this.build(seat, a.w);
      case 'cancel':
        if (!BUILD_MODES.includes(m) || ui.setup) return 'Nothing to cancel';
        ui.mode = s.phase === 'special' ? 'special' : 'main'; this.R(); return null;
      case 'hex': return this.hex(seat, Math.floor(Number(a.h)));
      case 'steal': {
        if (m !== 'steal' || !ui.victims.includes(Number(a.o))) return 'Pick a player beside the Blackout';
        ui.mode = 'wait'; ui.victims = []; this.stealFrom(Number(a.o)); return null;
      }
      case 'play': return this.play(seat, a);
      case 'bank': {
        if (s.phase !== 'main' || m !== 'main') return 'Trade during your turn, after the roll';
        if (!bankTrade(s, seat, a.give, a.get)) return 'That trade is not possible';
        this.flash(`+1 ${RNAME[a.get]}`, 'good'); this.R(); return null;
      }
      case 'offer': return this.offer(seat, a.give, a.get);
      case 'withdraw': if (ui.trade?.from === seat) { ui.trade = null; this.R(); } return null;
      case 'accept': return this.accept(seat, Number(a.pi));
      case 'end': {
        if (m === 'special') { ui.mode = 'wait'; this.R(); this.W(300, () => this.specialNext()); return null; }
        if (s.phase !== 'main' || m !== 'main') return 'Finish what is on the table first';
        this.finishTurn(); return null;
      }
      default: return 'Unknown move';
    }
  }

  /** Someone just went on autopilot (or came back): pick up whatever the game was waiting on. */
  kick() {
    const s = this.s, ui = s.ui;
    if (s.over) return;
    // Discards owed by bots.
    if (s.phase === 'discard') {
      let any = false;
      Object.keys(s.discards).forEach(k => { const i = +k; if (this.bot(i)) { discard(s, i, botDiscard(s, i)); any = true; } });
      if (any) { this.R(); if ((s.phase as string) === 'robber') this.W(400, () => this.robberStep()); }
      return;
    }
    if (ui.offer && this.bot(ui.offer.to)) { this.answerOffer(ui.offer.to, false); return; }
    if (ui.trade) {
      ui.trade.asks.forEach(q => { if (q.state === 'wait' && this.bot(q.pi)) { q.state = 'no'; q.why = 'is away'; } });
      if (this.bot(ui.trade.from)) ui.trade = null;
      this.R();
    }
    const who = actor(s);
    if (!this.bot(who) || ui.mode === null || ui.mode === 'wait') return;
    const m = ui.mode;
    ui.mode = 'wait';
    if (s.phase === 'setup') { ui.setup = false; this.W(300, () => this.setupBot()); return; }
    if (m === 'roll') { this.W(300, () => this.botRollStart()); return; }
    if (m === 'robber') { this.W(300, () => this.robberStep()); return; }
    if (m === 'steal') { const vs = ui.victims; ui.victims = []; this.W(300, () => this.stealFrom(vs[0])); return; }
    if (m === 'grant') { this.W(300, () => this.botGrant()); return; }
    if (m === 'special') { this.W(300, () => this.botSpecial(who)); return; }
    // main or a build pick
    if (s.phase === 'grant') { this.W(300, () => this.botGrant()); return; }
    this.botSteps = 0; this.botOffered = true;
    this.W(300, () => this.botMain());
  }

  /* ---------------------------------------------------------------- setup */

  start() {
    const s = this.s;
    log(s, `${this.P(s.first).name} rolled highest and places first.`, s.first);
    this.flash(`${this.P(s.first).name} goes first`, 'info');
    this.R();
    this.W(MS.start, () => this.setupNext());
  }
  private setupNext() {
    const s = this.s, ui = s.ui;
    if (this.over()) return;
    if (s.phase !== 'setup') {
      ui.setup = false; ui.mode = 'wait';
      this.flash(`Setup done · ${this.P().name} rolls first`, 'info');
      this.R();
      this.W(1300, () => this.startTurn());
      return;
    }
    if (this.bot()) { ui.mode = 'wait'; ui.setup = false; this.R(); this.W(MS.setupBot, () => this.setupBot()); return; }
    ui.mode = s.setupNeed === 'town' ? 'town' : 'road'; ui.setup = true; this.R();
  }
  private setupBot() {
    const s = this.s;
    if (s.setupNeed === 'town') {
      const v = botSetupTown(s), ev = placeTown(s, v);
      this.dropAnim(`v${v}`);
      if (ev.got.length) this.pop(ev.got);
      this.R();
    }
    this.W(MS.setupRoad, () => {
      const e = botSetupRoad(s);
      placeRoad(s, e); this.dropAnim(`e${e}`); this.R();
      this.W(MS.setupNext, () => this.setupNext());
    });
  }

  /* ---------------------------------------------------------------- turns */

  private startTurn() {
    const s = this.s, ui = s.ui;
    ui.mode = 'wait'; ui.setup = false; ui.glow = -1; ui.trade = null; ui.offer = null;
    if (checkWin(s)) { this.over(); return; }
    this.R();
    if (!this.bot()) { ui.mode = 'roll'; this.R(); return; }
    this.W(MS.botStart, () => this.botRollStart());
  }
  private botRollStart() {
    const s = this.s, p = this.P();
    const crew = p.dev.find(c => c.k === 'crew' && playable(s, s.turn, c));
    const hurt = s.hexes[s.robber].verts.some(v => s.verts[v].owner === s.turn);
    if (crew && (hurt || (p.crews >= 2 && rand(s) < 0.4))) { this.playCrewFlow(s.turn); return; }
    this.roll();
  }
  private roll() {
    const s = this.s, ui = s.ui;
    ui.mode = 'wait'; ui.rolling = true; this.R();
    this.W(MS.dice, () => {
      const res = roll(s);
      ui.rolling = false;
      if (res.n === 7) { this.flash('7 · Blackout!', 'bad'); this.R(); this.W(MS.seven, () => this.discards()); return; }
      ui.glow = res.n;
      if (res.gains.length) this.pop(res.gains); else this.flash('No production', 'info');
      this.R();
      this.W(MS.glow, () => { ui.glow = -1; this.mainPhase(); });
    });
  }
  private discards() {
    const s = this.s;
    Object.keys(s.discards).forEach(k => { const i = +k; if (this.bot(i)) discard(s, i, botDiscard(s, i)); });
    this.R();
    if (s.phase === 'discard') return; // waiting on people (each sees their own discard picker)
    this.robberStep();
  }
  private doDiscard(seat: number, raw: any) {
    const s = this.s;
    if (s.phase !== 'discard' || !s.discards[seat]) return 'You have nothing to discard';
    const cards = cleanCards(raw);
    if (!cards || !validDiscard(s, seat, cards)) return `Pick exactly ${s.discards[seat]} cards you hold`;
    discard(s, seat, cards);
    this.R();
    if ((s.phase as string) === 'robber') this.W(400, () => this.robberStep());
    return null;
  }
  private robberStep() {
    const s = this.s, ui = s.ui;
    if (this.over()) return;
    if (this.bot()) {
      ui.mode = 'wait';
      this.W(MS.robber, () => {
        const hx = botRobberHex(s, s.turn);
        moveRobber(s, hx); this.R();
        this.W(MS.steal, () => {
          const vs = victims(s, hx, s.turn);
          if (vs.length) { vs.sort((a, b) => vp(s, b) - vp(s, a)); this.stealFrom(vs[0]); } else this.afterRobber();
        });
      });
    } else { ui.mode = 'robber'; this.R(); }
  }
  private hex(seat: number, hi: number) {
    const s = this.s, ui = s.ui;
    if (ui.mode !== 'robber') return 'Not time to move the Blackout';
    if (!robberOk(s, hi, seat)) return hi === s.robber ? 'Move the Blackout to a different tile' : 'The house rule protects that tile';
    moveRobber(s, hi);
    const vs = victims(s, hi, seat);
    if (vs.length > 1) { ui.mode = 'steal'; ui.victims = vs; this.R(); return null; }
    ui.mode = 'wait'; this.R();
    if (vs.length === 1) this.W(500, () => this.stealFrom(vs[0]));
    else this.W(400, () => this.afterRobber());
    return null;
  }
  private stealFrom(o: number) {
    const s = this.s, r = steal(s, o);
    if (r) {
      const thief = this.P();
      this.flash(`${thief.name} takes a card from ${this.P(o).name}`, 'info', { [s.turn]: `You took 1 ${RNAME[r]}`, [o]: `${thief.name} took your ${RNAME[r]}` });
    }
    this.R();
    this.W(MS.afterSteal, () => this.afterRobber());
  }
  private afterRobber() {
    const s = this.s, ui = s.ui;
    afterRobber(s);
    if (this.over()) return;
    if (s.phase === 'roll') { if (this.bot()) this.roll(); else { ui.mode = 'roll'; this.R(); } }
    else this.mainPhase();
  }
  private playCrewFlow(pi: number) {
    const s = this.s, ui = s.ui;
    ui.mode = 'wait';
    const ev = playCrew(s, pi);
    this.showCard('crew', pi, false);
    this.award(ev, 'Top Crew');
    this.R();
    this.W(MS.card, () => { if (!this.over()) this.robberStep(); });
  }
  private mainPhase() {
    const s = this.s, ui = s.ui;
    if (this.over()) return;
    if (!this.bot()) { ui.mode = 'main'; this.R(); return; }
    ui.mode = 'wait';
    this.botOffered = false; this.botSteps = 0;
    this.W(MS.botStart, () => this.botMain());
  }

  /* ---------------------------------------------------------------- people: placing and building */

  private vertex(seat: number, vi: number) {
    const s = this.s, ui = s.ui, m = ui.mode;
    if (m === 'town') {
      const ok = s.phase === 'setup' ? legalTowns(s, seat, true).includes(vi) && s.setupNeed === 'town' : legalTowns(s, seat).includes(vi) && canBuild(s, seat, 'town');
      if (!ok) return 'You can’t build a town there';
      const ev = placeTown(s, vi);
      this.dropAnim(`v${vi}`);
      if (ev.got.length) this.pop(ev.got);
      this.award(ev.lr, 'Longest Highway');
      if (s.phase === 'setup') { ui.mode = 'road'; this.R(); return null; }
      ui.mode = s.phase === 'special' ? 'special' : 'main';
      if (!this.over()) this.R();
      return null;
    }
    if (m === 'city') {
      if (!legalCities(s, seat).includes(vi) || !canBuild(s, seat, 'city')) return 'Pick one of your towns';
      placeCity(s, vi); this.dropAnim(`v${vi}`);
      ui.mode = s.phase === 'special' ? 'special' : 'main';
      if (!this.over()) this.R();
      return null;
    }
    return 'Not time to place a building';
  }
  private edge(seat: number, ei: number) {
    const s = this.s, ui = s.ui, m = ui.mode;
    if (!legalRoads(s, seat).includes(ei)) return 'You can’t build a road there';
    if (m === 'road' && s.phase === 'setup') {
      placeRoad(s, ei); this.dropAnim(`e${ei}`);
      ui.mode = 'wait'; ui.setup = false; this.R();
      this.W(MS.setupNext, () => this.setupNext());
      return null;
    }
    if (m === 'road') {
      if (!canBuild(s, seat, 'road')) return 'You can’t afford a road';
      const ev = placeRoad(s, ei); this.dropAnim(`e${ei}`); this.award(ev.lr, 'Longest Highway');
      ui.mode = s.phase === 'special' ? 'special' : 'main';
      if (!this.over()) this.R();
      return null;
    }
    if (m === 'grant') {
      const ev = placeRoad(s, ei, true); this.dropAnim(`e${ei}`); this.award(ev.lr, 'Longest Highway');
      s.freeRoads--;
      if (this.over()) return null;
      if (s.freeRoads <= 0 || !legalRoads(s, seat).length || this.P(seat).roads <= 0) { s.freeRoads = 0; s.phase = 'main'; ui.mode = 'main'; }
      this.R();
      return null;
    }
    return 'Not time to build a road';
  }
  private build(seat: number, w: Build) {
    const s = this.s, ui = s.ui;
    if (!['road', 'town', 'city', 'venture'].includes(w)) return 'Unknown building';
    if (!(ui.mode === 'main' || ui.mode === 'special' || BUILD_MODES.includes(ui.mode)) || ui.setup) return 'Not time to build';
    if (BUILD_MODES.includes(ui.mode)) ui.mode = s.phase === 'special' ? 'special' : 'main';
    if (!canBuild(s, seat, w)) return 'You can’t build that right now';
    if (w === 'venture') {
      const c = buyVenture(s);
      this.showCard(c.k, seat, true, c.lm);
      if (!this.over()) this.R();
      return null;
    }
    ui.mode = w; this.R();
    return null;
  }
  private play(seat: number, a: { k: DevKind; a?: Res; b?: Res }) {
    const s = this.s, ui = s.ui;
    if (!(ui.mode === 'main' || (ui.mode === 'roll' && a.k === 'crew'))) return 'Not time to play a card';
    if (!canPlay(s, seat, a.k)) return 'You can’t play that card now';
    if (a.k === 'crew') { this.playCrewFlow(seat); return null; }
    if (a.k === 'grant') { playGrant(s, seat); ui.mode = 'grant'; this.showCard('grant', seat, false); this.flash(`Place ${s.freeRoads} free road${s.freeRoads > 1 ? 's' : ''}`, 'info'); this.R(); return null; }
    if (a.k === 'drop') {
      if (!RES.includes(a.a!) || !RES.includes(a.b!)) return 'Pick 2 resources';
      const got = playDrop(s, seat, a.a!, a.b!);
      this.showCard('drop', seat, false);
      this.flash(got.length ? `+${got.map(r => RNAME[r]).join(' +')}` : 'The bank is out', got.length ? 'good' : 'info');
      this.R(); return null;
    }
    if (a.k === 'takeover') {
      if (!RES.includes(a.a!)) return 'Name a resource';
      const from = playTakeover(s, seat, a.a!), n = from.reduce((t, f) => t + f.n, 0);
      this.showCard('takeover', seat, false, null, a.a);
      const per: Record<number, string> = { [seat]: `+${n} ${RNAME[a.a!]}` };
      from.forEach(f => { per[f.pi] = `${this.P(seat).name} took your ${f.n} ${RNAME[a.a!]}`; });
      this.flash(`${this.P(seat).name} takes every ${RNAME[a.a!]}`, 'info', per);
      this.R(); return null;
    }
    return 'That card is played automatically';
  }

  /* ---------------------------------------------------------------- trading between players */

  private offer(seat: number, rawGive: any, rawGet: any) {
    const s = this.s, ui = s.ui;
    if (s.phase !== 'main' || ui.mode !== 'main') return 'Trade during your turn, after the roll';
    const give = cleanCards(rawGive), get = cleanCards(rawGet);
    if (!give || !get || !cardCount(give) || !cardCount(get)) return 'Set what you give and what you want';
    if (RES.some(r => give[r] && get[r])) return 'You can’t swap a resource for the same resource';
    if (!hasCards(this.P(seat), give)) return 'You don’t have those cards';
    const asks = s.players.map((p, i) => {
      if (i === seat) return null;
      if (p.bot) { const r = botAccepts(s, i, get, give, seat); return { pi: i, state: r.ok ? 'yes' : 'no', why: r.why }; }
      if (!hasCards(p, get)) return { pi: i, state: 'no', why: 'doesn’t have it' };
      return { pi: i, state: 'wait', why: '' };
    }).filter(Boolean) as { pi: number; state: 'wait' | 'yes' | 'no'; why: string }[];
    ui.trade = { id: this.id(), from: seat, give, get, asks };
    this.R();
    return null;
  }
  private replyTrade(seat: number, yes: boolean) {
    const t = this.s.ui.trade, q = t?.asks.find(a => a.pi === seat);
    if (!t || !q || q.state !== 'wait') return 'No trade to answer';
    q.state = yes && hasCards(this.P(seat), t.get) ? 'yes' : 'no';
    q.why = q.state === 'no' ? (yes ? 'doesn’t have it' : 'said no') : '';
    this.R();
    return null;
  }
  private accept(seat: number, pi: number) {
    const s = this.s, t = s.ui.trade;
    if (!t || t.from !== seat) return 'No trade on the table';
    const q = t.asks.find(a => a.pi === pi);
    if (!q || q.state !== 'yes') return 'They haven’t agreed';
    if (!hasCards(this.P(seat), t.give) || !hasCards(this.P(pi), t.get)) { q.state = 'no'; q.why = 'doesn’t have it any more'; this.R(); return 'Someone no longer has the cards'; }
    swap(s, seat, pi, t.give, t.get);
    s.ui.trade = null;
    this.flash(`Trade done: ${this.P(seat).name} and ${this.P(pi).name}`, 'good');
    this.R();
    return null;
  }
  private answerOffer(seat: number, yes: boolean) {
    const s = this.s, o = s.ui.offer;
    if (!o || o.to !== seat) return 'No offer to answer';
    const g: Cards = { [o.give]: 1 }, w: Cards = { [o.get]: 1 };
    if (yes && this.P(seat).res[o.get] > 0 && this.P(o.from).res[o.give] > 0) { swap(s, o.from, seat, g, w); this.flash('Trade done', 'good'); }
    else log(s, `${this.P(seat).name} turns down ${this.P(o.from).name}’s offer`, seat);
    s.ui.offer = null; this.R();
    this.W(600, () => this.botMain());
    return null;
  }

  /* ---------------------------------------------------------------- bots */

  private botMain() {
    const s = this.s, ui = s.ui;
    if (this.over()) return;
    const pi = s.turn, p = this.P();
    if (!p.bot) { ui.mode = 'main'; this.R(); return; } // someone came back from autopilot
    if (++this.botSteps > 14) { this.finishTurn(); return; }
    // Progress cards first.
    const card = p.dev.find(c => c.k !== 'crew' && c.k !== 'vp' && playable(s, pi, c));
    if (card && p.level > 1) {
      if (card.k === 'grant' && legalRoads(s, pi).length) {
        playGrant(s, pi); this.showCard('grant', pi, false); this.R();
        this.W(1300, () => this.botGrant()); return;
      }
      if (card.k === 'drop') {
        const need = needs(s, pi).cost, want = RES.filter(r => (need[r] ?? 0) > p.res[r]);
        playDrop(s, pi, want[0] ?? 'steel', want[1] ?? want[0] ?? 'food');
        this.showCard('drop', pi, false); this.R();
        this.W(1400, () => this.botMain()); return;
      }
      if (card.k === 'takeover') {
        let best: Res | null = null, bn = 2;
        RES.forEach(r => { let n = 0; s.players.forEach((o, i) => { if (i !== pi) n += o.res[r]; }); if (n > bn) { bn = n; best = r; } });
        if (best) {
          const r: Res = best, from = playTakeover(s, pi, r);
          this.showCard('takeover', pi, false, null, r);
          const per: Record<number, string> = {};
          from.forEach(f => { per[f.pi] = `${p.name} took your ${f.n} ${RNAME[r]}`; });
          this.flash(`${p.name} takes every ${RNAME[r]}`, 'info', per);
          this.R();
          this.W(1500, () => this.botMain()); return;
        }
      }
    }
    const crew = p.dev.find(c => c.k === 'crew' && playable(s, pi, c));
    if (crew && rand(s) < (p.level === 3 ? 0.5 : 0.35)) { this.playCrewFlow(pi); return; }
    if (this.botBuildOnce(pi)) { this.R(); this.W(MS.botStep, () => this.botMain()); return; }
    const t = botBankTrade(s, pi);
    if (t) { this.flash(`${p.name} trades at the ${t && this.rateWasHarbor(pi, t.give) ? 'harbor' : 'bank'}`, 'info'); this.R(); this.W(MS.botTrade, () => this.botMain()); return; }
    if (!this.botOffered && p.level > 1 && rand(s) < 0.45) {
      this.botOffered = true;
      const o = botOffer(s, pi);
      const people = s.players.map((x, i) => i).filter(i => i !== pi && !this.bot(i) && s.players[i].res[o?.get ?? 'timber'] > 0);
      if (o && people.length) {
        const to = people[Math.floor(rand(s) * people.length)];
        ui.offer = { id: this.id(), from: pi, to, give: o.give, get: o.get };
        this.R(); return; // waits for that person's answer
      }
    }
    this.finishTurn();
  }
  private rateWasHarbor(pi: number, r: Res) { return this.s.verts.some(v => v.owner === pi && (v.port === r || v.port === 'any')); }
  private botBuildOnce(pi: number) {
    const s = this.s, p = this.P(pi), n = needs(s, pi);
    const tryOne = (w: Build) => {
      if (!canBuild(s, pi, w)) return false;
      if (w === 'city') { const L = legalCities(s, pi).sort((a, b) => pipsAt(s, b) - pipsAt(s, a)); placeCity(s, L[0]); this.dropAnim(`v${L[0]}`); return true; }
      if (w === 'town') { const T = legalTowns(s, pi).sort((a, b) => pipsAt(s, b, pi) - pipsAt(s, a, pi)); const ev = placeTown(s, T[0]); this.dropAnim(`v${T[0]}`); this.award(ev.lr, 'Longest Highway'); return true; }
      if (w === 'road') { const e = bestRoadFor(s, pi); if (e == null) return false; const ev = placeRoad(s, e); this.dropAnim(`e${e}`); this.award(ev.lr, 'Longest Highway'); return true; }
      buyVenture(s); this.showCard('back', pi, true); return true;
    };
    if (tryOne('city') || tryOne('town')) return true;
    const townSpots = legalTowns(s, pi).length;
    if ((!townSpots || p.res.timber + p.res.concrete >= 4 || rand(s) < 0.3) && p.roads > 0 && tryOne('road')) return true;
    if ((n.goal !== 'city' || p.res.steel >= 4) && p.level > 1 && tryOne('venture')) return true;
    return false;
  }
  private botGrant() {
    const s = this.s;
    if (this.over()) return;
    if (s.freeRoads > 0 && legalRoads(s, s.turn).length && this.P().roads > 0) {
      const e = bestRoadFor(s, s.turn);
      if (e != null) {
        const ev = placeRoad(s, e, true); this.dropAnim(`e${e}`); this.award(ev.lr, 'Longest Highway');
        s.freeRoads--; this.R();
        this.W(700, () => this.botGrant()); return;
      }
    }
    s.freeRoads = 0; s.phase = 'main'; this.R();
    this.W(400, () => this.botMain());
  }
  private finishTurn() {
    const s = this.s, ui = s.ui;
    if (this.over()) return;
    ui.mode = 'wait'; ui.trade = null; ui.offer = null; this.R();
    if (!s.big) { this.W(MS.finish, () => { endTurn(s); this.startTurn(); }); return; }
    this.sbq = specialQueue(s);
    this.W(400, () => this.specialNext());
  }
  /** 5-6 players: after each turn every other player, in order, may build. */
  private specialNext() {
    const s = this.s, ui = s.ui;
    if (this.over()) return;
    const i = this.sbq.shift();
    if (i == null) { s.phase = 'main'; s.builder = -1; endTurn(s); this.startTurn(); return; }
    s.phase = 'special'; s.builder = i;
    if (!canBuildAny(s, i)) { this.specialNext(); return; }
    if (this.bot(i)) { ui.mode = 'wait'; this.flash(`${this.P(i).name} · special build`, 'info'); this.R(); this.W(MS.special, () => this.botSpecial(i)); return; }
    ui.mode = 'special'; this.R();
  }
  private botSpecial(i: number) {
    let k = 0;
    while (k++ < 3 && this.botBuildOnce(i));
    this.R();
    this.W(800, () => this.specialNext());
  }
}

/** The text on a Venture card. */
export const cardText = (k: DevKind) => DEV[k].text;
