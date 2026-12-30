import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { createSuggestHandler } from '../server/suggest/http';
import { readSuggestion } from '../src/lib/suggestion';

const origin = 'https://ignitefindyourfire.org';
const env = {
  ANTHROPIC_API_KEY: 'test-key-never-real', WEBSITE_BASE_URL: origin, ALLOWED_ORIGINS: origin,
  UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-redis',
  RATE_LIMIT_SALT: 'test-only-salt-with-at-least-32-characters',
};
const servers: Server[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });

async function post(body: unknown, { allowed = true, form = 200, from = origin, settings = env as Record<string, string | undefined> } = {}) {
  const fetcher = vi.fn(async (url: string | URL | Request) => String(url).includes('upstash')
    ? new Response(JSON.stringify({ result: allowed ? [1, 0] : [0, 42] }))
    : new Response('{}', { status: form })) as unknown as ReturnType<typeof vi.fn> & typeof fetch;
  const handler = createSuggestHandler({ env: settings, fetcher });
  const server = createServer((req, res) => { void handler(req, res); });
  servers.push(server); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const response = await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}`, { method: 'POST', headers: { Origin: from, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { response, fetcher };
}

describe('the Suggest a Course form', () => {
  it('adds the idea to the team list as plain text, with its own limit', async () => {
    const { response, fetcher } = await post({ idea: ' =Cooking\r\nat home ', details: 'Easy dinners' });
    expect(response.status).toBe(200);
    expect(fetcher.mock.calls[0][1].body).toContain('{sol-suggest}');
    expect(String(fetcher.mock.calls[1][0])).toMatch(/^https:\/\/docs\.google\.com\/forms\/.+\/formResponse$/);
    expect(Object.fromEntries(fetcher.mock.calls[1][1].body)).toEqual({ 'entry.213804745': ' =Cooking at home', 'entry.619174549': 'Easy dinners' });
  });
  it('says so when Google does not take the answer', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await post({ idea: 'Cooking' }, { form: 302 })).response.status).toBe(502);
    expect(log).toHaveBeenCalledWith('Google Forms did not take the answer (302).');
    log.mockRestore();
  });
  it('sends nothing for bad input, other websites, too many ideas or missing settings', async () => {
    const tries = [
      [await post({ idea: ' ' }), 400], [await post({ idea: 'x'.repeat(9000) }), 413], [await post({ idea: 'Cooking' }, { from: 'https://evil.example' }), 403],
      [await post({ idea: 'Cooking' }, { allowed: false }), 429], [await post({ idea: 'Cooking' }, { settings: { ...env, RATE_LIMIT_SALT: '' } }), 503],
    ] as const;
    for (const [{ response, fetcher }, status] of tries) {
      expect(response.status).toBe(status);
      expect(fetcher.mock.calls.some(([url]) => String(url).includes('google'))).toBe(false);
    }
  });
  it('checks lengths', () => {
    expect(readSuggestion({ idea: 'Cooking' })).toEqual({ idea: 'Cooking', details: '' });
    for (const bad of [null, {}, { idea: 5 }, { idea: 'x'.repeat(121) }, { idea: 'ok', details: 'x'.repeat(1001) }]) expect(readSuggestion(bad)).toBeNull();
  });
});
