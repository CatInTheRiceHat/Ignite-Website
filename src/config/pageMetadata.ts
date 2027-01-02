import { RECORDS_PAGE } from './records';
import { DEMO_PATH } from './courseDemo';
import { developmentCourses } from '../data/program';
import { coursePath } from '../data/courseDetails';

export const defaultMetadata = {
  title: 'Ignite Education',
  description: 'Free online courses in practical life skills, built by students. Learn about money, leadership, friendships and more at your own pace.',
};

export const notFoundMetadata = {
  title: 'Page Not Found | Ignite Education',
  description: 'This page could not be found. Head back to Ignite to explore our free courses, team, and ways to get involved.',
};

const confirmationMetadata = {
  title: 'Your Account Is Ready | Ignite Education',
  description: 'Welcome to Ignite. Choose your first free course and start with Week 1.',
};

export const pageMetadata: Record<string, { title: string; description: string }> = {
  '/': defaultMetadata,
  '/about': { title: 'About | Ignite Education', description: 'Meet the student-led nonprofit building free practical life skills learning. The goal is to help more students build useful skills, wherever they learn.' },
  '/team': { title: 'Team | Ignite Education', description: 'Meet the students, cofounders, directors, and interns building Ignite Education’s free practical life skills courses.' },
  '/overview': { title: 'Enroll Free | Ignite Education', description: 'Create a free account and learn money, friendships, leadership and more at your own pace. Six free online courses, with Sol, our AI mentor, there when you get stuck.' },
  '/sol': { title: 'Meet Sol, Our AI Mentor | Ignite Education', description: 'Sol is the AI mentor inside every Ignite course. Try Sol in a sample lesson, play a game about AI safety and see how our team keeps students safe.' },
  '/resources': { title: 'Resources, Matches and Merch | Ignite Education', description: 'Join Ignite Matches, a new season of student challenges four times a year, and see what is next: free resources, Campfire teams and merch.' },
  ...Object.fromEntries(developmentCourses.map((course) => [coursePath(course), { title: `${course.title} | Ignite Education`, description: course.description ?? defaultMetadata.description }])),
  [DEMO_PATH]: { title: 'Course Demo | Ignite Education', description: 'Explore a complete week from Ignite Education’s Relationships, Boundaries & Social Skills course through lessons, a fictional case study and practice with feedback. Allow about 4½ hours, with no account needed.' },
  '/faq': { title: 'FAQ | Ignite Education', description: 'Answers about Ignite Education’s free courses: how to start, which courses open first, how long they take, who they are for and how we keep students safe.' },
  '/hiring': { title: 'Hiring | Ignite Education', description: 'See how to help build Ignite Education’s free practical life skills courses. Intern applications are closed, and subject specialist roles come next.' },
  '/partnerships': { title: 'Partnerships | Ignite Education', description: 'Bring practical learning to your community. Explore ways to partner with Ignite Education on free practical life skills learning and start a partnership conversation.' },
  '/sponsors': { title: 'Sponsors | Ignite Education', description: 'Explore Ignite Education’s five sponsorship tiers, from Ember to Nova. Support our student team as we build free courses in practical life skills.' },
  '/donate': { title: 'Donate | Ignite Education', description: 'Help keep Ignite free for every learner. Give any amount from $1, and pass on Embers to an Ignite learner of your choice as our thank-you.' },
  '/referrals': { title: 'Referrals | Ignite Education', description: 'Share Ignite and earn gift cards when new students join. Parents and college students can get their own referral link and 6-digit code.' },
  '/supporters': { title: 'Wall of Supporters | Ignite Education', description: 'Meet the people whose donations keep Ignite free for every learner, from Ember to Nova.' },
  '/second-life': { title: 'Second Life, a Daily Creativity Game | Ignite Education', description: 'Five everyday objects a day, 30 seconds each. Give every object its most creative new use, watch the campfire score it, and see how you rank.' },
  '/donate/thank-you': { title: 'Your Donation | Ignite Education', description: 'What happens after you donate to Ignite Education.' },
  '/confirmation': confirmationMetadata,
  '/thank-you': confirmationMetadata,
  '/unsubscribe': { title: 'Unsubscribe | Ignite Education', description: 'Stop getting emails from Ignite Education.' },
  '/privacy': { title: 'Privacy Policy | Ignite Education', description: 'What information Ignite Education collects, why we collect it, and how to ask to see or delete it.' },
  '/terms': { title: 'Terms of Service | Ignite Education', description: 'The terms for using Ignite Education: the Student Safety Agreement, the Sol AI Mentor Notice, and Parent or Guardian Permission.' },
  [RECORDS_PAGE.path]: { title: RECORDS_PAGE.metaTitle, description: RECORDS_PAGE.metaDescription },
};