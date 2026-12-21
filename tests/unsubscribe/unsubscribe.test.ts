import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { createUnsubscribeHandler, tokenMatches } from '../../server/unsubscribe/http';
import { contactPath, readSesConfig, signRequest } from '../../server/unsubscribe/ses';
import { decodeAddress, encodeAddress, readUnsubscribeLink, unsubscribeLink } from '../../src/lib/unsubscribeLink';

const env = { SES_ACCESS_KEY_ID: 'AKIDEXAMPLE', SES_SECRET_ACCESS_KEY: 'test-secret-never-real' };
const EMAIL = 'ava+ignite@example.com';
const TOKEN = '0123456789abcdef0123456789abcdef';
const SAVED = JSON.stringify({ unsub: TOKEN });
const servers: Server[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map(server => new Promise<void>(resolve => server.close(() => resolve())))); });

type SavedContact = { UnsubscribeAll: boolean; AttributesData?: string; TopicPreferences?: unknown[] };

/** A stand-in for Amazon SES holding one contact, or none. */
function ses(contact: SavedContact | null, failOn?: 'GET' | 'PUT') {
  return vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (method === failOn) return new Response('{}', { status: 500 });
    if (method === 'GET') return contact ? Response.json(contact) : new Response('{"message":"not in list"}', { status: 404 });
    return new Response('{}');
  }) as unknown as ReturnType<typeof vi.fn> & typeof fetch;
}

async function start(fetcher: typeof fetch, config: Record<string, string | undefined> = env) {
  const handler = createUnsubscribeHandler({ env: config, fetcher });
  const server = createServer((req, res) => { void handler(req, res); });
  servers.push(server); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}

const query = (email = EMAIL, token = TOKEN) => `?e=${encodeAddress(email)}&t=${token}`;
const press = (url: string, search = query()) => fetch(`${url}/api/unsubscribe${search}`, { method: 'POST' });
const methods = (fetcher: ReturnType<typeof vi.fn>) => fetcher.mock.calls.map(([, init]) => (init as RequestInit | undefined)?.method);

describe('unsubscribe links', () => {
  it('carries the address and token there and back', () => {
    for (const email of [EMAIL, 'o’brien.zoë@example.org', 'a@b.co']) expect(decodeAddress(encodeAddress(email))).toBe(email);
    const link = unsubscribeLink('https://ignitefindyourfire.org/', EMAIL, TOKEN);
    expect(link).toBe(`https://ignitefindyourfire.org/unsubscribe${query()}`);
    expect(link).not.toContain('@');
    expect(readUnsubscribeLink(new URL(link).search)).toEqual({ email: EMAIL, token: TOKEN });
  });

  it('turns down a link that is missing a part or is malformed', () => {
    expect(readUnsubscribeLink('')).toBeNull();
    expect(readUnsubscribeLink(`?e=${encodeAddress(EMAIL)}`)).toBeNull();
    expect(readUnsubscribeLink(`?t=${TOKEN}`)).toBeNull();
    expect(readUnsubscribeLink(query(EMAIL, 'short'))).toBeNull();
    expect(readUnsubscribeLink(query(EMAIL, `${TOKEN}<script>`))).toBeNull();
    expect(readUnsubscribeLink(query('not an address'))).toBeNull();
    expect(readUnsubscribeLink(`?e=${EMAIL}&t=${TOKEN}`)).toBeNull();
    expect(decodeAddress('%%%')).toBeNull();
  });
});

describe('signed Amazon SES requests', () => {
  const now = new Date('2026-12-21T08:00:00.000Z');
  const config = readSesConfig(env)!;

  it('reads the key from the environment, with us-west-1 and the Ignite list as defaults', () => {
    expect(readSesConfig({})).toBeNull();
    expect(readSesConfig({ SES_ACCESS_KEY_ID: 'AKIDEXAMPLE' })).toBeNull();
    expect(config).toEqual({ accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'test-secret-never-real', sessionToken: undefined, region: 'us-west-1', contactList: 'IgniteEducation' });
    expect(readSesConfig({ ...env, SES_REGION: 'us-east-2', SES_CONTACT_LIST: 'Other' })).toMatchObject({ region: 'us-east-2', contactList: 'Other' });
  });

  it('signs a read of one contact', () => {
    const path = contactPath(config, EMAIL);
    expect(path).toBe('/v2/email/contact-lists/IgniteEducation/contacts/ava%2Bignite%40example.com');
    const { url, headers } = signRequest(config, 'GET', path, '', now);
    expect(url).toBe(`https://email.us-west-1.amazonaws.com${path}`);
    expect(headers).toEqual({
      'x-amz-date': '20261221T080000Z',
      Authorization: 'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20261221/us-west-1/ses/aws4_request, SignedHeaders=host;x-amz-date, Signature=af4de777032da81bc780e9125a9147858415f1274dae1476be7eafb4b3e8aa49',
    });
  });

  it('signs the body, its type and a session token when there is one', () => {
    const { headers } = signRequest({ ...config, sessionToken: 'session' }, 'PUT', contactPath(config, EMAIL), '{"UnsubscribeAll":true}', now);
    expect(headers['content-type']).toBe('application/json');
    expect(headers['x-amz-security-token']).toBe('session');
    expect(headers.Authorization).toContain('SignedHeaders=content-type;host;x-amz-date;x-amz-security-token, Signature=dca904d9aeba03f43df08018697920cb8c458ec44270d4fd5edfa4b58fb33eba');
  });
});

