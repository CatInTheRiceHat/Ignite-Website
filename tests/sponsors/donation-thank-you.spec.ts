import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const reference = '0123456789abcdef'.repeat(2);
const thanks = `/donate/thank-you?utm_source=ignite-website&utm_content=${reference}`;
const title = (page: Page) => page.getByRole('heading', { level: 1 });

/** Stands in for the Learning Hub, so that the tests never ask the real one. Returns the checkouts it was asked about. */
async function hub(page: Page, answer: () => object | null) {
  const asked: (string | null)[] = [];
  await page.route('https://learn.ignitefindyourfire.org/local/ignite/donation.php**', (route) => {
    asked.push(new URL(route.request().url()).searchParams.get('ref'));
    const body = answer();
    return body ? route.fulfill({ json: body, headers: { 'Access-Control-Allow-Origin': '*' } }) : route.abort();
  });
  return asked;
}

test('a confirmed donation with Embers says both, also after a refresh, and the label leaves the address', async ({ page }) => {
  let paid = false;
  const asked = await hub(page, () => paid ? { state: 'confirmed', embers: true } : { state: 'waiting' });
  await page.goto(thanks);
  await expect(title(page)).toHaveText('One Moment…');
  paid = true;
  await expect(title(page)).toHaveText('Donation Successful!');
  await expect(page.getByText('A receipt has been sent to your email address.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Embers Are on Their Way!' })).toBeVisible();
  await expect(page).toHaveURL(/\/donate\/thank-you$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('nav, footer')).toHaveCount(0);
  await page.reload();
  await expect(title(page)).toHaveText('Donation Successful!');
  expect(new Set(asked)).toEqual(new Set([reference]));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Return to Homepage' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a donor who did not ask for Embers reads nothing about them', async ({ page }) => {
  await hub(page, () => ({ state: 'confirmed', embers: false }));
  await page.goto(thanks);
  await expect(title(page)).toHaveText('Donation Successful!');
  await expect(page.locator('.thank-you-content')).not.toContainText('Embers');
});

test('an answer staff still have to read promises nothing for certain', async ({ page }) => {
  await hub(page, () => ({ state: 'confirmed', embers: null }));
  await page.goto(thanks);
  await expect(title(page)).toHaveText('Donation Successful!');
  await expect(page.locator('.thank-you-content')).toContainText('If you asked for Embers');
  await expect(page.getByRole('heading', { name: 'Your Embers Are on Their Way!' })).toHaveCount(0);
});

for (const [name, answer] of [['has not heard of the payment', { state: 'waiting' }], ['cannot be reached', null]] as const) {
  test(`while the Hub ${name} the page never says that a donation went through`, async ({ page }) => {
    await hub(page, () => answer);
    await page.goto(thanks);
    await expect(title(page)).toHaveText('Check Your Email', { timeout: 12_000 });
    await expect(page.locator('.thank-you-content')).not.toContainText('Successful');
  });
}

test('someone who only opens the address is told nothing was paid, and the Hub is not asked', async ({ page }) => {
  const asked = await hub(page, () => ({ state: 'confirmed', embers: true }));
  await page.goto('/donate/thank-you?embers=true&amount=500&utm_content=gift-code');
  await expect(title(page)).toHaveText('Check Your Email');
  expect(asked).toEqual([]);
});

test('nothing on the page needs scrolling, and the button is clear of Ask Sol', async ({ page }) => {
  await hub(page, () => ({ state: 'confirmed', embers: true }));
  await page.goto(thanks);
  await expect(page.getByRole('heading', { name: 'Your Embers Are on Their Way!' })).toBeVisible();
  for (const [width, height] of page.viewportSize()!.width > 640 ? [[1440, 900], [1440, 780], [1280, 620]] : [[390, 664], [320, 568]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    const button = (await page.getByRole('link', { name: 'Return to Homepage' }).boundingBox())!;
    const sol = (await page.getByRole('button', { name: /Ask Sol/ }).boundingBox())!;
    expect(button.y + button.height <= sol.y || button.x + button.width <= sol.x).toBe(true);
  }
});
