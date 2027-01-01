import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { HUB_GUIDE } from '../../server/sol/hub';
import { relevantKnowledge } from '../../server/sol/knowledge';
import { COMMENT_INSTRUCTIONS, GRADING_INSTRUCTIONS, MENTOR_INSTRUCTIONS } from '../../server/sol/mentor';

const plugin = (file: string) => readFileSync('moodle/local/ignite/' + file, 'utf8');

it('gives the guide to the Hub to the chat and to replies under lessons', () => {
  for (const words of [MENTOR_INSTRUCTIONS, COMMENT_INSTRUCTIONS]) expect(words).toContain(HUB_GUIDE);
  expect(GRADING_INSTRUCTIONS).not.toContain(HUB_GUIDE);
});

it.each(['What is hall of fame and how do students get selected for that?', 'How do I get in the Hall of Flames?', 'What are Embers for?', 'How do Matches work?'])(
  'gives it to the website chat for "%s"', question => {
    expect(relevantKnowledge(question).map(entry => entry.id)).toContain('hub');
  });

it('leaves it out of questions that are not about the Hub', () => {
  for (const question of ['Who are the cofounders?', 'Is Ignite a nonprofit?']) expect(relevantKnowledge(question).map(entry => entry.id)).not.toContain('hub');
});

it('says the same as the plugin', () => {
  const fuse = plugin('classes/fuse.php');
  expect(fuse).toContain('DEFAULT_GOAL = 300;'); expect(HUB_GUIDE).toContain('300 XP long');
  expect(fuse).toContain('DEFAULT_BLAST = 150;'); expect(HUB_GUIDE).toContain('150 Team XP');
  expect(fuse).toContain('DROPS = [20, 30, 50];'); expect(HUB_GUIDE).toContain('20, 30 and 50 Embers');
  expect(fuse).toContain('PLACES = [1 => 100, 2 => 50, 3 => 30];'); expect(HUB_GUIDE).toContain('100 for 1st place, 50 for 2nd, 30 for 3rd');
  const xp = plugin('classes/xp.php');
  expect(xp).toContain('DEFAULT_AWARD = 20;'); expect(HUB_GUIDE).toContain('earns 20 XP');
  expect(xp).toContain('DEFAULT_OPEN = 5;'); expect(xp).toContain('OPEN_DAILY = 5;'); expect(HUB_GUIDE).toContain('earns 5 XP, for the first five in a day');
  expect(xp).toContain('DEFAULT_OPEN_MONTH = 100;'); expect(HUB_GUIDE).toContain('up to 100 XP a month');
  const campfire = plugin('classes/campfire.php');
  expect(campfire).toContain('TOP = 10;'); expect(HUB_GUIDE).toContain('top 10 earners');
  expect(campfire).toContain('CUTS = [150 => 150, 100 => 100, 0 => 50];'); expect(HUB_GUIDE).toContain('50 to 150 Team XP behind');
  expect(plugin('classes/ballot.php')).toContain('DAYS = 14;'); expect(HUB_GUIDE).toContain('about two weeks');
  expect(plugin('classes/shop.php')).toContain('DEFAULT_MINIMUM = 500;'); expect(HUB_GUIDE).toContain('at least 500 Embers');
  const words = plugin('lang/en/local_ignite.php');
  for (const [key, label] of [['hall_title', 'Hall of Flame'], ['hall_tag', 'Torchbearer'], ['torchboard_title', 'Matches'], ['certificate_get', 'Get Certificate'], ['changeteams', 'Change Teams']]) {
    expect(words).toContain(`$string['${key}'] = '${label}';`); expect(HUB_GUIDE).toContain(label);
  }
});
