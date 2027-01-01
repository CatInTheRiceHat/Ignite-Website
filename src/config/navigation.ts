import { ENROLL_PATH, REFERRALS_PAGE_OPEN } from '../lib/links';
import { RECORDS_PAGE } from './records';

/** Sponsors looks much like Donate, which links to it, so it is in the footer and the search but not in the top menu. */
export const SPONSORS_PAGE = { name: 'Sponsors', path: '/sponsors' };

/** The groups of pages in the top menu, and single pages with a place of their own there. The footer shows the same ones. */
export const navSections: { id: string; name: string; path?: string; links?: { name: string; path: string }[] }[] = [
  {
    id: 'program',
    name: 'Program',
    links: [
      { name: 'Overview', path: ENROLL_PATH },
      { name: 'Sol', path: '/sol' },
      { name: 'FAQ', path: '/faq' },
    ],
  },
  {
    id: 'resources',
    name: 'Resources',
    links: [
      { name: 'Overview', path: '/resources' },
      { name: 'School Guides', path: '/resources#guides' },
      { name: 'Matches', path: '/resources#matches' },
      { name: 'Campfire', path: '/resources#campfires' },
      { name: 'Merch', path: '/resources#merch' },
      { name: 'For Organizations', path: '/resources#organizations' },
    ],
  },
  {
    id: 'involved',
    name: 'Get Involved',
    links: [
      { name: 'Donate', path: '/donate' },
      { name: 'Supporters', path: '/supporters' },
      { name: 'Partnerships', path: '/partnerships' },
      ...(REFERRALS_PAGE_OPEN ? [{ name: 'Referrals', path: '/referrals' }] : []),
    ],
  },
  {
    id: 'about',
    name: 'About',
    links: [
      { name: 'About Ignite', path: '/about' },
      { name: 'Our Team', path: '/team' },
      { name: 'Hiring', path: '/hiring' },
      { name: RECORDS_PAGE.label, path: RECORDS_PAGE.path },
      { name: 'Privacy Policy', path: '/privacy' },
      { name: 'Terms of Service', path: '/terms' },
    ],
  },
];
