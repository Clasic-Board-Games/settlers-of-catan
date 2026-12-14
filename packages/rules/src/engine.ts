// New Frontier rules engine: the island, building, dice, the Blackout, trading, Venture cards and scoring.
// Pure functions over plain state (no timers, no DOM). The turn director in flow.ts decides what happens when.
import { COLORS, COST, DEV, LANDMARKS, PIECES, PIPS, RES, RNAME, STARTER, TERR, TOKENS, TOKENS56 } from './data.js';
import type { LadderId, Rules } from './modes.js';
import type { BotLevel, Build, Cards, DevCard, DevKind, Edge, Hex, Port, PortType, Res, Terrain, Vert } from './types.js';

export interface PlayerStats { rolls: number; produced: number; stolen: number; trades: number; ventures: number }

export interface Player {
  id: string; name: string; color: string; seat: number; bot: boolean; level: BotLevel;
  res: Record<Res, number>; dev: DevCard[]; played: number; crews: number;
  roads: number; towns: number; cities: number; road: number; vpCards: number;
  stats: PlayerStats;
}

export interface LogLine { n: number; text: string; seat: number }
export interface FinalSeat { seat: number; place: number; vp: number }

export type Phase = 'setup' | 'roll' | 'main' | 'discard' | 'robber' | 'grant' | 'special' | 'over';

export interface GameState {
  rules: Rules; ladder: LadderId | null; goal: number; big: boolean;
  hexes: Hex[]; verts: Vert[]; edges: Edge[]; ports: Port[]; robber: number;
  players: Player[]; bank: Record<Res, number>; deck: DevKind[]; lmIdx: number;
  longest: number; army: number;
  first: number; setupOrder: number[]; setupStep: number; setupNeed: 'town' | 'road'; setupLast: number;
  turn: number; turnNo: number; phase: Phase; back: Phase; builder: number;
  rolled: boolean; devPlayed: boolean; dice: [number, number]; freeRoads: number;
  /** Seats that still owe a discard after a 7, and how many cards. */
  discards: Record<number, number>;
  log: LogLine[]; logN: number; winner: number; over: boolean; endReason: string; final: FinalSeat[] | null;
  seed: number; rng: number; startedAt: number; endedAt: number | null;
  /** What the table shows right now: set by the turn director. */
  ui: Ui;
}

export interface Flash { id: number; text: string; tone: 'good' | 'bad' | 'info'; for: Record<number, string> }
export interface Pop { id: number; h: number; v: number | null; r: Res; n: number; pi: number }
export interface CardShow { id: number; k: DevKind | 'back'; lm: string | null; pi: number; bought: boolean; r?: Res }
export interface TradeAsk { pi: number; state: 'wait' | 'yes' | 'no'; why: string }
export interface Trade { id: number; from: number; give: Cards; get: Cards; asks: TradeAsk[] }
export interface BotOffer { id: number; from: number; to: number; give: Res; get: Res }

export type Mode = 'town' | 'road' | 'city' | 'roll' | 'main' | 'grant' | 'robber' | 'steal' | 'special' | 'wait' | null;

export interface Ui {
  /** What the seat that is acting (s.turn, or s.builder in a special build) is asked to do. */
  mode: Mode;
  setup: boolean; rolling: boolean; glow: number;
  pops: Pop[]; flash: Flash | null; drop: Record<string, number>;
  card: CardShow | null; award: { id: number; what: string; pi: number } | null;
  victims: number[]; trade: Trade | null; offer: BotOffer | null;
  /** Bumped on every change, so clients can key animations. */
  n: number;
}

export interface SeatInput { id: string; name: string; bot: boolean; level?: BotLevel }
export interface CreateOptions { rules: Rules; ladder: LadderId | null; players: SeatInput[]; seed?: number; first?: number }

const S = 100, SQ3 = Math.sqrt(3);
export const HEX_SIZE = S;

/* ------------------------------------------------------------------ randomness (kept in the state) */

export function rand(s: { rng: number }) {
  s.rng = (s.rng * 1103515245 + 12345) & 0x7fffffff;
  return s.rng / 0x7fffffff;
}
function shuffle<T>(a: T[], s: { rng: number }) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function mix(t: number, c: number, p: number, f: number, st: number, d: number): Terrain[] {
  const a: Terrain[] = [];
  ([['timber', t], ['concrete', c], ['power', p], ['food', f], ['steel', st], ['desert', d]] as [Terrain, number][]).forEach(([k, n]) => { for (let i = 0; i < n; i++) a.push(k); });
  return a;
}

/* ------------------------------------------------------------------ board geometry */

export interface Geometry { hexes: Hex[]; verts: Vert[]; edges: Edge[]; coast: number[]; spiral: number[] }

