// The first courses open on the Learning Hub at midnight Pacific on December 25, 2026.
// The Learning Hub's login announcement counts down to the same moment (moodle/authentication.html).
export const COURSE_LAUNCH = new Date('2026-12-25T00:00:00-08:00');

export const COURSE_LAUNCH_DAY = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', month: 'long', day: 'numeric',
}).format(COURSE_LAUNCH);

export const coursesAreOpen = (now = Date.now()) => now >= COURSE_LAUNCH.getTime();

// The next six courses. Austin confirmed the date on December 21, 2026.
export const NEXT_COURSES_DAY = 'January 15';

export const courseStatus = (course: { launch?: unknown; opensNext?: boolean }) =>
  course.launch ? (coursesAreOpen() ? 'Open now' : `Opens ${COURSE_LAUNCH_DAY}`) : course.opensNext ? `Opens ${NEXT_COURSES_DAY}` : 'In development';

// After launch the home page popup announces the open courses for a week, then stops appearing.
export const COURSE_LAUNCH_NEWS_ENDS = new Date(COURSE_LAUNCH.getTime() + 7 * 86_400_000);

// The popup covers the page until it is closed. A build or dev server started with
// VITE_LAUNCH_POPUP=off leaves it out, as the browser tests do.
export const LAUNCH_POPUP_ENABLED = import.meta.env.VITE_LAUNCH_POPUP !== 'off';