describe('POST /api/unsubscribe', () => {
  it('matches the saved token exactly', () => {
    expect(tokenMatches(SAVED, TOKEN)).toBe(true);
    expect(tokenMatches(SAVED, `${TOKEN}0`)).toBe(false);
    expect(tokenMatches(JSON.stringify({ unsub: '' }), '')).toBe(false);
    expect(tokenMatches(JSON.stringify({ unsub: 12 }), '12')).toBe(false);
    expect(tokenMatches('', TOKEN)).toBe(false);
    expect(tokenMatches('null', TOKEN)).toBe(false);
  });

  it('unsubscribes the contact and keeps what was saved on it', async () => {
    const topics = [{ TopicName: 'News', SubscriptionStatus: 'OPT_IN' }];
    const fetcher = ses({ UnsubscribeAll: false, AttributesData: SAVED, TopicPreferences: topics });
    const response = await press(await start(fetcher));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ unsubscribed: true });
    expect(methods(fetcher)).toEqual(['GET', 'PUT']);
    const [url, init] = fetcher.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('https://email.us-west-1.amazonaws.com/v2/email/contact-lists/IgniteEducation/contacts/ava%2Bignite%40example.com');
    expect(JSON.parse(String(init.body))).toEqual({ UnsubscribeAll: true, TopicPreferences: topics, AttributesData: SAVED });
    expect((init.headers as Record<string, string>).Authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
  });

  it('says yes without another change when the contact is already unsubscribed', async () => {
    const fetcher = ses({ UnsubscribeAll: true, AttributesData: SAVED });
    const response = await press(await start(fetcher));
    expect(response.status).toBe(200);
    expect(methods(fetcher)).toEqual(['GET']);
  });

  it('gives an unknown address and a wrong token the same answer, and changes nothing', async () => {
    const unknown = ses(null);
    const wrong = ses({ UnsubscribeAll: false, AttributesData: SAVED });
    const tokenless = ses({ UnsubscribeAll: false });
    const answers = [
      await press(await start(unknown)),
      await press(await start(wrong), query(EMAIL, 'f'.repeat(32))),
      await press(await start(tokenless)),
    ];
    for (const response of answers) {
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { code: 'invalid_link', message: 'This unsubscribe link did not work.' } });
    }
    for (const fetcher of [unknown, wrong, tokenless]) expect(methods(fetcher)).toEqual(['GET']);
  });

  it('turns down a malformed link before asking Amazon SES', async () => {
    const fetcher = ses({ UnsubscribeAll: false, AttributesData: SAVED });
    const url = await start(fetcher);
    expect((await press(url, '')).status).toBe(400);
    expect((await press(url, query(EMAIL, 'short'))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('only acts on POST, so opening a link cannot unsubscribe anyone', async () => {
    const fetcher = ses({ UnsubscribeAll: false, AttributesData: SAVED });
    const response = await fetch(`${await start(fetcher)}/api/unsubscribe${query()}`);
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('accepts the one-click request a mail app sends', async () => {
    const fetcher = ses({ UnsubscribeAll: false, AttributesData: SAVED });
    const response = await fetch(`${await start(fetcher)}/api/unsubscribe${query()}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click',
    });
    expect(response.status).toBe(200);
    expect(methods(fetcher)).toEqual(['GET', 'PUT']);
  });

  it('reports when it has no key, and when Amazon SES fails', async () => {
    const fetcher = ses({ UnsubscribeAll: false, AttributesData: SAVED });
    const missing = await press(await start(fetcher, {}));
    expect(missing.status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await press(await start(ses({ UnsubscribeAll: false, AttributesData: SAVED }, 'GET')))).status).toBe(502);
    expect((await press(await start(ses({ UnsubscribeAll: false, AttributesData: SAVED }, 'PUT')))).status).toBe(502);
  });
});
