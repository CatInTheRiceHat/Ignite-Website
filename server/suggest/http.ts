import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { readSuggestion, type Suggestion } from '../../src/lib/suggestion.js';
import { readConfig } from '../sol/config.js';
import { BodyTooLarge, readBody } from '../sol/http.js';
import { reserveRequest } from '../sol/rate-limit.js';

type Dependencies = {
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
};

// The team's private list: a Google Form that takes answers from anyone but only shows them to its editors.
// Each answer lands in the Google Sheet linked to it. The numbers are the form's two questions.
const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdsUTrYimUvgHGhvBA8hFKA_37d6WvyaG0s6RQQDG-Pk043WQ/formResponse';
const FIELDS = { idea: 'entry.213804745', details: 'entry.619174549' } as const;
const MAX_BYTES = 8000;

/** A sheet runs text that starts like a formula, so such text gets a space in front. */
const plain = (text: string) => (/^[=+@-]/.test(text) ? ` ${text}` : text);

async function saveSuggestion({ idea, details }: Suggestion, fetcher: typeof fetch) {
  const response = await fetcher(FORM_URL, {
    method: 'POST', body: new URLSearchParams({ [FIELDS.idea]: plain(idea), [FIELDS.details]: plain(details) }),
    // Google sends a closed form, or one that asks for a sign-in, to another page.
    redirect: 'manual', signal: AbortSignal.timeout(10000),
  });
  if (response.status !== 200) throw new Error(`Google Forms did not take the answer (${response.status}).`);
}

// POST /api/suggest adds one course suggestion to the team's list. Nothing about the visitor is asked for, sent or kept.
export function createSuggestHandler(dependencies: Dependencies = {}) {
  return async (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => {
    const env = dependencies.env || process.env;
    const fetcher = dependencies.fetcher || fetch;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    const fail = (status: number, code: string) => send(status, { error: { code } });
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return fail(405, 'method_not_allowed');
    }
    const limits = readConfig(env);
    if (!limits) return fail(503, 'unavailable');
    if (!limits.allowedOrigins.includes(String(req.headers.origin))) return fail(403, 'origin_not_allowed');
    if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) return fail(415, 'invalid_content_type');
    let suggestion;
    try { suggestion = readSuggestion(await readBody(req, MAX_BYTES)); }
    catch (error) { return error instanceof BodyTooLarge ? fail(413, 'too_large') : fail(400, 'invalid_input'); }
    if (!suggestion) return fail(400, 'invalid_input');
    // As in server/sol/http.ts, Vercel's header is only trusted on Vercel.
    const ip = env.VERCEL === '1' ? String(req.headers['x-vercel-forwarded-for'] || '').trim() : req.socket.remoteAddress || '';
    if (!isIP(ip)) return fail(503, 'unavailable');
    try {
      // Its own small counters, so the form can neither fill the list nor use up Ask Sol.
      const limit = await reserveRequest({ ...limits, namespace: `${limits.namespace}-suggest`, perMinute: 3, globalPerMinute: 20, dailyCap: 200 }, ip, fetcher);
      if (!limit.allowed) {
        res.setHeader('Retry-After', limit.retryAfter);
        return fail(429, 'rate_limited');
      }
    } catch { return fail(503, 'unavailable'); }
    try {
      await saveSuggestion(suggestion, fetcher);
      return send(200, { sent: true });
    } catch (error) {
      // What the visitor typed is never logged.
      console.error(error instanceof Error ? error.message : 'Google Forms did not answer.');
      return fail(502, 'failed');
    }
  };
}
