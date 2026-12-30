import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DONATION_AMOUNTS, donationUrl, embersFor, newDonationReference, parseDonation, recallDonation } from '../src/lib/donations';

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

it('tells Givebutter the amount and a label for this one checkout that says nothing about the donor', () => {
  const reference = newDonationReference();
  expect(reference).toMatch(/^[0-9a-f]{32}$/);
  expect(newDonationReference()).not.toBe(reference);
  expect(donationUrl(1250, reference)).toBe(`https://givebutter.com/support-ignite-education?amount=1250&utm_source=ignite-website&utm_content=${reference}`);
});

it('finds the checkout in the address Givebutter sends donors back to, and takes nothing else for one', () => {
  const reference = newDonationReference();
  expect(recallDonation(`?utm_source=ignite-website&utm_content=${reference}`)).toBe(reference);
  expect(recallDonation('')).toBeNull();
  expect(recallDonation('?utm_content=gift-code')).toBeNull();
  expect(recallDonation(`?utm_content=${reference}<script>`)).toBeNull();
});

it('loads the Givebutter library once', () => {
  expect(readFileSync('index.html', 'utf8').match(/widgets\.givebutter\.com/g)).toHaveLength(1);
});

it.each(['/donate', '/donate/thank-you', '/supporters', '/confirmation', '/thank-you'])('serves %s as a page instead of a 404', (path) => {
  const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { routes: { src?: string; dest?: string; status?: number }[] };
  const route = routes.find(({ src }) => src && new RegExp(`^${src}$`).test(path));
  expect(route).toMatchObject({ dest: '/index.html' });
  expect(route?.status).toBeUndefined();
});