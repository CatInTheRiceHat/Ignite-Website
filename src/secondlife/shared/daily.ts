import { OBJECTS, type EverydayObject } from './objects.js';
import { ROUNDS } from './ratings.js';

// Which day it is in the game, and what that day holds. A day starts at midnight in Los Angeles, for everyone.
const ZONE = 'America/Los_Angeles';
/** Second Life #001. */
export const FIRST_DAY = '2027-01-01';
const HOUR = 3600_000;

const clock = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
function pacific(at: number) {
  const parts = Object.fromEntries(clock.formatToParts(at).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second) };
}

/** The day in Los Angeles, as 2027-01-31. */
export const dayKey = (at: number = Date.now()) => pacific(at).day;
export const isDayKey = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const daysSinceEpoch = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/** The moment the next day starts: the coming midnight in Los Angeles. */
export function nextDayAt(at: number = Date.now()) {
  const now = pacific(at);
  let next = at - ((now.hour * 60 + now.minute) * 60 + now.second) * 1000 - (at % 1000) + 24 * HOUR;
  // Two nights a year the clocks move, and a day is 23 or 25 hours long.
  const { hour } = pacific(next);
  if (hour === 23) next += HOUR; else if (hour === 1) next -= HOUR;
  return next;
}

/** Which Second Life this day is: 1 on the first day. */
export const gameNumber = (day: string) => daysSinceEpoch(day) - daysSinceEpoch(FIRST_DAY) + 1;

/** A small random number maker that gives the same numbers for the same word, on every computer. */
export function seeded(word: string) {
  let seed = 1779033703 ^ word.length;
  for (let i = 0; i < word.length; i++) { seed = Math.imul(seed ^ word.charCodeAt(i), 3432918353); seed = (seed << 13) | (seed >>> 19); }
  return () => {
    seed = Math.imul(seed ^ (seed >>> 16), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    seed ^= seed >>> 16;
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<Item>(items: readonly Item[], random: () => number) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

/**
 * The five objects of a day, the same for everyone and in the same order. Every object comes up once before any comes up
 * again: the whole list is shuffled, used up five a day, then shuffled anew.
 */
export function objectsFor(day: string): EverydayObject[] {
  const perRound = Math.floor(OBJECTS.length / ROUNDS);
  const index = Math.max(0, gameNumber(day) - 1);
  const round = Math.floor(index / perRound);
  const order = shuffled(OBJECTS, seeded(`second-life objects ${round}`));
  const start = (index % perRound) * ROUNDS;
  return order.slice(start, start + ROUNDS);
}

/** The order of Sol's five throws in one game: every throw once. It does not depend on the score. */
export const throwOrder = (day: string, player: string) => shuffled([0, 1, 2, 3, 4], seeded(`second-life throws ${day} ${player}`));
