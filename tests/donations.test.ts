import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { DONATION_AMOUNTS, embersFor, parseDonation, requestCheckout } from '../src/lib/donations';

it('gives 10 Embers for each dollar and never adds the lower tiers', () => {
  expect(DONATION_AMOUNTS.map(embersFor)).toEqual([50, 100, 250, 500, 1000]);
  expect(embersFor(175)).toBe(1750);
});

it.each([['5', 5], ['$ 175', 175], ['1,250', 1250], ['40.00', 40], [' 999999 ', 999999]])('reads the typed amount %s', (text, dollars) => {
  expect(parseDonation(text)).toBe(dollars);
});

it.each(['', '0', '-5', '12.50', '1e3', '1,25', '1000000', 'ten', '٣'])('refuses the typed amount %s', (text) => {
  expect(parseDonation(text)).toBeNull();
});

it('sends the amount and the gift choice, and only follows a secure checkout address', async () => {
  const reply = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  const fetcher = reply({ url: 'https://pay.example.com/session' });
  await expect(requestCheckout(25, false, '/api/donate', fetcher)).resolves.toBe('https://pay.example.com/session');
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual({ dollars: 25, giftCode: false });
  await expect(requestCheckout(25, true, '/api/donate', reply({ url: 'javascript:alert(1)' }))).rejects.toThrow();
  await expect(requestCheckout(25, true, '/api/donate', reply({}))).rejects.toThrow();
  await expect(requestCheckout(25, true, '/api/donate', reply({ url: 'https://pay.example.com' }, 503))).rejects.toThrow();
});

it('serves /donate as a page instead of a 404', () => {
  const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { routes: { src?: string; dest?: string; status?: number }[] };
  const route = routes.find(({ src }) => src && new RegExp(`^${src}$`).test('/donate'));
  expect(route).toMatchObject({ dest: '/index.html' });
  expect(route?.status).toBeUndefined();
});
