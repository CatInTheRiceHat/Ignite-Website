import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// Phones do not scroll. They show the introduction first, then one tier at a time with the arrows.
const isPhone = (page: Page) => page.viewportSize()!.width < 640;
const stops = [0, 0.25, 0.44, 0.64, 0.96];

const tiers = [
  ['Ember', '$250–$999', 'rgb(245, 164, 155)'],
  ['Flare', '$1,000–$4,999', 'rgb(255, 188, 135)'],
  ['Solaris', '$5,000–$9,999', 'rgb(248, 219, 138)'],
  ['Lumen', '$10,000–$49,999', 'rgb(238, 243, 250)'],
  ['Nova', '$50,000+', 'rgb(157, 191, 242)'],
];

async function expectSettledAt(page: Page, index: number) {
  await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', tiers[index][0]);
  await expect(page.locator('.sponsor-tier-card').nth(index)).toHaveCSS('opacity', '1');
  if (isPhone(page)) return;
  await expect.poll(() => page.evaluate((stop) => {
    const journey = document.querySelector<HTMLElement>('.sponsors-journey')!;
    const stage = document.querySelector<HTMLElement>('.sponsors-stage')!;
    return Math.abs(window.scrollY - (journey.offsetTop + stop * (journey.offsetHeight - stage.clientHeight)));
  }, stops[index])).toBeLessThanOrEqual(1);
}

test('arrow keys move one tier at a time in thermometer order and stop at each end', async ({ page }) => {
  await page.goto('/sponsors');
  await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', 'Ember');
  const settledAt = (index: number) => expectSettledAt(page, index);
  await page.keyboard.press(isPhone(page) ? 'ArrowUp' : 'ArrowDown');
  await settledAt(0);
  for (let i = 1; i < tiers.length; i++) {
    await page.keyboard.press('ArrowUp');
    await settledAt(i);
  }
  if (!isPhone(page)) await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '0');
  await page.keyboard.press('ArrowUp');
  await settledAt(4);
  for (let i = tiers.length - 2; i >= 0; i--) {
    await page.keyboard.press('ArrowDown');
    await settledAt(i);
  }
  await page.keyboard.press('ArrowDown');
  if (isPhone(page)) await expect(page.locator('.sponsors-intro')).toBeVisible();
  else await settledAt(0);
});

test('rapid arrow presses advance to separate tiers and leave text editing alone', async ({ page }) => {
  await page.goto('/sponsors');
  const stage = page.locator('.sponsors-stage');
  const second = isPhone(page) ? 'Flare' : 'Solaris';
  await expect(stage).toHaveAttribute('data-tier', 'Ember');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expectSettledAt(page, isPhone(page) ? 1 : 2);
  const repeatedWasAllowed = await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', repeat: true, cancelable: true })));
  expect(repeatedWasAllowed).toBe(false);
  await expect(stage).toHaveAttribute('data-tier', second);
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.setAttribute('aria-label', 'Keyboard editing check');
    input.style.cssText = 'position:fixed;top:0;left:0;z-index:100';
    document.body.append(input);
    input.focus();
  });
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await expect(stage).toHaveAttribute('data-tier', second);
  await page.getByRole('textbox', { name: 'Keyboard editing check' }).evaluate((input) => input.remove());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Start from the top again instead of where the browser left off.
  await page.evaluate(() => { history.scrollRestoration = 'manual'; });
  await page.reload();
  await expect(stage).toHaveAttribute('data-tier', 'Ember');
  await page.keyboard.press('ArrowUp');
  if (isPhone(page)) await page.keyboard.press('ArrowUp');
  await expect(stage).toHaveAttribute('data-tier', 'Flare');
});

