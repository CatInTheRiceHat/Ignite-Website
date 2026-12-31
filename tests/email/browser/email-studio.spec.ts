import { expect, test, type Page } from '@playwright/test';

const REMINDER = '/admin/emails/application-reminder-1';
const email = (page: Page) => page.frameLocator('.es-preview iframe');

async function openEditor(page: Page, path = REMINDER) {
  await page.goto(path);
  await expect(email(page).locator('[data-type="heading"]').first()).toBeVisible();
}

test('the library lists the starter templates and filters them', async ({ page }) => {
  await page.goto('/admin/emails');
  await expect(page.locator('.es-card')).toHaveCount(15);
  await expect(page.locator('sol-widget')).toBeHidden();
  // A category with no templates in it has no chip.
  await expect(page.getByRole('button', { name: /^Progress/ })).toHaveCount(0);
  await page.getByPlaceholder('Search templates').fill('reminder');
  await expect(page.locator('.es-card h3')).toHaveText(['Incomplete application: first reminder', 'Incomplete application: final reminder']);
  await page.getByPlaceholder('Search templates').fill('');
  await page.getByRole('button', { name: /^Onboarding/ }).click();
  await page.getByLabel('Audience').selectOption('parent');
  await expect(page.locator('.es-card h3')).toHaveText(['Parent onboarding']);
});

test('a card’s menu duplicates, renames, marks ready for review and deletes', async ({ page }) => {
  await page.goto('/admin/emails');
  const menu = (name: string) => page.locator('.es-card', { hasText: name }).locator('.es-menu button').first();
  await menu('Holiday launch announcement').click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(page.locator('.es-card')).toHaveCount(16);
  await menu('Holiday launch announcement copy').click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await page.locator('#es-rename').fill('New year note');
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  // The menu of a card in the first row opens over the row below and must still take the click.
  await menu('New year note').click();
  await page.getByRole('menuitem', { name: 'Mark ready for review' }).click();
  await expect(page).toHaveURL(/\/admin\/emails$/);
  await expect(page.locator('.es-card', { hasText: 'New year note' }).locator('.es-status')).toHaveText('Ready for review');
  await menu('New year note').click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('.es-card')).toHaveCount(15);
});

test('edits show in the preview as you type and survive a save and reload', async ({ page }) => {
  await openEditor(page);
  await email(page).locator('[data-type="heading"]').first().click();
  await page.locator('.es-inspector textarea').first().fill('Nearly there, {{first_name|friend}}!');
  await expect(email(page).locator('[data-type="heading"]').first()).toHaveText('Nearly there, Elaine!');
  await expect(page.locator('.es-savestate')).toHaveText('Unsaved changes');

  await page.getByRole('button', { name: 'Add block' }).click();
  await page.locator('.es-palette__grid button', { hasText: 'Divider' }).click();
  await expect(page.locator('.es-row')).toHaveCount(10);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.es-row')).toHaveCount(9);
  await page.getByRole('button', { name: 'Redo' }).click();

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.es-savestate')).toHaveText('Saved just now');
  await page.reload();
  await expect(email(page).locator('[data-type="heading"]').first()).toHaveText('Nearly there, Elaine!');
  await expect(page.locator('.es-row')).toHaveCount(10);
});

test('the preview can be used while its pictures are still on their way', async ({ page }) => {
  // Hold back every picture, as a slow connection would. The preview must not wait for them.
  const held: (() => Promise<void>)[] = [];
  await page.route(/\/email\/.*\.(png|jpe?g|gif)$/, (route) => { held.push(() => route.continue()); });
  await page.goto(REMINDER, { waitUntil: 'domcontentloaded' });
  await expect(email(page).locator('[data-type="heading"]').first()).toBeVisible();
  await expect.poll(() => held.length).toBeGreaterThan(0);
  const frame = page.locator('.es-preview iframe');
  expect(await frame.evaluate((node: HTMLIFrameElement) => node.contentDocument!.readyState)).toBe('interactive');
  // A click chooses the block, and typing shows in the preview.
  await email(page).locator('[data-type="heading"]').first().click();
  await expect(page.locator('.es-preview__selected')).toBeVisible();
  await page.locator('.es-inspector textarea').first().fill('Typed before the pictures arrived');
  await expect(email(page).locator('[data-type="heading"]').first()).toHaveText('Typed before the pictures arrived');
  // A link in the email does not take the preview anywhere.
  await email(page).locator('[data-type="button"] a').first().click();
  await expect(email(page).locator('[data-type="heading"]').first()).toHaveText('Typed before the pictures arrived');
  await Promise.all(held.map((release) => release()));
  await expect.poll(() => frame.evaluate((node: HTMLIFrameElement) => node.contentDocument!.readyState)).toBe('complete');
  await expect(email(page).locator('[data-type="heading"]').first()).toHaveText('Typed before the pictures arrived');
});

