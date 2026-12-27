// The first courses opened on the Learning Hub at 11:30 AM Pacific on December 24, 2026, half a day earlier than planned.
// The Learning Hub's login announcement holds the same moment (moodle/authentication.html).
export const COURSE_LAUNCH = new Date('2026-12-24T11:30:00-08:00');

// The next six courses open at midnight Pacific on January 15, 2027. Austin confirmed the date on December 21, 2026.
// Every "Opens January 15" on the site turns into "Open now" at this moment. Opening the courses
// on the Learning Hub is a separate step; if they move, change this date.
export const NEXT_COURSES = new Date('2027-01-15T00:00:00-08:00');

const day = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'long', day: 'numeric' });
export const COURSE_LAUNCH_DAY = day.format(COURSE_LAUNCH);
export const NEXT_COURSES_DAY = day.format(NEXT_COURSES);

export const coursesAreOpen = (now = Date.now()) => now >= COURSE_LAUNCH.getTime();

export const nextCoursesAreOpen = (now = Date.now()) => now >= NEXT_COURSES.getTime();

// The live courses wait until summer 2027. Austin confirmed it on December 27, 2026. There is no exact date yet.
export const LIVE_COURSES_SEASON = 'Summer 2027';

type CourseWave = { launch?: unknown; opensNext?: boolean; format?: string };

export const courseStatus = (course: CourseWave, now = Date.now()) => {
  if (course.launch) return coursesAreOpen(now) ? 'Open now' : `Opens ${COURSE_LAUNCH_DAY}`;
  if (course.opensNext) return nextCoursesAreOpen(now) ? 'Open now' : `Opens ${NEXT_COURSES_DAY}`;
  if (course.format === 'live') return `Live, ${LIVE_COURSES_SEASON}`;
  return 'In development';
};

/** True for the first six courses, which students can sign up for before they open, and for the next six once they open. */
export const canEnroll = (course: CourseWave, now = Date.now()) => !!course.launch || (!!course.opensNext && nextCoursesAreOpen(now));

// The season intro covers the home page until it is closed. A build or dev server started with
// VITE_LAUNCH_POPUP=off leaves it out, as the browser tests do.
export const LAUNCH_POPUP_ENABLED = import.meta.env.VITE_LAUNCH_POPUP !== 'off';
