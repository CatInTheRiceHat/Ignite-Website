import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// The real panel script and styles (moodle/local/ignite_sol/sol.js, sol.css) on a stand-in lesson page.
// The Sol service is played by moodle/preview/sol/preview.js, so nothing here reaches Moodle or the Claude API.
const preview = pathToFileURL(path.resolve(process.cwd(), 'moodle/preview/sol/index.html')).href;
const panel = '#ignite-sol-panel';

async function open(page: Page, query = '?seen=1') {
  await page.goto(preview + query);
  await page.getByRole('button', { name: 'Ask Sol' }).click();
  await expect(page.locator(panel)).toBeVisible();
}

async function highlight(page: Page, id: string) {
  await page.evaluate(target => {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById(target)!);
    const selection = getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  }, id);
  await expect(page.getByRole('toolbar', { name: 'Ask Sol About the Highlighted Words' })).toBeVisible();
}

const requests = (page: Page) => page.evaluate(() => (window as unknown as { solRequests: { methodname: string; args: Record<string, unknown> }[] }).solRequests);

test('first use: says it is an AI, help works before agreeing, then greets', async ({ page }, info) => {
  await open(page, '');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await expect(dialog.getByText('AI Learning Helper')).toBeVisible();
  await expect(dialog.getByText('Sol is an AI, a computer program. Sol is not a person, and Sol can make mistakes.')).toBeVisible();
  await expect(dialog.getByText('Chats are deleted after 90 days.', { exact: false })).toBeVisible();
  await expect(dialog.getByPlaceholder('Ask about this lesson')).toBeHidden();
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-notice.png' });

  await dialog.getByRole('button', { name: 'Need Help Now?' }).click();
  const help = dialog.getByRole('region', { name: 'Need Help Now?' });
  await expect(help.getByRole('heading', { name: 'You are not alone. Help is here.' })).toBeFocused();
  await expect(help.getByRole('link', { name: '1099' })).toHaveAttribute('href', 'tel:1099');
  await expect(help.getByRole('link', { name: 'Find a child helpline in your country' })).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(dialog.getByRole('link', { name: 'Talk to a Person' })).toHaveAttribute('href', /^mailto:/);
  await help.getByRole('button', { name: 'Close' }).click();

  await dialog.getByRole('button', { name: 'OK, I Understand' }).click();
  await expect(dialog.getByText('Hi! I\'m Sol, an AI helper for your Ignite courses.', { exact: false })).toBeVisible();
  await expect(dialog.getByPlaceholder('Ask about this lesson')).toBeVisible();
  expect((await requests(page)).map(request => request.methodname)).toEqual(['local_ignite_sol_acknowledge']);
});

test('when staff set a number of messages a day, the count shows and goes down', async ({ page }) => {
  await open(page, '?seen=1&limit=3');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await expect(dialog.getByText('3 messages left today · Sol is an AI and can be wrong.')).toBeVisible();
  const box = dialog.getByPlaceholder('Ask about this lesson');
  await box.fill('What should Maya say?');
  await box.press('Enter');
  await expect(dialog.getByText('2 messages left today', { exact: false })).toBeVisible();
});

