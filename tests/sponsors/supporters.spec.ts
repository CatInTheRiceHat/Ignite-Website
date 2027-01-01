import { expect, test } from '@playwright/test';

const HUB = 'https://learn.ignitefindyourfire.org/local/ignite/supporters.php';

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('ignite:intro-seen', 'true')));

test('the Wall of Supporters goes from Nova down to Ember, with names as text and the same space everywhere', async ({ page }) => {
  await page.route(HUB, (route) => route.fulfill({
    json: { tiers: { Ember: ['<b>The Rivera Family</b>', 'Supporter One'], Flare: [], Cobalt: 'nonsense', Nova: ['Supporter Two', 7] } },
    headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/supporters');
  const wall = page.getByRole('region', { name: 'Wall of Supporters' });
  await expect(wall.getByRole('heading', { level: 2 })).toHaveText(['Nova', 'Ember']);
  await expect(wall.getByRole('listitem')).toHaveText(['Supporter Two', '<b>The Rivera Family</b>', 'Supporter One']);
  await expect(wall.getByRole('link')).toHaveCount(0);
  // A tier without names leaves no hole.
  const boxes = await wall.getByRole('heading').evaluateAll((items) => items.map((item) => item.parentElement!.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })));
  expect(boxes).toHaveLength(3);
  const [first, second] = [boxes[1].top - boxes[0].bottom, boxes[2].top - boxes[1].bottom];
  const space = await wall.getByRole('heading', { level: 1 }).evaluate((title) => parseFloat(getComputedStyle(title.parentElement!).paddingBottom));
  expect(second).toBeGreaterThan(0);
  expect(Math.abs(first + space - second)).toBeLessThan(1);
});

test('without names the wall asks for the first donation, and says so when the names cannot be loaded', async ({ page }) => {
  let away = false;
  await page.route(HUB, (route) => away ? route.abort() : route.fulfill({ json: { tiers: { Ember: [], Nova: [] } }, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto('/supporters');
  const wall = page.getByRole('region', { name: 'Wall of Supporters' });
  await expect(wall).toContainText('Your name can be the first one here!');
  await expect(wall.getByRole('link', { name: 'Donate Now' })).toHaveAttribute('href', '/donate');
  // The words and the button are in the middle of the sky.
  const [sky, title, button] = await Promise.all([wall, wall.getByRole('heading', { level: 1 }), wall.getByRole('link', { name: 'Donate Now' })].map((part) => part.boundingBox()));
  expect(Math.abs((title!.y - sky!.y) - (sky!.y + sky!.height - button!.y - button!.height))).toBeLessThan(2);
  away = true;
  await page.reload();
  await expect(wall).toContainText('We can’t show the names right now.');
  await expect(wall).not.toContainText('first one here');
});

test('the wall is under Get Involved, and the menu is on one line and inside the screen, and is no longer on the home page', async ({ page }) => {
  await page.route(HUB, (route) => route.fulfill({ json: { tiers: { Nova: ['Supporter One'] } }, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto('/about');
  const menu = page.getByRole('navigation', { name: 'Main navigation' });
  const link = menu.getByRole('link', { name: 'Supporters', exact: true });
  if (page.viewportSize()!.width < 1160) await menu.getByRole('button', { name: 'Open menu' }).click();
  else for (const width of [1160, 1279, 1280, 1366, 1420, 1512, 1570, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const items = await menu.locator('#navigation-links > ul > li, #navigation-links [data-site-search], #navigation-links > a, a[aria-label="Ignite home"]').evaluateAll((all) => all.map((item) => item.getBoundingClientRect()).map(({ left, right, height }) => ({ left, right, height })).sort((a, b) => a.left - b.left));
    items.forEach((item, index) => {
      expect(item.height, `one line at ${width}`).toBeLessThan(60);
      if (index) expect(item.left, `no overlap at ${width}`).toBeGreaterThanOrEqual(items[index - 1].right);
    });
    expect(items[items.length - 1].right).toBeLessThanOrEqual(width);
  }
  await menu.getByRole('button', { name: 'Get Involved' }).click();
  await link.click();
  await expect(page).toHaveURL(/\/supporters$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Wall of Supporters' })).toBeVisible();
  await expect(page.locator('footer').getByRole('link', { name: 'Supporters', exact: true })).toHaveAttribute('href', '/supporters');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What Should You Learn First?' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Wall of Supporters' })).toHaveCount(0);
});

test('supporters stand in the middle while they fit, and otherwise go by without anybody on the screen twice', async ({ page }) => {
  const many = Array.from({ length: 40 }, (_, index) => `Supporter Number ${index + 1}`);
  await page.route('https://learn.ignitefindyourfire.org/local/ignite/supporters.php', (route) =>
    route.fulfill({ json: { tiers: { Ember: ['Supporter One'], Flare: ['Supporter Two', 'A Supporter With a Much Longer Name', 'Three'], Nova: many } }, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto('/supporters');
  const wall = page.getByRole('region', { name: 'Wall of Supporters' });
  await expect(wall.getByRole('heading', { level: 2 })).toHaveText(['Nova', 'Flare', 'Ember']);
  // A row that goes by is looked at on a hundred moments of its way round.
  const rows = await wall.evaluate((section) => [...section.querySelectorAll('h2 ~ div')].map((row) => {
    const animations = row.getAnimations({ subtree: true });
    const people = [...row.querySelectorAll('li')];
    if (!animations.length) {
      const [left, right] = [people[0].getBoundingClientRect().left, people[people.length - 1].getBoundingClientRect().right];
      return { still: true, wrong: left < 0 || right > row.clientWidth || Math.abs(left + right - row.clientWidth) > 1 ? 1 : 0 };
    }
    animations.forEach((animation) => animation.pause());
    let wrong = animations.length === 2 ? 0 : 1;
    for (let moment = 0; moment < 100; moment++) {
      animations.forEach((animation) => { animation.currentTime = Number(animation.effect!.getComputedTiming().duration) * moment / 100; });
      // One name can leave as it comes in again, so at that moment a pixel at either edge says nothing.
      const names = (edge: number) => people.filter((name) => {
        const { left, right } = name.getBoundingClientRect();
        return right > edge && left < row.clientWidth - edge;
      }).map((name) => name.textContent);
      if (new Set(names(1)).size < names(1).length || !names(-1).length) wrong++;
    }
    return { still: false, wrong };
  }));
  const phone = page.viewportSize()!.width < 768;
  expect(rows).toEqual([{ still: false, wrong: 0 }, { still: !phone, wrong: 0 }, { still: true, wrong: 0 }]);
});