test('the camera climbs through the original PNGs and the five exact tiers', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/sponsors');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForFunction(() => [...document.images].every((image) => image.complete && image.naturalWidth > 0));
  const glass = page.locator('.sponsor-glass');
  const opening = await glass.boundingBox();
  const original = await glass.locator('img').boundingBox();
  expect(original!.width / original!.height).toBeCloseTo(1536 / 2995, 4);
  await expect(glass.locator('svg')).toHaveCount(0);
  expect(opening!.x + opening!.width / 2).toBeCloseTo(page.viewportSize()!.width * (isPhone(page) ? 0.74 : 0.5), 0);
  await expect(page.locator('sol-widget')).toBeHidden();
  let previousMascotWidth = 0;
  for (let i = 0; i < tiers.length; i++) {
    const [name, range, color] = tiers[i];
    await page.getByRole('button', { name: `${name} Tier, ${range}`, exact: true }).click();
    await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', name);
    const tier = page.locator('.sponsor-tier').nth(i);
    const card = tier.locator('.sponsor-tier-card');
    await expect(card).toHaveCSS('opacity', '1');
    // White words cannot be read on the white tier, so its words are dark.
    const ink = isPhone(page) ? 'rgb(0, 0, 0)' : name === 'Lumen' ? 'rgb(53, 43, 41)' : 'rgb(255, 255, 255)';
    await expect(card).toHaveCSS('background-color', isPhone(page) ? 'rgba(255, 255, 255, 0.75)' : color);
    await expect(card).toHaveCSS('color', ink);
    await expect(card.locator('h2')).toHaveCSS('color', ink);
    await expect(card.locator('h2')).toHaveText(`${name} Tier`);
    await expect(card.locator('.sponsor-tier-range')).toHaveText(range);
    await expect(page.locator('.sponsor-character').nth(i).locator('img')).toHaveAttribute('src', `/sponsors/sponsorship/${name}.png?v=20270101-1715`);
    await expect.poll(async () => (await glass.boundingBox())!.x).toBeCloseTo(opening!.x, 0);
    // The original, shorter thermometer shows one tier at a time.
    if (i > 0) await expect(page.locator('.sponsor-tier-card').nth(i - 1)).toHaveCSS('opacity', '0');
    const box = await card.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    if (i < 4) {
      await expect(page.locator('.sponsor-character').nth(i).locator('.sponsor-mascot-position > div')).toHaveCSS('transform', 'none');
      const mascot = await page.locator('.sponsor-character').nth(i).locator('img').boundingBox();
      expect(mascot!.width).toBeGreaterThan(previousMascotWidth);
      if (i === 0 && !isPhone(page)) {
        const { width, height } = page.viewportSize()!;
        const compact = width <= 900 || height <= 600;
        const originalSize = Math.min(width * (compact ? 0.30 : 0.32), height * (compact ? 0.36 : 0.41));
        expect(mascot!.width).toBeCloseTo(originalSize, 0);
      }
      previousMascotWidth = mascot!.width;
      if (isPhone(page)) {
        // The mascot stands between a full-width card and the arrows, clear of the thermometer's stem.
        const arrows = (await page.locator('.sponsors-arrows').boundingBox())!;
        expect(mascot!.y).toBeGreaterThanOrEqual(box!.y + box!.height);
        expect(mascot!.y + mascot!.height * 0.93).toBeLessThanOrEqual(arrows.y);
        expect(mascot!.x + mascot!.width).toBeLessThan(opening!.x + opening!.width * (0.5 - 247 / 3072));
        expect(box!.width).toBeCloseTo(page.viewportSize()!.width * 0.9, 0);
      } else expect(mascot!.x + mascot!.width).toBeLessThan(box!.x);
      if (page.viewportSize()!.width >= 640) {
        await expect(page.locator('.sponsor-character').nth(i).locator('.sponsor-mascot-position > div')).toHaveCSS('transform', 'none');
        const settledMascot = await page.locator('.sponsor-character').nth(i).locator('img').boundingBox();
        // The card mirrors the mascot, and moves in only where it would touch the small thermometer.
        const mirrored = page.viewportSize()!.width - settledMascot!.x - settledMascot!.width;
        const room = (await page.locator('.sponsors-tier-nav').boundingBox())!.x - 28 - box!.width;
        expect(box!.x).toBeCloseTo(Math.min(mirrored, room), 0);
      }
      expect((await card.locator('.sponsor-tier-description').innerText()).split(/\s+/).length).toBeGreaterThan(30);
    }
  }
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
});

