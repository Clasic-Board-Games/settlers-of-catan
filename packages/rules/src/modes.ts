import type { BotLevel } from './types.js';

export type GoalId = 10 | 8 | 12;
export type IslandId = 'random' | 'starter';
export type LadderId = 'classic' | 'big';

/** Everything the host can set for a table. */
export interface Rules {
  /** Victory points that win. Ranked is always 10. */
  goal: GoalId;
  island: IslandId;
  /** Casual house rule: the Blackout can't be sent to a tile touching a player with 2 points or fewer. */
  friendly: boolean;
}

export interface TableSettings extends Rules { name: string; players: number; ranked: boolean }

export const GOALS: Record<GoalId, { label: string; blurb: string; minutes: string }> = {
  10: { label: '10 points', blurb: 'The official game: the first to 10 points on their own turn wins.', minutes: '60–90' },
  8: { label: '8 points', blurb: 'A quick game to 8 points. Casual.', minutes: '40–60' },
  12: { label: '12 points', blurb: 'A long game to 12 points. Casual.', minutes: '90–120' },
};
export const GOAL_IDS = [10, 8, 12] as const;

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
export const BOT_LEVELS: Record<BotLevel, string> = { 1: 'Rookie', 2: 'Builder', 3: 'Tycoon' };
export const BOT_BLURB: Record<BotLevel, string> = {
  1: 'Rookie: builds what it can, rarely trades. Good for young players.',
  2: 'Builder: plans its next town or city and trades with the bank and harbors.',
  3: 'Tycoon: trades hard, buys Venture cards and goes after Longest Highway and Top Crew.',
};

export const LADDERS: Record<LadderId, { label: string; desc: string; players: number }> = {
  classic: { label: 'Frontier ladder', desc: 'The official game to 10 points for three or four players.', players: 4 },
  big: { label: 'Big Island ladder', desc: 'The 30-tile island for five or six players, with a special build after every turn.', players: 6 },
};

export function sanitizeRules(input: any): Rules {
  const g = Number(input?.goal);
  return {
    goal: (GOAL_IDS as readonly number[]).includes(g) ? (g as GoalId) : 10,
    island: input?.island === 'starter' ? 'starter' : 'random',
    friendly: input?.friendly === true,
  };
}

export function sanitizeTable(input: any): TableSettings {
  const p = Math.round(Number(input?.players));
  const players = p >= MIN_PLAYERS && p <= MAX_PLAYERS ? p : 4;
  const name = String(input?.name ?? 'My frontier table').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'My frontier table';
  let rules = sanitizeRules(input);
  const ranked = input?.ranked !== false;
  // Ranked tables always play the official rules.
  if (ranked) rules = { goal: 10, island: 'random', friendly: false };
  return { ...rules, name, players, ranked };
}

/** Only the official 10-point game is ranked: one ladder for 3-4 players, one for the big island. */
export function ladderFor(r: Rules, players: number): LadderId | null {
  if (r.goal !== 10 || r.friendly || r.island !== 'random') return null;
  return players > 4 ? 'big' : 'classic';
}

/** Plain-language summary of the rules, shown before joining a table. */
export function rulesSummary(r: Rules, players = 4): string[] {
  const big = players > 4;
  return [
    `Goal: ${GOALS[r.goal].blurb}`,
    big ? 'Big island: 30 tiles, 11 harbors, and a special build for everyone else after each turn.' : 'The 19-tile island with 9 harbors.',
    'Place two towns and two roads to start. Your second town pays one of each tile around it.',
    'Roll each turn: every tile with that number pays the towns (1) and cities (2) around it.',
    'A 7 brings the Blackout: anyone holding more than 7 cards discards half, then the roller cuts a tile and takes a card.',
    'Trade with the bank at 4:1, at harbors 3:1 or 2:1, or with other players on your turn.',
    'Longest Highway (5+ roads) and Top Crew (3+ Grid Crews) are worth 2 points each.',
    r.friendly ? 'House rule: the Blackout can’t hit a player with 2 points or fewer.' : 'No turn timer.',
  ];
}
