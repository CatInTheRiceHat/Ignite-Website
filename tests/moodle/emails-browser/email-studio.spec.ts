import { expect, test, type Page } from '@playwright/test';

const STUDIO = '/local/ignite_emails/index.php';
const REMINDER = 'Incomplete application: first reminder';
const email = (page: Page) => page.frameLocator('.es-preview iframe');
const heading = (page: Page) => email(page).locator('[data-type="heading"]').first();

async function openTemplate(page: Page, name: string) {
  await page.goto(STUDIO);
  await page.locator('.es-card', { hasText: name }).locator('.es-card__open').click();
  await expect(heading(page)).toBeVisible();
}
/** Type a new title. The preview fills merge fields in, so what it shows can differ from what was typed. */
async function retitle(page: Page, text: string, shown = text) {
  await heading(page).click();
  await page.locator('.es-inspector textarea').first().fill(text);
  await expect(heading(page)).toHaveText(shown);
}

test.beforeEach(async ({ request }) => {
  await request.get('/standin.php?reset=1');
});

test('the Email panel of Site administration opens Email Studio, and nothing is sent', async ({ page }) => {
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:8792' && !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) && url.protocol !== 'data:' && url.protocol !== 'about:') elsewhere.push(request.url());
  });
  await page.goto('/admin/search.php');
  await page.locator('details[data-category="email"]').getByRole('link', { name: 'Email Studio' }).click();
  await expect(page).toHaveURL(/\/local\/ignite_emails\/index\.php#\/admin\/emails$/);
  await expect(page.locator('.es-card')).toHaveCount(8);
  await expect(page.locator('.es-library__foot')).toContainText('saved in Moodle');
  // Ignite's artwork loads from the configured site, in the top bar and inside the card previews.
  await expect.poll(() => page.locator('.es-brand img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  // Moodle's own styles are not on the page, so the editor looks as it does on the website.
  expect(await page.locator('link[rel="stylesheet"]').evaluateAll((links) => links.map((link) => new URL((link as HTMLLinkElement).href).pathname).filter((path) => !path.startsWith('/css2')))).toEqual(['/local/ignite_emails/app/studio.css']);
  await page.getByRole('link', { name: 'Site administration' }).click();
  await expect(page).toHaveURL(/\/admin\/search\.php$/);
  expect(elsewhere).toEqual([]);
});

test('someone without the permission gets no link and cannot open the page', async ({ page, request }) => {
  await request.get('/standin.php?role=student');
  await page.goto('/admin/search.php');
  await expect(page.locator('details[data-category="email"]')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Email Studio' })).toHaveCount(0);
  await page.goto(STUDIO);
  await expect(page.locator('.es-root')).toHaveCount(0);
  expect(await page.content()).not.toContain('IGNITE_EMAIL_STUDIO');
  // Signed out, the page sends them to sign in.
  await request.get('/standin.php?signout=1');
  await page.goto(STUDIO);
  await expect(page).toHaveURL(/\/login\/index\.php$/);
});

test('a save is kept in Moodle, a teammate sees it, and two people cannot overwrite each other', async ({ page, browser }) => {
  await openTemplate(page, REMINDER);
  await retitle(page, 'Nearly there, {{first_name|friend}}!', 'Nearly there, Elaine!');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.es-savestate')).toHaveText('Saved just now');

  // A second person, in their own browser, gets the saved version.
  const teammate = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await openTemplate(teammate, REMINDER);
  await expect(heading(teammate)).toHaveText('Nearly there, Elaine!');
  await retitle(teammate, 'From the teammate');
  await teammate.getByRole('button', { name: 'Save draft' }).click();
  await expect(teammate.locator('.es-savestate')).toHaveText('Saved just now');

  // The first person still has the older version open. Their save is refused, with what to do about it.
  await retitle(page, 'From the first person');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.es-toast--error')).toContainText('Someone else has saved this template since you opened it');
  await expect(page.locator('.es-savestate')).toHaveText('Unsaved changes');
  // Duplicate keeps their work as a copy, and the teammate's version is untouched.
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await expect(page.locator('.es-name')).toHaveValue(`${REMINDER} copy`);
  await expect(heading(page)).toHaveText('From the first person');
  await page.goto(STUDIO);
  await expect(page.locator('.es-card')).toHaveCount(9);
  await page.locator('.es-card', { hasText: REMINDER }).filter({ hasNotText: 'copy' }).locator('.es-card__open').click();
  await expect(heading(page)).toHaveText('From the teammate');
  await teammate.context().close();
});

test('an uploaded picture is saved to Moodle, has a public address, and is protected while a template uses it', async ({ page, playwright }) => {
  await openTemplate(page, REMINDER);
  await page.locator('.es-row', { hasText: 'Banner artwork' }).locator('.es-row__main').click();
  await page.locator('.es-inspector input[type="file"]').setInputFiles('public/email/sol/trophy.png');
  const banner = email(page).locator('[data-type="banner"] img');
  await expect(banner).toHaveAttribute('src', /^http:\/\/127\.0\.0\.1:8792\/pluginfile\.php\/1\/local_ignite_emails\/art\/\d+\/trophy\.png$/);
  await expect.poll(() => banner.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const address = (await banner.getAttribute('src'))!;
  // An inbox has no Moodle sign-in: the picture must load for anyone.
  const outside = await playwright.request.newContext();
  const fetched = await outside.get(address);
  expect([fetched.status(), fetched.headers()['content-type']]).toEqual([200, 'image/png']);
  await outside.dispose();

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.es-savestate')).toHaveText('Saved just now');
  // The export links straight to the hosted picture, and has no warning about a picture stuck in one browser.
  await page.getByRole('button', { name: 'Export' }).click();
  expect(await page.locator('.es-code').inputValue()).toContain(`src="${address}"`);
  await expect(page.locator('.es-dialog').getByText(/saved only in this browser/)).toHaveCount(0);
  await page.locator('.es-dialog').getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Replace' }).click();
  await page.getByRole('tab', { name: 'Uploads' }).click();
  await expect(page.locator('.es-drop__note')).toContainText('saved in Moodle');
  await page.locator('.es-asset', { hasText: 'trophy.png' }).getByRole('button', { name: /Remove|Delete/ }).click();
  await expect(page.locator('.es-toast--error')).toContainText(`That picture is used in “${REMINDER}”`);
  await expect(page.locator('.es-asset', { hasText: 'trophy.png' })).toHaveCount(1);
});

test('deleting a starter is remembered for everyone, and restoring brings it back', async ({ page }) => {
  await page.goto(STUDIO);
  await page.locator('.es-card', { hasText: 'Unsubscribe confirmation' }).locator('.es-menu button').first().click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.locator('.es-dialog')).toContainText('for everyone who uses Email Studio');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('.es-card')).toHaveCount(7);
  await page.reload();
  await expect(page.locator('.es-card')).toHaveCount(7);
  await page.getByRole('button', { name: 'Restore starter templates' }).click();
  await expect(page.locator('.es-card')).toHaveCount(8);
});

test('signing in again does not lose unsaved work', async ({ page, request }) => {
  await openTemplate(page, REMINDER);
  await retitle(page, 'Written before the sign-in ended');
  await request.get('/standin.php?signout=1');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.es-toast--error')).toContainText('Your Moodle sign-in has ended');
  await expect(page.locator('.es-savestate')).toHaveText('Unsaved changes');
  // They sign in again in another tab, which gives a new session key. The open editor picks it up.
  await request.get('/standin.php?signin=1&quiet=1');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.locator('.es-savestate')).toHaveText('Saved just now');
  await page.reload();
  await expect(heading(page)).toHaveText('Written before the sign-in ended');
});
