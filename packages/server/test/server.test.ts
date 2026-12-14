import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from 'colyseus.js';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';

let port = 0;
let shutdown: () => Promise<void>;
let launcherHits: any[] = [];

beforeAll(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'new-frontier-'));
  // A fake launcher that records results.
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', c => (body += c));
    req.on('end', () => {
      launcherHits.push({ url: req.url, headers: req.headers, body: JSON.parse(body || '{}') });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ratings: [] }));
    });
  });
  await new Promise<void>(r => fake.listen(0, r));
  Object.assign(config, { devAuth: true, dataDir: dir, botDelayMs: 0 });
  Object.assign(config.launcher, { apiUrl: `http://127.0.0.1:${(fake.address() as any).port}`, resultSecret: 'test-secret' });
  const { Outbox } = await import('../src/outbox.js');
  const ob = await import('../src/outbox.js');
  // rebind the shared outbox to the test settings
  Object.assign((ob.outbox as any).opts, { dataDir: dir, apiUrl: config.launcher.apiUrl, secret: 'test-secret' });
  (ob.outbox as any).dir = path.join(dir, 'outbox');
  await ob.outbox.start(200);
  void Outbox;
  const { createApp } = await import('../src/app.js');
  const { gameServer } = createApp();
  port = 30000 + Math.floor(Math.random() * 20000);
  await gameServer.listen(port);
  shutdown = async () => { ob.outbox.stop(); await gameServer.gracefullyShutdown(false); fake.close(); };
});

afterAll(async () => { await shutdown?.(); });

function client(name: string) {
  const c = new Client(`ws://127.0.0.1:${port}`);
  c.auth.token = `dev:${name}`;
  return c;
}

/** Plays whatever is asked of this seat, simply: place on the first glowing spot, roll, discard, move the Blackout, build what it can, end the turn. */
function autoplay(room: Room, onView?: (t: any) => void) {
  let key = '';
  room.onMessage('error', () => {});
  room.onMessage('table', (t: any) => {
    onView?.(t);
    const v = t.view;
    if (!v || t.status !== 'playing' || v.over || !v.you) return;
    const y = v.you, ui = v.ui, me = y.seat, acting = (v.phase === 'special' ? v.builder : v.turn) === me;
    let a: any = null;
    if (y.discard) {
      const cards: Record<string, number> = {}; let left = y.discard;
      for (const r of Object.keys(y.res)) { const k = Math.min(y.res[r], left); if (k) { cards[r] = k; left -= k; } }
      a = { t: 'discard', cards };
    } else if (ui.offer?.to === me) a = { t: 'answer', yes: false };
    else if (ui.trade?.asks.some((q: any) => q.pi === me && q.state === 'wait')) a = { t: 'reply', yes: false };
    else if (acting) {
      const m = ui.mode;
      if (m === 'roll') a = { t: 'roll' };
      else if ((m === 'town' || m === 'city') && y.hotV.length) a = { t: 'vertex', v: y.hotV[0] };
      else if ((m === 'road' || m === 'grant') && y.hotE.length) a = { t: 'edge', e: y.hotE[0] };
      else if (m === 'robber') a = { t: 'hex', h: y.hotH[0] };
      else if (m === 'steal') a = { t: 'steal', o: ui.victims[0] };
      else if (m === 'main' || m === 'special') {
        const w = ['city', 'town', 'venture', 'road'].find(x => y.canBuild[x]);
        const give = Object.keys(y.res).find(r => y.res[r] >= y.rates[r] + 1);
        const get = Object.keys(y.res).sort((p, q) => y.res[p] - y.res[q])[0];
        if (w) a = { t: 'build', w };
        else if (m === 'main' && give && get !== give) a = { t: 'bank', give, get };
        else a = { t: 'end' };
      }
    }
    if (!a) return;
    const k = JSON.stringify([a, ui.n]);
    if (k === key) return;
    key = k;
    room.send('act', a);
  });
}

const quiet = (r: Room) => { for (const t of ['chat', 'chatHistory', 'ratings', 'result']) r.onMessage(t, () => {}); };

