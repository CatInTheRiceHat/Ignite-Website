import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { REFERRAL_MILESTONES, REFERRAL_MOST } from '../src/data/referrals';

test('the website promises the gift cards the Learning Hub gives', () => {
  const hub = readFileSync(new URL('../moodle/local/ignite/classes/family_rewards.php', import.meta.url), 'utf8');
  const usual = hub.match(/const USUAL = \[(.*?)\];/s)![1];
  const listed = [...usual.matchAll(/'friends' => (\d+), 'amount' => (\d+), 'currency' => 'USD', 'on' => true/g)]
    .map(([, students, gift]) => ({ students: Number(students), gift: Number(gift) }));
  expect(REFERRAL_MILESTONES).toEqual(listed);
});

test('one person can earn $2,500 at most, with 5,000 students', () => {
  expect(REFERRAL_MOST).toBe(2500);
  expect(REFERRAL_MILESTONES.at(-1)!.students).toBe(5000);
});