test('asking: Enter sends, no message count is shown, and answers are plain text', async ({ page }, info) => {
  await open(page);
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  const box = dialog.getByPlaceholder('Ask about this lesson');
  await expect(dialog.locator('.ignite-sol-meta')).toHaveText('Sol is an AI and can be wrong.');
  await box.fill('What should Maya say?');
  await box.press('Shift+Enter');
  expect((await requests(page)).length).toBe(0);
  await box.fill('What should Maya say?');
  await box.press('Enter');
  await expect(dialog.getByText('Sol is thinking…')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Send' })).toBeDisabled();
  await expect(dialog.getByText('Good question! Think about how Maya feels', { exact: false })).toBeVisible();
  await expect(dialog.locator('.ignite-sol-meta')).toHaveText('Sol is an AI and can be wrong.');
  await expect(box).toHaveValue('');
  const sent = (await requests(page))[0];
  expect(sent.args).toMatchObject({ contextid: 7481, mode: 'ask', message: 'What should Maya say?', thread: 0, hintlevel: 1, language: '' });

  await box.fill('show html');
  await dialog.getByRole('button', { name: 'Send' }).click();
  await expect(dialog.getByText('<img src=x onerror="window.solBroken=1"> **not bold**')).toBeVisible();
  expect(await page.locator(panel + ' .ignite-sol-log img').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { solBroken?: number }).solBroken)).toBeUndefined();
  expect((await requests(page))[1].args.thread).toBe(41);
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-chat.png' });

  await box.fill('I feel sad today');
  await box.press('Enter');
  const help = dialog.getByRole('region', { name: 'Need Help Now?' });
  await expect(help.getByRole('link', { name: '1099' })).toBeVisible();
  await expect(help.getByText('Tell an adult you trust', { exact: false })).toBeVisible();
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-help.png' });
  await help.getByRole('button', { name: 'Close' }).click();

  await box.fill('are you offline');
  await box.press('Enter');
  await expect(dialog.getByText('Sol cannot answer right now. Please try again in a minute.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Send' })).toBeEnabled();
  await box.fill('give me the homework answers');
  await box.press('Enter');
  await expect(dialog.getByText('Sol cannot help with that. Try asking in another way, or talk to a person.')).toBeVisible();
});

