import { describe, expect, it } from 'vitest';
import { createBlock, createTemplate } from '../../src/lib/email/blocks';
import { buildOutboundEmail, buildSesTemplate, formatSender, notConnectedProvider, SES_PLAN } from '../../src/lib/email/delivery';
import { fieldsUsed, preflight } from '../../src/lib/email/preflight';
import { counterpart, SAMPLE_RECIPIENTS } from '../../src/lib/email/recipients';
import { renderEmail } from '../../src/lib/email/render';
import { sanitizeRichText } from '../../src/lib/email/richText';
import { createLocalTemplateStore, duplicateTemplate, TEMPLATE_STORAGE_KEY } from '../../src/lib/email/store';
import { STARTER_TEMPLATES } from '../../src/lib/email/templates';
import type { Audience, EmailBlock, EmailTemplate } from '../../src/lib/email/types';

const AUDIENCES: Audience[] = ['student', 'parent'];
const starter = (id: string) => STARTER_TEMPLATES.find((template) => template.id === id)!;
const maya = SAMPLE_RECIPIENTS[0];
const withBlocks = (...blocks: EmailBlock[]): EmailTemplate => ({ ...createTemplate('Test'), subject: 'Hello', preheader: 'A quick hello', blocks });
const block = <T extends EmailBlock['type']>(type: T, patch: Partial<Extract<EmailBlock, { type: T }>>) => ({ ...createBlock(type), ...patch }) as Extract<EmailBlock, { type: T }>;
const memory = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, data };
};

