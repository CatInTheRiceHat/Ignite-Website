import { isLevel, MAX_ANSWER, ROUNDS, type Level } from './ratings.js';
import type { Histogram } from './score.js';

// What the game page and /api/second-life say to each other.

/** One scored round. */
export interface RoundResult {
  /** The id of the object. */
  object: string;
  answer: string;
  level: Level;
  points: number;
  /** A short note to the player about the score. */
  reason: string;
}

/** A player's game today. */
export interface GameView {
  /** The day in Los Angeles, as 2027-01-31. */
  day: string;
  /** Which Second Life this is. */
  number: number;
  /** The ids of today's five objects, in order. */
  objects: string[];
  /** Which of Sol's five throws comes after each round. */
  order: number[];
  rounds: RoundResult[];
  /** The round that is being played, and how many milliseconds are left on its clock. */
  current: { round: number; leftMs: number } | null;
  total: number;
  done: boolean;
  /** Milliseconds until the next day starts. */
  nextInMs: number;
  /** True for someone who has not signed in: only the first FREE_ROUNDS rounds are open to them. */
  guest?: true;
  /** True when this computer scores with its practice judge, which only exists in development. */
  practice?: true;
}

/** What is known about one round from everyone's answers. */
export interface RoundStats {
  /** The percent of the other players who had a similar idea. Null while too few have answered. */
  similar: number | null;
  /** Other players' ideas for the same object, in the judge's own short words. */
  ideas: string[];
}

/** The day so far, for someone who has finished. */
export interface ResultsView {
  /** How many games were finished today. */
  players: number;
  /** What the curve is drawn from: the day's finished games, filled up with a typical day while few have finished. */
  histogram: Histogram;
  /** True while a typical day is still part of `histogram` and `beaten`. */
  typical: boolean;
  /** The percent of the other games in `histogram` this player beat. Null when there is nobody to compare with. */
  beaten: number | null;
  rounds: RoundStats[];
}

export interface Reply { game: GameView; results?: ResultsView }
export type Failure = { error: { code: string; retryAfter?: number } };

export type GameRequest =
  | { action: 'state' | 'results' }
  | { action: 'start'; round: number }
  | { action: 'answer'; round: number; answer: string };

export const MAX_REQUEST_BYTES = 2000;
/** A player's number. It comes from the pass of the Learning Hub or a guest's cookie, never from the page (server/secondlife/pass.ts). */
export const isPlayer = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);

/** An answer as it is kept: one line, no invisible characters, not longer than allowed. */
export function cleanAnswer(text: string) {
  // eslint-disable-next-line no-control-regex
  return [...text.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, MAX_ANSWER).join('').trim();
}

/** Two answers with the same key are the same answer: capitals, accents and punctuation do not count. */
export const answerKey = (answer: string) => cleanAnswer(answer).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Reads what a page sent. Throws when it is not a request. */
export function parseRequest(body: unknown): GameRequest {
  const sent = body as Record<string, unknown> | null;
  if (!sent || typeof sent !== 'object') throw new Error('Invalid request.');
  const { action } = sent;
  if (action === 'state' || action === 'results') return { action };
  const round = sent.round;
  if (typeof round !== 'number' || !Number.isInteger(round) || round < 0 || round >= ROUNDS) throw new Error('Invalid request.');
  if (action === 'start') return { action, round };
  if (action === 'answer' && typeof sent.answer === 'string' && sent.answer.length <= MAX_ANSWER * 4) return { action, round, answer: cleanAnswer(sent.answer) };
  throw new Error('Invalid request.');
}

/** Checks that a saved or received round is whole. */
export const isRound = (value: unknown): value is RoundResult => {
  const round = value as RoundResult | null;
  return !!round && typeof round.object === 'string' && typeof round.answer === 'string' && isLevel(round.level) && typeof round.points === 'number' && typeof round.reason === 'string';
};