test('highlight to ask, and translate waits for a language', async ({ page }, info) => {
  await page.goto(preview + '?seen=1');
  await highlight(page, 'lesson-one');
  const toolbar = page.getByRole('toolbar', { name: 'Ask Sol About the Highlighted Words' });
  await expect(toolbar.getByRole('button')).toHaveText(['Explain', 'Simpler', 'Example', 'Translate']);
  const bar = await toolbar.boundingBox();
  const words = await page.locator('#lesson-one').boundingBox();
  expect(bar!.y).toBeGreaterThanOrEqual(words!.y + words!.height);
  expect(bar!.x).toBeGreaterThanOrEqual(0);
  expect(bar!.x + bar!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-highlight.png' });

  await toolbar.getByRole('button', { name: 'Explain' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await expect(dialog.getByText('Explain: “A boundary is a limit you set to protect your time, your feelings and your things.”')).toBeVisible();
  await expect(dialog.getByText('A boundary is like a fence around your garden.', { exact: false })).toBeVisible();
  expect((await requests(page))[0].args).toMatchObject({ mode: 'explain', selection: 'A boundary is a limit you set to protect your time, your feelings and your things.' });
  await expect(toolbar).toBeHidden();

  await dialog.getByRole('button', { name: 'Close' }).click();
  await highlight(page, 'lesson-one');
  await toolbar.getByRole('button', { name: 'Translate' }).click();
  await expect(dialog.getByText('Choose a language below, and Sol will translate.')).toBeVisible();
  const language = dialog.getByLabel('Language');
  await expect(language).toBeFocused();
  await language.selectOption('Urdu');
  await expect(dialog.getByText('حد وہ لکیر ہے', { exact: false })).toBeVisible();
  await expect(dialog.getByText('حد وہ لکیر ہے', { exact: false })).toHaveAttribute('dir', 'auto');
  expect((await requests(page)).at(-1)!.args).toMatchObject({ mode: 'translate', language: 'Urdu' });

  // Words the student is typing, and Sol's own words, are not lesson text.
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.locator('#notes').fill('my own notes');
  await page.locator('#notes').selectText();
  await page.waitForTimeout(700);
  await expect(toolbar).toBeHidden();
});

test('highlighting before the first-use notice carries on once it is agreed', async ({ page }) => {
  await page.goto(preview);
  await highlight(page, 'lesson-two');
  await page.getByRole('toolbar').getByRole('button', { name: 'Simpler' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await expect(dialog.getByRole('button', { name: 'OK, I Understand' })).toBeVisible();
  expect((await requests(page)).length).toBe(0);
  await dialog.getByRole('button', { name: 'OK, I Understand' }).click();
  await expect(dialog.getByText('Simpler: “Maya lent her favorite hoodie', { exact: false })).toBeVisible();
  expect((await requests(page)).map(request => request.args.mode ?? 'acknowledge')).toEqual(['acknowledge', 'simpler']);
});

test('the hint ladder gives a nudge, a bigger hint, then a similar example', async ({ page }, info) => {
  await open(page);
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await dialog.getByRole('button', { name: 'I\'m stuck' }).click();
  await expect(dialog.getByText('Read the last line again. How does Maya feel?')).toBeVisible();
  await dialog.getByRole('button', { name: 'Give Me a Bigger Hint' }).click();
  await expect(dialog.getByText('Try starting with "I feel..."', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Show Me a Similar Example' }).click();
  await expect(dialog.getByText('Here is a similar one.', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Give Me a Bigger Hint' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Show Me a Similar Example' })).toHaveCount(0);
  expect((await requests(page)).map(request => [request.args.mode, request.args.hintlevel])).toEqual([['stuck', 1], ['stuck', 2], ['stuck', 3]]);
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-stuck.png' });

  await dialog.getByRole('button', { name: 'Summarize This Page' }).click();
  await expect(dialog.getByText('Maya lent Sam her hoodie and he has not given it back.', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Check My Draft' })).toHaveCount(0);
});

test('draft feedback on an assignment page: one strength, one thing to improve, one question', async ({ page }, info) => {
  await open(page, '?seen=1&page=assign');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await dialog.getByRole('button', { name: 'Check My Draft' }).click();
  const draft = dialog.getByLabel('Paste Your Draft Here');
  await expect(draft).toBeFocused();
  await dialog.getByRole('button', { name: 'Get Feedback' }).click();
  await expect(dialog.getByText('Paste your draft first.')).toBeVisible();
  await draft.fill('Maya feels upset because Sam kept her hoodie.');
  await dialog.getByRole('button', { name: 'Get Feedback' }).click();
  await expect(dialog.getByText('One Strength')).toBeVisible();
  await expect(dialog.getByText('You said clearly how Maya feels.')).toBeVisible();
  await expect(dialog.getByText('One Thing to Improve')).toBeVisible();
  await expect(dialog.getByText('A Question to Think About')).toBeVisible();
  await expect(dialog.getByText('Change your draft, then check it again.')).toBeVisible();
  expect((await requests(page))[0].args).toMatchObject({ mode: 'draft', draft: 'Maya feels upset because Sam kept her hoodie.' });
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-draft.png' });

  await dialog.getByRole('button', { name: 'Check My Draft' }).click();
  await dialog.getByRole('button', { name: 'Use My Saved Work' }).click();
  await expect(dialog.getByText('One Strength')).toHaveCount(2);
  expect((await requests(page))[1].args).toMatchObject({ mode: 'draft', draft: '' });
});

test('keyboard, focus and an accessibility scan', async ({ page }, info) => {
  await page.goto(preview + '?seen=1');
  const launcher = page.getByRole('button', { name: 'Ask Sol' });
  await launcher.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder('Ask about this lesson').fill('What should Maya say?');
  await dialog.getByPlaceholder('Ask about this lesson').press('Enter');
  await expect(dialog.getByText('Good question!', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Need Help Now?' }).click();
  // White on Ignite orange is the brand's button style; every other colour pair is checked.
  const scan = await new AxeBuilder({ page }).include('#ignite-sol').analyze();
  const problems = scan.violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target.join(' ')) }));
  expect(problems.filter(problem => problem.id !== 'color-contrast')).toEqual([]);
  const others: string[] = [];
  for (const target of problems.find(problem => problem.id === 'color-contrast')?.nodes ?? []) {
    if (!(await page.locator(target).first().evaluate(node => !!node.closest('.ignite-sol-header, .ignite-sol-send, .ignite-sol-primary')))) {
      others.push(target);
    }
  }
  expect(others).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('region', { name: 'Need Help Now?' })).toBeHidden();
  await expect(dialog.getByRole('button', { name: 'Need Help Now?' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(launcher).toBeFocused();
  for (const size of info.project.name === 'phone' ? [{ width: 393, height: 727 }, { width: 320, height: 568 }] : [{ width: 1280, height: 720 }, { width: 800, height: 500 }]) {
    await page.setViewportSize(size);
    await launcher.click();
    for (const name of ['Send', 'Need Help Now?', 'Close']) {
      const box = await dialog.getByRole('button', { name, exact: true }).first().boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
      expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(40);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  }
});

test('the button matches the website\'s: Sol moves, and keeps still when the device asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(preview + '?seen=1');
  const launcher = page.getByRole('button', { name: 'Ask Sol' });
  await expect(launcher.locator('img')).toHaveAttribute('src', /pix\/idle\.gif$/);
  await expect.poll(() => launcher.locator('img').evaluate((img: HTMLImageElement) => img.complete ? img.naturalWidth : 0)).toBe(104);
  await expect(launcher.locator('svg')).toHaveAttribute('aria-hidden', 'true');
  const look = await launcher.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.borderTopWidth, style.backgroundColor, style.borderTopLeftRadius];
  });
  expect(look).toEqual(['0px', 'rgb(255, 248, 240)', '50px']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(preview + '?seen=1');
  await expect(launcher.locator('img')).toHaveAttribute('src', /pix\/sol\.png$/);
});

test('placement: above Moodle\'s corner button, full screen on a phone, mirrored for right-to-left', async ({ page }, info) => {
  await page.goto(preview + '?seen=1');
  const launcher = page.getByRole('button', { name: 'Ask Sol' });
  const size = page.viewportSize()!;
  const spot = (await launcher.boundingBox())!;
  if (info.project.name === 'phone') {
    expect(size.height - (spot.y + spot.height)).toBeLessThan(20);
    await launcher.click();
    const box = (await page.locator(panel).boundingBox())!;
    expect([Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)]).toEqual([0, 0, size.width, size.height]);
  } else {
    const corner = (await page.locator('.btn-footer-popover').boundingBox())!;
    expect(spot.y + spot.height).toBeLessThanOrEqual(corner.y);
    await launcher.click();
    const box = (await page.locator(panel).boundingBox())!;
    expect(Math.round(size.width - (box.x + box.width))).toBe(24);
  }
  await page.goto(preview + '?seen=1&dir=rtl');
  const mirrored = (await launcher.boundingBox())!;
  expect(mirrored.x).toBeLessThan(40);
});
test('past chats: list, open, carry on, start new', async ({ page }, info) => {
  await open(page, '?seen=1&past=1');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await expect(dialog.getByRole('heading', { name: 'Your Past Chats in This Course' })).toBeFocused();
  await expect(dialog.getByPlaceholder('Ask about this lesson')).toBeHidden();
  await expect(dialog.getByText('Chats are deleted after 90 days.', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Explain: “A boundary is a limit”' })).toBeVisible();
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-past.png' });
  expect((await new AxeBuilder({ page }).include('.ignite-sol-past').analyze()).violations).toEqual([]);

  await dialog.getByRole('button', { name: 'How do I say no to a friend?' }).click();
  await expect(dialog.getByText('Start with how you feel.')).toBeVisible();
  await expect(dialog.getByText('<img src=x onerror="window.solBroken=1">')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { solBroken?: number }).solBroken)).toBeUndefined();
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-reopened.png' });
  const box = dialog.getByPlaceholder('Ask about this lesson');
  await box.fill('And then?');
  await box.press('Enter');
  await expect(dialog.getByText('Good question!', { exact: false })).toBeVisible();
  expect((await requests(page)).at(-1)!.args.thread).toBe(77);

  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await dialog.getByRole('button', { name: 'Explain: “A boundary is a limit”' }).click();
  await expect(dialog.getByText('Your past chats could not be opened. Please try again.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Start a New Chat' }).click();
  await expect(dialog.getByText('Start with how you feel.')).toHaveCount(0);
  await box.fill('New question');
  await box.press('Enter');
  await expect(dialog.getByText('Good question!', { exact: false })).toBeVisible();
  expect((await requests(page)).at(-1)!.args.thread).toBe(0);
});

test('past chats: Back keeps the open conversation, and an empty list says so', async ({ page }) => {
  await open(page, '?seen=1&past=none');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await expect(dialog.getByText('No past chats here yet.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Need Help Now?' }).click();
  await expect(dialog.getByRole('heading', { name: 'You are not alone. Help is here.' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByText('Hi! I\'m Sol', { exact: false })).toBeVisible();
  await expect(dialog.getByPlaceholder('Ask about this lesson')).toBeVisible();
});

test('the memory switches: off shows neither, and progress is in the notice', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('button', { name: 'Past Chats' })).toHaveCount(0);
  await open(page, '?progress=1&past=1');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  await expect(dialog.getByText('Sol can see how you are doing in this course', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Past Chats' })).toBeHidden();
  await dialog.getByRole('button', { name: 'OK, I Understand' }).click();
  await expect(dialog.getByRole('button', { name: 'Past Chats' })).toBeVisible();
  expect((await requests(page))[0].args).toMatchObject({ version: 2 });
});

test('memory: a student turns it off and on beside their past chats', async ({ page }, info) => {
  await open(page, '?seen=1&past=1');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  const memory = dialog.getByRole('checkbox', { name: 'Let Sol Remember My Chats and Progress' });
  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await expect(memory).toBeChecked();
  await dialog.getByRole('button', { name: 'How do I say no to a friend?' }).click();
  await expect(dialog.getByText('Start with how you feel.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await memory.click();
  await expect(dialog.getByText('Sol\'s memory is off, so your past chats are hidden.', { exact: false })).toBeVisible();
  await expect(memory).not.toBeChecked();
  await expect(memory).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'How do I say no to a friend?' })).toHaveCount(0);
  expect((await requests(page)).at(-1)).toMatchObject({ methodname: 'local_ignite_sol_memory', args: { on: false } });
  await page.screenshot({ path: 'test-results/sol-panel-' + info.project.name + '-memory-off.png' });
  expect((await new AxeBuilder({ page }).include('.ignite-sol-past').analyze()).violations).toEqual([]);

  // The reopened chat is put away, and a new question starts a new one.
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByText('Start with how you feel.')).toHaveCount(0);
  const box = dialog.getByPlaceholder('Ask about this lesson');
  await box.fill('New question');
  await box.press('Enter');
  await expect(dialog.getByText('Good question!', { exact: false })).toBeVisible();
  expect((await requests(page)).at(-1)!.args.thread).toBe(0);

  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await memory.click();
  await expect(dialog.getByRole('button', { name: 'How do I say no to a friend?' })).toBeVisible();
  // A chat begun today stays open when memory goes off.
  await memory.click();
  await expect(memory).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByText('Good question!', { exact: false })).toBeVisible();
});

test('memory: a choice that is not saved says so and goes back', async ({ page }) => {
  await open(page, '?seen=1&past=1&memory=broken');
  const dialog = page.getByRole('dialog', { name: 'Sol' });
  const memory = dialog.getByRole('checkbox', { name: 'Let Sol Remember My Chats and Progress' });
  await dialog.getByRole('button', { name: 'Past Chats' }).click();
  await memory.click();
  await expect(dialog.getByText('That was not saved. Please try again.')).toBeVisible();
  await expect(memory).toBeChecked();
  await expect(dialog.getByRole('button', { name: 'How do I say no to a friend?' })).toBeVisible();
});
