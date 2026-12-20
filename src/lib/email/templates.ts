import { brandAsset } from './assets';
import { CALLOUT_TONES, createBlock, createTemplate, HEADING_PRESETS } from './blocks';
import { ORGANIZATION } from './brand';
import { paragraphs } from './richText';
import type { Audience, BlockType, EmailBlock, EmailTemplate, TemplateAudience, TemplateCategory } from './types';

// The emails Email Studio starts with. The two launch emails use the team's own copy, including
// its December 25 opening date. The rest is worded from the website and the Learning Hub (the
// confirmation page, the FAQ, the Campfire pages), with dates and results left as merge fields so
// nothing there promises a date, a deadline or a number.

type BlockOf<T extends BlockType> = Extract<EmailBlock, { type: T }>;
const make = <T extends BlockType>(type: T, patch: Partial<BlockOf<T>> = {}) => ({ ...createBlock(type), ...patch }) as BlockOf<T>;
const only = <B extends EmailBlock>(audience: Audience, block: B): B => ({ ...block, audience });

const logo = () => make('logo');
const end = () => make('spacer', { height: 26 });
const banner = (src: string) => make('banner', { src, alt: brandAsset(src)?.alt ?? '' });
const sol = (file: string, width = 170) => {
  const src = `/email/sol/${file}.png`;
  return make('image', { src, alt: brandAsset(src)?.alt ?? '', width, paddingTop: 30, paddingBottom: 0 });
};
const title = (text: string, patch: Partial<BlockOf<'heading'>> = {}) => make('heading', { text, ...HEADING_PRESETS.display, ...patch });
const heading = (text: string) => make('heading', { text, ...HEADING_PRESETS.heading, paddingTop: 20, paddingBottom: 4 });
const text = (...lines: string[]) => make('text', { html: paragraphs(...lines) });
const button = (label: string, href: string, patch: Partial<BlockOf<'button'>> = {}) => make('button', { label, href, ...patch });
const steps = (marker: 'number' | 'check', ...items: [string, string][]) =>
  make('checklist', { marker, items: items.map(([itemTitle, itemText], index) => ({ id: `item-${index}`, title: itemTitle, text: itemText })) });
/** A compact card with the course's own artwork at the side, for listing several courses. */
const courseCard = (file: string, courseTitle: string, description: string) => {
  const imageSrc = `/email/courses/${file}.jpg`;
  return make('course', { title: courseTitle, description, imageSrc, imageAlt: brandAsset(imageSrc)?.alt ?? '', href: '', buttonLabel: '', layout: 'side', paddingTop: 6, paddingBottom: 6 });
};
const callout = (tone: BlockOf<'callout'>['tone'], patch: Partial<BlockOf<'callout'>>) =>
  make('callout', { tone, fill: CALLOUT_TONES[tone].fill, accent: CALLOUT_TONES[tone].accent, label: '', ...patch });
const footer = (reason: string, patch: Partial<BlockOf<'footer'>> = {}) => make('footer', { html: paragraphs(reason), ...patch });

const CONTACT = `<a href="mailto:${ORGANIZATION.contactEmail}">${ORGANIZATION.contactEmail}</a>`;
const SIGN_OFF = 'The Ignite Team';
const REASON = {
  preEnrolled: 'You’re receiving this email because you or your student pre-enrolled with Ignite Education.',
  startedForm: 'You’re receiving this email because you started a pre-enrollment form with Ignite Education.',
  learning: 'You’re receiving this email because you or your student learns with Ignite Education.',
};

interface Starter {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  audience: TemplateAudience;
  subject: string;
  preheader: string;
  parentSubject?: string;
  parentPreheader?: string;
  replyTo?: string;
  blocks: EmailBlock[];
}