/** The island's tiles, corners and edges. Pointy-top hexes, rows of 3-4-5-4-3 (or 3-4-5-6-5-4-3 for 5-6 players). */
export function geometry(big: boolean): Geometry {
  const rows = big ? [3, 4, 5, 6, 5, 4, 3] : [3, 4, 5, 4, 3], hexes: Hex[] = [], mid = (rows.length - 1) / 2;
  rows.forEach((n, ri) => { for (let c = 0; c < n; c++) hexes.push({ x: (c - (n - 1) / 2) * S * SQ3, y: (ri - mid) * 1.5 * S, row: ri, verts: [], nb: [], type: 'desert', num: 0 }); });
  hexes.forEach((h, i) => hexes.forEach((o, j) => { if (i !== j && Math.hypot(h.x - o.x, h.y - o.y) < S * SQ3 + 1) h.nb.push(j); }));
  // Spiral order for the number tokens: peel rings from the outside, each ring counterclockwise from the top-left corner.
  let left = hexes.map((_, i) => i), spiral: number[] = [];
  while (left.length) {
    let ring = left.filter(i => hexes[i].nb.filter(j => left.includes(j)).length < 6);
    if (!ring.length) ring = left.slice();
    let cx = 0, cy = 0;
    ring.forEach(i => { cx += hexes[i].x; cy += hexes[i].y; });
    cx /= ring.length; cy /= ring.length;
    const a0 = Math.atan2(hexes[left[0]].y - cy, hexes[left[0]].x - cx);
    const angOf = (i: number) => { let a = Math.atan2(hexes[i].y - cy, hexes[i].x - cx) - a0; while (a > 1e-6) a -= 2 * Math.PI; return -a; };
    ring.sort((i, j) => angOf(i) - angOf(j));
    spiral = spiral.concat(ring);
    left = left.filter(i => !ring.includes(i));
  }
  const verts: Vert[] = [], vkey: Record<string, number> = {};
  hexes.forEach((h, hi) => {
    for (let c = 0; c < 6; c++) {
      const ang = Math.PI / 180 * (60 * c - 90), x = h.x + S * Math.cos(ang), y = h.y + S * Math.sin(ang);
      const k = `${Math.round(x)},${Math.round(y)}`;
      if (vkey[k] == null) { vkey[k] = verts.length; verts.push({ x, y, hexes: [], adj: [], edges: [], owner: -1, city: false, port: null }); }
      verts[vkey[k]].hexes.push(hi); h.verts.push(vkey[k]);
    }
  });
  const edges: Edge[] = [], ekey: Record<string, number> = {};
  hexes.forEach((h, hi) => {
    for (let c = 0; c < 6; c++) {
      const a = h.verts[c], b = h.verts[(c + 1) % 6], k = `${Math.min(a, b)}-${Math.max(a, b)}`;
      if (ekey[k] == null) {
        ekey[k] = edges.length;
        edges.push({ a: Math.min(a, b), b: Math.max(a, b), hexes: [], owner: -1 });
        verts[a].adj.push(b); verts[b].adj.push(a); verts[a].edges.push(ekey[k]); verts[b].edges.push(ekey[k]);
      }
      edges[ekey[k]].hexes.push(hi);
    }
  });
  const coast = edges.map((_, i) => i).filter(i => edges[i].hexes.length === 1);
  const ang = (i: number) => { const e = edges[i]; return Math.atan2((verts[e.a].y + verts[e.b].y) / 2, (verts[e.a].x + verts[e.b].x) / 2); };
  coast.sort((i, j) => ang(i) - ang(j));
  return { hexes, verts, edges, coast, spiral };
}

/* ------------------------------------------------------------------ a new game */

