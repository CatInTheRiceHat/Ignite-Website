import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildHubEmail, buildHubReminder, HUB_REMINDER, HUB_WELCOME, hubEmailFile } from '../../server/email/hubWelcome';

describe('the emails the Learning Hub sends by itself', () => {
  it.each(HUB_WELCOME)('$file is the current $starter email (if not: npm run build:welcome-emails)', ({ starter, audience, file }) => {
    expect(readFileSync(resolve(__dirname, '../..', file), 'utf8')).toBe(hubEmailFile(buildHubEmail(starter, audience)));
  });

  it.each(HUB_WELCOME)('$starter leaves only fields the Hub fills in, and offers no unsubscribe link', ({ starter, audience }) => {
    const email = buildHubEmail(starter, audience);
    expect(Object.keys(email.fallbacks).every((key) => ['first_name', 'student_name', 'course_name', 'dashboard_link'].includes(key))).toBe(true);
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

  it('tells students and parents about safety', () => {
    expect(buildHubEmail('student-onboarding', 'student').text).toContain('Learn safely');
    expect(buildHubEmail('parent-onboarding', 'parent').text).toContain('Safety comes first');
  });
});
