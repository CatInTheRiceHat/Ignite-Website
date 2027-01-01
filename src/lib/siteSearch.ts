import { DEMO_PATH } from '../config/courseDemo';
import { navSections, SPONSORS_PAGE } from '../config/navigation';
import { pageMetadata } from '../config/pageMetadata';
import { RECORDS_PAGE } from '../config/records';
import { courseDetails, coursePath } from '../data/courseDetails';
import { FIX_SCHOOL_GUIDES_URL, fixSchoolGuides, nearly, needsHelpNow, stem } from '../data/fixSchoolGuides';
import { teamMembers } from '../data/mentors';
import { developmentCourses, faqAnchor, programFaqs } from '../data/program';
import type { SearchWords } from '../data/searchWords';
import { ENROLL_PATH, LEARNING_HUB_URL } from './links';

export interface SearchEntry {
  title: string;
  /** A page on this website, or a full address elsewhere. */
  path: string;
  kind: 'Page' | 'Course' | 'Question' | 'School Guide';
  text: string;
  /** Other words someone may type when looking for this. */
  words: string;
  /** Lines of the page that are on the website too, so that they have a translation. */
  lines?: string[];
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
    lines: [...(courseDetails[course.title]?.learn ?? []), courseDetails[course.title]?.make ?? ''],
  })),
  ...programFaqs.map(({ question, answer, lists }): SearchEntry => ({
    title: question, path: `/faq#${faqAnchor(question)}`, kind: 'Question', text: answer, words: (lists ?? []).map((list) => list.title).join(' '),
    lines: (lists ?? []).map((list) => list.title),
  })),
  ...fixSchoolGuides.map(({ title, path, text, words }): SearchEntry => ({ title, path: `${FIX_SCHOOL_GUIDES_URL}/${path}`, kind: 'School Guide', text, words })),
];

const FILLER = new Set('a am an and are at be can could do does for from how i im in is it its me my of on or our so that the their there this to was we what whats when where which who why will with would you your'.split(' '));
/** Letters that people write in more than one way, in Amharic (the first row of each pair stands for the second) and in Arabic script. */
const AMHARIC: [number, number][] = [[0x1220, 0x1230], [0x1210, 0x1200], [0x1280, 0x1200], [0x12d0, 0x12a0], [0x1340, 0x1338]];
const ARABIC: Record<string, string> = { ى: 'ي', ی: 'ي', ې: 'ي', ک: 'ك', ة: 'ه', ہ: 'ه', ھ: 'ه', ۀ: 'ه', ـ: '' };
const LATIN: Record<string, string> = { ı: 'i', ł: 'l', đ: 'd', ɓ: 'b', ɗ: 'd', ƙ: 'k', ƴ: 'y', ß: 'ss' };
const fold = (text: string) => text.toLowerCase().normalize('NFKD')
  // Accents, the apostrophe, the small Arabic vowels and the dot under some Hindi, Punjabi and Bangla letters, which many leave out.
  .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u093c\u0a3c\u09bc’']/g, '')
  // Letters that many type without their stroke or hook.
  .replace(/[ıłđɓɗƙƴß]/g, (letter) => LATIN[letter])
  .replace(/[\u0629\u0640\u0649\u06a9\u06be\u06c0\u06c1\u06cc\u06d0]/g, (letter) => ARABIC[letter])
  .replace(/[\u1210-\u1217\u1220-\u1227\u1280-\u1287\u12d0-\u12d7\u1340-\u1347]/g, (letter) => {
    const code = letter.charCodeAt(0);
    const [from, to] = AMHARIC.find(([start]) => code >= start && code < start + 8)!;
    return String.fromCharCode(code - from + to);
  });

/** Chinese, Japanese and Thai write no spaces between words. */
const spaceless = (word: string) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(word);
const split = (text: string) => fold(text).split(/[^\p{L}\p{N}\p{M}ー]+/u).filter(Boolean)
  // "The", which Arabic writes as part of the word.
  .map((word) => word.replace(/^ال(?=.{3})/, ''));

/** The words of a search. Chinese, Japanese and Thai are cut up by the browser, or into pairs of letters where it cannot. */
const readQuery = (query: string, language: string) => split(query).flatMap((word) => {
  if (!spaceless(word) || word.length < 3) return [word];
  if (typeof Intl.Segmenter === 'function') {
    return [...new Intl.Segmenter(/\p{Script=Thai}/u.test(word) ? 'th' : /[ぁ-ヿ]/.test(word) || language === 'ja' ? 'ja' : 'zh', { granularity: 'word' }).segment(word)].map(({ segment }) => segment);
  }
  return Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2));
});

/** Small words such as "what" are in most descriptions, so they only count in a title, as in "What Happens in Week 1?" */
const telling = (words: string[], filler = FILLER) => words.filter((word) => !filler.has(word));

type Fields = [value: number, words: string[]][];
const fieldsOf = (title: string, words: string, text: string, filler = FILLER): Fields => [[3, split(title)], [2, telling(split(words), filler)], [1, telling(split(text), filler)]];
const index = searchEntries.map((entry) => ({ entry, fields: fieldsOf(entry.title, entry.words, entry.text) }));

/** The whole word, or its plural or another ending. */
const same = (asked: string) => (word: string) => word === asked || stem(word) === stem(asked) || (spaceless(asked) && word.includes(asked));
/** The start of a word that is still being typed. */
const started = (asked: string) => (word: string) => asked.length > 1 && word.startsWith(asked);
const misspelled = (asked: string) => (word: string) => word.length > 4 && nearly(stem(asked), stem(word));
/** Another form of the word: many of our languages change its start or its end, as in "donasi" and "berdonasi". */
const related = (asked: string) => (word: string) => {
  const [short, long] = asked.length < word.length ? [asked, word] : [word, asked];
  return !spaceless(asked) && short.length > 3 && (long.includes(short) || (short.length > 4 && long.startsWith(short.slice(0, Math.max(4, Math.ceil(short.length * 0.7))))));
};

