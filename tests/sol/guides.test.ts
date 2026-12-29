import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { createHandler } from '../../server/sol/http';
import { parseGuideInput } from '../../server/sol/guides';

const origin = 'https://ignitefindyourfire.org';
const env = {
  ANTHROPIC_API_KEY: 'test-key-never-real', WEBSITE_BASE_URL: origin, ALLOWED_ORIGINS: origin,
  UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-redis',
  RATE_LIMIT_SALT: 'test-only-salt-with-at-least-32-characters',
};
const servers: Server[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });

async function post(reply: unknown, body: unknown) {
  const fetcher = vi.fn(async (url: string | URL | Request) => new Response(JSON.stringify(String(url).includes('upstash') ? { result: [1, 0] } : {
    id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', stop_sequence: null,
    content: [{ type: 'text', text: JSON.stringify(reply) }], usage: { input_tokens: 1, output_tokens: 1 },
  }), { headers: { 'Content-Type': 'application/json' } })) as unknown as ReturnType<typeof vi.fn> & typeof fetch;
  const handler = createHandler('guides', { env, fetcher });
  const server = createServer((req, res) => { void handler(req, res); });
  servers.push(server); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const response = await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { response, fetcher };
}

describe('the guide search', () => {
  it('returns only guides from our list, three at most, with its own limit', async () => {
    const { response, fetcher } = await post({ message: 'That sounds hard.', guides: ['conflict', 'conflict', 'https://evil.example', 'listen', 'club', 'mentor'], urgent: false }, { message: 'he aired me' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: 'That sounds hard.', guides: ['conflict', 'listen', 'club'], urgent: false });
    expect(fetcher.mock.calls[0][1].body).toContain('{sol-guides}');
    expect(JSON.parse(fetcher.mock.calls[1][1].body).messages[0].content).toBe('{"studentText":"he aired me"}');
  });
  it('turns away a broken reply', async () => expect((await post({ guides: [] }, { message: 'hi' })).response.status).toBe(502));
  it('turns away empty and long questions', async () => {
    expect((await post({}, { message: ' ' })).response.status).toBe(400);
    expect(() => parseGuideInput({ message: 'x'.repeat(201) })).toThrow();
  });
});
