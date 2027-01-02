import { isPlayer, type Failure, type GameRequest, type Reply } from '../../secondlife/shared/protocol';

// How the game page talks to /api/second-life. Nothing is scored in the browser: the page sends an answer and is told what it earned.

const PLAYER_KEY = 'ignite-second-life-player';

/**
 * Who is playing: a random number this browser made up and keeps. It says nothing about the person, and it is all the server needs
 * to give one player one game a day. A browser that cannot keep it still plays, until the page is closed.
 */
let player = '';
export function playerToken() {
  if (player) return player;
  try {
    const kept = localStorage.getItem(PLAYER_KEY);
    if (isPlayer(kept)) return player = kept;
  } catch { /* Made anew below. */ }
  player = [...crypto.getRandomValues(new Uint8Array(16))].map((part) => part.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(PLAYER_KEY, player); } catch { /* Kept for this visit only. */ }
  return player;
}

export class GameFailure extends Error {
  code: string;
  retryAfter?: number;
  constructor(code: string, retryAfter?: number) {
    super(code);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/** A request without who is asking: that is added here. */
type Without<Each, Key extends PropertyKey> = Each extends unknown ? Omit<Each, Key> : never;
type Ask = Without<GameRequest, 'player'>;

async function once(ask: Ask, seconds: number): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), seconds * 1000);
  try {
    const answer = await fetch('/api/second-life', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...ask, player: playerToken() }), signal: stop.signal,
    });
    const body = await answer.json().catch(() => null) as Reply | Failure | null;
    if (!body) throw new GameFailure('offline');
    if ('error' in body) throw new GameFailure(body.error.code, body.error.retryAfter);
    return body;
  } catch (problem) {
    if (problem instanceof GameFailure) throw problem;
    throw new GameFailure('offline');
  } finally {
    clearTimeout(timer);
  }
}

/** The problems that go away by themselves: the page waits a little and asks again. */
const passing = new Set(['offline', 'in_progress', 'judge_unavailable', 'busy']);
const pause = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));

/**
 * Asks the server, and asks again a few times when the problem is one that passes. Asking twice is safe: a round's first answer is
 * its only answer, and sending it again gives the same score back.
 */
export async function ask(request: Ask, tries = 4): Promise<Reply> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await once(request, request.action === 'answer' ? 35 : 15);
    } catch (problem) {
      if (!(problem instanceof GameFailure) || !passing.has(problem.code) || attempt >= tries) throw problem;
      await pause(Math.min(6, problem.retryAfter ?? attempt * 1.5));
    }
  }
}

/** What to tell the player when the server could not help. */
export function failureWords(problem: unknown) {
  const code = problem instanceof GameFailure ? problem.code : 'offline';
  if (code === 'too_many_games') return 'Too many games were started from this network today. Come back tomorrow for a new one.';
  if (code === 'full') return 'The campfire has scored all the answers it can today. Come back tomorrow.';
  if (code === 'unavailable') return 'Second Life is not open right now. Please come back a little later.';
  if (code === 'busy') return 'The campfire is very busy right now. Try again in a moment.';
  return 'We could not reach the campfire. Check your connection and try again.';
}