const starters: Starter[] = [
  {
    id: 'holiday-launch',
    name: 'Holiday launch announcement',
    description: 'Tells pre-enrolled families that the first three courses open December 25. The first of the two launch emails.',
    category: 'Announcements',
    audience: 'both',
    subject: 'Your Ignite courses open December 25!',
    preheader: 'Three brand new courses go live, all completely free.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Launch.jpg'),
      title('Your Ignite courses open December 25!'),
      text(
        'Hi {{first_name}},',
        'The wait is almost over! This holiday season, Ignite is opening its very first self-paced courses, and you’re among the first to get in.',
        'On December 25, three brand new courses go live, all completely free:',
      ),
      courseCard('relationships', 'Relationships, Boundaries & Social Skills', 'Learn to speak up for yourself, make great friends, and handle peer pressure with confidence.'),
      courseCard('financial-literacy', 'Intro to Economics & Financial Literacy', 'Discover how money really works, from your first budget to spotting a scam.'),
      courseCard('leadership', 'Leadership, Teamwork & Conflict Resolution', 'Lead your own fictional club and learn how great teams work together.'),
      text('Each course has six weeks of slideshows, games, real-life stories and a final project you’ll be proud of. Go at your own pace, about 4 hours a week, whenever it suits you.'),
      callout('announcement', {
        title: 'Get ready now',
        html: paragraphs('Create your account today so you can jump in the moment we open. It takes two minutes. Students under 13 should sign up with a parent’s email.'),
      }),
      button('Create my account', '{{account_setup_link}}'),
      text('<strong>Bonus:</strong> hit reply and tell us one thing you hope to learn. We read every message!'),
      text(`See you on the 25th,<br>${SIGN_OFF}`),
      end(),
      footer(REASON.preEnrolled),
    ],
  },
  {
    id: 'student-onboarding',
    name: 'Student onboarding',
    description: 'Welcomes a new student and walks through their first steps on the Learning Hub.',
    category: 'Onboarding',
    audience: 'student',
    subject: 'Welcome to Ignite, {{first_name|friend}}!',
    preheader: 'Here’s how to get started on the Learning Hub.',
    blocks: [
      logo(),
      sol('celebrate'),
      title('Welcome to Ignite, {{first_name|friend}}!', { align: 'center', paddingTop: 18 }),
      make('text', { align: 'center', html: paragraphs('We’re so glad you’re here. Ignite is a student-led team building free courses in practical life skills. Here’s how to get started.') }),
      heading('Your first steps'),
      steps('number',
        ['Sign in to the Learning Hub', 'Your dashboard is where your courses live.'],
        ['Tell us what you want to try', 'Choose up to three interests. Picking them doesn’t enroll you in anything.'],
        ['Choose a Campfire', 'Join the Candlelings, Forgelings or Lanternlings. When you finish an activity, your team earns Team XP toward the month’s Campfire Cup.'],
        ['Find your first course', 'Start learning whenever you’re ready.'],
      ),
      button('Open my dashboard', '{{dashboard_link}}'),
      callout('highlight', {
        title: 'Have a question?',
        html: paragraphs(`Send us an email at ${CONTACT} and we’ll get back to you as soon as we can.`),
        imageSrc: '/email/sol/puzzled.png',
        imageAlt: '',
      }),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    id: 'parent-onboarding',
    name: 'Parent onboarding',
    description: 'Introduces Ignite to a parent or guardian and explains what their student can expect.',
    category: 'Onboarding',
    audience: 'parent',
    subject: 'Welcome to Ignite: what to expect',
    preheader: 'How Ignite works, and how to follow along.',
    blocks: [
      logo(),
      banner('/email/scenes/classroom.jpg'),
      title('Welcome to Ignite, {{first_name|friend}}!'),
      text('Thank you for enrolling {{student_name}} with Ignite Education. We’re a student-led team building free courses in practical life skills. Here’s what to know as {{student_name}} gets started.'),
      heading('What to expect'),
      steps('check',
        ['Skills for everyday life', 'Managing time, communicating clearly, staying safe online, understanding money, and turning ideas into projects.'],
        ['Two ways to learn', 'Live courses meet together online. Independent courses let students work through weekly lessons at their own pace.'],
        ['Always free', 'Ignite’s mission is to keep practical life skills learning free.'],
        ['Updates by email', 'We’ll email you about course availability, enrollment, and next steps.'],
      ),
      callout('announcement', {
        title: 'The Learning Hub',
        html: paragraphs('Students sign in to the Learning Hub to find their courses and keep track of their progress.'),
        imageSrc: '/email/sol/laptop.png',
        imageAlt: '',
      }),
      button('Visit the Learning Hub', '{{dashboard_link}}'),
      text(`Questions? Email us at ${CONTACT} and we’ll get back to you as soon as we can.`),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    id: 'application-reminder-1',
    name: 'Incomplete application: first reminder',
    description: 'A friendly nudge for someone who started the pre-enrollment form and hasn’t finished it.',
    category: 'Applications',
    audience: 'both',
    subject: 'Your Ignite pre-enrollment is almost done',
    preheader: 'Pick up right where you left off.',
    parentSubject: '{{student_name|Your student}}’s Ignite pre-enrollment is almost done',
    blocks: [
      logo(),
      banner('/email/Continue.jpg'),
      title('{{first_name|Hey}}, you’re almost there!'),
      only('student', text('You started your Ignite pre-enrollment form but haven’t finished it yet. Pick up right where you left off.')),
      only('parent', text('You started a pre-enrollment form for {{student_name}} but haven’t finished it yet. Pick up right where you left off.')),
      button('Finish my pre-enrollment', '{{application_link}}'),
      callout('highlight', {
        title: 'Good to know',
        html: paragraphs('Ignite courses are free and open to all students. Once you pre-enroll, we’ll email you about course availability, enrollment, and next steps.'),
        imageSrc: '/email/sol/lightbulb.png',
        imageAlt: '',
      }),
      end(),
      footer(REASON.startedForm),
    ],
  },
  {
    id: 'application-reminder-2',
    name: 'Incomplete application: final reminder',
    description: 'The second and last reminder about an unfinished pre-enrollment form. It names no deadline.',
    category: 'Applications',
    audience: 'both',
    subject: 'Last reminder: finish your Ignite pre-enrollment',
    preheader: 'This is the last note we’ll send about it.',
    parentSubject: 'Last reminder: finish {{student_name}}’s Ignite pre-enrollment',
    blocks: [
      logo(),
      banner('/email/Last_Reminder.jpg'),
      title('One last reminder'),
      only('student', text('Hi {{first_name}},', 'Your Ignite pre-enrollment form is still waiting for you. If you’d like to join us, you can finish it now.')),
      only('parent', text('Hi {{first_name}},', '{{student_name|Your student}}’s Ignite pre-enrollment form is still waiting. If you’d like them to join us, you can finish it now.')),
      button('Finish my pre-enrollment', '{{application_link}}'),
      text('This is the last reminder we’ll send about this form. If you’ve changed your mind, you don’t need to do anything.'),
      end(),
      footer(REASON.startedForm),
    ],
  },
  {
    id: 'application-confirmation',
    name: 'Application confirmation',
    description: 'Confirms a submitted pre-enrollment form, using the wording of the website’s confirmation page.',
    category: 'Applications',
    audience: 'both',
    subject: 'We got your Ignite pre-enrollment!',
    preheader: 'Thank you! Here’s what happens next.',
    blocks: [
      logo(),
      sol('confirmation-email', 180),
      title('We got it, {{first_name|thank you}}!', { align: 'center', paddingTop: 18 }),
      only('student', text('Thank you for your interest in Ignite Education! Your pre-enrollment form has been successfully submitted. We’re excited to help you explore practical life skills through our free educational programs.')),
      only('parent', text('Thank you for your interest in Ignite Education! The pre-enrollment form for {{student_name}} has been successfully submitted. We’re excited to help {{student_name}} explore practical life skills through our free educational programs.')),
      heading('What happens next'),
      steps('number',
        ['Watch your inbox', 'We’ll contact you by email with updates about course availability, enrollment, and next steps.'],
        ['Explore while you wait', 'See the courses we’re building, and try a sample week from one of them.'],
      ),
      button('Explore Ignite', ORGANIZATION.website),
      button('Try a sample week', `${ORGANIZATION.website}/demo`, { variant: 'outline', paddingTop: 0 }),
      end(),
      footer(REASON.preEnrolled),
    ],
  },
  {
    id: 'course-enrollment',
    name: 'Course enrollment confirmation',
    description: 'Confirms a place in a course and shows how to get started. The start date is a merge field.',
    category: 'Courses',
    audience: 'both',
    subject: 'You’re enrolled in {{course_name}}',
    preheader: 'Here’s how to get started.',
    parentSubject: '{{student_name|Your student}} is enrolled in {{course_name}}',
    blocks: [
      logo(),
      sol('grades'),
      title('You’re enrolled!', { align: 'center', paddingTop: 18 }),
      only('student', text('Hi {{first_name}},', 'You’re enrolled in <strong>{{course_name}}</strong>. We’re excited to learn with you.')),
      only('parent', text('Hi {{first_name}},', '{{student_name|Your student}} is enrolled in <strong>{{course_name}}</strong>. We’re excited to have them learning with us.')),
      callout('announcement', { label: 'Your course', title: '{{course_name}}', html: paragraphs('<strong>Starts:</strong> {{launch_date}}') }),
      heading('Getting started'),
      steps('number',
        ['Open your dashboard', 'Sign in to the Learning Hub.'],
        ['Find your course', 'It’s waiting under your courses.'],
        ['Start the first activity', 'Take it one step at a time.'],
      ),
      button('Go to my dashboard', '{{dashboard_link}}'),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    id: 'course-opening',
    name: 'Launch day: courses are open',
    description: 'Tells families the first courses are open. The second of the two launch emails, written to send on December 25.',
    category: 'Courses',
    audience: 'both',
    subject: 'Ignite is live! Your first course is waiting',
    preheader: 'Ignite’s first courses are officially open.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      sol('celebrate'),
      title('Ignite is live!', { align: 'center', paddingTop: 18 }),
      text('Hi {{first_name}},', 'Today’s the day! Ignite’s first courses are officially open, and we couldn’t be more excited to learn with you.'),
      text(`<strong>Start now:</strong> log in at <a href="${ORGANIZATION.learningHub}">learn.ignitefindyourfire.org</a> and pick your course.`),
      button('Log in and pick my course', '{{dashboard_link}}'),
      text('<strong>New here?</strong> Create your free account in two minutes.'),
      button('Create my free account', '{{account_setup_link}}', { variant: 'outline' }),
      callout('highlight', {
        title: 'Not sure where to begin?',
        html: paragraphs('Open Week 1, flip through the slideshow, and play the Kahoot. It’s the fastest way to get hooked.'),
      }),
      text('This is just the beginning. More courses are coming in the new year, and your feedback will shape every one of them. Tell us what you love and what we can do better!'),
      text(`Happy holidays, and welcome to Ignite!<br>${SIGN_OFF}`),
      end(),
      footer(REASON.preEnrolled),
    ],
  },
  {
    id: 'weekly-progress',
    name: 'Weekly student progress update',
    description: 'A short weekly summary. Every number is a merge field filled in from the Learning Hub.',
    category: 'Progress',
    audience: 'both',
    subject: 'Your week at Ignite',
    preheader: 'A quick look at what you finished this week.',
    parentSubject: '{{student_name|Your student}}’s week at Ignite',
    parentPreheader: 'A quick look at what they finished this week.',
    blocks: [
      logo(),
      sol('productivity'),
      only('student', title('Nice work this week, {{first_name|friend}}!', { align: 'center', paddingTop: 18 })),
      only('parent', title('{{student_name|Your student}}’s week at Ignite', { align: 'center', paddingTop: 18 })),
      only('student', text('Here’s what you got done in <strong>{{course_name}}</strong>.')),
      only('parent', text('Hi {{first_name}},', 'Here’s what {{student_name}} got done in <strong>{{course_name}}</strong> this week.')),
      steps('check',
        ['Activities completed: {{activities_completed}}', ''],
        ['Regular XP earned: {{xp_earned}}', 'Regular XP adds up toward the next level.'],
        ['Campfire team: {{team_name}}', 'Finished activities also earn Team XP toward this month’s Campfire Cup.'],
      ),
      only('student', button('Continue learning', '{{dashboard_link}}')),
      only('parent', button('Visit the Learning Hub', '{{dashboard_link}}')),
      only('student', text(`See you next week!<br>${SIGN_OFF}`)),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    id: 'campfire-recap',
    name: 'Monthly Campfire and leaderboard recap',
    description: 'The month’s Campfire Cup result and a team’s standing. Teams, ranks and XP are merge fields.',
    category: 'Progress',
    audience: 'both',
    subject: 'Campfire recap: {{month_name}}',
    preheader: 'See who won the Campfire Cup.',
    blocks: [
      logo(),
      banner('/email/scenes/campfire.jpg'),
      title('Campfire recap: {{month_name}}'),
      text('Hi {{first_name}},', 'Another month of learning is done. Here’s how the Campfires finished.'),
      callout('announcement', {
        label: 'Campfire Cup',
        title: 'Winner: {{champion_team|to be announced}}',
        html: paragraphs('Every student who added Team XP for the winning team earns the month’s Campfire Cup badge.'),
        imageSrc: '/email/sol/trophy.png',
        imageAlt: '',
      }),
      only('student', heading('Your team')),
      only('parent', heading('{{student_name|Your student}}’s team')),
      steps('check',
        ['Team: {{team_name}}', ''],
        ['Finished: {{team_rank}}', ''],
        ['Team XP earned: {{team_xp}}', ''],
      ),
      text('A new month starts now. Finish an activity and your Campfire’s fire grows.'),
      button('View the standings', `${ORGANIZATION.learningHub}/campfire`),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    id: 'course-completion',
    name: 'Course completion congratulations',
    description: 'Celebrates a finished course. It doesn’t mention certificates, which aren’t confirmed yet.',
    category: 'Courses',
    audience: 'both',
    subject: 'You completed {{course_name}}!',
    preheader: 'That took real work. Congratulations!',
    parentSubject: '{{student_name|Your student}} completed {{course_name}}!',
    blocks: [
      logo(),
      sol('graduation', 180),
      only('student', title('Congratulations, {{first_name|graduate}}!', { align: 'center', paddingTop: 18 })),
      only('parent', title('Congratulations to {{student_name}}!', { align: 'center', paddingTop: 18 })),
      only('student', text('You completed <strong>{{course_name}}</strong>. That took real work, and we’re proud of you.')),
      only('parent', text('Hi {{first_name}},', '{{student_name|Your student}} completed <strong>{{course_name}}</strong>. That took real work, and we’re proud of them.')),
      callout('success', {
        title: 'Course complete',
        html: paragraphs('The course is marked complete on the Learning Hub, and any badges earned along the way are in the Campfire collection.'),
      }),
      button('Explore more courses', '{{dashboard_link}}'),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    id: 'unsubscribe-confirmation',
    name: 'Unsubscribe confirmation',
    description: 'A one-time note confirming that someone has left the mailing list.',
    category: 'Account',
    audience: 'both',
    subject: 'You’re unsubscribed from Ignite emails',
    preheader: 'We’ve taken you off our list.',
    blocks: [
      logo(),
      banner('/email/Unsubscribe.jpg'),
      title('You’re unsubscribed'),
      text('Hi {{first_name}},', 'We’ve taken this address off our email list, so you won’t get more updates from Ignite Education.'),
      text(`Unsubscribed by mistake? Email us at ${CONTACT} and we’ll add you back.`),
      text(`Thank you for spending time with us. You’re always welcome back.<br>${SIGN_OFF}`),
      end(),
      footer('This is a one-time confirmation that you unsubscribed.', { variant: 'plain', showLogo: false, tagline: '', showUnsubscribe: false, paddingX: 16 }),
    ],
  },
];

const STARTER_DATE = '2026-12-20T20:00:00.000Z';

/** Starter blocks get fixed ids, so a starter is identical every time it is restored. */
function build(starter: Starter): EmailTemplate {
  const blocks = starter.blocks.map((block, index) => {
    const id = `${starter.id}-${index + 1}`;
    if (block.type === 'checklist') return { ...block, id, items: block.items.map((item, itemIndex) => ({ ...item, id: `${id}-${itemIndex + 1}` })) };
    if (block.type === 'social') return { ...block, id, links: block.links.map((link, linkIndex) => ({ ...link, id: `${id}-${linkIndex + 1}` })) };
    return { ...block, id };
  });
  return {
    ...createTemplate(starter.name, starter.category),
    id: starter.id, starterId: starter.id, description: starter.description, audience: starter.audience,
    subject: starter.subject, preheader: starter.preheader, replyTo: starter.replyTo ?? '',
    parentSubject: starter.parentSubject ?? '', parentPreheader: starter.parentPreheader ?? '',
    blocks, createdAt: STARTER_DATE, updatedAt: STARTER_DATE,
  };
}

export const STARTER_TEMPLATES: EmailTemplate[] = starters.map(build);
