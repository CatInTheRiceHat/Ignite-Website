import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { createSuggestHandler } from '../server/suggest/http';
import { readSuggestion } from '../src/lib/suggestion';

const origin = 'https://ignitefindyourfire.org';
const env = {
  ANTHROPIC_API_KEY: 'test-key-never-real', WEBSITE_BASE_URL: origin, ALLOWED_ORIGINS: origin,
  UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-redis',
  RATE_LIMIT_SALT: 'test-only-salt-with-at-least-32-characters', SES_ACCESS_KEY_ID: 'test-id', SES_SECRET_ACCESS_KEY: 'test-secret',
};
const servers: Server[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });

async function post(body: unknown, { allowed = true, ses = 200, from = origin, settings = env as Record<string, string | undefined> } = {}) {
  const fetcher = vi.fn(async (url: string | URL | Request) => String(url).includes('upstash')
    ? new Response(JSON.stringify({ result: allowed ? [1, 0] : [0, 42] }))
    : new Response('{}', { status: ses })) as unknown as ReturnType<typeof vi.fn> & typeof fetch;
  const handler = createSuggestHandler({ env: settings, fetcher });
  const server = createServer((req, res) => { void handler(req, res); });
  servers.push(server); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const response = await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}`, { method: 'POST', headers: { Origin: from, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { response, fetcher };
}

describe('the Suggest a Course form', () => {
  it('emails the idea to the team as plain text, with its own limit', async () => {
    const { response, fetcher } = await post({ idea: ' Cooking\r\nBcc: x ', details: '<b>Easy</b> dinners' });
    expect(response.status).toBe(200);
    expect(fetcher.mock.calls[0][1].body).toContain('{sol-suggest}');
    const email = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(email.Destination.ToAddresses).toEqual(['contact@ignitefindyourfire.org']);
    expect(email.Content.Simple.Subject.Data).toBe('Course suggestion: Cooking Bcc: x');
    expect(email.Content.Simple.Body.Html).toBeUndefined();
    expect(email.Content.Simple.Body.Text.Data).toContain('<b>Easy</b> dinners');
  });
  it('says so when the email does not go out', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await post({ idea: 'Cooking' }, { ses: 403 })).response.status).toBe(502);
    expect(log).toHaveBeenCalledWith('SES SendEmail failed (403).');
    log.mockRestore();
  });
  it('sends nothing for bad input, other websites, too many ideas or missing settings', async () => {
    const tries = [
      [await post({ idea: ' ' }), 400], [await post({ idea: 'x'.repeat(9000) }), 413], [await post({ idea: 'Cooking' }, { from: 'https://evil.example' }), 403],
      [await post({ idea: 'Cooking' }, { allowed: false }), 429], [await post({ idea: 'Cooking' }, { settings: { ...env, SES_ACCESS_KEY_ID: '' } }), 503],
    ] as const;
    for (const [{ response, fetcher }, status] of tries) {
      expect(response.status).toBe(status);
      expect(fetcher.mock.calls.some(([url]) => String(url).includes('amazonaws'))).toBe(false);
    }
  });
  it('checks lengths', () => {
    expect(readSuggestion({ idea: 'Cooking' })).toEqual({ idea: 'Cooking', details: '' });
    for (const bad of [null, {}, { idea: 5 }, { idea: 'x'.repeat(121) }, { idea: 'ok', details: 'x'.repeat(1001) }]) expect(readSuggestion(bad)).toBeNull();
  });
});
