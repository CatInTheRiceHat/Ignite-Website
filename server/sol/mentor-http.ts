import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { BodyTooLarge, readBody } from './http.js';
import { askMentor, MENTOR_LIMITS, parseMentorInput, readMentorConfig } from './mentor.js';

type ApiRequest = IncomingMessage & { body?: unknown };
type Dependencies = { env?: Record<string, string | undefined>; fetcher?: typeof fetch; now?: () => number };

/** How far the plugin's clock may differ from this server's, in seconds. An older signed request is refused. */
export const MAX_CLOCK_SKEW = 300;

export function signMentorPayload(secret: string, time: number, payload: string) {
  return createHmac('sha256', secret).update(time + '.' + payload).digest('hex');
}

/**
 * Server-to-server only: the Moodle plugin signs each request with the shared secret. The signed payload travels as a
 * string, so the signature still matches after a host has parsed and rebuilt the JSON body.
 */
export function createMentorHandler(dependencies: Dependencies = {}) {
  return async (req: ApiRequest, res: ServerResponse) => {
    const env = dependencies.env || process.env;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    const config = readMentorConfig(env);
    // The plugin's readiness check: says only whether the mentor is set up, never why not.
    if (req.method === 'GET') return send(200, { available: !!config });
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return send(405, { error: { code: 'method_not_allowed', message: 'Method not allowed.' } });
    }
    if (!config) return send(503, { error: { code: 'unavailable', message: 'The mentor is not set up.' } });
    if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) {
      return send(415, { error: { code: 'invalid_content_type', message: 'Send application/json.' } });
    }
    let envelope: Record<string, unknown>;
    try {
      const body = await readBody(req, MENTOR_LIMITS.payloadBytes);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid request.');
      envelope = body as Record<string, unknown>;
    } catch (error) {
      return send(error instanceof BodyTooLarge ? 413 : 400, { error: { code: 'invalid_input', message: 'Invalid request.' } });
    }
    const { t, payload, sig } = envelope;
    const now = Math.floor((dependencies.now ? dependencies.now() : Date.now()) / 1000);
    if (typeof t !== 'number' || !Number.isSafeInteger(t) || typeof payload !== 'string' || typeof sig !== 'string' ||
        Math.abs(now - t) > MAX_CLOCK_SKEW) {
      return send(401, { error: { code: 'unauthorized', message: 'Not authorized.' } });
    }
    const expected = Buffer.from(signMentorPayload(config.secret, t, payload));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      return send(401, { error: { code: 'unauthorized', message: 'Not authorized.' } });
    }
    let input;
    try { input = parseMentorInput(JSON.parse(payload)); }
    catch { return send(400, { error: { code: 'invalid_input', message: 'Invalid request.' } }); }
    try {
      return send(200, await askMentor(config, input, dependencies.fetcher || fetch));
    } catch {
      // Deliberately do not log the lesson, the student's words, keys, or provider error payloads.
      return send(502, { error: { code: 'reply_failed', message: 'Sol could not get a reply.' } });
    }
  };
}
