import { expect, test } from '@playwright/test';

test('the language list is solid white, inside the screen, and changes the language', async ({ page }) => {
  await page.goto('/faq');
  const button = page.getByRole('button', { name: 'Language', exact: true }).filter({ visible: true });
  await button.click();
  const list = page.locator('[data-language-menu] ul');
  await expect(list).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(list.getByRole('button')).toHaveCount(15);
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
