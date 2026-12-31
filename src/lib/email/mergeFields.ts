import { ORGANIZATION } from './brand';
import type { MergeValues } from './types';

export interface MergeField {
  key: string;
  label: string;
  group: 'Recipient' | 'Course' | 'Links' | 'Campfire and progress' | 'Donations' | 'Family referrals';
  description: string;
  /** Shown when a recipient has no value. Write {{key|other words}} in a template to use different words in one place. */
  fallback: string;
  kind: 'text' | 'url';
}

const FAMILY_PAGE = `${ORGANIZATION.learningHub}/local/ignite/family.php`;

export const MERGE_FIELDS: MergeField[] = [
  { key: 'first_name', label: 'First name', group: 'Recipient', description: 'First name of the person receiving the email.', fallback: 'there', kind: 'text' },
  { key: 'student_name', label: 'Student name', group: 'Recipient', description: 'The student the email is about.', fallback: 'your student', kind: 'text' },
  { key: 'parent_name', label: 'Parent name', group: 'Recipient', description: 'The student’s parent or guardian.', fallback: 'there', kind: 'text' },
  { key: 'course_name', label: 'Course name', group: 'Course', description: 'The course the email is about.', fallback: 'your Ignite course', kind: 'text' },
  { key: 'launch_date', label: 'Launch date', group: 'Course', description: 'When a course or the program opens. Set it for the whole campaign.', fallback: 'to be announced', kind: 'text' },
  { key: 'application_link', label: 'Application link', group: 'Links', description: 'The recipient’s own link back to their pre-enrollment form.', fallback: ORGANIZATION.preEnrollmentForm, kind: 'url' },
  { key: 'account_setup_link', label: 'Account setup link', group: 'Links', description: 'Where someone new creates their Learning Hub account.', fallback: ORGANIZATION.learningHubSignUp, kind: 'url' },
  { key: 'dashboard_link', label: 'Dashboard link', group: 'Links', description: 'The Learning Hub dashboard.', fallback: ORGANIZATION.learningHub, kind: 'url' },
  { key: 'unsubscribe_link', label: 'Unsubscribe link', group: 'Links', description: 'The recipient’s own unsubscribe link. Every email you send in bulk needs one.', fallback: '', kind: 'url' },
  { key: 'team_name', label: 'Campfire team', group: 'Campfire and progress', description: 'Candlelings, Forgelings or Lanternlings.', fallback: 'your Campfire team', kind: 'text' },
  { key: 'month_name', label: 'Month', group: 'Campfire and progress', description: 'The month a recap covers.', fallback: 'this month', kind: 'text' },
  { key: 'activities_completed', label: 'Activities completed', group: 'Campfire and progress', description: 'Activities the student finished in the period.', fallback: '–', kind: 'text' },
  { key: 'xp_earned', label: 'Regular XP earned', group: 'Campfire and progress', description: 'Regular XP the student earned in the period.', fallback: '–', kind: 'text' },
  { key: 'team_xp', label: 'Team XP', group: 'Campfire and progress', description: 'Team XP the student’s Campfire team earned in the period.', fallback: '–', kind: 'text' },
  { key: 'team_rank', label: 'Team rank', group: 'Campfire and progress', description: 'Where the student’s team finished, such as 1st.', fallback: '–', kind: 'text' },
  { key: 'champion_team', label: 'Champion team', group: 'Campfire and progress', description: 'The team that won the month’s Campfire Cup.', fallback: 'the winning team', kind: 'text' },
  { key: 'ember_count', label: 'Embers in the gift', group: 'Donations', description: 'The Embers a donor’s gift code is worth, such as 250. Only the Learning Hub fills it in.', fallback: 'your', kind: 'text' },
  { key: 'gift_code', label: 'Gift code', group: 'Donations', description: 'A donor’s own gift code. Only the Learning Hub fills it in, after the donation is confirmed.', fallback: 'your gift code', kind: 'text' },
  { key: 'redeem_link', label: 'Redeem link', group: 'Donations', description: 'The box in the Learning Hub Shop where a learner types a gift code.', fallback: `${ORGANIZATION.learningHub}/local/ignite/shop.php#gift-code`, kind: 'url' },
  // Ignite Family Referrals. Only the Learning Hub fills these in. Without a value, a private link leads to the page that sends a new one.
  { key: 'confirm_link', label: 'Join link', group: 'Family referrals', description: 'A parent’s own link to say yes to Ignite Family Referrals.', fallback: FAMILY_PAGE, kind: 'url' },
  { key: 'progress_link', label: 'Private progress link', group: 'Family referrals', description: 'A parent’s own link to their page. It is private, so never put it where others can see it.', fallback: FAMILY_PAGE, kind: 'url' },
  { key: 'claim_link', label: 'Claim link', group: 'Family referrals', description: 'A parent’s own link to confirm one gift card. It works for an hour.', fallback: FAMILY_PAGE, kind: 'url' },
  { key: 'referral_link', label: 'Public referral link', group: 'Family referrals', description: 'The link a family shares with new students. The student has the same one.', fallback: ORGANIZATION.learningHub, kind: 'url' },
  { key: 'gift_milestones', label: 'Gift card milestones', group: 'Family referrals', description: 'One sentence with the gift cards there are at the moment.', fallback: 'Your page shows every milestone and how close your family is to the next one.', kind: 'text' },
  { key: 'gift_reward', label: 'Gift card', group: 'Family referrals', description: 'What was unlocked, such as $5 gift card.', fallback: 'gift card', kind: 'text' },
  { key: 'friend_count', label: 'Qualified referrals', group: 'Family referrals', description: 'How many new students have joined with the family’s link.', fallback: 'enough', kind: 'text' },
  { key: 'gift_sender', label: 'Gift card provider', group: 'Family referrals', description: 'The company the gift card itself comes from.', fallback: 'our gift card partner', kind: 'text' },
];

