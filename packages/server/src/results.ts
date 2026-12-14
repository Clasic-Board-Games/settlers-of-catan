import { vp, type GameState, type LadderId, type Rules } from '@frontier/rules';

/** One finished match, as sent to the launcher. Schema documented in docs/launcher-sync.md. */
export interface MatchResult {
  schema: 1;
  matchId: string;
  game: string;
  ranked: boolean;
  ladder: LadderId | null;
  tableName: string;
  rules: Rules;
  startedAt: string;
  endedAt: string;
  endReason: string;
  /** Rounds played (each player's turn once). */
  rounds: number;
  seed: number;
  seats: SeatResult[];
}

export interface SeatResult {
  seat: number;
  /** Launcher player id, or null for a bot seat. */
  playerId: string | null;
  displayName: string;
  bot: boolean;
  botLevel: number | null;
  /** 1 = winner; ties on points share a place. */
  place: number;
  /** Final victory points (Landmarks included): the launcher's shared score field. */
  finalCash: number;
  /** Always 0: New Frontier has no turn timer. */
  timedOutTurns: number;
  /** The player left or dropped and a bot finished the game for them. */
  leftEarly: boolean;
  /** Extra per-seat stats. The launcher stores every numeric key; its manifest decides which it shows. */
  stats: {
    won: number; points: number; towns: number; cities: number; roads: number; longestRoad: number; longestHighway: number; topCrew: number;
    crews: number; landmarks: number; ventures: number; produced: number; trades: number; stolen: number;
  };
}

export interface SeatMeta { bot: boolean; left: boolean }

export function buildResult(opts: { matchId: string; game: string; tableName: string; state: GameState; seats: SeatMeta[] }): MatchResult {
  const { state: s } = opts;
  if (!s.over || !s.final) throw new Error('Game is not over');
  return {
    schema: 1,
    matchId: opts.matchId,
    game: opts.game,
    ranked: s.ladder !== null,
    ladder: s.ladder,
    tableName: opts.tableName,
    rules: s.rules,
    startedAt: new Date(s.startedAt).toISOString(),
    endedAt: new Date(s.endedAt ?? Date.now()).toISOString(),
    endReason: s.endReason,
    rounds: Math.max(1, Math.ceil(s.turnNo / s.players.length)),
    seed: s.seed,
    seats: s.final.map(f => {
      const p = s.players[f.seat], m = opts.seats[f.seat], bot = m ? m.bot : p.bot;
      const mine = s.verts.filter(v => v.owner === f.seat);
      return {
        seat: f.seat, playerId: bot ? null : p.id, displayName: p.name, bot, botLevel: bot ? p.level : null,
        place: f.place, finalCash: vp(s, f.seat, true), timedOutTurns: 0, leftEarly: m?.left ?? false,
        stats: {
          won: f.place === 1 ? 1 : 0, points: vp(s, f.seat, true), towns: mine.filter(v => !v.city).length, cities: mine.filter(v => v.city).length,
          roads: s.edges.filter(e => e.owner === f.seat).length, longestRoad: p.road, longestHighway: s.longest === f.seat ? 1 : 0, topCrew: s.army === f.seat ? 1 : 0,
          crews: p.crews, landmarks: p.vpCards, ventures: p.stats.ventures, produced: p.stats.produced, trades: p.stats.trades, stolen: p.stats.stolen,
        },
      };
    }).sort((a, b) => a.seat - b.seat),
  };
}