export function createGame(o: CreateOptions): GameState {
  const n = o.players.length, big = n > 4;
  const seed = o.seed ?? ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) & 0x7fffffff) + 1;
  const r = { rng: seed };
  const g = geometry(big);
  const starter = o.rules.island === 'starter' && !big;
  // Terrain with the official mix; reshuffle until no two red tokens (6 and 8) touch.
  for (let tries = 0; tries < 400; tries++) {
    const terr = starter ? STARTER.slice() : shuffle(big ? mix(6, 5, 6, 6, 5, 2) : mix(4, 3, 4, 4, 3, 1), r);
    const toks = big ? shuffle(TOKENS56.slice(), r) : TOKENS;
    let t = 0;
    g.spiral.forEach((hi, i) => { const h = g.hexes[hi]; h.type = terr[i]; h.num = h.type === 'desert' ? 0 : toks[t++]; });
    const bad = g.hexes.some(h => (h.num === 6 || h.num === 8) && h.nb.some(x => g.hexes[x].num === 6 || g.hexes[x].num === 8));
    if (!bad || starter) break;
  }
  const robber = g.spiral.find(hi => g.hexes[hi].type === 'desert') ?? 0;
  // Harbors spaced evenly around the coast: 4 generic 3:1 and one 2:1 per resource (11 on the big island).
  const ptypes = shuffle<PortType>(big ? ['any', 'any', 'any', 'any', 'any', 'timber', 'concrete', 'power', 'power', 'food', 'steel'] : ['any', 'any', 'any', 'any', 'timber', 'concrete', 'power', 'food', 'steel'], r);
  const ports: Port[] = ptypes.map((type, i) => {
    const edge = g.coast[Math.floor(i * g.coast.length / ptypes.length)], e = g.edges[edge];
    g.verts[e.a].port = type; g.verts[e.b].port = type;
    return { edge, type };
  });
  const players: Player[] = o.players.map((p, i) => ({
    id: p.id, name: p.name, color: COLORS[i], seat: i, bot: p.bot, level: p.level ?? 2,
    res: { timber: 0, concrete: 0, power: 0, food: 0, steel: 0 }, dev: [], played: 0, crews: 0,
    roads: PIECES.roads, towns: PIECES.towns, cities: PIECES.cities, road: 0, vpCards: 0,
    stats: { rolls: 0, produced: 0, stolen: 0, trades: 0, ventures: 0 },
  }));
  const nb = big ? 24 : 19;
  const deck: DevKind[] = [];
  for (let i = 0; i < (big ? 20 : 14); i++) deck.push('crew');
  deck.push('grant', 'grant', 'drop', 'drop', 'takeover', 'takeover');
  if (big) deck.push('grant', 'drop', 'takeover');
  for (let j = 0; j < 5; j++) deck.push('vp');
  shuffle(deck, r);
  const first = o.first ?? Math.floor(rand(r) * n);
  const ord = Array.from({ length: n }, (_, a) => (first + a) % n);
  const s: GameState = {
    rules: o.rules, ladder: o.ladder, goal: o.rules.goal, big,
    hexes: g.hexes, verts: g.verts, edges: g.edges, ports, robber,
    players, bank: { timber: nb, concrete: nb, power: nb, food: nb, steel: nb }, deck, lmIdx: 0,
    longest: -1, army: -1,
    first, setupOrder: ord.concat(ord.slice().reverse()), setupStep: 0, setupNeed: 'town', setupLast: -1,
    turn: first, turnNo: 0, phase: 'setup', back: 'main', builder: -1,
    rolled: false, devPlayed: false, dice: [1, 1], freeRoads: 0, discards: {},
    log: [], logN: 0, winner: -1, over: false, endReason: '', final: null,
    seed, rng: r.rng, startedAt: Date.now(), endedAt: null,
    ui: { mode: null, setup: false, rolling: false, glow: -1, pops: [], flash: null, drop: {}, card: null, award: null, victims: [], trade: null, offer: null, n: 0 },
  };
  return s;
}

/* ------------------------------------------------------------------ helpers */

export const actor = (s: GameState) => (s.phase === 'special' ? s.builder : s.turn);
export function log(s: GameState, text: string, seat = -1) {
  s.log.push({ n: ++s.logN, text, seat });
  if (s.log.length > 60) s.log.shift();
}
const d6 = (s: GameState) => 1 + Math.floor(rand(s) * 6);
export const total = (p: Player) => RES.reduce((a, r) => a + p.res[r], 0);
export function canPay(p: Player, cost: Cards) { return (Object.keys(cost) as Res[]).every(r => p.res[r] >= (cost[r] ?? 0)); }
function pay(s: GameState, p: Player, cost: Cards) { (Object.keys(cost) as Res[]).forEach(r => { p.res[r] -= cost[r]!; s.bank[r] += cost[r]!; }); }
export const cardCount = (c: Cards) => (Object.values(c) as number[]).reduce((a, b) => a + (b || 0), 0);
export const portName = (t: PortType) => (t === 'any' ? '3:1' : `${RNAME[t]} 2:1`);

/* ------------------------------------------------------------------ placement */

export function distanceOk(s: GameState, vi: number) {
  const v = s.verts[vi];
  return v.owner < 0 && v.adj.every(a => s.verts[a].owner < 0);
}
const touchesOwnRoad = (s: GameState, vi: number, pi: number) => s.verts[vi].edges.some(e => s.edges[e].owner === pi);
export function legalTowns(s: GameState, pi: number, setup = false) {
  const out: number[] = [];
  for (let i = 0; i < s.verts.length; i++) if (distanceOk(s, i) && (setup || touchesOwnRoad(s, i, pi))) out.push(i);
  return out;
}
function roadOk(s: GameState, ei: number, pi: number) {
  const e = s.edges[ei];
  if (e.owner >= 0) return false;
  return [e.a, e.b].some(v => {
    const vv = s.verts[v];
    if (vv.owner === pi) return true;
    if (vv.owner >= 0) return false; // another player's building blocks the way through
    return vv.edges.some(x => x !== ei && s.edges[x].owner === pi);
  });
}
export function legalRoads(s: GameState, pi: number) {
  if (s.phase === 'setup') return s.setupLast >= 0 ? s.verts[s.setupLast].edges.filter(e => s.edges[e].owner < 0) : [];
  const out: number[] = [];
  for (let i = 0; i < s.edges.length; i++) if (roadOk(s, i, pi)) out.push(i);
  return out;
}
export function legalCities(s: GameState, pi: number) {
  const out: number[] = [];
  s.verts.forEach((v, i) => { if (v.owner === pi && !v.city) out.push(i); });
  return out;
}

