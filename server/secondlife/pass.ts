import { createHmac, timingSafeEqual } from 'node:crypto';
import { isPlayer } from '../../src/secondlife/shared/protocol.js';

// Who may play. Only people signed in to the Learning Hub can. The Hub's page for the game (moodle/local/ignite/play.php) gives the
// browser a signed cookie and sends it here. The cookie holds a scrambled number for the account, so nothing in it says who it is,
// and one account has one game a day on every device. The secret is the one the Hub and this server already share for Sol.

export const PASS_COOKIE = 'ignite_second_life';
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
