import { expect, test, type Page } from '@playwright/test';

const bar = (page: Page) => page.getByRole('searchbox', { name: 'Search the website' });
const results = (page: Page) => page.locator('[data-search-result]:visible');

test('the magnifying glass opens the bar, and a result leads to its page', async ({ page }) => {
  await page.goto('/about');
  await expect(bar(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Open search' }).click();
  await expect(bar(page)).toBeFocused();
  await bar(page).fill('python');
  await expect(results(page).first()).toContainText('Intro to Computer Science (Python)');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await results(page).first().click();
  await expect(page).toHaveURL(/\/courses\/intro-to-computer-science-python$/);
  await expect(results(page)).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);
});

test('Enter opens the first result, and a question opens at its place on the FAQ page', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open search' }).click();
  await bar(page).fill('nonprofit question ein');
  await expect(results(page).first()).toContainText('Is Ignite a Nonprofit?');
  await bar(page).press('Enter');
  await expect(page).toHaveURL(/\/faq#is-ignite-a-nonprofit$/);
  await expect(page.getByRole('heading', { name: 'Is Ignite a Nonprofit?' })).toBeInViewport();
});

test('the arrow keys move through the results, and Escape closes them', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open search' }).click();
  await bar(page).fill('money');
  await bar(page).press('ArrowDown');
  await expect(results(page).first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(bar(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(results(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open search' })).toBeFocused();
});

test('it says so when nothing fits, and shows a helpline to someone who may be in danger', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open search' }).click();
  await bar(page).fill('zebra');
  await expect(page.getByText('Nothing found. Try another word.').filter({ visible: true })).toBeVisible();
  await bar(page).fill('i want to die');
  await expect(page.getByRole('link', { name: /findahelpline\.com/ })).toBeVisible();
});

test('the phone menu and the search are never open together', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1160, 'Only smaller screens have the menu button.');
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Open search' }).click();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(bar(page)).toHaveCount(0);
});

test('a wide screen has the bar in the menu all the time', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1160, 'Checked once, on the computer size.');
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto('/about');
  await expect(page.getByRole('button', { name: 'Open search' })).toHaveCount(0);
  await bar(page).fill('donate');
  await expect(results(page).first()).toContainText('Donate');
  await page.getByRole('heading', { level: 1 }).click();
  await expect(results(page)).toHaveCount(0);
});