/* ------------------------------------------------------------------ scoring */

/** Victory points. Hidden Landmarks count only when asked (your own view, the win check, the final score). */
export function vp(s: GameState, pi: number, hidden = false) {
  let v = 0;
  s.verts.forEach(x => { if (x.owner === pi) v += x.city ? 2 : 1; });
  if (s.longest === pi) v += 2;
  if (s.army === pi) v += 2;
  if (hidden) v += s.players[pi].vpCards;
  return v;
}
export function roadLen(s: GameState, pi: number) {
  let best = 0;
  const used = new Set<number>();
  const dfs = (v: number): number => {
    let m = 0;
    for (const ei of s.verts[v].edges) {
      if (used.has(ei) || s.edges[ei].owner !== pi) continue;
      const e = s.edges[ei], w = e.a === v ? e.b : e.a;
      used.add(ei);
      const blocked = s.verts[w].owner >= 0 && s.verts[w].owner !== pi;
      m = Math.max(m, 1 + (blocked ? 0 : dfs(w)));
      used.delete(ei);
    }
    return m;
  };
  s.verts.forEach((v, i) => { if (v.edges.some(e => s.edges[e].owner === pi)) best = Math.max(best, dfs(i)); });
  return best;
}
export interface Change { from: number; to: number }
/** Longest Highway: 5+ roads in a row. Ties keep the holder; a tie with nobody holding leaves it unclaimed. */
export function updateLongest(s: GameState): Change | null {
  const lens = s.players.map((p, i) => (p.road = roadLen(s, i)));
  const max = Math.max(...lens), old = s.longest;
  if (max < 5) s.longest = -1;
  else {
    const cand = lens.map((l, i) => (l === max ? i : -1)).filter(i => i >= 0);
    if (!cand.includes(s.longest)) s.longest = cand.length === 1 ? cand[0] : -1;
  }
  if (old !== s.longest && s.longest >= 0) log(s, `${s.players[s.longest].name} takes Longest Highway (${s.players[s.longest].road} roads)`, s.longest);
  return old !== s.longest ? { from: old, to: s.longest } : null;
}
/** A player wins only on their own turn, the moment they reach the goal. */
export function checkWin(s: GameState) {
  if (s.phase === 'setup' || s.phase === 'special' || s.over) return false;
  const p = vp(s, s.turn, true);
  if (p < s.goal) return false;
  s.winner = s.turn; s.phase = 'over'; s.over = true; s.endedAt = Date.now();
  s.endReason = `${s.players[s.turn].name} reached ${p} points.`;
  log(s, `${s.players[s.turn].name} reaches ${p} points and wins!`, s.turn);
  const order = s.players.map((_, i) => i).sort((a, b) => (a === s.winner ? -1 : b === s.winner ? 1 : vp(s, b, true) - vp(s, a, true)));
  s.final = [];
  order.forEach((seat, k) => {
    const v = vp(s, seat, true), prev = s.final![k - 1];
    s.final!.push({ seat, vp: v, place: k > 0 && seat !== s.winner && prev.seat !== s.winner && prev.vp === v ? prev.place : k + 1 });
  });
  return true;
}

/* ------------------------------------------------------------------ building (each returns what happened, for the animations) */

export interface Gain { h: number; v: number | null; pi: number; r: Res; n: number }

