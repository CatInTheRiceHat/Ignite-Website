import { tierLooks } from '../../components/thermometer/tiers.js';

// Second Life: the five ratings an answer can earn. Their colors are the donation tiers' colors, coolest first.
export const RATINGS = [
  { id: 'kindling', name: 'Kindling', points: 10, color: tierLooks[0].color, mark: '🔴' },
  { id: 'spark', name: 'Spark', points: 25, color: tierLooks[1].color, mark: '🟠' },
  { id: 'flame', name: 'Flame', points: 50, color: tierLooks[2].color, mark: '🟡' },
  { id: 'bonfire', name: 'Bonfire', points: 75, color: tierLooks[3].color, mark: '⚪' },
  { id: 'inferno', name: 'Inferno', points: 100, color: tierLooks[4].color, mark: '🔵' },
] as const;

/** 0 is an answer that earned nothing. 1 to 5 are the ratings, Kindling to Inferno. */
export type Level = 0 | 1 | 2 | 3 | 4 | 5;
export const LEVELS: readonly Level[] = [0, 1, 2, 3, 4, 5];
export const isLevel = (value: unknown): value is Level => LEVELS.includes(value as Level);

export const ROUNDS = 5;
/** How many rounds someone can play before signing in. The rest of the game asks them to. */
export const FREE_ROUNDS = 1;
export const ROUND_SECONDS = 30;
export const MAX_SCORE = ROUNDS * RATINGS[RATINGS.length - 1].points;
/** The longest answer a player can send. */
export const MAX_ANSWER = 140;

export const ratingOf = (level: Level) => (level ? RATINGS[level - 1] : null);
export const pointsFor = (level: Level) => ratingOf(level)?.points ?? 0;
/** The color of a level. An answer that earned nothing is ash grey. */
export const colorOf = (level: Level) => ratingOf(level)?.color ?? '#8d8a99';
export const markOf = (level: Level) => ratingOf(level)?.mark ?? '⚫';
