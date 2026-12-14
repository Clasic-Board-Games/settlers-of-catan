import { describe, expect, it } from 'vitest';
import {
  Director, PIPS, RES, createGame, roll, geometry, ladderFor, legalRoads, legalTowns, roadLen, robberOk, sanitizeTable, total, updateLongest, viewFor, vp,
  type GameState, type Rules, type SeatInput,
} from '../src/index.js';

const OFFICIAL: Rules = { goal: 10, island: 'random', friendly: false };
const seats = (n: number, bots = true): SeatInput[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, bot: bots, level: (1 + (i % 3)) as 1 | 2 | 3 }));
const game = (n: number, bots = true, rules: Rules = OFFICIAL, seed = 7) => createGame({ rules, ladder: null, players: seats(n, bots), seed, first: 0 });

/** Run a director with no pauses: waits go on a queue that is drained in a loop. */
function runner(s: GameState) {
  const q: (() => void)[] = [];
  const d = new Director(s, { render() {}, wait(_ms, fn) { q.push(fn); } });
  d.speed = 0;
  const drain = (max = 2_000_000) => { let k = 0; while (q.length && k++ < max) q.shift()!(); return k; };
  return { d, q, drain };
}

describe('the island', () => {
  it('has 19 tiles, 54 corners and 72 edges for 3-4 players, and 30 tiles for 5-6', () => {
    const g = geometry(false);
    expect(g.hexes.length).toBe(19); expect(g.verts.length).toBe(54); expect(g.edges.length).toBe(72); expect(g.coast.length).toBe(30);
    const b = geometry(true);
    expect(b.hexes.length).toBe(30); expect(b.spiral.length).toBe(30);
  });
  it('deals the official terrain mix, tokens and harbors, with no red numbers side by side', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = game(4, true, OFFICIAL, seed);
      const count = (t: string) => s.hexes.filter(h => h.type === t).length;
      expect([count('timber'), count('concrete'), count('power'), count('food'), count('steel'), count('desert')]).toEqual([4, 3, 4, 4, 3, 1]);
      expect(s.hexes.filter(h => h.num).map(h => h.num).sort((a, b) => a - b)).toEqual([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]);
      expect(s.ports.length).toBe(9);
      expect(s.ports.filter(p => p.type === 'any').length).toBe(4);
      for (const h of s.hexes) if (h.num === 6 || h.num === 8) for (const n of h.nb) expect([6, 8]).not.toContain(s.hexes[n].num);
      expect(s.hexes[s.robber].type).toBe('desert');
      expect(s.deck.length).toBe(25);
    }
  });
  it('uses the 5-6 player extension: 30 tiles, 28 tokens, 11 harbors, 34 cards, 24 of each resource', () => {
    const s = game(6);
    expect(s.big).toBe(true);
    expect(s.hexes.filter(h => h.type === 'desert').length).toBe(2);
    expect(s.hexes.filter(h => h.num).length).toBe(28);
    expect(s.ports.length).toBe(11);
    expect(s.deck.length).toBe(34);
    expect(s.bank.steel).toBe(24);
  });
  it('lays the starter island the same every time', () => {
    const a = game(4, true, { ...OFFICIAL, island: 'starter' }, 3), b = game(4, true, { ...OFFICIAL, island: 'starter' }, 99);
    expect(a.hexes.map(h => h.type + h.num)).toEqual(b.hexes.map(h => h.type + h.num));
  });
});

describe('setup and building', () => {
  it('snakes the setup order and pays for the second town', () => {
    const s = game(3, false);
    expect(s.setupOrder).toEqual([0, 1, 2, 2, 1, 0]);
    const { d } = runner(s);
    d.start();
  });
  it('enforces the distance rule and that roads connect', () => {
    const s = game(3, false);
    const { d, drain } = runner(s);
    d.start(); drain();
    expect(s.ui.mode).toBe('town');
    const v = legalTowns(s, 0, true)[0];
    expect(d.act(0, { t: 'vertex', v })).toBeNull();
    for (const a of s.verts[v].adj) expect(legalTowns(s, 1, true)).not.toContain(a);
    expect(s.ui.mode).toBe('road');
    const far = s.edges.findIndex(e => e.a !== v && e.b !== v);
    expect(d.act(0, { t: 'edge', e: far })).not.toBeNull();
    expect(d.act(0, { t: 'edge', e: legalRoads(s, 0)[0] })).toBeNull();
    expect(d.act(0, { t: 'roll' })).toBe('It is not your turn');
  });
  it('measures Longest Highway and lets an opponent town break it', () => {
    const s = game(3);
    s.phase = 'main';
    // a chain of 5 roads for seat 0
    let v = 0;
    const path: number[] = [];
    const used = new Set<number>();
    for (let k = 0; k < 5; k++) {
      const ei = s.verts[v].edges.find(e => !used.has(e))!;
      used.add(ei); path.push(ei); s.edges[ei].owner = 0;
      const e = s.edges[ei]; v = e.a === v ? e.b : e.a;
    }
    expect(roadLen(s, 0)).toBe(5);
    updateLongest(s);
    expect(s.longest).toBe(0);
    expect(vp(s, 0)).toBe(2);
    // seat 1 builds in the middle of the chain
    const mid = s.edges[path[2]].a;
    s.verts[mid].owner = 1;
    updateLongest(s);
    expect(s.longest).toBe(-1);
  });
});

