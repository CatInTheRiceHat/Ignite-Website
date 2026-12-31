import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildHubEmail, buildHubReminder, HUB_FAMILY, HUB_REMINDER, HUB_WELCOME, hubEmailFile } from '../../server/email/hubWelcome';

describe('the emails the Learning Hub sends by itself', () => {
  it.each([...HUB_WELCOME, ...HUB_FAMILY])('$file is the current $starter email (if not: npm run build:welcome-emails)', ({ starter, audience, file }) => {
    expect(readFileSync(resolve(__dirname, '../..', file), 'utf8')).toBe(hubEmailFile(buildHubEmail(starter, audience)));
  });

  it.each(HUB_WELCOME)('$starter leaves only fields the Hub fills in, and offers no unsubscribe link', ({ starter, audience }) => {
    const email = buildHubEmail(starter, audience);
    expect(Object.keys(email.fallbacks).every((key) => ['first_name', 'student_name', 'course_name', 'dashboard_link', 'ember_count', 'gift_code', 'redeem_link'].includes(key))).toBe(true);
    expect(email.html).toContain('© {{current_year}} Ignite');
    expect(`${email.html}${email.text}`).not.toMatch(/unsubscribe|2999/i);
    expect(email.html).toContain('1401 21st St');
  });

  it('does not tell a student who has just signed in to sign in, or to pick interests on a page Home does not link to', () => {
    expect(buildHubEmail('student-onboarding', 'student').text).not.toMatch(/sign in to the learning hub|up to three interests/i);
  });

  it('the reminder file is the current finish-account.json (if not: npm run build:welcome-emails)', () => {
    expect(readFileSync(resolve(__dirname, '../..', HUB_REMINDER.file), 'utf8')).toBe(hubEmailFile(buildHubReminder()));
  });

  it('the reminder leaves only fields the Hub fills in, keeps its unsubscribe link and shows only hosted pictures', () => {
    const email = buildHubReminder();
    expect(Object.keys(email.fallbacks).sort()).toEqual(['dashboard_link', 'first_name', 'unsubscribe_link']);
    expect(email.html).toContain('href="{{unsubscribe_link}}"');
    expect(email.html).toContain('© {{current_year}} Ignite');
    expect(`${email.html}${email.text}`).not.toMatch(/2999|upload:/);
    expect(email.html).toContain('1401 21st St');
  });

  it('says that the certificate is attached', () => {
    expect(buildHubEmail('course-completion', 'student').text).toContain('Your certificate is attached. You earned it!');
  });

  it('gives a donor the code, what it is worth and how to use it, and no second thank-you', () => {
    const { subject, html, text } = buildHubEmail('gift-code', 'student');
    expect(subject).toBe('Your Ignite Embers Are Here! 🔥');
    // On a line of its own, so it can be selected and copied.
    expect(text).toMatch(/^\{\{gift_code\}\}$/m);
    expect(text).toContain('{{ember_count}} Embers');
    expect(html).toContain('href="{{redeem_link}}"');
    expect(html).toContain('/email/Donation.jpg');
    expect(text).toContain('How to Share It');
    expect(text).toContain('Have a Gift Code?');
    expect(text).toContain('contact@ignitefindyourfire.org');
    expect(text).not.toMatch(/thank/i);
  });

  it.each(HUB_FAMILY)('$starter leaves only fields the Hub fills in, and keeps its unsubscribe link', ({ starter, audience }) => {
    const { subject, html, text, fallbacks } = buildHubEmail(starter, audience);
    const link = { 'family-verify': 'confirm_link', 'family-claim': 'claim_link' }[starter] ?? 'progress_link';
    const own = { 'family-welcome': ['first_name', 'referral_link', 'gift_milestones'], 'family-milestone': ['gift_reward', 'friend_count'], 'family-claim': ['gift_reward'], 'family-sent': ['gift_reward', 'gift_sender'] }[starter] ?? [];
    expect(Object.keys(fallbacks).filter((key) => key !== 'student_name').sort()).toEqual([link, 'unsubscribe_link', ...own].sort());
    // One button, to the one private link this email is for.
    expect(html.match(/href="\{\{(\w+_link)\}\}"/g)?.filter((href) => !/unsubscribe|referral/.test(href)).every((href) => href.includes(link))).toBe(true);
    expect(html).toContain('href="{{unsubscribe_link}}"');
    expect(html).toContain('© {{current_year}} Ignite');
    expect(html).toContain('1401 21st St');
    expect(`${subject}${html}${text}`).not.toMatch(/2999|upload:/);
  });

  it('gives a parent the public link only in the welcome, says which one to share, and keeps the rest private', () => {
    const { text } = buildHubEmail('family-welcome', 'parent');
    expect(text).toContain('{{referral_link}}');
    expect(text).toContain('Check Referral Progress');
    expect(text).toContain('please don’t forward this email');
    for (const { starter, audience } of HUB_FAMILY.filter((email) => email.starter !== 'family-welcome')) expect(buildHubEmail(starter, audience).text).not.toContain('referral_link');
  });

  it('never speaks to a college student about a family, a parent or their student', () => {
    for (const { starter, audience } of HUB_FAMILY.filter((email) => email.audience === 'student')) {
      const { subject, text } = buildHubEmail(starter, audience);
      expect(`${subject} ${text}`.replace('because you or your student learns', ''), starter).not.toMatch(/famil(y|ies)\b|parent|guardian|your student|student_name/i);
    }
  });

  it('never says that a gift card is redeemed by opening an email', () => {
    expect(buildHubEmail('family-claim', 'parent').text).toContain('Nothing is redeemed until you confirm.');
    expect(buildHubEmail('family-milestone', 'parent').text).toContain('we’ll send you one more email');
  });

  it('tells students and parents about safety', () => {
    expect(buildHubEmail('student-onboarding', 'student').text).toContain('Learn safely');
    expect(buildHubEmail('parent-onboarding', 'parent').text).toContain('Safety comes first');
  });
});
