import { describe, expect, it } from 'vitest';
import { createBlock, createTemplate, normalizeTemplate } from '../../src/lib/email/blocks';
import { buildOutboundEmail, buildSesTemplate, formatSender, notConnectedProvider, SES_PLAN } from '../../src/lib/email/delivery';
import { createMoodleAssetStore, createMoodleCall, createMoodleTemplateStore, MOODLE_FUNCTION } from '../../src/lib/email/moodle';
import { fieldsUsed, preflight } from '../../src/lib/email/preflight';
import { counterpart, SAMPLE_RECIPIENTS } from '../../src/lib/email/recipients';
import { renderEmail } from '../../src/lib/email/render';
import { sanitizeRichText } from '../../src/lib/email/richText';
import { createLocalTemplateStore, duplicateTemplate, TEMPLATE_STORAGE_KEY } from '../../src/lib/email/store';
import { RETIRED_STARTER_IDS, STARTER_TEMPLATES } from '../../src/lib/email/templates';
import type { Audience, EmailBlock, EmailTemplate } from '../../src/lib/email/types';
import { uploadPreview, uploadSrc } from '../../src/lib/email/uploads';

const AUDIENCES: Audience[] = ['student', 'parent'];
const starter = (id: string) => STARTER_TEMPLATES.find((template) => template.id === id)!;
const elaine = SAMPLE_RECIPIENTS[0];
const withBlocks = (...blocks: EmailBlock[]): EmailTemplate => ({ ...createTemplate('Test'), subject: 'Hello', preheader: 'A quick hello', blocks });
const block = <T extends EmailBlock['type']>(type: T, patch: Partial<Extract<EmailBlock, { type: T }>>) => ({ ...createBlock(type), ...patch }) as Extract<EmailBlock, { type: T }>;
const memory = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, data };
};

