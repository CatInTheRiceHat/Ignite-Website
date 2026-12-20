import { expect, it } from 'vitest';
import { COURSE_LAUNCH, COURSE_LAUNCH_DAY, COURSE_LAUNCH_NEWS_ENDS, LAUNCH_POPUP_ENABLED } from '../src/config/launch';
import { timeUntil } from '../src/lib/countdown';

const launch = COURSE_LAUNCH.getTime();
const shown = (now: number) => timeUntil(launch, now)?.map(unit => `${unit.value} ${unit.label}`).join(', ');

it('launches at midnight Pacific on December 25, the moment the Learning Hub login counts down to', () => {
  expect(COURSE_LAUNCH.toISOString()).toBe('2026-12-25T08:00:00.000Z');
  expect(COURSE_LAUNCH_DAY).toBe('December 25');
});

it('shows the popup unless a build turns it off, and stops announcing the launch a week after it', () => {
  expect(LAUNCH_POPUP_ENABLED).toBe(true);
  expect(COURSE_LAUNCH_NEWS_ENDS.toISOString()).toBe('2027-01-01T08:00:00.000Z');
});

it('splits the time left into days, hours, minutes and seconds', () => {
  expect(shown(Date.parse('2026-12-20T14:10:30-08:00'))).toBe('4 days, 09 hours, 49 minutes, 30 seconds');
  expect(shown(launch - 100 * 86_400_000)).toBe('100 days, 00 hours, 00 minutes, 00 seconds');
});

it('uses the singular for exactly one of a unit', () => {
  expect(shown(launch - (86_400_000 + 3_600_000 + 60_000 + 1_000))).toBe('1 day, 01 hour, 01 minute, 01 second');
});

it('rounds a part second down, so the last second reads zero', () => {
  expect(shown(launch - 1_999)).toBe('0 days, 00 hours, 00 minutes, 01 second');
  expect(shown(launch - 1)).toBe('0 days, 00 hours, 00 minutes, 00 seconds');
});

it.each([0, 1, 86_400_000])('has nothing left to count %i ms after launch', late => {
  expect(timeUntil(launch, launch + late)).toBeNull();
});
