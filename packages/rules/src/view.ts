import { canBuild, canPlay, legalCities, legalRoads, legalTowns, rate, robberOk, total, vp, type FinalSeat, type GameState, type LogLine, type Phase, type Ui } from './engine.js';
import { RES } from './data.js';
import type { LadderId, Rules } from './modes.js';
import type { BotLevel, Build, DevKind, PortType, Res, Terrain } from './types.js';

export interface SeatView {
  name: string; color: string; bot: boolean; level: BotLevel | null;
  /** Points everyone can see (Landmarks stay hidden until the end). */
  vp: number; cards: number; ventures: number; crews: number; road: number;
  roads: number; towns: number; cities: number;
}

/** Your own seat: your cards, your Venture cards and what you can do with them. */
export interface YouView {
  seat: number; res: Record<Res, number>; vp: number;
  dev: { k: DevKind; lm: string | null; fresh: boolean; ok: boolean }[];
  rates: Record<Res, number>; canBuild: Record<Build, boolean>;
  /** Spots to tap right now (towns, cities, roads, tiles for the Blackout). */
  hotV: number[]; hotE: number[]; hotH: number[];
  discard: number;
  canPlay: Record<DevKind, boolean>;
}

export interface GameView {
  rules: Rules; ladder: LadderId | null; goal: number; big: boolean;
  hexes: { type: Terrain; num: number }[]; verts: { owner: number; city: boolean }[]; edges: number[];
  ports: { edge: number; type: PortType }[]; robber: number;
  players: SeatView[]; bank: Record<Res, number>; deck: number;
  longest: number; army: number;
  turn: number; turnNo: number; phase: Phase; builder: number; setupStep: number; freeRoads: number;
  dice: [number, number]; rolled: boolean; devPlayed: boolean; discards: Record<number, number>;
  over: boolean; winner: number; endReason: string; final: FinalSeat[] | null;
  /** Hidden Landmarks, shown once the game is over. */
  landmarks: number[] | null;
  log: LogLine[]; ui: Ui; you: YouView | null;
}

export function viewFor(s: GameState, seat: number | null): GameView {
  const me = seat !== null && seat >= 0 && s.players[seat] ? seat : null;
  const players: SeatView[] = s.players.map((p, i) => ({
    name: p.name, color: p.color, bot: p.bot, level: p.bot ? p.level : null,
    vp: vp(s, i, i === me || s.over), cards: total(p), ventures: p.dev.length, crews: p.crews, road: p.road,
    roads: p.roads, towns: p.towns, cities: p.cities,
  }));
  // A Venture card someone else just bought stays face down; a stolen card's resource only shows to the two players.
  let ui: Ui = s.ui;
  if (ui.card && ui.card.bought && ui.card.pi !== me) ui = { ...ui, card: { ...ui.card, k: 'back', lm: null } };
  let you: YouView | null = null;
  if (me !== null) {
    const p = s.players[me], m = ui.mode, acting = (s.phase === 'special' ? s.builder : s.turn) === me;
    const rates = {} as Record<Res, number>;
    RES.forEach(r => { rates[r] = rate(s, me, r); });
    const cb = {} as Record<Build, boolean>;
    (['road', 'town', 'city', 'venture'] as Build[]).forEach(w => { cb[w] = canBuild(s, me, w); });
    const cp = {} as Record<DevKind, boolean>;
    (['crew', 'grant', 'drop', 'takeover', 'vp'] as DevKind[]).forEach(k => { cp[k] = k !== 'vp' && canPlay(s, me, k); });
    you = {
      seat: me, res: { ...p.res }, vp: vp(s, me, true),
      dev: p.dev.map(c => ({ k: c.k, lm: c.lm, fresh: c.t === s.turnNo, ok: c.k !== 'vp' && canPlay(s, me, c.k) })),
      rates, canBuild: cb, canPlay: cp,
      hotV: !acting ? [] : m === 'town' ? legalTowns(s, me, s.phase === 'setup') : m === 'city' ? legalCities(s, me) : [],
      hotE: !acting ? [] : m === 'road' || m === 'grant' ? legalRoads(s, me) : [],
      hotH: acting && m === 'robber' ? s.hexes.map((_, i) => i).filter(i => robberOk(s, i, me)) : [],
      discard: s.phase === 'discard' ? s.discards[me] ?? 0 : 0,
    };
  }
  return {
    rules: s.rules, ladder: s.ladder, goal: s.goal, big: s.big,
    hexes: s.hexes.map(h => ({ type: h.type, num: h.num })), verts: s.verts.map(v => ({ owner: v.owner, city: v.city })), edges: s.edges.map(e => e.owner),
    ports: s.ports, robber: s.robber,
    players, bank: { ...s.bank }, deck: s.deck.length, longest: s.longest, army: s.army,
    turn: s.turn, turnNo: s.turnNo, phase: s.phase, builder: s.builder, setupStep: s.setupStep, freeRoads: s.freeRoads,
    dice: s.dice, rolled: s.rolled, devPlayed: s.devPlayed, discards: { ...s.discards },
    over: s.over, winner: s.winner, endReason: s.endReason, final: s.final,
    landmarks: s.over ? s.players.map(p => p.vpCards) : null,
    log: s.log.slice(-40), ui, you,
  };
}
