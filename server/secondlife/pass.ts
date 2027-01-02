import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isPlayer } from '../../src/secondlife/shared/protocol.js';

// Who may play. A whole game is for people signed in to the Learning Hub. The Hub's page for the game (moodle/local/ignite/play.php) gives the
// browser a signed cookie and sends it here. The cookie holds a scrambled number for the account, so nothing in it says who it is,
// and one account has one game a day on every device. The secret is the one the Hub and this server already share for Sol.
// Everyone else gets the first round once. A cookie with a random number remembers it, and the round moves into their account's game
// when they sign in.

export const PASS_COOKIE = 'ignite_second_life';
export const GUEST_COOKIE = 'ignite_second_life_guest';
/** How long a browser remembers that its free round is used, in seconds. */
const GUEST_KEEP = 365 * 86400;
/** Only for a computer with no keys, where nobody real plays. */
const PRACTICE_SECRET = 'second-life-practice-only-this-is-not-a-secret';

/** The secret passes are signed with, or null when there is none and nobody can be let in. */
export function passSecret(env: Record<string, string | undefined>) {
  const secret = env.SOL_MENTOR_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;
  return env.VERCEL === '1' ? null : PRACTICE_SECRET;
}

/** The same as \local_ignite\second_life::sign() on the Hub. `until` is in seconds. */
export function signPass(secret: string, player: string, until: number) {
  const key = createHmac('sha256', secret).update('second-life').digest('hex');
  return `${player}.${until}.${createHmac('sha256', key).update(`pass:${player}.${until}`).digest('hex')}`;
}

/** The player a request comes from, or null without a pass that is whole, signed by the Hub and still good. */
export function readPass(cookies: string | undefined, secret: string, now: number): string | null {
  for (const cookie of (cookies ?? '').split(';')) {
    const [name, value = ''] = cookie.trim().split('=');
    if (name !== PASS_COOKIE) continue;
    const [player, until] = value.split('.');
    if (!isPlayer(player) || !/^\d{10}$/.test(until ?? '') || Number(until) * 1000 <= now) continue;
    const expected = Buffer.from(signPass(secret, player, Number(until)));
    const given = Buffer.from(value);
    if (expected.length === given.length && timingSafeEqual(expected, given)) return player;
  }
  return null;
}

/** Someone who has not signed in: their random number, and when their free round began. */
export interface Guest { token: string; began: number }

export const newGuest = (now: number): Guest => ({ token: randomBytes(16).toString('hex'), began: Math.floor(now / 1000) * 1000 });

/** The cookie that remembers a guest. It is not signed: making one up gives no more than deleting it does. */
export const guestCookie = ({ token, began }: Guest, secure: boolean) =>
  `${GUEST_COOKIE}=${began / 1000}.${token}; Path=/api/second-life; Max-Age=${GUEST_KEEP}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

export function readGuest(cookies: string | undefined): Guest | null {
  for (const cookie of (cookies ?? '').split(';')) {
    const [name, value = ''] = cookie.trim().split('=');
    const [began, token] = value.split('.');
    if (name === GUEST_COOKIE && /^\d{10}$/.test(began) && isPlayer(token)) return { token, began: Number(began) * 1000 };
  }
  return null;
}