describe('starter templates', () => {
  it('ships fourteen starter emails, each with a subject, preview text and footer', () => {
    expect(STARTER_TEMPLATES.map((template) => template.id)).toEqual([
      'holiday-launch', 'referral-announcement', 'student-onboarding', 'parent-onboarding', 'application-reminder-1', 'application-reminder-2',
      'course-opening', 'course-completion', 'gift-code',
      'family-welcome', 'family-access', 'family-milestone', 'family-sent', 'unsubscribe-confirmation',
    ]);
    // The weekly progress update, the monthly Campfire recap, the application and enrollment confirmations, and the two
    // referral emails that only asked for a confirmation were taken out.
    expect(RETIRED_STARTER_IDS).toEqual(['weekly-progress', 'campfire-recap', 'application-confirmation', 'course-enrollment', 'family-verify', 'family-claim']);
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
      expect(image).toMatch(/\ssrc="https:\/\/ignitefindyourfire\.org\/email\/[^"\s]+\.(png|jpg|gif)"/);
      expect(image).toMatch(/\swidth="\d+"/);
    }
    // Every link goes to a full https or mailto address. The one exception is the mailing address: it sits in a link with no target, so mail apps do not make a map link of it.
    for (const link of html.match(/<a\b[^>]*>/g) ?? []) if (link !== '<a style="color:inherit;text-decoration:none;">') expect(link).toMatch(/\shref="(https:\/\/|mailto:)[^"]+"/);
    expect(bytes).toBeLessThan(102 * 1024);
    expect(text.trim()).not.toBe('');
    expect(text).not.toMatch(/<[a-z/][^>]*>|\{\{|&nbsp;|&amp;/i);
    // Help and replies go to contact@, never the earlier Gmail address.
    expect(html + text).not.toContain('gmail.com');
  });

  it.each(STARTER_TEMPLATES.map((template) => [template.id]))('%s has nothing to fix before sending', (id) => {
    for (const audience of AUDIENCES) expect(preflight(starter(id), audience).filter((check) => check.level === 'error')).toEqual([]);
  });

  it('uses the team’s launch copy, with its date and courses', () => {
    const first = renderEmail(starter('holiday-launch'), { audience: 'student', tokens: 'merge', values: elaine.values });
    expect(first.subject).toBe('Your Ignite courses open December 25!');
    for (const words of ['Hi Elaine,', 'On December 25, six brand new courses go live, all completely free:', 'Relationships, Boundaries & Social Skills',
      'Intro to Economics & Financial Literacy', 'Leadership, Teamwork & Conflict Resolution', 'Marketing, Branding & Design', 'Productivity, Time Management & Organization',
      'Introduction to the Stock Market and Investing', 'Students under 13 should sign up with a parent’s email.', 'See you on the 25th,']) {
      expect(first.text).toContain(words);
    }
    expect(first.html).toContain('https://ignitefindyourfire.org/email/Launch.jpg');
    const second = renderEmail(starter('course-opening'), { audience: 'student', tokens: 'merge', values: elaine.values });
    expect(second.subject).toBe('Ignite is live! Your first course is waiting');
    expect(second.text).toContain('Open Week 1 and try the first activity.');
    expect(second.html).toContain('https://ignitefindyourfire.org/email/Release.jpg');
    const welcome = renderEmail(starter('student-onboarding'), { audience: 'student', tokens: 'merge', values: elaine.values });
    expect(welcome.html).toContain('https://ignitefindyourfire.org/email/Student%20Welcome.jpg');
    const parents = renderEmail(starter('parent-onboarding'), { audience: 'parent', tokens: 'merge', values: SAMPLE_RECIPIENTS.find((recipient) => recipient.audience === 'parent')!.values });
    expect(parents.html).toContain('https://ignitefindyourfire.org/email/Parent%20Welcome.jpg');
    const finished = renderEmail(starter('course-completion'), { audience: 'student', tokens: 'merge', values: elaine.values });
    expect(finished.html).toContain('https://ignitefindyourfire.org/email/Course%20Completion.jpg');
  });

  it('names Sol in the launch and onboarding emails, and tells parents about self-paced courses only', () => {
    for (const [id, audience] of [['holiday-launch', 'student'], ['student-onboarding', 'student'], ['parent-onboarding', 'parent'], ['course-opening', 'student']] as const) {
      const { text } = renderEmail(starter(id), { audience, tokens: 'raw' });
      expect(text, id).toMatch(/\bSol\b/);
      expect(text, id).toMatch(/AI (learning )?helper/);
      // Only the onboarding emails mention Ask Sol, the chat, which was switched on for every student later.
      if (!id.endsWith('-onboarding')) expect(text, id).not.toMatch(/ask sol|chat/i);
    }
    const parents = renderEmail(starter('parent-onboarding'), { audience: 'parent', tokens: 'raw' }).text;
    expect(parents).toContain('Every course is self-paced');
    expect(parents).not.toMatch(/live (course|class)|meet together|staying safe online/i);
  });

  it('leaves dates and results that nobody has supplied as merge fields, never as made-up values', () => {
    const emptyHanded = renderEmail(withBlocks(block('text', { html: '<p>Starts: {{launch_date}}</p>' })), { audience: 'student', tokens: 'merge', values: {} }).text;
    expect(emptyHanded).toContain('Starts: to be announced');
    expect(SAMPLE_RECIPIENTS.every((recipient) => recipient.values.launch_date === undefined)).toBe(true);
  });
});

describe('announcement boxes', () => {
  it('all have the one orange look, whatever colours an older save kept', () => {
    const box = block('callout', { title: 'Good to know', html: '<p>Courses are free.</p>' });
    const older = { ...box, tone: 'success', label: 'Old label', fill: '#EFFAE3', accent: '#58CC02' } as EmailBlock;
    const [now, before] = [box, older].map((item) => renderEmail(normalizeTemplate(withBlocks(item)), { audience: 'student', tokens: 'merge', values: {} }));
    expect(now.html).toContain('background-color:#FFF1E4;border-left:6px solid #F07B2A;');
    expect(before.html).toBe(now.html);
    expect(before.text).toBe(now.text);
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
    expect(counterpart('elaine', 'parent').id).toBe('michael');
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

  it('ends with "Find your fire." in bold Poppins and Ignite’s contact@ address', () => {
    const footer = block('footer', {});
    expect(footer.tagline).toBe('Find your fire.');
    expect(footer.contactEmail).toBe('contact@ignitefindyourfire.org');
    const template = { ...withBlocks(footer), theme: { ...createTemplate('Test').theme, headingFont: 'georgia' as const, bodyFont: 'arial' as const } };
    const { html, text } = renderEmail(template, { audience: 'student', tokens: 'raw' });
    expect(html).toMatch(/<p[^>]*font-family:'Poppins',[^>]*font-weight:700;[^>]*>Find your fire\.<\/p>/);
    expect(html).toContain('family=Poppins:wght@600;700');
    expect(html).toContain('href="mailto:contact@ignitefindyourfire.org"');
    expect(html).not.toContain('gmail.com');
    expect(text).toContain('Contact: contact@ignitefindyourfire.org');
    for (const starter of STARTER_TEMPLATES) {
      for (const entry of starter.blocks) {
        if (entry.type === 'footer') expect(entry.contactEmail, starter.id).toBe('contact@ignitefindyourfire.org');
        if (entry.type === 'footer' && entry.tagline) expect(entry.tagline, starter.id).toBe('Find your fire.');
      }
    }
  });

  it('shows Ignite’s mailing address in every starter’s footer, so the pre-send check has no address to ask for', () => {
    const address = '1401 21st St, Ste R, Sacramento, CA 95811';
    expect(block('footer', {}).address).toBe(address);
    for (const template of STARTER_TEMPLATES) {
      for (const audience of AUDIENCES) {
        const { html, text } = renderEmail(template, { audience, tokens: 'raw' });
        expect(html, template.id).toContain(address);
        expect(text, template.id).toContain(address);
        expect(preflight(template, audience).some((check) => check.message.includes('mailing address')), template.id).toBe(false);
      }
    }
    // A footer with the address taken out is still flagged.
    const bare = withBlocks(block('text', { html: '<p>Hi</p>' }), block('footer', { address: '' }));
    expect(preflight(bare, 'student').some((check) => check.message.includes('mailing address'))).toBe(true);
  });

  it('keeps the mailing address from turning into a blue map link in Gmail and Apple Mail', () => {
    const { html, text } = renderEmail(withBlocks(block('footer', {})), { audience: 'student', tokens: 'raw' });
    // The address is already inside a link that goes nowhere, and takes the footer's own colour with no underline.
    expect(html).toMatch(/<p class="em-address[^"]*"[^>]*><a style="color:inherit;text-decoration:none;">1401 21st St, Ste R, Sacramento, CA 95811<\/a><\/p>/);
    expect(html).toContain('.em-address a{color:inherit !important;text-decoration:none !important;}');
    expect(text).toContain('1401 21st St, Ste R, Sacramento, CA 95811');
  });

  it('brings a template saved with the earlier tagline and address up to date, and leaves other wording alone', async () => {
    const saved = {
      ...withBlocks(
        block('footer', { tagline: 'Student-led. Mentor-powered. Free for every student.', contactEmail: 'ignitefindyourfire@gmail.com' }),
        block('footer', { tagline: 'Our own words', contactEmail: 'someone@example.org' }),
        block('text', { html: '<p>Email <a href="mailto:ignitefindyourfire@gmail.com">ignitefindyourfire@gmail.com</a> or <a href="mailto:someone@example.org">someone@example.org</a>.</p>' }),
      ),
      replyTo: 'ignitefindyourfire@gmail.com',
    };
    const storage = memory({ [TEMPLATE_STORAGE_KEY]: JSON.stringify({ version: 1, templates: [saved, { ...saved, id: 'other', replyTo: 'someone@example.org' }] }) });
    const [template, other] = await createLocalTemplateStore(storage).list();
    const [first, second, third] = template.blocks;
    expect(first).toMatchObject({ tagline: 'Find your fire.', contactEmail: 'contact@ignitefindyourfire.org' });
    expect(second).toMatchObject({ tagline: 'Our own words', contactEmail: 'someone@example.org' });
    expect(third).toMatchObject({ html: '<p>Email <a href="mailto:contact@ignitefindyourfire.org">contact@ignitefindyourfire.org</a> or <a href="mailto:someone@example.org">someone@example.org</a>.</p>' });
    expect(template.replyTo).toBe('contact@ignitefindyourfire.org');
    expect(other.replyTo).toBe('someone@example.org');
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
    expect(await store.list()).toHaveLength(15);

    await store.remove('unsubscribe-confirmation');
    await store.remove(copy.id);
    expect(await store.list()).toHaveLength(13);
    const restored = await store.restoreStarters();
    expect(restored).toHaveLength(14);
    // Restoring puts back what was deleted and leaves edited starters alone.
    expect(restored.find((template) => template.id === 'holiday-launch')!.subject).toBe('A new subject');
  });

  it('stops showing a retired starter that a browser saved earlier, and never restores it', async () => {
    const saved = [{ ...createTemplate('Weekly'), id: 'weekly-progress' }, { ...createTemplate('Recap'), id: 'campfire-recap' }, { ...createTemplate('Got it'), id: 'application-confirmation' }, { ...createTemplate('Mine'), id: 'mine' }];
    const store = createLocalTemplateStore(memory({ [TEMPLATE_STORAGE_KEY]: JSON.stringify({ version: 1, templates: saved }) }));
    expect((await store.list()).map((template) => template.id)).toEqual(['mine']);
    expect((await store.restoreStarters()).map((template) => template.id)).not.toEqual(expect.arrayContaining(['weekly-progress']));
  });

  it('opens unreadable or older saved data without losing it', async () => {
    expect(await createLocalTemplateStore(memory({ [TEMPLATE_STORAGE_KEY]: '{not json' })).list()).toHaveLength(14);
    const old = { ...createTemplate('Old'), blocks: [{ id: 'c1', type: 'course', title: 'Algebra' }, { id: 'x1', type: 'hologram' }] };
    const [opened] = await createLocalTemplateStore(memory({ [TEMPLATE_STORAGE_KEY]: JSON.stringify({ version: 1, templates: [old] }) })).list();
    expect(opened.blocks).toHaveLength(1);
    expect(opened.blocks[0]).toMatchObject({ type: 'course', title: 'Algebra', layout: 'stacked', surface: 'card' });
    expect(() => renderEmail(opened, { audience: 'student', tokens: 'raw' })).not.toThrow();
  });
});

describe('Moodle storage', () => {
  // A pretend Moodle: it answers the plugin's one web service function the way lib/ajax/service.php does,
  // and keeps templates as the JSON text it was sent, as the plugin does.
  const moodle = () => {
    const site = {
      sesskey: 'key-1',
      signedIn: true,
      rows: new Map<string, { revision: number; modified: number; template: string }>(),
      removed: [] as string[],
      requests: [] as { url: string; action: string; payload: Record<string, unknown> }[],
      renewals: 0,
    };
    const fail = (errorcode: string, message: string) => [{ error: true, exception: { errorcode, message } }];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === 'https://learn.test/renew') {
        site.renewals += 1;
        return new Response(JSON.stringify({ sesskey: site.sesskey }));
      }
      const [{ index, methodname, args }] = JSON.parse(String(init?.body)) as [{ index: number; methodname: string; args: { action: string; payload: string } }];
      expect([init?.method, index, methodname, typeof args.payload]).toEqual(['POST', 0, MOODLE_FUNCTION, 'string']);
      const payload = JSON.parse(args.payload) as Record<string, unknown>;
      site.requests.push({ url, action: args.action, payload });
      const answer = () => {
        if (new URL(url).searchParams.get('sesskey') !== site.sesskey) return fail('invalidsesskey', 'Incorrect sesskey submitted');
        if (!site.signedIn) return fail('servicerequireslogin', 'You are not logged in');
        if (args.action === 'list') {
          return { templates: [...site.rows].map(([id, row]) => ({ id, ...row })), removed: site.removed };
        }
        if (args.action === 'save') {
          const id = String(payload.id);
          const row = site.rows.get(id);
          if (row && row.revision !== payload.base) return fail('conflict', 'Someone else has saved this template since you opened it.');
          const next = { revision: (row?.revision ?? 0) + 1, modified: 1_800_000_000 + site.requests.length, template: String(payload.template) };
          site.rows.set(id, next);
          return { revision: next.revision, modified: next.modified };
        }
        if (args.action === 'addpicture') {
          return { id: '123456789', name: 'sol.png', type: 'image/png', url: 'https://learn.test/pluginfile.php/1/local_ignite_emails/art/123456789/sol.png', width: 40, height: 30, bytes: 99, created: 1_800_000_000 };
        }
        return { ok: true };
      };
      const result = answer();
      return new Response(JSON.stringify(Array.isArray(result) ? result : [{ error: false, data: JSON.stringify(result) }]));
    }) as typeof fetch;
    const call = createMoodleCall({ service: 'https://learn.test/lib/ajax/service.php', sesskey: 'key-1', renew: 'https://learn.test/renew' }, fetcher);
    return { site, fetcher, call, store: createMoodleTemplateStore(call) };
  };

  it('shows the starters on a new site without saving anything, and hides deleted ones', async () => {
    const { site, store } = moodle();
    const listed = await store.list();
    expect(listed.map((template) => template.id)).toEqual(STARTER_TEMPLATES.map((template) => template.id));
    expect(listed.every((template) => template.revision === undefined)).toBe(true);
    expect(site.requests.map((request) => request.action)).toEqual(['list']);
    expect(site.requests[0].url).toBe(`https://learn.test/lib/ajax/service.php?sesskey=key-1&info=${MOODLE_FUNCTION}`);
    site.removed.push('course-opening');
    expect((await store.list()).map((template) => template.id)).not.toContain('course-opening');
  });

  it('saves a template as exact JSON text, and reads it back with the version it is at', async () => {
    const { site, store } = moodle();
    const saved = await store.save({ ...starter('holiday-launch'), subject: 'Courses open “soon” & more' });
    expect(saved).toMatchObject({ id: 'holiday-launch', revision: 1, subject: 'Courses open “soon” & more' });
    const sent = site.requests[0].payload;
    expect(sent).toMatchObject({ id: 'holiday-launch', base: 0 });
    expect(typeof sent.template).toBe('string');
    expect(JSON.parse(String(sent.template))).not.toHaveProperty('revision');
    const [first, ...rest] = await store.list();
    expect(first).toMatchObject({ id: 'holiday-launch', revision: 1, subject: 'Courses open “soon” & more', updatedAt: saved.updatedAt });
    expect(first.blocks).toEqual(saved.blocks);
    expect(rest).toHaveLength(STARTER_TEMPLATES.length - 1);
    expect((await store.save({ ...first, name: 'Renamed' })).revision).toBe(2);
  });

  it('never overwrites a teammate: an older copy is refused even after this page has re-read the library', async () => {
    const { site, fetcher, store } = moodle();
    const mine = await store.save(starter('course-completion'));
    // A teammate, on their own computer, opens the saved version and saves a change.
    const teammate = createMoodleTemplateStore(createMoodleCall({ service: 'https://learn.test/lib/ajax/service.php', sesskey: 'key-1' }, fetcher));
    const theirs = (await teammate.list()).find((template) => template.id === 'course-completion')!;
    await teammate.save({ ...theirs, subject: 'From the teammate' });
    // This page re-reads the library in the background, as it does when the tab is looked at again.
    expect((await store.list()).find((template) => template.id === 'course-completion')).toMatchObject({ revision: 2, subject: 'From the teammate' });
    // The copy still open in the editor is based on version 1, so saving it is refused.
    await expect(store.save({ ...mine, subject: 'From me' })).rejects.toThrow('Someone else has saved this template since you opened it.');
    expect(JSON.parse(site.rows.get('course-completion')!.template)).toMatchObject({ subject: 'From the teammate' });
    // A duplicate of that work is a new template, so it saves.
    const copy = await store.save(duplicateTemplate({ ...mine, subject: 'From me' }));
    expect(copy).toMatchObject({ revision: 1, subject: 'From me' });
    expect(copy.id).not.toBe('course-completion');
  });

  it('picks up a new session key after signing in again, and says so plainly when signed out', async () => {
    const { site, store } = moodle();
    site.signedIn = false;
    await expect(store.list()).rejects.toThrow('Your Moodle sign-in has ended. Sign in to Moodle again in another tab, then come back and try again.');
    // Signing in again in another tab starts a new session with a new key.
    site.signedIn = true;
    site.sesskey = 'key-2';
    expect(await store.list()).toHaveLength(STARTER_TEMPLATES.length);
    expect(site.requests.at(-1)!.url).toContain('sesskey=key-2');
    const before = site.renewals;
    await store.list();
    expect(site.renewals).toBe(before);
  });

  it('reports an unreachable site without a technical error', async () => {
    const offline = createMoodleCall({ service: 'https://learn.test/lib/ajax/service.php', sesskey: 'k' }, (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch);
    await expect(offline('list')).rejects.toThrow('Moodle could not be reached. Check your connection and try again.');
    const broken = createMoodleCall({ service: 'https://learn.test/lib/ajax/service.php', sesskey: 'k' }, (async () => new Response('<html>502</html>')) as typeof fetch);
    await expect(broken('list')).rejects.toThrow('Moodle could not do that. Reload the page and try again.');
  });

  it('uploads a picture to Moodle and uses its web address in the email', async () => {
    const { site, call } = moodle();
    const asset = await createMoodleAssetStore(call).add({ id: 'local', name: 'sol.png', type: 'image/png', dataUrl: 'data:image/png;base64,QUJD', width: 40, height: 30, bytes: 3, createdAt: '' });
    expect(site.requests[0]).toMatchObject({ action: 'addpicture', payload: { name: 'sol.png', content: 'QUJD' } });
    expect(uploadSrc(asset)).toBe('https://learn.test/pluginfile.php/1/local_ignite_emails/art/123456789/sol.png');
    expect(uploadPreview(asset)).toBe(uploadSrc(asset));
    const html = renderEmail(withBlocks(block('image', { src: uploadSrc(asset), alt: 'Sol' })), { audience: 'student', tokens: 'merge', values: elaine.values }).html;
    expect(html).toContain('src="https://learn.test/pluginfile.php/1/local_ignite_emails/art/123456789/sol.png"');
  });
});

describe('delivery boundary', () => {
  it('cannot send: the only provider reports that sending is not connected', async () => {
    expect(SES_PLAN).toMatchObject({ provider: 'Amazon SES', region: 'us-east-2', connected: false, sender: { name: 'Ignite Education', email: 'mail@ignitefindyourfire.org' } });
    expect(notConnectedProvider.connected).toBe(false);
    expect((await notConnectedProvider.send(buildOutboundEmail(starter('holiday-launch'), elaine))).status).toBe('not-connected');
  });

  it('prepares a complete message and an Amazon SES template for later', () => {
    const message = buildOutboundEmail(starter('course-completion'), elaine);
    expect(message).toMatchObject({ from: 'Ignite Education <mail@ignitefindyourfire.org>', to: 'elaine@example.com', subject: 'You completed Productivity, Time Management & Organization!' });
    expect(message.headers).toEqual({ 'List-Unsubscribe': '<https://example.com/unsubscribe/sample>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
    expect(buildOutboundEmail(starter('holiday-launch'), elaine).replyTo).toBe('contact@ignitefindyourfire.org');
    expect(formatSender('Ignite, Education', 'a@b.org')).toBe('"Ignite, Education" <a@b.org>');
    const ses = buildSesTemplate(starter('course-completion'), 'parent');
    expect(ses.TemplateName).toBe('ignite-course-completion-congratulations-parent');
    expect(ses.TemplateContent.Subject).toBe('{{#if student_name}}{{student_name}}{{else}}Your student{{/if}} completed {{#if course_name}}{{course_name}}{{else}}an Ignite course{{/if}}!');
    expect(ses.TemplateContent.Html).toContain('{{unsubscribe_link}}');
  });
});