test('the preview switches audience, placeholders, phone width and dark mode', async ({ page }) => {
  await openEditor(page, '/admin/emails/course-completion');
  const heading = email(page).locator('[data-type="heading"]').first();
  await expect(heading).toHaveText('Congratulations, Elaine!');
  await page.getByRole('button', { name: 'Parent', exact: true }).click();
  await expect(heading).toHaveText('Congratulations to Elaine!');
  await expect(page.locator('.es-inbox__subject')).toHaveText('Elaine completed Productivity, Time Management & Organization!');
  await page.getByLabel('Sample recipient').selectOption('blank-parent');
  await expect(heading).toHaveText('Congratulations to your student!');
  await page.getByRole('button', { name: 'Placeholders' }).click();
  await expect(heading).toContainText('{{student_name}}');

  await page.getByRole('button', { name: 'Mobile' }).click();
  await expect.poll(() => page.locator('.es-preview iframe').evaluate((frame) => (frame as HTMLIFrameElement).clientWidth)).toBe(375);
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await expect.poll(() => email(page).locator('body').evaluate((body) => getComputedStyle(body).backgroundColor)).not.toBe('rgb(255, 248, 240)');
  // The email never scrolls sideways inside a phone-width preview.
  expect(await email(page).locator('html').evaluate((root) => root.scrollWidth <= root.clientWidth)).toBe(true);
});

test('a picture can be replaced from Ignite’s artwork or with an upload', async ({ page }) => {
  await openEditor(page);
  await page.locator('.es-row', { hasText: 'Banner artwork' }).locator('.es-row__main').click();
  await page.getByRole('button', { name: 'Replace' }).click();
  await page.getByRole('tab', { name: 'Scenes' }).click();
  await page.locator('.es-asset__pick', { hasText: 'Lanterns' }).click();
  const banner = email(page).locator('[data-type="banner"] img');
  await expect(banner).toHaveAttribute('src', /\/email\/scenes\/lanterns\.jpg$/);
  await expect(banner).toHaveAttribute('alt', /lantern/);

  await page.locator('.es-inspector input[type="file"]').setInputFiles('public/email/sol/trophy.png');
  await expect(banner).toHaveAttribute('src', /^data:image\/png/);
  await expect.poll(() => banner.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('the export is email-safe HTML with no scripts or editor markup, and nothing is sent', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => { if (/amazonaws|sendgrid|mailgun|\/api\/(send|email)/i.test(request.url())) requests.push(request.url()); });
  await openEditor(page);
  await page.getByRole('button', { name: 'Export' }).click();
  const code = page.locator('.es-code');
  const html = await code.inputValue();
  expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
  expect(html).not.toMatch(/<script|data-block|contenteditable|es-preview/i);
  expect(html).toContain('role="presentation"');
  expect(html).toContain('{{unsubscribe_link}}');
  expect(html).toContain('https://ignitefindyourfire.org/email/Continue.jpg');
  await page.getByRole('button', { name: 'Plain text' }).click();
  await expect(code).toHaveValue(/Finish my pre-enrollment: \{\{application_link\}\}/);
  await page.getByRole('button', { name: 'SES template' }).click();
  expect(JSON.parse(await code.inputValue()).TemplateContent.Html).toContain('{{#if first_name}}');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download' }).click()]);
  expect(download.suggestedFilename()).toBe('ignite-incomplete-application-first-reminder-student.ses-template.json');
  expect(requests).toEqual([]);
});
