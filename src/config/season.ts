import { COURSE_LAUNCH_DAY, LAUNCH_POPUP_ENABLED, coursesAreOpen, nextCoursesAreOpen } from './launch';

// A new season starts four times a year, together with Ignite Matches. The intro plays once per browser, on the first visit to the home page. For a new season, change the id, dates, words and art.
export const season = {
  id: 'holiday-2026',
  name: 'The Holiday Season',
  art: '/backgrounds/Winter.webp',
  ends: new Date('2027-02-01T00:00:00-08:00'),
  line: () => (nextCoursesAreOpen() ? 'Twelve free courses and Ignite Matches are open now' : coursesAreOpen() ? 'Six free courses and Ignite Matches are open now' : `Six free courses and Ignite Matches open ${COURSE_LAUNCH_DAY}`),
};

const SEEN_KEY = `ignite:season-${season.id}`;

export function seasonIntroDue() {
  if (typeof window === 'undefined' || !LAUNCH_POPUP_ENABLED || Date.now() >= season.ends.getTime()) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return localStorage.getItem(SEEN_KEY) !== 'true'; } catch { return false; }
}

export function rememberSeasonIntro() {
  try { localStorage.setItem(SEEN_KEY, 'true'); } catch { /* It may play again next time. */ }
}