export function placeTown(s: GameState, vi: number) {
  const pi = actor(s), p = s.players[pi], v = s.verts[vi], got: Gain[] = [];
  if (s.phase === 'setup') {
    v.owner = pi; p.towns--; s.setupLast = vi; s.setupNeed = 'road';
    if (s.setupStep >= s.players.length) {
      v.hexes.forEach(h => { const t = s.hexes[h].type; if (t !== 'desert' && s.bank[t] > 0) { p.res[t]++; s.bank[t]--; got.push({ h, v: vi, r: t, pi, n: 1 }); } });
    }
  } else { pay(s, p, COST.town); v.owner = pi; p.towns--; }
  log(s, `${p.name} builds a town${v.port ? ` on a ${portName(v.port)} harbor` : ''}`, pi);
  const lr = updateLongest(s);
  checkWin(s);
  return { got, lr };
}
export function placeRoad(s: GameState, ei: number, free = false) {
  const pi = actor(s), p = s.players[pi];
  if (s.phase !== 'setup' && !free) pay(s, p, COST.road);
  s.edges[ei].owner = pi; p.roads--;
  if (s.phase === 'setup') {
    s.setupStep++;
    log(s, `${p.name} lays a road`, pi);
    if (s.setupStep >= s.setupOrder.length) { s.phase = 'roll'; s.turn = s.first; s.turnNo = 1; log(s, `Setup done. ${s.players[s.first].name} rolls first.`, s.first); }
    else { s.turn = s.setupOrder[s.setupStep]; s.setupNeed = 'town'; }
  } else log(s, `${p.name} ${free ? 'lays a free road' : 'builds a road'}`, pi);
  const lr = updateLongest(s);
  checkWin(s);
  return { lr };
}
export function placeCity(s: GameState, vi: number) {
  const pi = actor(s), p = s.players[pi];
  pay(s, p, COST.city);
  s.verts[vi].city = true; p.cities--; p.towns++;
  log(s, `${p.name} raises a city`, pi);
  checkWin(s);
}
export function buyVenture(s: GameState) {
  const pi = actor(s), p = s.players[pi];
  pay(s, p, COST.venture);
  const k = s.deck.pop()!, card: DevCard = { k, t: s.turnNo, lm: k === 'vp' ? LANDMARKS[s.lmIdx++ % LANDMARKS.length] : null };
  p.dev.push(card); p.stats.ventures++;
  if (k === 'vp') p.vpCards++;
  log(s, `${p.name} buys a Venture card`, pi);
  checkWin(s);
  return card;
}
export function canBuild(s: GameState, pi: number, what: Build) {
  const p = s.players[pi];
  if (!((s.phase === 'main' && s.turn === pi) || (s.phase === 'special' && s.builder === pi))) return false;
  if (!canPay(p, COST[what])) return false;
  if (what === 'road') return p.roads > 0 && legalRoads(s, pi).length > 0;
  if (what === 'town') return p.towns > 0 && legalTowns(s, pi).length > 0;
  if (what === 'city') return p.cities > 0 && legalCities(s, pi).length > 0;
  return s.deck.length > 0;
}
export const canBuildAny = (s: GameState, pi: number) => (['road', 'town', 'city', 'venture'] as Build[]).some(w => canBuild(s, pi, w));

/* ------------------------------------------------------------------ Venture cards */

/** One card a turn, never the turn it was bought; a Grid Crew may also be played before the roll. */
export function playable(s: GameState, pi: number, card: DevCard) {
  if (s.turn !== pi || s.devPlayed || card.k === 'vp' || card.t === s.turnNo) return false;
  if (card.k === 'crew') return s.phase === 'roll' || s.phase === 'main';
  if (s.phase !== 'main') return false;
  if (card.k === 'grant') return s.players[pi].roads > 0;
  return true;
}
export const canPlay = (s: GameState, pi: number, k: DevKind) => s.players[pi].dev.some(c => c.k === k && playable(s, pi, c));
function useCard(s: GameState, pi: number, k: DevKind) {
  const p = s.players[pi], i = p.dev.findIndex(c => c.k === k && c.t !== s.turnNo);
  p.dev.splice(i, 1); s.devPlayed = true; p.played++;
  log(s, `${p.name} plays ${DEV[k].name}`, pi);
}
export function playCrew(s: GameState, pi: number): Change {
  useCard(s, pi, 'crew');
  const p = s.players[pi], ev = { from: s.army, to: s.army };
  const holder = s.army >= 0 ? s.players[s.army].crews : 2;
  if (p.crews + 1 >= 3 && p.crews + 1 > holder && s.army !== pi) { s.army = pi; ev.to = pi; log(s, `${p.name} takes Top Crew (${p.crews + 1} Grid Crews)`, pi); }
  p.crews++;
  s.back = s.phase; s.phase = 'robber';
  return ev;
}
export function playDrop(s: GameState, pi: number, a: Res, b: Res) {
  useCard(s, pi, 'drop');
  const p = s.players[pi], got: Res[] = [];
  [a, b].forEach(r => { if (s.bank[r] > 0) { s.bank[r]--; p.res[r]++; got.push(r); } });
  return got;
}
export function playTakeover(s: GameState, pi: number, r: Res) {
  useCard(s, pi, 'takeover');
  const p = s.players[pi], from: { pi: number; n: number }[] = [];
  let n = 0;
  s.players.forEach((o, i) => { if (i !== pi && o.res[r]) { from.push({ pi: i, n: o.res[r] }); n += o.res[r]; p.res[r] += o.res[r]; o.res[r] = 0; } });
  log(s, `${p.name} takes ${n} ${RNAME[r]} from everyone`, pi);
  return from;
}
export function playGrant(s: GameState, pi: number) {
  useCard(s, pi, 'grant');
  s.freeRoads = Math.min(2, s.players[pi].roads); s.phase = 'grant';
}

/* ------------------------------------------------------------------ dice and the Blackout */

