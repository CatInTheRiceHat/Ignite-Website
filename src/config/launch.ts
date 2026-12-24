// The first courses open on the Learning Hub at midnight Pacific on December 25, 2026.
// The Learning Hub's login announcement counts down to the same moment (moodle/authentication.html).
export const COURSE_LAUNCH = new Date('2026-12-25T00:00:00-08:00');

// The next six courses open at midnight Pacific on January 15, 2027. Austin confirmed the date on December 21, 2026.
// Every "Opens January 15" on the site turns into "Open now" at this moment. Opening the courses
// on the Learning Hub is a separate step; if they move, change this date.
export const NEXT_COURSES = new Date('2027-01-15T00:00:00-08:00');

const day = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'long', day: 'numeric' });
export const COURSE_LAUNCH_DAY = day.format(COURSE_LAUNCH);
export const NEXT_COURSES_DAY = day.format(NEXT_COURSES);

export const coursesAreOpen = (now = Date.now()) => now >= COURSE_LAUNCH.getTime();

export const nextCoursesAreOpen = (now = Date.now()) => now >= NEXT_COURSES.getTime();

type CourseWave = { launch?: unknown; opensNext?: boolean };

export const courseStatus = (course: CourseWave, now = Date.now()) => {
  if (course.launch) return coursesAreOpen(now) ? 'Open now' : `Opens ${COURSE_LAUNCH_DAY}`;
  if (course.opensNext) return nextCoursesAreOpen(now) ? 'Open now' : `Opens ${NEXT_COURSES_DAY}`;
  return 'In development';
};

/** True for the first six courses, which students can sign up for before they open, and for the next six once they open. */
export const canEnroll = (course: CourseWave, now = Date.now()) => !!course.launch || (!!course.opensNext && nextCoursesAreOpen(now));

// After launch the home page popup announces the open courses for a week, then stops appearing.
export const COURSE_LAUNCH_NEWS_ENDS = new Date(COURSE_LAUNCH.getTime() + 7 * 86_400_000);

// The popup covers the page until it is closed. A build or dev server started with
// VITE_LAUNCH_POPUP=off leaves it out, as the browser tests do.
export const LAUNCH_POPUP_ENABLED = import.meta.env.VITE_LAUNCH_POPUP !== 'off';