describe('table room', () => {
  it('rejects players without a token', async () => {
    const c = new Client(`ws://127.0.0.1:${port}`);
    await expect(c.create('table', {})).rejects.toBeTruthy();
  });

  it('plays a ranked game between three people, keeps hands secret, refuses spectators, and reports the result', async () => {
    const errors: string[] = [];
    let leaked = false;
    let lastA: any = null;
    const a = await client('Ana').create('table', { quickLadder: 'classic', settings: { players: 3 } });
    autoplay(a, t => {
      lastA = t; const v = t.view;
      if (!v) return;
      if (v.players.some((p: any) => p.res || p.dev)) leaked = true;
      if (v.ui.card?.bought && v.ui.card.pi !== t.you && v.ui.card.k !== 'back') leaked = true;
    });
    const b = await client('Ben').joinById(a.roomId);
    autoplay(b);
    const c3 = await client('Cal').joinById(a.roomId);
    autoplay(c3);
    [a, b, c3].forEach(r => { quiet(r); r.onMessage('error', (e: string) => errors.push(e)); });
    await expect(client('Cy').joinById(a.roomId, { spectate: true })).rejects.toBeTruthy();
    const done = new Promise<any>(res => a.onMessage('result', res));
    await new Promise(r => setTimeout(r, 200));
    expect(lastA.hostId).toBe('dev-ana');
    b.send('start'); // not host: ignored
    await new Promise(r => setTimeout(r, 100));
    expect(errors).toContain('Only the host can do that');
    a.send('start');
    const result = await done;
    expect(result.ranked).toBe(true);
    expect(result.ladder).toBe('classic');
    expect(result.rules.goal).toBe(10);
    expect(result.seats).toHaveLength(3);
    expect(result.seats.every((s: any) => typeof s.finalCash === 'number' && typeof s.stats.points === 'number')).toBe(true);
    expect(result.seats.find((s: any) => s.place === 1).finalCash).toBeGreaterThanOrEqual(10);
    expect(result.seats.filter((s: any) => s.bot)).toHaveLength(0);
    expect(result.seats.find((s: any) => s.playerId === 'dev-ben')).toBeTruthy();
    expect(result.seats.filter((s: any) => s.place === 1)).toHaveLength(1);
    expect(leaked).toBe(false);
    // A late joiner is turned away: the game has started.
    await expect(client('Dot').joinById(a.roomId)).rejects.toBeTruthy();
    for (let i = 0; i < 50 && !launcherHits.length; i++) await new Promise(r => setTimeout(r, 100));
    const hit = launcherHits.find(h => h.url === '/v1/matches');
    expect(hit.body.matchId).toBe(result.matchId);
    expect(hit.headers['idempotency-key']).toBe(result.matchId);
    expect(hit.headers['x-game-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    await Promise.all([a.leave(), b.leave(), c3.leave()]);
  }, 120000);

  it('plays a quick 8-point game on the big island against five bots of mixed levels', async () => {
    const a = await client('Dee').create('table', { settings: { goal: 8, players: 6, ranked: false, name: 'Family island' }, botLevel: 'mix' });
    quiet(a);
    let view: any = null;
    autoplay(a, t => { if (t.view) view = t.view; });
    const done = new Promise<any>(res => a.onMessage('result', res));
    await new Promise(r => setTimeout(r, 100));
    a.send('start');
    const result = await done;
    expect(result.ranked).toBe(false);
    expect(result.seats).toHaveLength(6);
    expect(result.seats.filter((s: any) => s.bot)).toHaveLength(5);
    expect(result.rules.goal).toBe(8);
    expect(result.seats.filter((s: any) => s.place === 1)).toHaveLength(1);
    expect(view.players.every((p: any) => typeof p.cards === 'number')).toBe(true);
    expect(view.you.res).toBeTruthy();
    expect(view.big).toBe(true);
    await a.leave();
  }, 120000);

  it('voice tokens are refused to players who are not seated', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/voice-token`, { method: 'POST', headers: { authorization: 'Bearer dev:Zed', 'content-type': 'application/json' }, body: JSON.stringify({ room: 'table:nope' }) });
    expect([403, 503]).toContain(res.status);
  });
});
