// Fixed game data: resources, building costs, Venture cards, number tokens and player colours.
import type { Build, Cards, DevKind, Res, Terrain } from './types.js';

export const RES: Res[] = ['timber', 'concrete', 'power', 'food', 'steel'];
export const RNAME: Record<Res, string> = { timber: 'Timber', concrete: 'Concrete', power: 'Power', food: 'Food', steel: 'Steel' };
export const TERR: Record<Terrain, string> = { timber: 'Timberland', concrete: 'Quarry', power: 'Solar Farm', food: 'Farmland', steel: 'Iron Range', desert: 'Badlands' };
export const RCOLOR: Record<Res, string> = { timber: '#3fae5a', concrete: '#b8b2a7', power: '#ffd23f', food: '#f28c38', steel: '#8fb0d4' };

export const COST: Record<Build, Cards> = {
  road: { timber: 1, concrete: 1 },
  town: { timber: 1, concrete: 1, power: 1, food: 1 },
  city: { steel: 3, food: 2 },
  venture: { steel: 1, power: 1, food: 1 },
};

export const DEV: Record<DevKind, { name: string; text: string }> = {
  crew: { name: 'Grid Crew', text: 'Move the Blackout and take 1 random card from a player beside it. Counts toward Top Crew.' },
  grant: { name: 'Highway Grant', text: 'Build 2 roads for free.' },
  drop: { name: 'Supply Drop', text: 'Take any 2 resources from the bank.' },
  takeover: { name: 'Hostile Takeover', text: 'Name a resource. Every player gives you all of theirs.' },
  vp: { name: 'Landmark', text: '1 victory point. Stays hidden until it wins you the game.' },
};
export const LANDMARKS = ['Stadium', 'Tech Campus', 'City Hall', 'Museum', 'Transit Hub'];

/** Dots under each number token: how many of the 36 dice results roll it. */
export const PIPS: Record<number, number> = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
/** Number tokens laid along the spiral for 3-4 players (the rulebook's lettered order). */
export const TOKENS = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
/** The 28 tokens of the 5-6 player island (shuffled, with no 6 or 8 side by side). */
export const TOKENS56 = [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12];
/** Starter island for 3-4 players: terrain along the spiral, a fixed beginner-friendly layout. */
export const STARTER: Terrain[] = ['steel', 'food', 'timber', 'concrete', 'power', 'timber', 'food', 'steel', 'power', 'timber', 'concrete', 'food', 'power', 'steel', 'food', 'timber', 'power', 'concrete', 'desert'];

export const COLORS = ['#22c7f0', '#ff4f9a', '#9ee03a', '#ffb21f', '#a77bff', '#f2f2f2'];

/** Pieces each player starts with. */
export const PIECES = { roads: 15, towns: 5, cities: 4 };