test('Nova looms largest with a bottom fade and the finale holds', async ({ page }) => {
  await page.goto('/sponsors');
  await expect(page.locator('.sponsor-mascot').first()).toHaveCSS('opacity', '1');
  const novaBaseSize = await page.locator('.sponsors-stage').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--mascot-size')));
  await page.getByRole('button', { name: 'Nova Tier, $50,000+', exact: true }).click();
  const finalCard = page.locator('.sponsor-tier--nova .sponsor-tier-card');
  await expect(finalCard).toHaveCSS('opacity', '1');
  await expect.poll(async () => (await page.locator('.sponsor-tier--nova img').boundingBox())!.width / novaBaseSize).toBeCloseTo(2, 1);
  await expect(page.locator('.sponsors-nova-atmosphere')).toHaveCSS('opacity', '1');
  expect(await page.locator('.sponsor-tier--nova .sponsor-mascot img').evaluate((el) => getComputedStyle(el).maskImage)).toContain('linear-gradient');
  // Wait for the camera and mascot scale to finish settling before frame checks.
  await page.waitForTimeout(800);
  const nova = await page.locator('.sponsor-tier--nova img').boundingBox();
  const tip = await page.locator('.sponsor-glass').boundingBox();
  const screen = page.viewportSize()!;
  expect(nova!.x + nova!.width / 2).toBeCloseTo(screen.width / 2, 0);
  expect(tip!.x + tip!.width / 2).toBeCloseTo(screen.width * (isPhone(page) ? 0.74 : 0.5), 0);
  const card = await finalCard.boundingBox();
  const impactRegion = page.getByRole('region', { name: 'Nova sponsorship impact' });
  await expect(impactRegion).toContainText('As a Founding Sponsor, you support our free learning mission from the beginning.');
  await expect(impactRegion.getByRole('listitem')).toHaveCount(3);
  const impact = await impactRegion.boundingBox();
  expect(impact!.x).toBeGreaterThanOrEqual(0);
  expect(impact!.y).toBeGreaterThanOrEqual(0);
  expect(impact!.y + impact!.height).toBeLessThanOrEqual(screen.height);
  if (isPhone(page)) {
    expect(card!.y + card!.height).toBeLessThan(impact!.y);
    expect(nova!.y).toBeGreaterThanOrEqual(impact!.y + impact!.height - 1);
  } else expect(card!.y + card!.height).toBeCloseTo(impact!.y + impact!.height, 0); // On computers the tier's box ends level with the dark box.
  expect(card!.x).toBeGreaterThanOrEqual(0);
  expect(card!.y).toBeGreaterThanOrEqual(0);
  expect(card!.y + card!.height).toBeLessThanOrEqual(screen.height);
  expect(card!.x + card!.width).toBeLessThanOrEqual(screen.width);
  expect(nova!.x).toBeGreaterThanOrEqual(0);
  expect(nova!.y).toBeGreaterThanOrEqual(0);
  expect(nova!.x + nova!.width).toBeLessThan(screen.width);
  expect(nova!.y + nova!.height).toBeLessThan(screen.height);
  expect(tip!.y).toBeLessThan(screen.height - 50);
  await expect(finalCard.locator('.sponsor-founding')).toHaveText('Founding Sponsor');
  await expect(finalCard.locator('.sponsor-founding')).toHaveCSS('border-top-color', isPhone(page) ? 'rgb(0, 0, 0)' : 'rgb(252, 248, 255)');
  expect(await page.locator('.sponsors-glass-layer').evaluate((el) => Number(getComputedStyle(el).zIndex))).toBeGreaterThan(await page.locator('.sponsor-character.sponsor-tier--nova').evaluate((el) => Number(getComputedStyle(el).zIndex)));
  const held = await page.locator('.sponsor-glass').boundingBox();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(600);
  expect((await page.locator('.sponsor-glass').boundingBox())!.y).toBeCloseTo(held!.y, 0);
  const partnerships = page.getByRole('link', { name: 'Not interested in sponsoring? Check out our partnership options' });
  await expect(partnerships).toHaveAttribute('href', '/partnerships');
  await expect(partnerships).toHaveCSS('color', 'rgb(255, 255, 255)');
});

test('the black scroll overlay fades once and the journey stays user-controlled', async ({ page }) => {
  test.skip(isPhone(page), 'Phones have arrows instead of scrolling.');
  await page.goto('/sponsors');
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '1');
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.getByRole('button', { name: /play journey|pause journey|replay journey/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss sponsorship navigation instructions' }).click();
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '0');
  await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', 'Ember');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.evaluate(() => { history.scrollRestoration = 'manual'; });
  await page.reload();
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '1');
  await page.mouse.wheel(0, 200);
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '0');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '0');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByRole('button', { name: 'Dismiss sponsorship navigation instructions' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.sponsors-scroll-overlay')).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: 'Nova Tier, $50,000+', exact: true }).click();
  await expect(page.locator('.sponsors-stage')).toHaveAttribute('data-tier', 'Nova');
  await expect(page.locator('.sponsor-tier--nova .sponsor-tier-card')).toHaveCSS('opacity', '1');
});

