import { ENROLL_PATH } from '../lib/links';
import { RECORDS_PAGE } from './records';

/** The groups of pages in the top menu. The footer shows the same ones. */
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
      { name: 'All Resources', path: '/resources' },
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
      { name: 'Partnerships', path: '/partnerships' },
      { name: 'Sponsors', path: '/sponsors' },
      { name: 'Hiring', path: '/hiring' },
    ],
  },
  {
    id: 'about',
    name: 'About',
    links: [
      { name: 'About Ignite', path: '/about' },
      { name: 'Our Team', path: '/team' },
      { name: RECORDS_PAGE.label, path: RECORDS_PAGE.path },
      { name: 'Privacy Policy', path: '/privacy' },
      { name: 'Terms of Service', path: '/terms' },
    ],
  },
];