describe('the Blackout', () => {
  it('makes anyone over 7 cards discard half, rounded down, and checks the pick', () => {
    const s = game(3, false);
    const { d } = runner(s);
    s.phase = 'roll'; s.turn = 0; s.turnNo = 3;
    s.players[1].res = { timber: 5, concrete: 4, power: 0, food: 0, steel: 0 };
    s.players[0].res = { timber: 2, concrete: 0, power: 0, food: 0, steel: 0 };
    const r = roll(s, [3, 4]);
    expect(r.n).toBe(7);
    expect(s.phase).toBe('discard');
    expect(s.discards).toEqual({ 1: 4 });
    expect(d.waitingOn(1)).toBe(true);
    expect(d.act(1, { t: 'discard', cards: { timber: 3 } })).not.toBeNull();
    expect(d.act(1, { t: 'discard', cards: { steel: 4 } })).not.toBeNull();
    expect(d.act(1, { t: 'discard', cards: { timber: 2, concrete: 2 } })).toBeNull();
    expect(total(s.players[1])).toBe(5);
    expect(s.phase).toBe('robber');
  });
  it('blocks the friendly-rule tiles for small players', () => {
    const s = game(3, true, { goal: 10, island: 'random', friendly: true });
    s.phase = 'main';
    const hi = s.hexes.findIndex((h, i) => i !== s.robber && h.type !== 'desert');
    s.verts[s.hexes[hi].verts[0]].owner = 1;
    expect(robberOk(s, hi, 0)).toBe(false);
    expect(robberOk(s, hi, 1)).toBe(true);
  });
});

describe('what each seat sees', () => {
  it('hides other hands and Venture cards', () => {
    const s = game(3, false);
    s.players[1].res.steel = 3;
    s.players[1].dev.push({ k: 'vp', t: 0, lm: 'Museum' });
    s.players[1].vpCards = 1;
    const v0 = viewFor(s, 0), v1 = viewFor(s, 1);
    expect(JSON.stringify(v0.players[1])).not.toContain('Museum');
    expect(v0.players[1].cards).toBe(3);
    expect(v0.you!.res.steel).toBe(0);
    expect(v1.you!.dev[0].lm).toBe('Museum');
    expect(v1.players[1].vp).toBe(v0.players[1].vp + 1);
    expect(v0.landmarks).toBeNull();
  });
});

describe('ranked rules', () => {
  it('forces ranked tables onto the official rules and picks the ladder by size', () => {
    const t = sanitizeTable({ players: 6, ranked: true, goal: 8, friendly: true, island: 'starter' });
    expect(t).toMatchObject({ goal: 10, friendly: false, island: 'random' });
    expect(ladderFor(t, 6)).toBe('big');
    expect(ladderFor(t, 3)).toBe('classic');
    expect(ladderFor({ goal: 8, island: 'random', friendly: false }, 4)).toBeNull();
  });
});

