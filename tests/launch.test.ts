import { expect, it } from 'vitest';
import { COURSE_LAUNCH, COURSE_LAUNCH_DAY, LAUNCH_POPUP_ENABLED } from '../src/config/launch';

it('launched at 11:30 AM Pacific on December 24, the moment the Learning Hub login holds too', () => {
  expect(COURSE_LAUNCH.toISOString()).toBe('2026-12-24T19:30:00.000Z');
  expect(COURSE_LAUNCH_DAY).toBe('December 24');
});

it('shows the season intro unless a build turns it off', () => {
  expect(LAUNCH_POPUP_ENABLED).toBe(true);
});
