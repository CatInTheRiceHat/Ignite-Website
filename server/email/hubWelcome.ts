import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findTokens, mergeField } from '../../src/lib/email/mergeFields';
import { renderEmail } from '../../src/lib/email/render';
import { STARTER_TEMPLATES } from '../../src/lib/email/templates';
import type { Audience, EmailTemplate } from '../../src/lib/email/types';

// The emails the Learning Hub sends by itself, drawn ahead of time: the two welcome emails for a student's first visit,
// the one that comes with a certificate, and the one that brings a donor their gift code.
//
// Moodle cannot run the email renderer, so each email is drawn here with its {{merge fields}} left in, and the
// plugin (moodle/local/ignite_emails) fills them in for one person when it sends.

export const HUB_WELCOME: { starter: string; audience: Audience; file: string }[] = [
  { starter: 'student-onboarding', audience: 'student', file: 'moodle/local/ignite_emails/mail/student.json' },
  { starter: 'parent-onboarding', audience: 'parent', file: 'moodle/local/ignite_emails/mail/parent.json' },
  { starter: 'course-completion', audience: 'student', file: 'moodle/local/ignite_emails/mail/certificate.json' },
  { starter: 'gift-code', audience: 'student', file: 'moodle/local/ignite_emails/mail/gift.json' },
];

/**
 * The emails of Ignite Family Referrals. The Hub sends them to a parent or guardian, or to a college student who takes part with their
 * own address. They can ask for no more of them, so these keep their unsubscribe link. The Ignite plugin (local_ignite, family_mail)
 * decides who gets which.
 */
export const HUB_FAMILY: { starter: string; audience: Audience; file: string }[] = ['verify', 'welcome', 'access', 'milestone', 'claim', 'sent']
  .flatMap((kind) => [
    { starter: `family-${kind}`, audience: 'parent' as const, file: `moodle/local/ignite_emails/mail/family-${kind}.json` },
    { starter: `family-${kind}`, audience: 'student' as const, file: `moodle/local/ignite_emails/mail/family-${kind}-student.json` },
  ]);

/**
 * The reminder the Hub sends an hour after someone stopped halfway through signing up. It is no starter: finish-account.json is a
 * copy of the "Finish your account reminder" saved in the Hub's Email Studio, so a change made there has to be copied here.
 */
export const HUB_REMINDER: { audience: Audience; file: string } = { audience: 'student', file: 'moodle/local/ignite_emails/mail/finish.json' };

export interface HubEmail { starter: string; subject: string; fallbacks: Record<string, string>; html: string; text: string }

// The renderer writes the year itself. A year no email mentions marks the spot, so the footer never shows an old one.
const YEAR = '2999';
const markYear = (text: string) => text.replaceAll(YEAR, '{{current_year}}');

export function buildHubEmail(starter: string, audience: Audience): HubEmail {
  const found = STARTER_TEMPLATES.find((template) => template.id === starter);
  if (!found) throw new Error(`There is no starter email called ${starter}`);
  if (HUB_FAMILY.some((email) => email.starter === starter)) return drawHubEmail(starter, found, audience);
  // These go out once each and are about the person's own account, so there is no list to unsubscribe from.
  const template: EmailTemplate = {
    ...found,
    blocks: found.blocks.map((block) => (block.type === 'footer' ? { ...block, showUnsubscribe: false } : block)),
  };
  return drawHubEmail(starter, template, audience);
}

export function buildHubReminder(): HubEmail {
  const saved = readFileSync(fileURLToPath(new URL('./finish-account.json', import.meta.url)), 'utf8');
  return drawHubEmail('finish-account', JSON.parse(saved) as EmailTemplate, HUB_REMINDER.audience);
}

function drawHubEmail(starter: string, template: EmailTemplate, audience: Audience): HubEmail {
  const drawn = renderEmail(template, { audience, tokens: 'raw', colorScheme: 'auto', now: new Date(`${YEAR}-06-15T12:00:00Z`) });
  const email = { subject: drawn.subject, html: markYear(drawn.html), text: markYear(drawn.text) };
  const fallbacks: Record<string, string> = {};
  for (const { key } of findTokens(`${email.subject} ${email.html} ${email.text}`)) {
    const field = mergeField(key);
    if (!field) throw new Error(`${starter} uses {{${key}}}, which the Hub cannot fill in`);
    fallbacks[key] = field.fallback;
  }
  return { starter, subject: email.subject, fallbacks, html: email.html, text: email.text };
}

export const hubEmailFile = (email: HubEmail) => `${JSON.stringify(email, null, 2)}\n`;