interface Words { filler: Set<string>; danger: string[]; meanings: { english: string; words: string[][] }[] }
/** Words alone, with one space between them, so that a danger phrase with a space at an end only fits where a word ends. */
const phrase = (text: string) => fold(text).replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ');
/** What the search needs to read a language other than English. */
export interface SearchLanguage {
  code: string;
  /** Each entry's translated words, in the order of searchEntries. */
  fields: Fields[];
  words: Record<string, Words>;
}

/** The same short code that public/translate/translate.js files a text under. */
const textCode = (text: string) => {
  let count = 0;
  const key = text.replace(/\s+/g, ' ').trim().replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\d+(?:[.,:]\d+)*/g, () => `{${++count}}`);
  let h = 0x811c9dc5;
  let g = 5381;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
    g = (Math.imul(g, 33) + key.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36) + (g >>> 0).toString(36).slice(-3);
};

/** Puts a language together from its everyday words and the page's own translations, which may be missing. */
export function buildSearchLanguage(code: string, lists: Record<string, SearchWords>, translations: Record<string, unknown> = {}): SearchLanguage {
  const words = Object.fromEntries(Object.entries(lists).map(([language, { filler, danger, meanings }]) => [language, {
    filler: new Set(filler.flatMap(split)),
    danger: danger.map(phrase),
    meanings: meanings.map(([english, local]) => ({ english, words: local.map(split) })),
  }]));
  const translate = (text: string) => { const found = text && translations[textCode(text)]; return typeof found === 'string' ? found : ''; };
  const filler = words[code]?.filler;
  return {
    code, words,
    fields: searchEntries.map(({ title, text, lines }) => fieldsOf(translate(title) || title, (lines ?? []).map(translate).join(' '), translate(text), filler)),
  };
}

const loaded = new Map<string, Promise<SearchLanguage>>();
/** The everyday words of all languages, and the translations the page is shown in, which the browser already has. */
export function loadSearchLanguage(code: string): Promise<SearchLanguage> {
  const ready = loaded.get(code) ?? Promise.all([
    import('../data/searchWords'),
    code === 'en' ? {} : fetch(`/translate/${code}.json`).then((response) => (response.ok ? response.json() as Promise<Record<string, unknown>> : {})).catch(() => ({})),
  ]).then(([{ searchWords }, translations]) => buildSearchLanguage(code, searchWords, translations));
  loaded.set(code, ready);
  ready.catch(() => loaded.delete(code));
  return ready;
}

/** The English words for a word in another language. All parts of "ثبت نام" have to be there. */
const meaningsOf = ({ meanings }: Words, asked: string, typed: string[], whole: boolean) => meanings.filter(({ words }) => words.some((parts) => (
  parts.length > 1 ? parts.includes(asked) && parts.every((part) => typed.includes(part))
    : same(asked)(parts[0]) || (!whole && asked.length > 2 && started(asked)(parts[0]))
))).map(({ english }) => english);

/** One letter is enough to search for in Chinese, Japanese and Korean, as in "钱" and "돈". */
export const isSearch = (query: string) => query.trim().length > 1 || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}가-힣]/u.test(query);

/** True when someone may be in danger, in any of our languages, so that the page shows a helpline first. */
export const mayBeInDanger = (query: string, language?: SearchLanguage | null) => needsHelpNow(query)
  || (!!language && Object.values(language.words).some(({ danger }) => danger.some((words) => phrase(` ${query} `).includes(words))));

/** What fits the words someone typed, best first. It reads the English words, and with a language also the words of that one. */
export function searchSite(query: string, limit = 8, language?: SearchLanguage | null): SearchEntry[] {
  if (!isSearch(query)) return [];
  const own = language?.words[language.code];
  const isFiller = (word: string) => FILLER.has(word) || !!own?.filler.has(word);
  const typed = [...new Set(readQuery(query.slice(0, SEARCH_MAX), language?.code ?? 'en'))];
  const asks = typed.filter((word) => !isFiller(word));
  const found = index.map(({ entry }) => ({ entry, matched: 0, score: 0 }));

  for (const asked of asks.length ? asks : typed) {
    const add = (fields: Fields, test: (word: string) => boolean) => fields.reduce((sum, [value, words]) => sum + (words.some(test) ? value : 0), 0);
    const points = (test: (word: string) => boolean) => index.map(({ fields }, i) => Math.max(add(fields, test), language ? add(language.fields[i], test) : 0));
    const begun = points(started(asked));
    let scores = points(same(asked)).map((score, i) => Math.max(score * 2, begun[i]));
    const mean = (words: Words, whole: boolean) => meaningsOf(words, asked, typed, whole).forEach((english) => {
      index.forEach(({ fields }, i) => { scores[i] = Math.max(scores[i], add(fields, same(english)) * 2); });
    });
    if (own) mean(own, false);
    // Someone may also type in a language the page is not shown in.
    if (language && !scores.some(Boolean)) Object.values(language.words).forEach((words) => mean(words, true));
    if (asked.length > 4 && !scores.some(Boolean)) scores = points(misspelled(asked));
    if (own && !scores.some(Boolean)) scores = points(related(asked));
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
  const asking = typed.length > 0 && typed.every((word) => isFiller(word) || (word.length > 2 && [...FILLER].some((small) => small.startsWith(word))));
  if (!best && asking) return searchEntries.filter(({ kind }) => kind === 'Question').slice(0, limit);
  return found
    .filter(({ score }) => score > 0 && score >= best * 0.25)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
