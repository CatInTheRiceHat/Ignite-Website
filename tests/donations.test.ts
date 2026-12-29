import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DONATION_AMOUNTS, embersFor } from '../src/lib/donations';

it('gives 10 Embers for each dollar and never adds the lower tiers', () => {
  expect(DONATION_AMOUNTS.map(embersFor)).toEqual([50, 100, 250, 500, 1000]);
  expect(embersFor(175)).toBe(1750);
});

it('loads the Givebutter library once', () => {
  expect(readFileSync('index.html', 'utf8').match(/widgets\.givebutter\.com/g)).toHaveLength(1);
});

it('serves /donate as a page instead of a 404', () => {
  const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { routes: { src?: string; dest?: string; status?: number }[] };
  const route = routes.find(({ src }) => src && new RegExp(`^${src}$`).test('/donate'));
  expect(route).toMatchObject({ dest: '/index.html' });
  expect(route?.status).toBeUndefined();
});
