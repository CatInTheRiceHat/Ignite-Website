import { MAX_SCORE, markOf, type Level } from './ratings.js';

// The numbers behind the results screen. Everything here works from real finished games. Nothing is made up when there are too few.

/** How many players finished with each total, as total → players. */
export type Histogram = Record<number, number>;

/** The fewest finished games before a day's curve and comparison are shown. */
export const MIN_PLAYERS = 10;
/** The fewest answers to one object before the share of similar ideas is shown. */
export const MIN_ANSWERS = 10;

const entries = (histogram: Histogram) => Object.entries(histogram).map(([score, players]) => [Number(score), players] as const).filter(([score, players]) => Number.isFinite(score) && players > 0);
export const playersIn = (histogram: Histogram) => entries(histogram).reduce((sum, [, players]) => sum + players, 0);

/**
 * The share of the other finished players this score beat, as a whole percent. A tie is not a win. `histogram` already counts the
 * player. Null while too few have finished.
 */
export function percentBeaten(histogram: Histogram, score: number) {
  const others = playersIn(histogram) - 1;
  if (others + 1 < MIN_PLAYERS) return null;
  const lower = entries(histogram).reduce((sum, [other, players]) => sum + (other < score ? players : 0), 0);
  return Math.floor((lower / others) * 100);
}

/** How many points the curve has from 0 to the highest score, ends included. */
export const CURVE_POINTS = 101;

/**
 * The day's scores as a smooth curve: how common each total is next to the most common one, from 0 to 1. It is a sum of soft bumps,
 * one for each finished game, so a lopsided day stays lopsided and two peaks stay two peaks.
 */
export function scoreCurve(histogram: Histogram) {
  const scores = entries(histogram);
  const players = playersIn(histogram);
  const curve = new Array<number>(CURVE_POINTS).fill(0);
  if (!players) return curve;
  const mean = scores.reduce((sum, [score, count]) => sum + score * count, 0) / players;
  const spread = Math.sqrt(scores.reduce((sum, [score, count]) => sum + (score - mean) ** 2 * count, 0) / players);
  // Narrow bumps when there are many players, wide ones when there are few. Totals come in steps of 5 and more, so never narrower
  // than 16, and never so wide that two groups of players melt into one.
  const wide = Math.min(40, Math.max(16, 0.9 * spread * players ** -0.2));
  for (let i = 0; i < CURVE_POINTS; i++) {
    const x = (i / (CURVE_POINTS - 1)) * MAX_SCORE;
    for (const [score, count] of scores) {
      // Scores cannot go below 0 or above the top, so what would spill over an end is folded back in.
      for (const at of [score, -score, 2 * MAX_SCORE - score]) curve[i] += count * Math.exp(-0.5 * ((x - at) / wide) ** 2);
    }
  }
  const top = Math.max(...curve);
  return curve.map((value) => value / top);
}

/** How high the curve is at one score. */
export function curveAt(curve: number[], score: number) {
  const at = (Math.min(MAX_SCORE, Math.max(0, score)) / MAX_SCORE) * (curve.length - 1);
  const low = Math.floor(at);
  return curve[low] + ((curve[Math.min(curve.length - 1, low + 1)] - curve[low]) * (at - low));
}

/**
 * The highest rating an idea can still get once real answers show how common it is. `same` players gave it out of `all` who answered
 * the object. With few answers the numbers say nothing, so nothing is capped.
 */
export function rarityCap(same: number, all: number): Level {
  if (all < 20 || same < 3) return 5;
  const share = same / all;
  return share >= 0.3 ? 1 : share >= 0.18 ? 2 : share >= 0.1 ? 3 : share >= 0.05 ? 4 : 5;
}

/** The share of the other players who had the same idea, as a whole percent. Null while too few have answered. */
export const similarShare = (same: number, all: number) => (all < MIN_ANSWERS || same < 1 ? null : Math.round(((same - 1) / (all - 1)) * 100));

/** The words a player can copy to show their day. They give nothing away about the objects or the answers. */
export function shareText({ number, total, levels, beaten }: { number: number; total: number; levels: Level[]; beaten: number | null }) {
  return [
    `Second Life #${String(number).padStart(3, '0')}`,
    `${total}/${MAX_SCORE}`,
    levels.map(markOf).join(' '),
    ...(beaten === null ? [] : [`Higher than ${beaten}% of players`]),
    'ignitefindyourfire.org',
  ].join('\n');
}
