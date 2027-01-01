import { expect, test, type Page } from '@playwright/test';

const bar = (page: Page) => page.getByRole('searchbox', { name: 'Search the website' });
const results = (page: Page) => page.locator('[data-search-result]:visible');
const icon = (page: Page) => page.getByRole('button', { name: 'Open search' });
const openBar = async (page: Page) => {
  await icon(page).click();
  await expect(bar(page)).toBeFocused();
};

test('the magnifying glass opens the bar, and a result leads to its page', async ({ page }) => {
  await page.goto('/about');
  await expect(bar(page)).toHaveCount(0);
  await openBar(page);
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
  await openBar(page);
  await bar(page).fill('nonprofit question ein');
  await expect(results(page).first()).toContainText('Is Ignite a Nonprofit?');
  await bar(page).press('Enter');
  await expect(page).toHaveURL(/\/faq#is-ignite-a-nonprofit$/);
  await expect(page.getByRole('heading', { name: 'Is Ignite a Nonprofit?' })).toBeInViewport();
});

test('the arrow keys move through the results, and Escape closes them', async ({ page }) => {
  await page.goto('/about');
  await openBar(page);
  await bar(page).fill('money');
  await bar(page).press('ArrowDown');
  await expect(results(page).first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(bar(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(results(page)).toHaveCount(0);
  await expect(icon(page)).toBeFocused();
});

test('it says so when nothing fits, and shows a helpline to someone who may be in danger', async ({ page }) => {
  await page.goto('/about');
  await openBar(page);
  await bar(page).fill('zebra');
  await expect(page.getByText('Nothing found. Try another word.').filter({ visible: true })).toBeVisible();
  await bar(page).fill('i want to die');
  await expect(page.getByRole('link', { name: /findahelpline\.com/ })).toBeVisible();
});

test('the phone menu and the search are never open together', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1160, 'Only smaller screens have the menu button.');
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await openBar(page);
  await page.getByRole('button', { name: 'Close search' }).click();
  await expect(bar(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
});

test('the search opens under the menu, which stays as it is, and a click beside the bar closes it', async ({ page }) => {
  const size = page.viewportSize()!;
  for (const { width, height } of size.width < 1160 ? [size] : [{ width: 1160, height: 720 }, size, { width: 1920, height: 1000 }]) {
    await page.setViewportSize({ width, height });
    await page.goto('/about');
    const logo = page.getByRole('link', { name: 'Ignite home' });
    const before = await logo.boundingBox();
    const bottom = await page.locator('nav').first().evaluate((nav) => nav.getBoundingClientRect().bottom);
    await openBar(page);
    expect(await logo.boundingBox()).toEqual(before);
    const box = (await bar(page).boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - width / 2), `in the middle at ${width}`).toBeLessThan(9);
    expect(box.y - bottom, `just under the menu at ${width}`).toBeGreaterThan(8);
    expect(box.y - bottom, `just under the menu at ${width}`).toBeLessThan(40);
    // Everything in the menu can still be pressed.
    await logo.click({ trial: true });
    // Nothing lies over the page beside the bar, and it still scrolls.
    expect(await page.evaluate((y) => !document.elementFromPoint(4, y)?.closest('nav'), box.y + box.height / 2)).toBe(true);
    await page.mouse.wheel(0, 200);
    if (size.width >= 1160) await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await page.mouse.click(4, box.y + box.height / 2);
    await expect(bar(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/about$/);
  }
});

test('the menu still works while the search is open, and closes it', async ({ page }) => {
  await page.goto('/about');
  await openBar(page);
  await page.getByRole('button', { name: 'Close search' }).click();
  await expect(bar(page)).toHaveCount(0);
  await openBar(page);
  await page.getByRole('link', { name: 'Ignite home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(bar(page)).toHaveCount(0);
});

test('the search reads other languages, on a translated page and on the English one', async ({ page }) => {
  const find = async (words: string, path: string) => {
    await openBar(page);
    await bar(page).fill(words);
    await expect(results(page).and(page.locator(`[href$="${path}"]`))).toBeVisible();
    await page.keyboard.press('Escape');
  };
  await page.goto('/about');
  await find('dinero', '/donate');
  await page.context().addCookies([{ name: 'ignite_lang', value: 'ja', url: page.url() }]);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await page.locator('[data-site-search] button:visible').click();
  const input = page.locator('[data-search-layer] input');
  await input.fill('お金');
  await expect(results(page).first()).toHaveAttribute('href', '/courses/intro-to-economics-and-financial-literacy');
  await input.fill('死にたい');
  await expect(page.locator('[data-search-panel] a[href="https://findahelpline.com"]')).toBeVisible();
});
