import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const isPhone = (page: Page) => page.viewportSize()!.width < 640;
const tiers = [
  ['Ember', '$5', '50 Embers'],
  ['Flare', '$10', '100 Embers'],
  ['Solaris', '$25', '250 Embers'],
  ['Cobalt', '$50', '500 Embers'],
  ['Nova', '$100', '1,000 Embers'],
];
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Make a Donation' });

test('every tier shows its amount and Embers, and its button opens the window on that amount', async ({ page }) => {
  await page.goto('/donate');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keep the FireBurning.');
  for (const [index, [name, amount, embers]] of tiers.entries()) {
    if (isPhone(page)) await page.locator('.sponsors-arrows button').last().click();
    else await page.getByRole('button', { name: `${name} Tier, ${amount}`, exact: true }).click();
    await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', name);
    const card = page.locator('.sponsor-tier-card').nth(index);
    await expect(card).toHaveCSS('opacity', '1');
    await expect(card.locator('.sponsor-tier-range')).toHaveText(amount);
    await expect(card.locator('.donate-embers')).toHaveText(embers);
    const button = card.getByRole('button', { name: `Donate ${amount}, ${name} Tier` });
    await expect(button).toBeInViewport({ ratio: 0.99 });
    // The cards of the other tiers are see-through and can lie in the same place, so only this button may take a press.
    expect(await page.locator('.donate-tier-button').evaluateAll((all) => all.map((one) => getComputedStyle(one).pointerEvents))).toEqual(tiers.map((_, i) => i === index ? 'auto' : 'none'));
    await button.click();
    await expect(dialog(page).getByRole('radio', { name: `${amount} ${name}`, exact: true })).toBeChecked();
    await expect(dialog(page)).toContainText(`${amount} gives ${embers}`);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
  }
});

test('Donate Now works before any scrolling, and the arrow keys leave the page alone while the window is open', async ({ page }) => {
  await page.goto('/donate');
  await page.getByRole('button', { name: 'Donate Now' }).last().click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', 'Ember');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await dialog(page).getByRole('button', { name: 'Close' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.keyboard.press('ArrowUp');
  if (!isPhone(page)) await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', 'Flare');
  else await expect(page.locator('.sponsor-tier-card').first()).toHaveCSS('opacity', '1');
});

test('a custom amount gives 10 Embers a dollar, and donating without Embers says so', async ({ page }) => {
  await page.goto('/donate');
  await page.getByRole('button', { name: 'Donate Now' }).last().click();
  await dialog(page).getByText('Other', { exact: true }).click();
  const amount = dialog(page).getByLabel('Your Amount');
  await expect(amount).toBeFocused();
  await amount.fill('175');
  await expect(dialog(page)).toContainText('$175 gives 1,750 Embers');
  await expect(dialog(page).locator('.donation-pay')).toHaveText('Donate $175');
  await dialog(page).getByText('Donate without Embers').click();
  await expect(dialog(page)).toContainText('$175 without Embers');
  await amount.fill('12.50');
  await expect(dialog(page).getByRole('alert')).toContainText('Enter whole dollars');
  await expect(dialog(page).locator('.donation-pay')).toHaveText('Donate');
});

test('while payments are not connected the window says so and nothing is sent', async ({ page }) => {
  const posts: string[] = [];
  page.on('request', (request) => { if (request.method() === 'POST' && request.url().startsWith('http://127.0.0.1')) posts.push(request.url()); });
  await page.goto('/donate');
  await page.getByRole('button', { name: 'Donate Now' }).last().click();
  await expect(dialog(page)).toContainText('Online donations aren’t open yet');
  await expect(dialog(page).locator('.donation-pay')).toBeDisabled();
  await dialog(page).getByText('$50', { exact: true }).click();
  await page.keyboard.press('Enter');
  expect(posts).toEqual([]);
});

test('the page has no sponsorship offers and both pages link the right way', async ({ page }) => {
  await page.goto('/donate');
  const words = (await page.locator('.sponsors-stage').textContent())!;
  expect(words).not.toMatch(/founding|corporate|advertis|ELC|meeting|partnership/i);
  await page.getByRole('link', { name: 'Representing an organization? Explore sponsorships' }).click();
  await expect(page).toHaveURL(/\/sponsors$/);
  await page.goto('/faq');
  const footer = page.locator('footer').getByRole('link');
  const names = await footer.allTextContents();
  expect(names.indexOf('Donate')).toBe(names.indexOf('Sponsors') - 1);
  const menu = await page.locator('#nav-involved-links a').allTextContents();
  expect(menu.indexOf('Donate')).toBeGreaterThanOrEqual(0);
  expect(menu.indexOf('Sponsors')).toBe(menu.indexOf('Donate') + 1);
});

test('on computers the first words have one size on both pages, end above Ember, and fade when an arrow key is pressed', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1000, 'Phones have their own sizes and arrows');
  const sizes = () => page.locator('.sponsors-intro').evaluate((intro) => [...intro.querySelectorAll('h1, p, .sponsors-meeting-button')].map((words) => getComputedStyle(words).fontSize));
  await page.goto('/sponsors');
  const sponsors = await sizes();
  await page.goto('/donate');
  expect(await sizes()).toEqual(sponsors);

  const button = await page.locator('.sponsors-intro .sponsors-meeting-button').boundingBox();
  const ember = await page.locator('.sponsor-mascot-position').first().boundingBox();
  expect(button!.y + button!.height).toBeLessThanOrEqual(ember!.y);

  await page.keyboard.press('ArrowUp');
  const faded = await page.locator('.sponsors-intro').evaluate((intro) => new Promise<number>((resolve) => {
    let between = 0;
    const look = () => {
      const opacity = Number(getComputedStyle(intro).opacity);
      if (opacity > 0.05 && opacity < 0.95) between += 1;
      if (getComputedStyle(intro).visibility === 'hidden') resolve(between);
      else requestAnimationFrame(look);
    };
    look();
  }));
  expect(faded).toBeGreaterThan(5);
});