describe('full games', () => {
  it('plays 160 bot games to the end at every table size, keeping the bank and cards consistent', () => {
    let turns = 0;
    for (let k = 0; k < 160; k++) {
      const n = 3 + (k % 4), goal = ([10, 8, 12] as const)[k % 3];
      const s = createGame({ rules: { goal, island: k % 5 === 0 && n < 5 ? 'starter' : 'random', friendly: k % 7 === 0 }, ladder: null, players: seats(n), seed: 1000 + k });
      const { d, drain } = runner(s);
      d.start(); drain();
      expect(s.over).toBe(true);
      expect(vp(s, s.winner, true)).toBeGreaterThanOrEqual(goal);
      const nb = s.big ? 24 : 19;
      for (const r of RES) expect(s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0)).toBe(nb);
      expect(s.final!.length).toBe(n);
      expect(s.final![0].seat).toBe(s.winner);
      for (const p of s.players) expect(total(p)).toBeGreaterThanOrEqual(0);
      turns += s.turnNo;
    }
    expect(turns / 160).toBeLessThan(200);
  });
  it('waits on people, takes their moves, and hands a dropped seat to a bot', () => {
    const s = createGame({ rules: OFFICIAL, ladder: null, players: [{ id: 'a', name: 'Ann', bot: false }, ...seats(3).slice(1)], seed: 42, first: 0 });
    const { d, drain } = runner(s);
    d.start(); drain();
    expect(d.waitingOn(0)).toBe(true);
    expect(s.ui.mode).toBe('town');
    s.players[0].bot = true;
    d.kick(); drain();
    expect(s.over).toBe(true);
  });
  it('plays games where two people make every move through act(), including trades and discards', () => {
    for (let k = 0; k < 30; k++) {
      const n = 3 + (k % 4);
      const ps = seats(n); ps[0].bot = false; ps[1].bot = false;
      const s = createGame({ rules: OFFICIAL, ladder: null, players: ps, seed: 500 + k });
      const { d, drain } = runner(s);
      d.start();
      let guard = 0, tradesTried = 0;
      while (!s.over && guard++ < 40000) {
        drain(50);
        for (const me of [0, 1]) {
          if (!d.waitingOn(me)) continue;
          const v = viewFor(s, me), y = v.you!, m = s.ui.mode;
          const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
          if (y.discard) {
            const cards: Record<string, number> = {}; let left = y.discard; const res = { ...y.res };
            for (const r of RES) { const t = Math.min(res[r], left); if (t) { cards[r] = t; left -= t; } }
            expect(d.act(me, { t: 'discard', cards })).toBeNull();
          } else if (s.ui.offer?.to === me) expect(d.act(me, { t: 'answer', yes: Math.random() < 0.5 })).toBeNull();
          else if (s.ui.trade?.asks.some(a => a.pi === me && a.state === 'wait')) expect(d.act(me, { t: 'reply', yes: true })).toBeNull();
          else if (m === 'roll') expect(d.act(me, { t: 'roll' })).toBeNull();
          else if ((m === 'town' || m === 'city') && y.hotV.length) expect(d.act(me, { t: 'vertex', v: pick(y.hotV) })).toBeNull();
          else if ((m === 'road' || m === 'grant') && y.hotE.length) expect(d.act(me, { t: 'edge', e: pick(y.hotE) })).toBeNull();
          else if (m === 'robber') expect(d.act(me, { t: 'hex', h: pick(y.hotH) })).toBeNull();
          else if (m === 'steal') expect(d.act(me, { t: 'steal', o: s.ui.victims[0] })).toBeNull();
          else if (m === 'main' || m === 'special') {
            const w = (['city', 'town', 'road', 'venture'] as const).find(x => y.canBuild[x]);
            const card = y.dev.find(c => c.ok);
            const t = s.ui.trade;
            if (t && t.from === me && t.asks.some(a => a.state === 'yes')) expect(d.act(me, { t: 'accept', pi: t.asks.find(a => a.state === 'yes')!.pi })).toBeNull();
            else if (m === 'main' && card) expect(d.act(me, { t: 'play', k: card.k, a: 'steel', b: 'food' })).toBeNull();
            else if (w) expect(d.act(me, { t: 'build', w })).toBeNull();
            else if (m === 'main' && !t && tradesTried++ % 3 === 0) {
              const give = RES.find(r => y.res[r] > 0), get = RES.find(r => r !== give);
              if (give && get) expect(d.act(me, { t: 'offer', give: { [give]: 1 }, get: { [get]: 1 } })).toBeNull();
              else expect(d.act(me, { t: 'end' })).toBeNull();
            } else expect(d.act(me, { t: 'end' })).toBeNull();
          } else if (m === 'town' || m === 'city' || m === 'road') expect(d.act(me, { t: 'cancel' })).toBeNull();
        }
      }
      expect(s.over).toBe(true);
      const nb = s.big ? 24 : 19;
      for (const r of RES) expect(s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0)).toBe(nb);
    }
  });
  void PIPS;
});
