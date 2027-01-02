import type { Failure, GameRequest, Reply } from '../../secondlife/shared/protocol';

// How the game page talks to /api/second-life. Nothing is scored in the browser: the page sends an answer and is told what it earned.
// Who is playing is in a cookie from the Learning Hub, which the browser sends along and this page cannot read.

export class GameFailure extends Error {
  code: string;
  retryAfter?: number;
  constructor(code: string, retryAfter?: number) {
    super(code);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

async function once(ask: GameRequest, seconds: number): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), seconds * 1000);
  try {
    const answer = await fetch('/api/second-life', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ask), signal: stop.signal,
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
export async function ask(request: GameRequest, tries = 4): Promise<Reply> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await once(request, request.action === 'answer' ? 35 : 15);
    } catch (problem) {
      if (!(problem instanceof GameFailure) || !passing.has(problem.code) || attempt >= tries) throw problem;
      await pause(Math.min(6, problem.retryAfter ?? attempt * 1.5));
    }
  }
}

/** Nobody is signed in to the Learning Hub in this browser, or not any more. */
export const needsSignIn = (problem: unknown) => problem instanceof GameFailure && problem.code === 'sign_in';

const SIGNED_IN_KEY = 'ignite-second-life-signed-in';
/** As long as the Hub's pass lasts (moodle/local/ignite/classes/second_life.php). */
const PASS_LASTS = 12 * 3600 * 1000;

/** Remembers in this browser whether the game found the player signed in, for the pages that only link to it: they cannot see the pass. */
export function noteSignedIn(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(SIGNED_IN_KEY, String(Date.now()));
    else localStorage.removeItem(SIGNED_IN_KEY);
  } catch { /* Then those pages speak to a visitor. */ }
}

/** Whether the player was signed in when the game was last open here. Only for what a page says, never for what it allows. */
export function wasSignedIn() {
  try { return Date.now() - Number(localStorage.getItem(SIGNED_IN_KEY)) < PASS_LASTS; } catch { return false; }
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
