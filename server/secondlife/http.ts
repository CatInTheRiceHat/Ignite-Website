import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { dayKey } from '../../src/secondlife/shared/daily.js';
import { MAX_REQUEST_BYTES, parseRequest, type GameRequest, type Reply } from '../../src/secondlife/shared/protocol.js';
import { FREE_ROUNDS } from '../../src/secondlife/shared/ratings.js';
import { readConfig } from '../sol/config.js';
import { BodyTooLarge, readBody } from '../sol/http.js';
import { createGame, GameError, type Game } from './game.js';
import { judgeAnswer, practiceJudge } from './judge.js';
import { guestCookie, newGuest, passSecret, readGuest, readPass } from './pass.js';
import { memoryStore, redisStore, type Store } from './store.js';

type Dependencies = {
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
  /** Tests bring their own. */
  store?: Store;
  now?: () => number;
};

/** What every visitor at one network address may ask in a minute, whatever they ask. A classroom shares one address. */
const REQUESTS_PER_MINUTE = 240;
/** How long after a free round a sign-in in the same browser takes it along. Later it may be someone else at a shared computer. */
const GUEST_MOVES_FOR = 60 * 60 * 1000;
/** Only for a computer with no keys, where nothing is kept anyway. */
const LOCAL_SALT = 'second-life-development-only-not-a-secret';
const isLocalPage = (origin: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

function limit(value: string | undefined, fallback: number) {
  const n = value === undefined || value === '' ? fallback : Number(value);
  return Number.isSafeInteger(n) && n >= 1 && n <= 1_000_000 ? n : fallback;
}

// Development keeps its games in memory for as long as the server runs.
let localStore: Store | null = null;

/**
 * POST /api/second-life is the whole game: where a player's day stands, starting a round, rating an answer, and the day's results.
 * On the website it needs the same keys as Sol and fails closed without them. Answers are never written to a log.
 * A whole game needs the pass the Learning Hub gives to people who are signed in there. Without it only the first round is open, once
 * in a browser (./pass.ts).
 */
export function createSecondLifeHandler(dependencies: Dependencies = {}) {
  return async (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => {
    const env = dependencies.env || process.env;
    const fetcher = dependencies.fetcher || fetch;
    const now = dependencies.now || Date.now;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    const fail = (status: number, code: string, retryAfter?: number) => {
      if (retryAfter) res.setHeader('Retry-After', retryAfter);
      send(status, { error: { code, ...(retryAfter ? { retryAfter } : {}) } });
    };
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return fail(405, 'method_not_allowed');
    }
    const onVercel = env.VERCEL === '1';
    const config = readConfig(env);
    // The practice judge and the memory of one process are for development. The website never falls back to them.
    const secret = passSecret(env);
    if ((!config && onVercel) || !secret) return fail(503, 'unavailable');
    const origin = String(req.headers.origin || '');
    if (!(config?.allowedOrigins.includes(origin) || (!onVercel && isLocalPage(origin)))) return fail(403, 'origin_not_allowed');
    if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) return fail(415, 'invalid_content_type');
    const player = readPass(req.headers.cookie, secret, now());
    const guest = readGuest(req.headers.cookie);
    // A free round of another day is a used one.
    const guestToday = guest && dayKey(guest.began) === dayKey(now()) ? guest : null;
    if (!player && guest && !guestToday) return fail(401, 'sign_in');
    let asked: GameRequest;
    try { asked = parseRequest(await readBody(req, MAX_REQUEST_BYTES)); }
    catch (error) { return error instanceof BodyTooLarge ? fail(413, 'too_large') : fail(400, 'invalid_input'); }
    if (!player && (asked.action === 'results' || ('round' in asked && asked.round >= FREE_ROUNDS))) return fail(401, 'sign_in');
    // As in server/sol/http.ts, Vercel's header is only trusted on Vercel.
    const ip = onVercel ? String(req.headers['x-vercel-forwarded-for'] || '').trim() : req.socket.remoteAddress || '';
    if (!isIP(ip)) return fail(503, 'unavailable');

    const store = dependencies.store ?? (onVercel && config ? redisStore(config.redisUrl, config.redisToken, fetcher) : (localStore ??= memoryStore()));
    // Test copies of the website get their own numbers.
    const prefix = !onVercel ? 'sl-local' : env.VERCEL_ENV === 'production' ? 'sl' : 'sl-preview';
    const salt = config?.salt ?? LOCAL_SALT;
    const model = env.SECOND_LIFE_MODEL?.trim() || 'claude-opus-5-6';
    const game: Game = createGame({
      store, prefix, salt, now,
      judge: config ? (object, answer, ideas) => judgeAnswer({ apiKey: config.apiKey, model }, object, answer, ideas, fetcher) : async (object, answer, ideas) => practiceJudge(object, answer, ideas),
      perMinute: limit(env.SECOND_LIFE_ANSWERS_PER_MINUTE, 120),
      perDay: limit(env.SECOND_LIFE_ANSWERS_PER_DAY, 2500),
      gamesPerAddress: limit(env.SECOND_LIFE_GAMES_PER_ADDRESS, 60),
      practice: !config,
    });
    try {
      const minute = Math.floor(now() / 60000);
      const asker = `${prefix}:asks:${createHmac('sha256', salt).update(`address:${ip}`).digest('hex').slice(0, 32)}:${minute}`;
      const [asks] = await store.run([['INCR', asker], ['EXPIRE', asker, 120]]);
      if (Number(asks) > REQUESTS_PER_MINUTE) return fail(429, 'rate_limited', 60 - Math.floor((now() / 1000) % 60));
      if (!player) {
        const visitor = guestToday ?? newGuest(now());
        const token = `guest:${visitor.token}`;
        const marked = ({ game: view }: Reply): Reply => ({ game: { ...view, guest: true } });
        if (asked.action === 'state') return send(200, marked(await game.state(token)));
        if (asked.action === 'answer') return guestToday ? send(200, marked(await game.answer(token, asked.round, asked.answer))) : fail(401, 'sign_in');
        if (asked.action !== 'start') return fail(401, 'sign_in');
        const begun = marked(await game.start(token, asked.round, ip));
        // Only playing leaves a cookie, looking at the page does not.
        if (!guestToday) res.setHeader('Set-Cookie', guestCookie(visitor, onVercel));
        return send(200, begun);
      }
      if (guestToday && asked.action !== 'answer' && now() - guestToday.began < GUEST_MOVES_FOR) await game.adopt(player, `guest:${guestToday.token}`);
      if (asked.action === 'state') return send(200, await game.state(player));
      if (asked.action === 'start') return send(200, await game.start(player, asked.round, ip));
      if (asked.action === 'answer') return send(200, await game.answer(player, asked.round, asked.answer));
      return send(200, await game.results(player));
    } catch (error) {
      if (error instanceof GameError) return fail(error.status, error.code, error.retryAfter);
      // Deliberately nothing about the request in the log: it may hold what a player typed.
      return fail(503, 'unavailable');
    }
  };
}