const FIELD_BY_KEY = new Map(MERGE_FIELDS.map((field) => [field.key, field]));
export const mergeField = (key: string) => FIELD_BY_KEY.get(key);

/** Filled in when the email is rendered, for every recipient alike. */
const SYSTEM_FIELDS: Record<string, (now: Date) => string> = {
  current_year: (now) => String(now.getFullYear()),
};

// {{first_name}} or {{first_name|friend}}. The words after the bar replace the field's usual fallback.
const TOKEN = /\{\{\s*([A-Za-z_]\w*)\s*(?:\|([^{}]*))?\}\}/g;

/**
 * merge: fill in one recipient's values, with fallbacks for anything missing.
 * chips: keep {{placeholders}} and mark them so they stand out in the editor preview.
 * raw: keep {{placeholders}} exactly as written, for a sending service that fills them in itself.
 * ses: rewrite them as Amazon SES template variables, with fallbacks as {{#if}} blocks.
 */
export type TokenMode = 'merge' | 'chips' | 'raw' | 'ses';

export interface TokenContext {
  mode: TokenMode;
  values?: MergeValues;
  /** In ses mode, use Amazon SES's own subscription-management placeholder for the unsubscribe link. */
  sesUnsubscribe?: boolean;
  now?: Date;
}

export const escapeHtml = (text: string) => text
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CHIP_STYLE = 'background-color:#FFE3CC;color:#1A1A2E;border-radius:6px;padding:1px 6px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:0.82em;font-weight:400;white-space:nowrap;';

function fill(text: string, context: TokenContext, html: boolean): string {
  if (!text.includes('{{')) return text;
  const escape = html ? escapeHtml : (value: string) => value;
  return text.replace(TOKEN, (whole: string, key: string, inline: string | undefined) => {
    const system = SYSTEM_FIELDS[key];
    if (system) return system(context.now ?? new Date());
    const field = FIELD_BY_KEY.get(key);
    // An inline fallback inside already-escaped HTML is escaped too, so it is used as written.
    const fallback = inline !== undefined ? inline.trim() : escape(field?.fallback ?? '');
    switch (context.mode) {
      case 'merge': {
        if (!field) return whole;
        const value = context.values?.[key]?.trim();
        return value ? escape(value) : fallback;
      }
      case 'chips':
        return html ? `<span data-token="${key}" style="${CHIP_STYLE}">{{${key}}}</span>` : `{{${key}}}`;
      case 'ses': {
        if (key === 'unsubscribe_link') return context.sesUnsubscribe ? '{{amazonSESUnsubscribeUrl}}' : '{{unsubscribe_link}}';
        return fallback ? `{{#if ${key}}}{{${key}}}{{else}}${fallback}{{/if}}` : `{{${key}}}`;
      }
      default:
        return whole;
    }
  });
}

/** For subjects, plain text and attribute values. */
export const fillText = (text: string, context: TokenContext) => fill(text, context, false);
/** For text that has already been HTML-escaped. Recipient values are escaped as they go in. */
export const fillHtml = (escaped: string, context: TokenContext) => fill(escaped, context, true);

export interface TokenUse { key: string; known: boolean }

export function findTokens(text: string): TokenUse[] {
  const seen = new Map<string, TokenUse>();
  for (const match of text.matchAll(TOKEN)) {
    const key = match[1];
    if (!SYSTEM_FIELDS[key] && !seen.has(key)) seen.set(key, { key, known: FIELD_BY_KEY.has(key) });
  }
  return [...seen.values()];
}