export function roll(s: GameState, forced?: [number, number]) {
  const a = forced ? forced[0] : d6(s), b = forced ? forced[1] : d6(s);
  s.dice = [a, b]; s.rolled = true;
  const n = a + b, p = s.players[s.turn];
  p.stats.rolls++;
  log(s, `${p.name} rolls ${n}`, s.turn);
  if (n === 7) {
    s.discards = {};
    s.players.forEach((o, i) => { const t = total(o); if (t > 7) s.discards[i] = Math.floor(t / 2); });
    s.phase = Object.keys(s.discards).length ? 'discard' : 'robber'; s.back = 'main';
    return { n, gains: [] as Gain[] };
  }
  const owed: Partial<Record<Res, Record<number, number>>> = {};
  let gains: Gain[] = [];
  s.hexes.forEach((h, hi) => {
    if (h.num !== n || hi === s.robber || h.type === 'desert') return;
    const t = h.type;
    h.verts.forEach(vi => {
      const v = s.verts[vi];
      if (v.owner < 0) return;
      const k = v.city ? 2 : 1;
      gains.push({ h: hi, v: vi, pi: v.owner, r: t, n: k });
      const o = (owed[t] ??= {});
      o[v.owner] = (o[v.owner] ?? 0) + k;
    });
  });
  // The bank can run short: if it can't pay everyone, nobody gets that resource (unless only one player is owed it).
  const ok: Res[] = [];
  (Object.keys(owed) as Res[]).forEach(r => {
    const who = Object.keys(owed[r]!).map(Number), need = who.reduce((a2, i) => a2 + owed[r]![i], 0);
    if (need <= s.bank[r]) { who.forEach(i => { s.players[i].res[r] += owed[r]![i]; s.players[i].stats.produced += owed[r]![i]; s.bank[r] -= owed[r]![i]; }); ok.push(r); }
    else if (who.length === 1) { const give = s.bank[r]; s.players[who[0]].res[r] += give; s.bank[r] = 0; ok.push(r); log(s, `The bank runs low on ${RNAME[r]}.`); }
    else log(s, `The bank is short on ${RNAME[r]}: nobody gets any.`);
  });
  gains = gains.filter(g => ok.includes(g.r));
  s.phase = 'main';
  return { n, gains };
}
/** True when a discard is a fair one: the right number of cards, all of them held. */
export function validDiscard(s: GameState, pi: number, cards: Cards) {
  const need = s.discards[pi], p = s.players[pi];
  if (!need) return false;
  let n = 0;
  for (const r of Object.keys(cards) as Res[]) {
    const k = Math.floor(Number(cards[r]));
    if (!RES.includes(r) || !(k >= 0) || k > p.res[r]) return false;
    n += k;
  }
  return n === need;
}
export function discard(s: GameState, pi: number, cards: Cards) {
  const p = s.players[pi];
  (Object.keys(cards) as Res[]).forEach(r => { const k = Math.floor(Number(cards[r])); p.res[r] -= k; s.bank[r] += k; });
  log(s, `${p.name} discards ${s.discards[pi]}`, pi);
  delete s.discards[pi];
  if (!Object.keys(s.discards).length) s.phase = 'robber';
}
/** The house rule: tiles that touch a player with 2 points or fewer (other than the mover) are off limits. */
export function robberOk(s: GameState, hi: number, pi: number) {
  if (hi === s.robber || hi < 0 || hi >= s.hexes.length) return false;
  if (!s.rules.friendly) return true;
  const shielded = s.hexes[hi].verts.some(v => { const o = s.verts[v].owner; return o >= 0 && o !== pi && vp(s, o) <= 2; });
  if (!shielded) return true;
  // If every tile is shielded, anything goes.
  return !s.hexes.some((h, i) => i !== s.robber && !h.verts.some(v => { const o = s.verts[v].owner; return o >= 0 && o !== pi && vp(s, o) <= 2; }));
}
export function victims(s: GameState, hi: number, pi: number) {
  const out: number[] = [];
  s.hexes[hi].verts.forEach(vi => { const o = s.verts[vi].owner; if (o >= 0 && o !== pi && !out.includes(o) && total(s.players[o]) > 0) out.push(o); });
  return out;
}
export function moveRobber(s: GameState, hi: number) {
  s.robber = hi;
  const h = s.hexes[hi];
  log(s, `${s.players[s.turn].name} sends the Blackout to ${TERR[h.type]}${h.num ? ` ${h.num}` : ''}`, s.turn);
}
export function steal(s: GameState, from: number): Res | null {
  const thief = s.players[s.turn], o = s.players[from], pool: Res[] = [];
  RES.forEach(r => { for (let i = 0; i < o.res[r]; i++) pool.push(r); });
  const r = pool.length ? pool[Math.floor(rand(s) * pool.length)] : null;
  if (r) { o.res[r]--; thief.res[r]++; thief.stats.stolen++; log(s, `${thief.name} takes a card from ${o.name}`, s.turn); }
  return r;
}
export function afterRobber(s: GameState) { s.phase = s.back === 'roll' ? 'roll' : 'main'; checkWin(s); }

