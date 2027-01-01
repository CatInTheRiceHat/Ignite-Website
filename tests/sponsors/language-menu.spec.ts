import { expect, test } from '@playwright/test';

test('the language list is solid white, inside the screen, and changes the language', async ({ page }) => {
  await page.goto('/faq');
  const button = page.getByRole('button', { name: 'Language', exact: true }).filter({ visible: true });
  await button.click();
  const list = page.locator('[data-language-menu] ul');
  await expect(list).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(list.getByRole('button')).toHaveCount(31);
  const box = (await list.boundingBox())!;
  const screen = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(screen.width);
  expect(box.y + box.height).toBeLessThanOrEqual(screen.height);

  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(button).toBeFocused();

  await button.click();
  await list.getByRole('button', { name: 'Español' }).click();
  await expect(list).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('[data-language-menu] button').filter({ visible: true })).toHaveText('ES');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('the language list closes when something else is pressed', async ({ page }) => {
  await page.goto('/faq');
  const button = page.getByRole('button', { name: 'Language', exact: true }).filter({ visible: true });
  const list = page.locator('[data-language-menu] ul');
  await button.click();
  await expect(list).toBeVisible();
  await page.getByRole('button', { name: 'Open search' }).click();
  await expect(list).toHaveCount(0);
  await button.click();
  await expect(list).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);
});

// The Python lessons mark their code boxes with the attribute that also marks the place of the language menu.
const lesson = '<pre class="ignite-code-block" data-ignite-language="python"><code>print("Hello")</code></pre><pre data-ignite-language="text">Step 1</pre>';
const pages = {
  'a page with a place for the menu': `<body><div data-ignite-language="true"></div>${lesson}</body>`,
  'a Learning Hub page': `<body id="page-mod-page-view"><nav class="navbar"><div id="usernavigation">Account</div></nav>${lesson}</body>`,
};
for (const [name, body] of Object.entries(pages)) {
  test(`${name} keeps its code boxes, and the menu works`, async ({ page }) => {
    await page.route('**/lesson', (route) => route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="en"><head><script defer src="/translate/translate.js"></script></head>${body}</html>`,
    }));
    await page.goto('/lesson');
    const menu = page.locator('select');
    await expect(menu).toHaveCount(1);
    const code = page.locator('pre');
    await expect(code).toHaveText(['print("Hello")', 'Step 1']);

    await menu.selectOption('es');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    // The script looks for new places whenever the page changes.
    await page.evaluate(() => document.body.append(document.createElement('p')));
    await expect(menu).toHaveCount(1);
    await expect(code).toHaveText(['print("Hello")', 'Step 1']);
    await expect(page.locator('pre.ignite-language')).toHaveCount(0);
  });
}
