import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { findGuides, fixSchoolGuides, guideGroups, guideTopics, needsHelpNow } from '../src/data/fixSchoolGuides';

const asks: [string, string][] = [
  ['my friend is ignoring me', 'conflict'], ['my teacher thinks I used chatgpt', 'ai-accusation'], ['I need a job', 'intern'],
  ['I feel really anxious and stressed', 'mental-health'], ['I have 5 tests this week', 'test-load'], ['the food is gross', 'lunch'],
  ['I got the wrong grade', 'grade-appeal'], ['how do I start a robotics club', 'career-clubs'], ['someone is bullying me online', 'harassment'],
  ['my parents never ask about school', 'parents'], ['can they take my phone', 'student-rights'], ['the bathroom is dirty', 'bathroom-gross'],
  ['I need more time on my essay', 'extension'], ['my homework is late', 'extension'], ['I want a mentor', 'mentor'], ['I am always tired', 'naptime'],
  ['my freind is ignorng me', 'conflict'], ['intership', 'intern'], ['bulyling', 'harassment'], ['got blamed for cheeting with turnitin', 'ai-accusation'],
  ['cafateria is nasty', 'lunch'], ['no soap ever', 'bathroom-gross'], ['too much homework and exams im overwhelmed', 'test-load'],
];

describe('fix.school guides', () => {
  it.each(asks)('finds a guide for "%s"', (ask, path) => {
    expect(findGuides(ask).map((guide) => guide.path)).toContain(path);
  });
  it('says so when nothing fits', () => expect(findGuides('zebra')).toEqual([]));
  it('lists every guide once', () => expect(new Set(fixSchoolGuides.map((guide) => guide.path)).size).toBe(fixSchoolGuides.length));
  it('shows every guide once when students look by themselves', () => expect(guideGroups.flatMap((group) => group.paths).sort()).toEqual(fixSchoolGuides.map((guide) => guide.path).sort()));
  it.each(guideTopics)('has a picture and real guides for "$label"', ({ art, paths }) => {
    expect(existsSync(`public${decodeURIComponent(art)}`)).toBe(true);
    expect(fixSchoolGuides.map((guide) => guide.path)).toEqual(expect.arrayContaining(paths));
  });
  it('puts a helpline first when someone may be in danger', () => {
    expect(needsHelpNow('I want to kill myself')).toBe(true);
    expect(needsHelpNow('I dont feel safe at home')).toBe(true);
    expect(needsHelpNow('my teacher gave me a zero')).toBe(false);
  });
});