/* ------------------------------------------------------------------ trading */

/** The best bank rate for giving this resource: 4, 3 at a generic harbor, 2 at its own harbor. */
export function rate(s: GameState, pi: number, r: Res) {
  let best = 4;
  s.verts.forEach(v => { if (v.owner === pi && v.port) { if (v.port === r) best = 2; else if (v.port === 'any') best = Math.min(best, 3); } });
  return best;
}
export function bankTrade(s: GameState, pi: number, give: Res, get: Res) {
  const p = s.players[pi];
  if (!RES.includes(give) || !RES.includes(get) || give === get) return false;
  const k = rate(s, pi, give);
  if (p.res[give] < k || s.bank[get] < 1) return false;
  p.res[give] -= k; s.bank[give] += k; p.res[get]++; s.bank[get]--;
  p.stats.trades++;
  log(s, `${p.name} trades ${k} ${RNAME[give]} for 1 ${RNAME[get]}${k < 4 ? ' at a harbor' : ' with the bank'}`, pi);
  return true;
}
export const hasCards = (p: Player, c: Cards) => (Object.keys(c) as Res[]).every(r => p.res[r] >= (c[r] ?? 0));
/** Seat a gives `give` to seat b, and b gives `get` back. */
export function swap(s: GameState, a: number, b: number, give: Cards, get: Cards) {
  const pa = s.players[a], pb = s.players[b];
  (Object.keys(give) as Res[]).forEach(r => { pa.res[r] -= give[r]!; pb.res[r] += give[r]!; });
  (Object.keys(get) as Res[]).forEach(r => { pb.res[r] -= get[r]!; pa.res[r] += get[r]!; });
  pa.stats.trades++; pb.stats.trades++;
  log(s, `${pa.name} and ${pb.name} make a trade`, a);
}
/** A trade offer from a player is clean: only real resources, whole positive counts, no resource on both sides. */
export function cleanCards(c: any): Cards | null {
  if (!c || typeof c !== 'object') return null;
  const out: Cards = {};
  for (const r of RES) { const k = Math.floor(Number(c[r] ?? 0)); if (k < 0 || k > 19) return null; if (k > 0) out[r] = k; }
  return out;
}
export function endTurn(s: GameState) {
  s.turn = (s.turn + 1) % s.players.length; s.turnNo++; s.phase = 'roll'; s.rolled = false; s.devPlayed = false;
}
/** 5-6 players: after each turn, every other player in turn order may build (no trades, no Venture plays). */
export function specialQueue(s: GameState) { const q: number[] = []; for (let k = 1; k < s.players.length; k++) q.push((s.turn + k) % s.players.length); return q; }

/* ------------------------------------------------------------------ bots */

