import { DEMO_PATH } from '../config/courseDemo';
import { navSections, SPONSORS_PAGE } from '../config/navigation';
import { pageMetadata } from '../config/pageMetadata';
import { RECORDS_PAGE } from '../config/records';
import { courseDetails, coursePath } from '../data/courseDetails';
import { FIX_SCHOOL_GUIDES_URL, fixSchoolGuides, nearly, stem } from '../data/fixSchoolGuides';
import { teamMembers } from '../data/mentors';
import { developmentCourses, faqAnchor, programFaqs } from '../data/program';
import { ENROLL_PATH, LEARNING_HUB_URL } from './links';

export interface SearchEntry {
  title: string;
  /** A page on this website, or a full address elsewhere. */
  path: string;
  kind: 'Page' | 'Course' | 'Question' | 'School Guide';
  text: string;
  /** Other words someone may type when looking for this. */
  words: string;
}

/** The longest search the bar takes. */
export const SEARCH_MAX = 100;

/** Other words for each page, and a line of its own for a part of a page. A new page in the menu is found without one. */
const pageWords: Record<string, { words: string; text?: string }> = {
  [ENROLL_PATH]: { words: 'enroll enrol sign up signup join register start courses classes catalog free account apply parents program' },
  '/sol': { words: 'ai mentor chatbot tutor help homework safety robot flame' },
  '/faq': { words: 'questions answers help support contact email' },
  '/resources': { words: 'free tools students families teachers' },
  '/resources#guides': { words: 'help advice problem fix school teacher grades friends', text: 'Free guides for problems at school, from wrong grades to finding an internship.' },
  '/resources#matches': { words: 'challenge contest competition vote win prize season hall flame hoodie', text: 'Pick a challenge, make something and send it in. The top three win Embers.' },
  '/resources#campfires': { words: 'forum community chat friends team teams cup high school college', text: 'Find your people in our moderated student forums.' },
  '/resources#merch': { words: 'shop store buy hoodie shirt sticker plush embers prizes rewards', text: 'See the Ignite merch that is on the way.' },
  '/resources#organizations': { words: 'schools clubs nonprofits teachers organisation lessons', text: 'Life skills lessons and activities for schools, clubs and nonprofits.' },
  '/donate': { words: 'donation give money gift support fund charity embers' },
  '/sponsors': { words: 'sponsorship company business tiers fund money logo' },
  '/partnerships': { words: 'partner school organization collaborate meeting' },
  '/hiring': { words: 'intern internship job volunteer apply work career specialist' },
  '/about': { words: 'mission story video founders nonprofit who what ignite education' },
  '/team': { words: `staff people founders cofounders mentors interns instructors ${teamMembers.map((member) => member.name).join(' ')}` },
  [RECORDS_PAGE.path]: { words: 'statistics numbers results summer 2026 student work projects past classes' },
  '/privacy': { words: 'data information delete personal cookies' },
  '/terms': { words: 'rules agreement safety parent guardian permission legal' },
  '/referrals': { words: 'refer friend invite code link gift card reward earn parents family college share' },
  '/supporters': { words: 'donors donations wall names thank' },
};

const pages = [...navSections.flatMap(({ name, path, links }) => (path ? [{ name, path }] : (links ?? []).map((link) => ({
  ...link, name: link.name === 'Overview' ? `${name} Overview` : link.name,
})))), SPONSORS_PAGE];

export const searchEntries: SearchEntry[] = [
  ...pages.map(({ name, path }): SearchEntry => ({
    title: name, path, kind: 'Page', text: pageWords[path]?.text ?? pageMetadata[path]?.description ?? '', words: pageWords[path]?.words ?? '',
  })),
  { title: 'Course Demo', path: DEMO_PATH, kind: 'Page', text: 'Try a full sample week, with no account needed.', words: 'sample week lesson try preview example' },
  { title: 'Learning Hub', path: LEARNING_HUB_URL, kind: 'Page', text: 'Log in to take your courses.', words: 'login log in sign in signin moodle account password dashboard my courses' },
  ...developmentCourses.map((course): SearchEntry => ({
    title: course.title, path: coursePath(course), kind: 'Course', text: course.description ?? '',
    words: [...(courseDetails[course.title]?.learn ?? []), courseDetails[course.title]?.make ?? '', 'course class'].join(' '),
  })),
  ...programFaqs.map(({ question, answer, lists }): SearchEntry => ({
    title: question, path: `/faq#${faqAnchor(question)}`, kind: 'Question', text: answer, words: (lists ?? []).map((list) => list.title).join(' '),
  })),
  ...fixSchoolGuides.map(({ title, path, text, words }): SearchEntry => ({ title, path: `${FIX_SCHOOL_GUIDES_URL}/${path}`, kind: 'School Guide', text, words })),
];

const FILLER = new Set('a am an and are at be can could do does for from how i im in is it its me my of on or our so that the their there this to was we what whats when where which who why will with would you your'.split(' '));
const split = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/** Small words such as "what" are in most descriptions, so they only count in a title, as in "What Happens in Week 1?" */
const telling = (words: string[]) => words.filter((word) => !FILLER.has(word));

const index = searchEntries.map((entry) => ({ entry, fields: [[3, split(entry.title)], [2, telling(split(entry.words))], [1, telling(split(entry.text))]] as [number, string[]][] }));

/** The whole word, or its plural or another ending. */
const same = (asked: string) => (word: string) => word === asked || stem(word) === stem(asked);
/** The start of a word that is still being typed. */
const started = (asked: string) => (word: string) => asked.length > 1 && word.startsWith(asked);
const misspelled = (asked: string) => (word: string) => word.length > 4 && nearly(stem(asked), stem(word));

/** What fits the words someone typed, best first. It reads the English words, whichever language the page is shown in. */
export function searchSite(query: string, limit = 8): SearchEntry[] {
  if (query.trim().length < 2) return [];
  const typed = [...new Set(split(query.slice(0, SEARCH_MAX)))];
  const asks = telling(typed);
  const found = index.map(({ entry }) => ({ entry, matched: 0, score: 0 }));

  for (const asked of asks.length ? asks : typed) {
    const points = (test: (word: string) => boolean) => index.map(({ fields }) => fields.reduce((sum, [value, words]) => sum + (words.some(test) ? value : 0), 0));
    const begun = points(started(asked));
    let scores = points(same(asked)).map((score, i) => Math.max(score * 2, begun[i]));
    if (asked.length > 4 && !scores.some(Boolean)) scores = points(misspelled(asked));
    // A word that few things share, such as "python", counts for more than one that many share, such as "course".
    const rarity = Math.log(1 + index.length / Math.max(1, scores.filter(Boolean).length));
    scores.forEach((score, i) => {
      if (!score) return;
      found[i].matched += 1;
      found[i].score += score * rarity;
    });
  }

  const best = Math.max(...found.map(({ score }) => score));
  // Someone who has only typed "what" so far is likely asking a question, so the common ones come up.
  const asking = typed.length > 0 && typed.every((word) => FILLER.has(word) || (word.length > 2 && [...FILLER].some((small) => small.startsWith(word))));
  if (!best && asking) return searchEntries.filter(({ kind }) => kind === 'Question').slice(0, limit);
  return found
    .filter(({ score }) => score > 0 && score >= best * 0.25)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
