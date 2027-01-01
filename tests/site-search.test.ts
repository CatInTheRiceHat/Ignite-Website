import { describe, expect, it } from 'vitest';
import { navSections } from '../src/config/navigation';
import { pageMetadata } from '../src/config/pageMetadata';
import { developmentCourses, programFaqs } from '../src/data/program';
import { coursePath } from '../src/data/courseDetails';
import { searchEntries, searchSite } from '../src/lib/siteSearch';

const asks: [string, string][] = [
  ['money', '/courses/intro-to-economics-and-financial-literacy'], ['python', '/courses/intro-to-computer-science-python'],
  ['donate', '/donate'], ['sponsor', '/sponsors'], ['merch', '/resources#merch'], ['hoodie', '/resources#merch'], ['privacy', '/privacy'],
  ['is it free', '/faq#is-it-free'], ['how do i start', '/faq#how-do-i-start'], ['internship', '/hiring'], ['campfire', '/resources#campfires'],
  ['sol', '/sol'], ['sign up', '/overview'], ['login', 'https://learn.ignitefindyourfire.org'], ['elaine', '/team'],
  ['wrong grade', 'https://fix.school/doorstops/grade-appeal'], ['public speaking', '/courses/communication-and-public-speaking'],
];

describe('the website search', () => {
  it.each(asks)('finds the right place near the top for "%s"', (ask, path) => {
    expect(searchSite(ask).slice(0, 4).map((entry) => entry.path)).toContain(path);
  });
  it.each([['pyth', 'python'], ['produ', 'productivity'], ['priv', 'privacy']])('finds a word that is still being typed: "%s"', (start, word) => {
    expect(searchSite(start)[0].path).toBe(searchSite(word)[0].path);
  });
  it.each([['pyhton', 'python'], ['finacial', 'financial'], ['sponser', 'sponsor']])('reads "%s" as "%s"', (wrong, right) => {
    expect(searchSite(wrong)[0]).toEqual(searchSite(right)[0]);
  });
  it('puts a whole word before the start of a longer one', () => expect(searchSite('ai')[0].path).toBe('/courses/ai-literacy'));
  it('puts what fits every word first', () => expect(searchSite('stock market')[0].path).toBe('/courses/introduction-to-the-stock-market-and-investing'));
  it('finds nothing for an empty bar, one letter or a word the website does not have', () => {
    ['', '  ', 'a', '!!', 'zebra'].forEach((ask) => expect(searchSite(ask)).toEqual([]));
  });
  it.each(['what', 'wha', 'how'])('shows common questions, not every course, for "%s"', (ask) => {
    expect(searchSite(ask).length).toBeGreaterThan(0);
    searchSite(ask).forEach((entry) => expect(entry.kind).toBe('Question'));
  });
  it('has every menu page, course and question once, with a line of text each', () => {
    const paths = searchEntries.map((entry) => entry.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(expect.arrayContaining(navSections.flatMap((section) => section.path ?? section.links!.map((link) => link.path))));
    expect(paths).toEqual(expect.arrayContaining(developmentCourses.map(coursePath)));
    expect(paths.filter((path) => path.startsWith('/faq#'))).toHaveLength(programFaqs.length);
    searchEntries.forEach((entry) => expect(entry.text, entry.title).not.toBe(''));
  });
  it('only leads to pages that exist', () => {
    searchEntries.filter((entry) => entry.path.startsWith('/')).forEach((entry) => expect(pageMetadata[entry.path.split('#')[0]], entry.path).toBeDefined());
  });
});