export function pipsAt(s: GameState, vi: number, pi?: number) {
  const have: Partial<Record<Terrain, boolean>> = {};
  if (pi != null) s.verts.forEach(v => { if (v.owner === pi) v.hexes.forEach(h => { have[s.hexes[h].type] = true; }); });
  let sc = 0;
  s.verts[vi].hexes.forEach(h => {
    const x = s.hexes[h];
    if (x.type === 'desert') return;
    let w = PIPS[x.num] * (h === s.robber ? 0.4 : 1);
    if (pi != null && !have[x.type]) w *= 1.35;
    if (x.type === 'steel' || x.type === 'food') w *= 1.08;
    sc += w;
  });
  if (s.verts[vi].port) sc += s.verts[vi].port === 'any' ? 1.2 : 0.8;
  return sc;
}
export function botSetupTown(s: GameState) {
  const pi = s.turn, L = legalTowns(s, pi, true);
  const lvl = s.players[pi].level;
  L.sort((a, b) => pipsAt(s, b, pi) - pipsAt(s, a, pi));
  // A Rookie sometimes takes the second or third best spot.
  return lvl === 1 ? L[Math.floor(rand(s) * Math.min(3, L.length))] : L[0];
}
export function botSetupRoad(s: GameState) {
  const L = legalRoads(s, s.turn), v0 = s.setupLast;
  const sc = (ei: number) => {
    const e = s.edges[ei], w = e.a === v0 ? e.b : e.a;
    let best = 0;
    s.verts[w].adj.forEach(x => { if (x !== v0 && distanceOk(s, x)) best = Math.max(best, pipsAt(s, x, s.turn)); });
    return best + rand(s) * 0.3;
  };
  const scored = L.map(e => ({ e, v: sc(e) })).sort((a, b) => b.v - a.v);
  return scored[0].e;
}
export function needs(s: GameState, pi: number): { goal: Build; cost: Cards } {
  const p = s.players[pi];
  let goal: Build = p.cities > 0 && legalCities(s, pi).length ? 'city' : p.towns > 0 && legalTowns(s, pi).length ? 'town' : p.roads > 0 ? 'road' : 'venture';
  if (goal === 'city' && p.res.steel + p.res.food < 2 && legalTowns(s, pi).length && p.towns > 0) goal = 'town';
  if (goal === 'road' && p.level === 3 && s.deck.length && p.res.steel + p.res.power + p.res.food >= 4) goal = 'venture';
  return { goal, cost: COST[goal] };
}
export function bestRoadFor(s: GameState, pi: number) {
  let best: number | null = null, bs = -1;
  legalRoads(s, pi).forEach(ei => {
    const e = s.edges[ei];
    let sc = 0;
    [e.a, e.b].forEach(v => {
      if (distanceOk(s, v)) sc = Math.max(sc, pipsAt(s, v, pi) + 2);
      s.verts[v].adj.forEach(w => { if (distanceOk(s, w)) sc = Math.max(sc, pipsAt(s, w, pi) * 0.7); });
    });
    sc += rand(s) * 0.5;
    if (sc > bs) { bs = sc; best = ei; }
  });
  return best;
}
export function leader(s: GameState, not: number) {
  let b = -1, bv = -1;
  s.players.forEach((_, i) => { if (i !== not && vp(s, i) > bv) { bv = vp(s, i); b = i; } });
  return b;
}
export function botRobberHex(s: GameState, pi: number) {
  let best = -1, bs = -1;
  const lead = leader(s, pi);
  s.hexes.forEach((h, hi) => {
    if (!robberOk(s, hi, pi)) return;
    if (h.verts.some(v => s.verts[v].owner === pi)) return;
    let sc = 0;
    h.verts.forEach(v => { const o = s.verts[v].owner; if (o >= 0) sc += (s.verts[v].city ? 2 : 1) * (o === lead ? 1.6 : 1) * (s.players[o].bot ? 1 : 1.1); });
    sc *= PIPS[h.num] || 0.2;
    sc += rand(s) * 0.2;
    if (sc > bs) { bs = sc; best = hi; }
  });
  if (best < 0) best = s.hexes.findIndex((_, i) => robberOk(s, i, pi));
  if (best < 0) best = s.hexes.findIndex((_, i) => i !== s.robber);
  return best;
}
export function botDiscard(s: GameState, pi: number): Cards {
  const p = s.players[pi], need = needs(s, pi).cost, out: Cards = {}, copy = { ...p.res };
  let n = s.discards[pi] ?? 0;
  while (n > 0) {
    let pick = RES.slice().sort((a, b) => (copy[b] - (need[b] ?? 0) * 1.5) - (copy[a] - (need[a] ?? 0) * 1.5))[0];
    if (!copy[pick]) pick = RES.find(r => copy[r] > 0)!;
    copy[pick]--; out[pick] = (out[pick] ?? 0) + 1; n--;
  }
  return out;
}
export function botBankTrade(s: GameState, pi: number) {
  const p = s.players[pi], need = needs(s, pi).cost;
  if (p.level === 1 && rand(s) < 0.6) return null;
  const miss = RES.find(r => (need[r] ?? 0) > p.res[r]);
  if (!miss) return null;
  const give = RES.find(r => r !== miss && p.res[r] - (need[r] ?? 0) >= rate(s, pi, r));
  if (!give) return null;
  return bankTrade(s, pi, give, miss) ? { give, get: miss } : null;
}
/** A 1-for-1 offer a bot could make to a person. */
export function botOffer(s: GameState, pi: number): { give: Res; get: Res } | null {
  const p = s.players[pi], need = needs(s, pi).cost;
  const miss = RES.find(r => (need[r] ?? 0) > p.res[r]);
  let extra: Res | null = null;
  RES.forEach(r => { if (r !== miss && p.res[r] - (need[r] ?? 0) >= 1 && (!extra || p.res[r] > p.res[extra])) extra = r; });
  return miss && extra ? { give: extra, get: miss } : null;
}
/** Would bot `pi` give `giveMap` and take `getMap` from seat `from`? */
export function botAccepts(s: GameState, pi: number, giveMap: Cards, getMap: Cards, from: number): { ok: boolean; why: string } {
  const p = s.players[pi], need = needs(s, pi).cost;
  if (!hasCards(p, giveMap)) return { ok: false, why: 'doesn’t have it' };
  if (vp(s, from) >= s.goal - 2) return { ok: false, why: 'won’t help the leader' };
  let value = 0;
  (Object.keys(getMap) as Res[]).forEach(a => { value += getMap[a]! * ((need[a] ?? 0) > p.res[a] ? 1.6 : 0.8); });
  (Object.keys(giveMap) as Res[]).forEach(b => { value -= giveMap[b]! * ((need[b] ?? 0) >= p.res[b] ? 1.7 : 0.7); });
  if (p.level === 3) value -= 0.2;
  return value > 0 ? { ok: true, why: '' } : { ok: false, why: 'not a good deal for them' };
}
