import { isUpload } from './assets';
import { BLOCK_INFO } from './blocks';
import { findTokens } from './mergeFields';
import { safeHref } from './richText';
import { subjectFor, visibleBlocks } from './render';
import type { Audience, EmailBlock, EmailTemplate } from './types';

// Checks to run before an email is exported or sent. They catch the things that are easy to miss
// in a preview: a missing unsubscribe link, a picture that only exists in this browser, and so on.
export type CheckLevel = 'error' | 'warning' | 'info';
export interface Check { level: CheckLevel; message: string; blockId?: string }

/** Gmail hides the end of any email larger than this. */
export const GMAIL_CLIP_BYTES = 102 * 1024;

function strings(block: EmailBlock): string[] {
  const values: string[] = [];
  const visit = (value: unknown) => {
    if (typeof value === 'string') values.push(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(block);
  return values;
}

export function preflight(template: EmailTemplate, audience: Audience, htmlBytes = 0): Check[] {
  const checks: Check[] = [];
  const add = (level: CheckLevel, message: string, blockId?: string) => checks.push({ level, message, blockId });
  const blocks = visibleBlocks(template, audience);
  const { subject, preheader } = subjectFor(template, audience);
  const name = (block: EmailBlock) => BLOCK_INFO[block.type].label;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(template.senderEmail.trim())) add('error', 'The sender needs a full email address.');
  if (!template.senderName.trim()) add('warning', 'Add a sender name, so inboxes show who the email is from.');
  if (!subject.trim()) add('error', 'Add a subject line.');
  else if (subject.length > 70) add('info', `The subject is ${subject.length} characters. Phones cut off subjects after about 40 to 70.`);
  if (!preheader.trim()) add('warning', 'Add preview text. Without it, inboxes show the first words of the email instead.');

  let unsubscribe = false;
  const used = new Map<string, boolean>();
  for (const value of [subject, preheader]) for (const token of findTokens(value)) used.set(token.key, token.known);

  for (const block of blocks) {
    const all = strings(block);
    for (const value of all) for (const token of findTokens(value)) used.set(token.key, token.known);
    if (all.some((value) => value.includes('{{unsubscribe_link'))) unsubscribe = true;

    if (block.type === 'logo' || block.type === 'banner' || block.type === 'image') {
      if (!block.src) add('error', `${name(block)} has no picture yet.`, block.id);
      else if (!block.alt.trim()) add('info', `${name(block)} has no description. That is fine for decoration; otherwise describe it for people who can’t see it.`, block.id);
    }
    for (const src of [block.type === 'callout' || block.type === 'course' ? block.imageSrc : '', 'src' in block ? block.src : '']) {
      if (src && isUpload(src)) add('warning', `${name(block)} uses a picture saved only in this browser. Put it online and paste its web address before a real send.`, block.id);
    }
    if (block.type === 'button') {
      if (!block.label.trim()) add('error', 'A button has no label.', block.id);
      if (!safeHref(block.href)) add('error', `The “${block.label || 'unnamed'}” button needs a link.`, block.id);
    }
    if (block.type === 'course' && !block.title.trim()) add('warning', 'The course card has no title.', block.id);
    if (block.type === 'social' && !block.links.some((link) => safeHref(link.url))) add('info', 'The social links block has no links yet, so it won’t appear.', block.id);
    if (block.type === 'footer') {
      if (block.showUnsubscribe) unsubscribe = true;
      if (!block.address.trim()) add('warning', 'Add Ignite’s mailing address to the footer. Anti-spam law asks for a postal address on bulk email.', block.id);
    }
  }

  if (!blocks.some((block) => block.type === 'footer')) add('warning', 'There is no footer. Readers expect to see who sent the email and why.');
  if (!unsubscribe) {
    if (template.category === 'Account') add('info', 'No unsubscribe link, which is expected for a one-time confirmation.');
    else add('error', 'There is no unsubscribe link. Turn it on in the footer before sending this to a list.');
  }
  for (const [key, known] of used) {
    if (!known) add('warning', `{{${key}}} is not a merge field Email Studio knows, so it would be sent exactly as written.`);
  }
  if (used.has('launch_date')) add('info', 'This email uses {{launch_date}}. Set the real date for the campaign, or it reads “to be announced”.');
  if (used.has('account_setup_link')) add('info', 'This email uses {{account_setup_link}}. Set the real sign-up address for the campaign, or it opens the Learning Hub home page.');
  if (htmlBytes > GMAIL_CLIP_BYTES) add('warning', `The email is ${Math.round(htmlBytes / 1024)} KB. Gmail hides the end of emails over 102 KB.`);

  const order: Record<CheckLevel, number> = { error: 0, warning: 1, info: 2 };
  return checks.sort((a, b) => order[a.level] - order[b.level]);
}

/** Merge fields used by the template for this audience, in the order they first appear. */
export function fieldsUsed(template: EmailTemplate, audience: Audience): string[] {
  const { subject, preheader } = subjectFor(template, audience);
  const keys = new Set<string>();
  for (const value of [subject, preheader, ...visibleBlocks(template, audience).flatMap(strings)]) {
    for (const token of findTokens(value)) keys.add(token.key);
  }
  if (visibleBlocks(template, audience).some((block) => block.type === 'footer' && block.showUnsubscribe)) keys.add('unsubscribe_link');
  return [...keys];
}
