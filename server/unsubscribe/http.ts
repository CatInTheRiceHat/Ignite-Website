import type { IncomingMessage, ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readUnsubscribeLink } from '../../src/lib/unsubscribeLink.js';
import { getContact, readSesConfig, unsubscribeContact } from './ses.js';

type Dependencies = {
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
};

/** True when the link's token is the one saved on the contact, as {"unsub":"…"} in its attributes. */
export function tokenMatches(attributes: string, token: string) {
  let saved: unknown;
  try { saved = (JSON.parse(attributes) as { unsub?: unknown }).unsub; } catch { return false; }
  if (typeof saved !== 'string' || !saved) return false;
  const expected = Buffer.from(saved);
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// POST /api/unsubscribe?e=…&t=… takes one address off the Ignite email list in Amazon SES.
// The page at /unsubscribe sends it when the person presses the button. Opening the link changes
// nothing by itself, so a mail scanner that follows links cannot unsubscribe anyone.
export function createUnsubscribeHandler(dependencies: Dependencies = {}) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const env = dependencies.env || process.env;
    const fetcher = dependencies.fetcher || fetch;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    const invalid = () => send(400, { error: { code: 'invalid_link', message: 'This unsubscribe link did not work.' } });
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return send(405, { error: { code: 'method_not_allowed', message: 'Method not allowed.' } });
    }
    const link = readUnsubscribeLink(new URL(req.url || '/', 'http://localhost').search);
    if (!link) return invalid();
    const config = readSesConfig(env);
    if (!config) return send(503, { error: { code: 'unavailable', message: 'Unsubscribing is not available right now.' } });
    try {
      const contact = await getContact(config, link.email, fetcher);
      // An unknown address and a wrong token get the same answer, so this cannot be used to check who is on the list.
      if (!contact || !tokenMatches(contact.attributes, link.token)) return invalid();
      if (!contact.unsubscribed) await unsubscribeContact(config, link.email, contact, fetcher);
      return send(200, { unsubscribed: true });
    } catch {
      return send(502, { error: { code: 'failed', message: 'Could not unsubscribe. Please try again.' } });
    }
  };
}
