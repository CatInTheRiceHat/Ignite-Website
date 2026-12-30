import { BookOpen, Briefcase, Building2, ChartColumn, CircleHelp, Compass, Flame, FlameKindling, HandHeart, Handshake, Heart, MessageCircle, ScrollText, ShieldCheck, Shirt, Trophy, Users, type LucideIcon } from 'lucide-react';
import { ENROLL_PATH } from '../lib/links';
import { RECORDS_PAGE } from './records';

/** The groups of pages in the top menu, and single pages with a place of their own there. The footer shows the same ones, without the icons. */
export const navSections: { id: string; name: string; path?: string; links?: { name: string; path: string; icon: LucideIcon }[] }[] = [
  {
    id: 'program',
    name: 'Program',
    links: [
      { name: 'Overview', path: ENROLL_PATH, icon: Compass },
      { name: 'Sol', path: '/sol', icon: MessageCircle },
      { name: 'FAQ', path: '/faq', icon: CircleHelp },
    ],
  },
  {
    id: 'resources',
    name: 'Resources',
    links: [
      { name: 'Overview', path: '/resources', icon: Compass },
      { name: 'School Guides', path: '/resources#guides', icon: BookOpen },
      { name: 'Matches', path: '/resources#matches', icon: Trophy },
      { name: 'Campfire', path: '/resources#campfires', icon: FlameKindling },
      { name: 'Merch', path: '/resources#merch', icon: Shirt },
      { name: 'For Organizations', path: '/resources#organizations', icon: Building2 },
    ],
  },
  {
    id: 'involved',
    name: 'Get Involved',
    links: [
      { name: 'Donate', path: '/donate', icon: Heart },
      { name: 'Sponsors', path: '/sponsors', icon: HandHeart },
      { name: 'Partnerships', path: '/partnerships', icon: Handshake },
      { name: 'Hiring', path: '/hiring', icon: Briefcase },
    ],
  },
  {
    id: 'about',
    name: 'About',
    links: [
      { name: 'About Ignite', path: '/about', icon: Flame },
      { name: 'Our Team', path: '/team', icon: Users },
      { name: RECORDS_PAGE.label, path: RECORDS_PAGE.path, icon: ChartColumn },
      { name: 'Privacy Policy', path: '/privacy', icon: ShieldCheck },
      { name: 'Terms of Service', path: '/terms', icon: ScrollText },
    ],
  },
  { id: 'supporters', name: 'Supporters', path: '/supporters' },
];
