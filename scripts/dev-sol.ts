import { randomBytes } from 'node:crypto';
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import { createServer as createViteServer } from 'vite';
import { indexPublicSite } from './index-sol-site.js';

await indexPublicSite();
const { createHandler } = await import('../server/sol/http.js');
const { createMentorHandler } = await import('../server/sol/mentor-http.js');
const { createUnsubscribeHandler } = await import('../server/unsubscribe/http.js');
const { createSuggestHandler } = await import('../server/suggest/http.js');
const { createSecondLifeHandler } = await import('../server/secondlife/http.js');
const { PASS_COOKIE, passSecret, signPass } = await import('../server/secondlife/pass.js');

/** Stands in for the Learning Hub's page that lets a signed-in student play Second Life: everyone who comes here is a new made-up student. */
const practiceSignIn = async (_req: IncomingMessage, res: ServerResponse) => {
  const pass = signPass(passSecret(process.env)!, randomBytes(16).toString('hex'), Math.floor(Date.now() / 1000) + 12 * 3600);
  res.writeHead(303, { Location: '/second-life', 'Set-Cookie': `${PASS_COOKIE}=${pass}; Path=/api/second-life; HttpOnly; SameSite=Lax` }).end();
};

const handlers = { '/api/chat': createHandler('chat'), '/api/guides': createHandler('guides'), '/api/status': createHandler('status'), '/api/mentor': createMentorHandler(), '/api/unsubscribe': createUnsubscribeHandler(), '/api/suggest': createSuggestHandler(), '/api/second-life': createSecondLifeHandler(), '/api/second-life/sign-in': practiceSignIn };
const api = createHttpServer((req, res) => {
  const handler = handlers[new URL(req.url || '/', 'http://localhost').pathname as keyof typeof handlers];
  if (!handler) { res.statusCode = 404; res.end(); return; }
  void handler(req, res).catch(() => { if (!res.writableEnded) { res.statusCode = 500; res.end(); } });
});
api.requestTimeout = 55000;
api.listen(0, '127.0.0.1');
await once(api, 'listening');
const apiPort = (api.address() as { port: number }).port;

const vite = await createViteServer({ server: {
  host: '127.0.0.1', port: Number(process.env.SOL_DEV_PORT || 5173), strictPort: true,
  proxy: { '^/api/(chat|guides|status|mentor|unsubscribe|suggest|second-life|second-life/sign-in)(?:\\?|$)': `http://127.0.0.1:${apiPort}` },
} });
await vite.listen();
vite.printUrls();
console.info(`Sol API: http://127.0.0.1:${apiPort} (no transcripts logged)`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => { void vite.close().then(() => { api.close(); process.exit(0); }); });
}