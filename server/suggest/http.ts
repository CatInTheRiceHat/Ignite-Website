import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { readSuggestion, type Suggestion } from '../../src/lib/suggestion.js';
import { readConfig } from '../sol/config.js';
import { BodyTooLarge, readBody } from '../sol/http.js';
import { reserveRequest } from '../sol/rate-limit.js';
import { readSesConfig, signRequest, type SesConfig } from '../unsubscribe/ses.js';

type Dependencies = {
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
};

const INBOX = 'contact@ignitefindyourfire.org';
const MAX_BYTES = 8000;

/** Plain text, so nothing a visitor types can become a link button, a picture or code in the email. */
async function emailSuggestion(config: SesConfig, { idea, details }: Suggestion, fetcher: typeof fetch) {
  const utf8 = (Data: string) => ({ Data, Charset: 'UTF-8' });
  const body = JSON.stringify({
    FromEmailAddress: 'Ignite Website <mail@ignitefindyourfire.org>',
    Destination: { ToAddresses: [INBOX] },
    Content: { Simple: {
      Subject: utf8(`Course suggestion: ${idea}`),
      Body: { Text: utf8(`Someone used the Suggest a Course form on the website.\n\nCourse or topic:\n${idea}\n\nWhat they want to learn:\n${details || '(left blank)'}\n\nThe form does not ask who they are, so there is nobody to reply to.`) },
    } },
  });
  const { url, headers } = signRequest(config, 'POST', '/v2/email/outbound-emails', body);
  const response = await fetcher(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(8000) });
  // The status says what went wrong, such as 403 when the key may not send. What the visitor typed is never logged.
  if (!response.ok) throw new Error(`SES SendEmail failed (${response.status}).`);
}

// POST /api/suggest emails one course suggestion to the team. Nothing about the visitor is asked for, sent or kept.
export function createSuggestHandler(dependencies: Dependencies = {}) {
  return async (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => {
    const env = dependencies.env || process.env;
    const fetcher = dependencies.fetcher || fetch;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    const fail = (status: number, code: string, detail?: string) => send(status, { error: { code, detail } });
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return fail(405, 'method_not_allowed');
    }
    const limits = readConfig(env);
    const ses = readSesConfig(env);
    if (!limits || !ses) return fail(503, 'unavailable');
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
      // Its own small counters, so the form can neither fill the inbox nor use up Ask Sol.
      const limit = await reserveRequest({ ...limits, namespace: `${limits.namespace}-suggest`, perMinute: 3, globalPerMinute: 20, dailyCap: 200 }, ip, fetcher);
      if (!limit.allowed) {
        res.setHeader('Retry-After', limit.retryAfter);
        return fail(429, 'rate_limited');
      }
    } catch { return fail(503, 'unavailable'); }
    try {
      await emailSuggestion(ses, suggestion, fetcher);
      return send(200, { sent: true });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'SES SendEmail failed.';
      console.error(reason);
      return fail(502, 'failed', reason);
    }
  };
}