describe('starter templates', () => {
  it('ships the twelve emails in the brief, each with a subject, preview text and footer', () => {
    expect(STARTER_TEMPLATES.map((template) => template.id)).toEqual([
      'holiday-launch', 'student-onboarding', 'parent-onboarding', 'application-reminder-1', 'application-reminder-2', 'application-confirmation',
      'course-enrollment', 'course-opening', 'weekly-progress', 'campfire-recap', 'course-completion', 'unsubscribe-confirmation',
    ]);
    for (const template of STARTER_TEMPLATES) {
      expect(template.subject.trim(), template.id).not.toBe('');
      expect(template.preheader.trim(), template.id).not.toBe('');
      expect(template.blocks.some((entry) => entry.type === 'footer'), template.id).toBe(true);
      expect(template.status).toBe('draft');
    }
  });

  it.each(STARTER_TEMPLATES.flatMap((template) => AUDIENCES.map((audience) => [template.id, audience] as const)))('%s for a %s is email-safe HTML', (id, audience) => {
    const person = SAMPLE_RECIPIENTS.find((recipient) => recipient.audience === audience)!;
    const { html, text, bytes } = renderEmail(starter(id), { audience, tokens: 'merge', values: person.values });
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).not.toMatch(/<script|<iframe|<form|<video|javascript:|\son\w+\s*=/i);
    expect(html).not.toMatch(/data-block|contenteditable|upload:/);
    expect(html).not.toMatch(/\{\{/);
    expect(html).toContain('role="presentation"');
    expect(html).toContain('max-width:600px');
    expect(html).toContain('<!--[if mso]>');
    // Layout is tables with inline styles: nothing depends on flexbox, grid or positioning.
    expect(html.replace(/<style[\s\S]*?<\/style>/, '')).not.toMatch(/display:\s*(flex|grid)|position:\s*(absolute|fixed)/);
    for (const image of html.match(/<img\b[^>]*>/g) ?? []) {
      expect(image).toMatch(/\salt="[^"]*"/);
      expect(image).toMatch(/\ssrc="https:\/\/ignitefindyourfire\.org\/email\/[^"]+\.(png|jpg|gif)"/);
      expect(image).toMatch(/\swidth="\d+"/);
    }
    for (const link of html.match(/<a\b[^>]*>/g) ?? []) expect(link).toMatch(/\shref="(https:\/\/|mailto:)[^"]+"/);
    expect(bytes).toBeLessThan(102 * 1024);
    expect(text.trim()).not.toBe('');
    expect(text).not.toMatch(/<[a-z/][^>]*>|\{\{|&nbsp;|&amp;/i);
  });

  it.each(STARTER_TEMPLATES.map((template) => [template.id]))('%s has nothing to fix before sending', (id) => {
    for (const audience of AUDIENCES) expect(preflight(starter(id), audience).filter((check) => check.level === 'error')).toEqual([]);
  });

  it('uses the team’s launch copy, with its date and three courses', () => {
    const first = renderEmail(starter('holiday-launch'), { audience: 'student', tokens: 'merge', values: maya.values });
    expect(first.subject).toBe('Your Ignite courses open December 25!');
    for (const words of ['Hi Maya,', 'On December 25, three brand new courses go live, all completely free:', 'Relationships, Boundaries & Social Skills',
      'Intro to Economics & Financial Literacy', 'Leadership, Teamwork & Conflict Resolution', 'Students under 13 should sign up with a parent’s email.', 'See you on the 25th,']) {
      expect(first.text).toContain(words);
    }
    expect(first.html).toContain('https://ignitefindyourfire.org/email/Launch.jpg');
    const second = renderEmail(starter('course-opening'), { audience: 'student', tokens: 'merge', values: maya.values });
    expect(second.subject).toBe('Ignite is live! Your first course is waiting');
    expect(second.text).toContain('Open Week 1, flip through the slideshow, and play the Kahoot.');
  });

  it('leaves dates and results that nobody has supplied as merge fields, never as made-up values', () => {
    const emptyHanded = renderEmail(starter('weekly-progress'), { audience: 'student', tokens: 'merge', values: {} }).text;
    expect(emptyHanded).toContain('Activities completed: –');
    expect(emptyHanded).not.toMatch(/\d+ XP|\b\d+(st|nd|rd|th)\b/);
    expect(SAMPLE_RECIPIENTS.every((recipient) => recipient.values.launch_date === undefined)).toBe(true);
  });
});

describe('merge fields', () => {
  const template = withBlocks(
    block('heading', { text: 'Hi {{first_name|friend}}!' }),
    block('text', { html: '<p>{{student_name}} is in {{course_name}}. {{mystery_field}}</p>' }),
    block('button', { label: 'Open', href: '{{dashboard_link}}' }),
    block('footer', {}),
  );

  it('fills in a recipient’s values and escapes them', () => {
    const { html, text } = renderEmail(template, { audience: 'student', tokens: 'merge', values: { first_name: 'Ava <b>', student_name: 'Ava', course_name: 'Art & Design', unsubscribe_link: 'https://example.com/u/1' } });
    expect(text).toContain('Hi Ava <b>!');
    expect(html).toContain('Hi Ava &lt;b&gt;!');
    expect(html).toContain('Ava is in Art &amp; Design.');
    expect(html).toContain('href="https://example.com/u/1"');
  });

  it('falls back gracefully when a recipient has no details', () => {
    const { text, html } = renderEmail(template, { audience: 'student', tokens: 'merge', values: { first_name: '   ' } });
    expect(text).toContain('Hi friend!');
    expect(text).toContain('your student is in your Ignite course.');
    expect(html).toContain('href="https://learn.ignitefindyourfire.org"');
    // An unknown field is left visible so it gets noticed, and the checks flag it.
    expect(text).toContain('{{mystery_field}}');
    expect(preflight(template, 'student').some((check) => check.level === 'warning' && check.message.includes('{{mystery_field}}'))).toBe(true);
  });

  it('keeps placeholders for the editor, for a sending service, and as Amazon SES variables', () => {
    expect(renderEmail(template, { audience: 'student', tokens: 'chips' }).html).toContain('data-token="first_name"');
    expect(renderEmail(template, { audience: 'student', tokens: 'raw' }).html).toContain('Hi {{first_name|friend}}!');
    const ses = renderEmail(template, { audience: 'student', tokens: 'ses' });
    expect(ses.html).toContain('Hi {{#if first_name}}{{first_name}}{{else}}friend{{/if}}!');
    expect(ses.html).toContain('href="{{unsubscribe_link}}"');
    expect(renderEmail(template, { audience: 'student', tokens: 'ses', sesUnsubscribe: true }).html).toContain('href="{{amazonSESUnsubscribeUrl}}"');
    expect(fieldsUsed(template, 'student')).toEqual(expect.arrayContaining(['first_name', 'student_name', 'course_name', 'dashboard_link', 'unsubscribe_link']));
  });
});

describe('rendering', () => {
  it('shows each audience only its own blocks and subject', () => {
    const template: EmailTemplate = {
      ...withBlocks({ ...block('text', { html: '<p>For students</p>' }), audience: 'student' }, { ...block('text', { html: '<p>For parents</p>' }), audience: 'parent' }, block('text', { html: '<p>For everyone</p>' })),
      parentSubject: 'Hello, parents',
    };
    const student = renderEmail(template, { audience: 'student', tokens: 'raw' });
    const parent = renderEmail(template, { audience: 'parent', tokens: 'raw' });
    expect(student.text).toContain('For students');
    expect(student.text).not.toContain('For parents');
    expect(parent.text).toContain('For parents');
    expect(parent.text).toContain('For everyone');
    expect([student.subject, parent.subject]).toEqual(['Hello', 'Hello, parents']);
    expect(counterpart('maya', 'parent').id).toBe('linda');
  });

  it('marks blocks for the editor only when asked, and follows the reader’s colour scheme by default', () => {
    const template = withBlocks(block('heading', { text: 'Hi' }));
    expect(renderEmail(template, { audience: 'student', tokens: 'raw', annotate: true }).html).toContain(`data-block="${template.blocks[0].id}"`);
    const sent = renderEmail(template, { audience: 'student', tokens: 'raw' }).html;
    expect(sent).not.toContain('data-block');
    expect(sent).toContain('@media (prefers-color-scheme:dark)');
    expect(sent).toContain('fonts.googleapis.com');
    const light = renderEmail(template, { audience: 'student', tokens: 'raw', colorScheme: 'light', webFonts: false }).html;
    expect(light).not.toContain('prefers-color-scheme:dark');
    expect(light).not.toContain('fonts.googleapis.com');
    expect(light).toContain("'Arial Black'");
  });

  it('lets the footer links and over-long words wrap on a phone instead of widening the email', () => {
    const { html } = renderEmail(withBlocks(block('footer', {})), { audience: 'student', tokens: 'raw' });
    // A real space on each side of the divider is what allows the line to break.
    expect(html).toMatch(/Unsubscribe<\/a> <span class="em-sep"[^>]*>\|<\/span> <a /);
    expect(html).toContain('.em-links a{display:block !important;');
    expect(html).toContain('overflow-wrap:anywhere');
  });

  it('never lets markup typed into a field reach the email', () => {
    const template = withBlocks(
      block('heading', { text: '<script>alert(1)</script>' }),
      block('text', { html: sanitizeRichText('<p onclick="x()">Hi <img src=x onerror=alert(1)><a href="javascript:alert(1)">bad</a> <a href="example.org/page">good</a></p><style>p{}</style><script>alert(2)</script>') }),
      block('button', { label: 'Go', href: 'javascript:alert(3)' }),
    );
    const { html } = renderEmail(template, { audience: 'student', tokens: 'raw' });
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toMatch(/<script|onerror|onclick|javascript:|alert\(2\)/);
    expect(html).toContain('href="https://example.org/page"');
    expect(preflight(template, 'student').some((check) => check.level === 'error' && check.message.includes('needs a link'))).toBe(true);
  });

  it('leaves out a picture that only exists in the editor’s browser, unless it is supplied', () => {
    const template = withBlocks(block('image', { src: 'upload:abc', alt: 'A drawing' }), block('text', { html: '<p>Hi</p>' }));
    expect(renderEmail(template, { audience: 'student', tokens: 'raw' }).html).not.toMatch(/upload:|A drawing/);
    expect(renderEmail(template, { audience: 'student', tokens: 'raw', resolveAsset: (src) => (src === 'upload:abc' ? 'data:image/png;base64,AAAA' : undefined) }).html).toContain('src="data:image/png;base64,AAAA"');
    expect(preflight(template, 'student').some((check) => check.message.includes('saved only in this browser'))).toBe(true);
  });
});

describe('pre-send checks', () => {
  it('asks for a subject, a real sender address and an unsubscribe link', () => {
    const template = { ...withBlocks(block('text', { html: '<p>Hi</p>' }), block('footer', { showUnsubscribe: false })), subject: ' ', senderEmail: 'updates' };
    const errors = preflight(template, 'student').filter((check) => check.level === 'error').map((check) => check.message);
    expect(errors).toEqual(expect.arrayContaining(['Add a subject line.', 'The sender needs a full email address.']));
    expect(errors.some((message) => message.includes('no unsubscribe link'))).toBe(true);
    // A one-time account confirmation does not need one.
    expect(preflight({ ...template, category: 'Account' }, 'student').some((check) => check.level === 'error' && check.message.includes('unsubscribe'))).toBe(false);
  });
});

describe('template storage', () => {
  it('starts with the starters and writes nothing until something is saved', async () => {
    const storage = memory();
    const store = createLocalTemplateStore(storage);
    expect((await store.list()).map((template) => template.id)).toEqual(STARTER_TEMPLATES.map((template) => template.id));
    expect(storage.data.size).toBe(0);
  });

  it('saves, reloads, duplicates, removes and restores', async () => {
    const storage = memory();
    const store = createLocalTemplateStore(storage);
    const edited = await store.save({ ...starter('holiday-launch'), subject: 'A new subject', status: 'review' });
    expect(edited.updatedAt > starter('holiday-launch').updatedAt).toBe(true);
    // A second store over the same storage is a page reload.
    const reloaded = (await createLocalTemplateStore(storage).list()).find((template) => template.id === 'holiday-launch')!;
    expect([reloaded.subject, reloaded.status]).toEqual(['A new subject', 'review']);

    const copy = duplicateTemplate(reloaded, (await store.list()).map((template) => template.name));
    expect([copy.name, copy.status]).toEqual(['Holiday launch announcement copy', 'draft']);
    expect(copy.id).not.toBe(reloaded.id);
    expect(copy.blocks.map((entry) => entry.id)).not.toEqual(reloaded.blocks.map((entry) => entry.id));
    expect(duplicateTemplate(copy, [copy.name]).name).toBe('Holiday launch announcement copy 2');
    await store.save(copy);
    expect(await store.list()).toHaveLength(13);

    await store.remove('unsubscribe-confirmation');
    await store.remove(copy.id);
    expect(await store.list()).toHaveLength(11);
    const restored = await store.restoreStarters();
    expect(restored).toHaveLength(12);
    // Restoring puts back what was deleted and leaves edited starters alone.
    expect(restored.find((template) => template.id === 'holiday-launch')!.subject).toBe('A new subject');
  });

  it('opens unreadable or older saved data without losing it', async () => {
    expect(await createLocalTemplateStore(memory({ [TEMPLATE_STORAGE_KEY]: '{not json' })).list()).toHaveLength(12);
    const old = { ...createTemplate('Old'), blocks: [{ id: 'c1', type: 'course', title: 'Algebra' }, { id: 'x1', type: 'hologram' }] };
    const [opened] = await createLocalTemplateStore(memory({ [TEMPLATE_STORAGE_KEY]: JSON.stringify({ version: 1, templates: [old] }) })).list();
    expect(opened.blocks).toHaveLength(1);
    expect(opened.blocks[0]).toMatchObject({ type: 'course', title: 'Algebra', layout: 'stacked', surface: 'card' });
    expect(() => renderEmail(opened, { audience: 'student', tokens: 'raw' })).not.toThrow();
  });
});

describe('delivery boundary', () => {
  it('cannot send: the only provider reports that sending is not connected', async () => {
    expect(SES_PLAN).toMatchObject({ provider: 'Amazon SES', region: 'us-east-2', connected: false, sender: { name: 'Ignite Education', email: 'updates@ignitefindyourfire.org' } });
    expect(notConnectedProvider.connected).toBe(false);
    expect((await notConnectedProvider.send(buildOutboundEmail(starter('holiday-launch'), maya))).status).toBe('not-connected');
  });

  it('prepares a complete message and an Amazon SES template for later', () => {
    const message = buildOutboundEmail(starter('weekly-progress'), maya);
    expect(message).toMatchObject({ from: 'Ignite Education <updates@ignitefindyourfire.org>', to: 'maya@example.com', subject: 'Your week at Ignite' });
    expect(message.headers).toEqual({ 'List-Unsubscribe': '<https://example.com/unsubscribe/sample>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
    expect(buildOutboundEmail(starter('holiday-launch'), maya).replyTo).toBe('ignitefindyourfire@gmail.com');
    expect(formatSender('Ignite, Education', 'a@b.org')).toBe('"Ignite, Education" <a@b.org>');
    const ses = buildSesTemplate(starter('weekly-progress'), 'parent');
    expect(ses.TemplateName).toBe('ignite-weekly-student-progress-update-parent');
    expect(ses.TemplateContent.Subject).toBe('{{#if student_name}}{{student_name}}{{else}}Your student{{/if}}’s week at Ignite');
    expect(ses.TemplateContent.Html).toContain('{{unsubscribe_link}}');
  });
});