test('mascots emerge behind the glass and glide aside while the camera stops with the scroll', async ({ page }) => {
  test.skip(isPhone(page), 'Phones have arrows instead of scrolling.');
  await page.goto('/sponsors');
  await expect(page.locator('.sponsor-tier-card').first()).toHaveCSS('opacity', '1');
  const samples = await page.evaluate(async (flare) => {
    const journey = document.querySelector<HTMLElement>('.sponsors-journey')!;
    const stage = document.querySelector<HTMLElement>('.sponsors-stage')!;
    const mascot = document.querySelectorAll<HTMLElement>('.sponsor-mascot')[1];
    const image = mascot.querySelector('img')!;
    const cast = document.querySelector<HTMLElement>('.sponsors-cast')!;
    const glass = document.querySelector<HTMLElement>('.sponsors-glass-layer')!;
    const samples: { center: number; width: number; opacity: number; camera: string; time: number }[] = [];
    window.scrollTo({ top: journey.offsetTop + (journey.offsetHeight - stage.clientHeight) * flare, behavior: 'instant' });
    const started = performance.now();
    await new Promise<void>((resolve) => {
      const sample = () => {
        const rect = image.getBoundingClientRect();
        const time = performance.now() - started;
        samples.push({ center: rect.x + rect.width / 2, width: rect.width, opacity: Number(getComputedStyle(mascot).opacity), camera: getComputedStyle(cast).transform, time });
        if (time < 1200) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return { samples, castLayer: Number(getComputedStyle(cast).zIndex), glassLayer: Number(getComputedStyle(glass).zIndex) };
  }, 0.18);
  const early = samples.samples[0];
  await expect(page.locator('.sponsor-character').nth(1).locator('.sponsor-mascot-position > div')).toHaveCSS('transform', 'none');
  const finalBox = await page.locator('.sponsor-character').nth(1).locator('img').boundingBox();
  const final = { ...samples.samples.at(-1)!, center: finalBox!.x + finalBox!.width / 2, width: finalBox!.width };
  expect(samples.castLayer).toBeLessThan(samples.glassLayer);
  expect(early.center).toBeGreaterThan(final.center + 20);
  expect(early.width).toBeLessThan(final.width);
  expect(samples.samples.find((sample) => sample.time > 100)!.camera).toBe(final.camera);
});

test('no card is under the small thermometer', async ({ page }) => {
  test.skip(isPhone(page), 'Phones have the thermometer in the header.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[820, 1180], [1024, 768], [1150, 800], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/sponsors');
    for (const [i, [name, range]] of tiers.entries()) {
      await page.getByRole('button', { name: `${name} Tier, ${range}`, exact: true }).click();
      const card = page.locator('.sponsor-tier-card').nth(i);
      await expect(card).toHaveCSS('opacity', '1');
      const box = (await card.boundingBox())!;
      for (const part of ['.sponsors-current-temperature', '.sponsors-position-arrow--vertical']) expect((await page.locator(part).boundingBox())!.x, `${name} at ${width}`).toBeGreaterThan(box.x + box.width);
    }
  }
});

test('on phones the arrows show one whole card at a time and the page does not scroll', async ({ page }) => {
  test.skip(!isPhone(page), 'The phone layout is used below 640 pixels.');
  await page.goto('/sponsors');
  const intro = page.locator('.sponsors-intro');
  const arrows = page.locator('.sponsors-arrows');
  const [back, next] = [arrows.getByRole('button').first(), arrows.getByRole('button').last()];
  const { width, height } = page.viewportSize()!;
  await expect(intro).toBeVisible();
  await expect(page.locator('.sponsor-tier-card').first()).toHaveCSS('opacity', '0');
  await expect(back).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByRole('link', { name: /Schedule a meeting/ })).toHaveCSS('border-top-color', 'rgb(0, 0, 0)');
  expect((await intro.boundingBox())!.y + (await intro.boundingBox())!.height).toBeLessThan((await arrows.boundingBox())!.y);
  await expect(next).toHaveText('See the Tiers');
  for (let i = 0; i < tiers.length; i++) {
    await next.click();
    await expectSettledAt(page, i);
    await expect(intro).toBeHidden();
    await expect(page.locator('.sponsor-tier-card').nth(i)).toHaveCSS('transform', 'none');
    for (let other = 0; other < tiers.length; other++) if (other !== i) await expect(page.locator('.sponsor-tier-card').nth(other)).toHaveCSS('opacity', '0');
    for (const box of await page.locator('.sponsor-tier').nth(i).getByRole('region').all()) {
      const place = (await box.boundingBox())!;
      expect(place.x).toBeGreaterThanOrEqual(0);
      expect(place.y).toBeGreaterThan(60);
      expect(place.x + place.width).toBeLessThanOrEqual(width);
      expect(place.y + place.height).toBeLessThan((await arrows.boundingBox())!.y);
      expect(await box.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
    }
    // The ground reaches the bottom of the screen, so no background strip shows under it.
    expect(await page.locator('.sponsors-world').first().evaluate((world) => world.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(height - 1);
  }
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await page.mouse.wheel(0, 600);
  expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollHeight])).toEqual([0, height]);
  for (let i = tiers.length - 2; i >= 0; i--) {
    await back.click();
    await expectSettledAt(page, i);
  }
  await back.click();
  await expect(intro).toBeVisible();
});
