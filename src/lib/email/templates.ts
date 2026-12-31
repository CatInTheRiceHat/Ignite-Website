import { REFERRAL_MILESTONES, REFERRAL_MOST } from '../../data/referrals';
import { brandAsset } from './assets';
import { createBlock, createTemplate, HEADING_PRESETS } from './blocks';
import { BRAND, ORGANIZATION } from './brand';
import { paragraphs } from './richText';
import type { Audience, BlockType, EmailBlock, EmailTemplate, TemplateAudience, TemplateCategory } from './types';

// The emails Email Studio starts with. The two launch emails use the team's own copy, including
// its December 25 opening date, plus a line introducing Sol. The rest is worded from the website
// and the Learning Hub (the confirmation page, the FAQ, the Campfire pages), with dates and results
// left as merge fields so nothing there promises a date, a deadline or a number.
//
// The other emails say only that Sol gives feedback on handed-in work. Ask Sol, the chat, has been
// on for every student since December 21, 2026, so the two onboarding emails, whose wording comes
// from the copies saved in Email Studio, mention it too.

type BlockOf<T extends BlockType> = Extract<EmailBlock, { type: T }>;
const make = <T extends BlockType>(type: T, patch: Partial<BlockOf<T>> = {}) => ({ ...createBlock(type), ...patch }) as BlockOf<T>;
const only = <B extends EmailBlock>(audience: Audience, block: B): B => ({ ...block, audience });

const logo = () => make('logo');
const end = () => make('spacer', { height: 26 });
const banner = (src: string) => make('banner', { src, alt: brandAsset(src)?.alt ?? '' });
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
const callout = (patch: Partial<BlockOf<'callout'>>) => make('callout', patch);
const footer = (reason: string, patch: Partial<BlockOf<'footer'>> = {}) => make('footer', { html: paragraphs(reason), ...patch });

const CONTACT = `<a href="mailto:${ORGANIZATION.contactEmail}">${ORGANIZATION.contactEmail}</a>`;
const SIGN_OFF = 'The Ignite Team';
const REASON = {
  preEnrolled: 'You’re receiving this email because you or your student pre-enrolled with Ignite Education.',
  startedForm: 'You’re receiving this email because you started a pre-enrollment form with Ignite Education.',
  learning: 'You’re receiving this email because you or your student learns with Ignite Education.',
  family: 'You’re receiving this email because this address belongs to a parent or guardian on a student’s Ignite account.',
};
/** What inviting new students earns, from the same list as the Referrals page. */
const REFERRAL_REWARDS = `You get a $${REFERRAL_MILESTONES[0].gift} gift card after ${REFERRAL_MILESTONES[0].students} new students join, and another at every milestone after that, up to $${REFERRAL_MOST.toLocaleString('en-US')} in total.`;
/** Sol with a letter, for the emails that are only about a link. */
const letter = () => make('image', { src: '/email/sol/confirmation-email.png', alt: '', width: 110, align: 'center', paddingBottom: 0 });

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
    description: 'Tells pre-enrolled families that the first six courses open December 25. The first of the two launch emails.',
    category: 'Announcements',
    audience: 'both',
    subject: 'Your Ignite courses open December 25!',
    preheader: 'Six brand new courses go live, all completely free.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Launch.jpg'),
      title('Your Ignite courses open December 25!'),
      text(
        'Hi {{first_name}},',
        'The wait is almost over! This holiday season, Ignite is opening its very first self-paced courses, and you’re among the first to get in.',
        'On December 25, six brand new courses go live, all completely free:',
      ),
      courseCard('relationships', 'Relationships, Boundaries & Social Skills', 'Learn to speak up for yourself, make great friends, and handle peer pressure.'),
      courseCard('financial-literacy', 'Intro to Economics & Financial Literacy', 'Discover how money really works, from your first budget to spotting a scam.'),
      courseCard('leadership', 'Leadership, Teamwork & Conflict Resolution', 'Lead your own fictional club and learn how great teams work together.'),
      courseCard('digital-design', 'Marketing, Branding & Design', 'Learn to build a brand and create marketing strategies that work.'),
      courseCard('productivity', 'Productivity, Time Management & Organization', 'Plan your week, stay focused, and stop leaving everything until later.'),
      courseCard('stock-market', 'Introduction to the Stock Market and Investing', 'Learn the basics of the stock market and how investing works.'),
      text(
        'Each course has six weeks of slideshows, games, real-life stories and a final project you’ll be proud of. Go at your own pace, about 4 hours a week, whenever it suits you.',
        'You won’t be learning alone: Sol, Ignite’s flame mascot and AI learning helper, gives you feedback on the work you hand in.',
      ),
      callout({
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
    id: 'referral-announcement',
    name: 'Referrals announcement',
    description: 'Tells families already on Ignite that they can share it and earn gift cards. The student version is for college students.',
    category: 'Announcements',
    audience: 'both',
    subject: 'Know someone who’d like Ignite? Share it and earn gift cards',
    preheader: 'Get your own link to share. Ignite is free for every student who joins.',
    parentSubject: 'Know a family who’d like Ignite? Share it and earn gift cards',
    parentPreheader: 'Get your family’s link to share. Ignite is free for every student who joins.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Referrals.jpg'),
      title('Share Ignite, Earn\u00a0Gift\u00a0Cards', { size: 29 }), // The largest that stays on one line.
      only('parent', text('Hi {{first_name}},', 'Thank you for being part of Ignite! If you know other families who would enjoy our free online courses, you can now invite them and earn gift cards when new students join.')),
      only('student', text('Hi {{first_name}},', 'Thank you for learning with Ignite! If you know other students who would enjoy our free online courses, you can now invite them and earn gift cards when they join.')),
      only('parent', steps('number',
        ['Get Your Link', 'Press the button below and enter this email address. We’ll send you a private link to your family’s page, where you’ll find a link and a 6-digit code to share.'],
        ['Share It', 'Send your link or code to families you know. Ignite is free for every student who joins.'],
        ['Earn Gift Cards', `${REFERRAL_REWARDS} {{student_name|Your student}} earns Embers along the way, too.`])),
      only('student', steps('number',
        ['Get Your Link', 'Press the button below and enter this email address. We’ll send you a private link to your own page, where you’ll find a link and a 6-digit code to share.'],
        ['Share It', 'Send your link or code to students you know. Ignite is free for everyone who joins.'],
        ['Earn Gift Cards', REFERRAL_REWARDS])),
      button('Get My Link', `${ORGANIZATION.website}/referrals`),
      only('parent', callout({ title: 'Good to Know', html: paragraphs('A new student counts once they confirm their email, finish their account and sign in. Our team checks each milestone before a gift card goes out. To redeem one, you need to be 18 or older and your student’s parent or legal guardian.') })),
      only('student', callout({ title: 'Good to Know', html: paragraphs('A new student counts once they confirm their email, finish their account and sign in. Our team checks each milestone before a gift card goes out. To redeem one, you need to be 18 or older.') })),
      text(`Questions? Just reply to this email.<br>${SIGN_OFF}`),
      end(),
      footer(REASON.learning),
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
      banner('/email/Student Welcome.jpg'),
      title('Welcome to Ignite, {{first_name|friend}}!'),
      text('We’re so glad you’re here. Ignite is a student-led team building free courses in practical life skills. Here’s how to get started.'),
      heading('Your first steps'),
      steps('number',
        ['Choose a Campfire', 'Join the Candlelings, Forgelings or Lanternlings. When you finish an activity, your team earns Team XP toward the month’s Campfire Cup.'],
        ['Find your first course', 'Start learning whenever you’re ready.'],
        ['Meet Sol', 'Sol is Ignite’s flame mascot and your AI learning helper. Ask Sol questions in English or 12 other languages, and get feedback on the work you hand in. Sol is still in beta, so your feedback helps it get better.'],
        ['Learn safely', 'Sol follows strict safety rules. It won’t give you quiz answers or do your work for you. If you ever tell Sol you’re in trouble, Sol shows you where to get help and lets our safety team know right away.'],
      ),
      button('Open my dashboard', '{{dashboard_link}}'),
      callout({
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
      banner('/email/Parent Welcome.jpg'),
      title('Welcome to Ignite, {{first_name|friend}}!'),
      text('Thank you for enrolling {{student_name}} with Ignite Education. We’re a student-led team building free courses in practical life skills. Here’s what to know as {{student_name}} gets started.'),
      heading('What to expect'),
      steps('check',
        ['Skills for everyday life', 'The first six courses cover managing time, understanding money and investing, leading a team, building healthy relationships, and marketing and design.'],
        ['Learning at their own pace', 'Every course is self-paced: six weeks of slideshows, games, real-life stories and a final project, at about 4 hours a week.'],
        ['Sol, an AI learning helper', 'Sol is Ignite’s flame mascot and the AI helper inside every course. Students can ask questions in English or 12 other languages and get feedback on the work they hand in. Sol is new and still in beta, and our team steps in whenever a person is needed.'],
        ['Safety comes first', 'We take student safety very seriously. Sol follows strict safety rules: it won’t hand out quiz answers or do students’ work, and it checks every forum post before other students can see it. If a student writes something worrying, Sol shows them where to find help and alerts Ignite’s safety team right away. Every student also agrees to our safety guidelines when they sign up.'],
        ['Always free', 'Ignite’s mission is to keep practical life skills learning free.'],
        ['Updates by email', 'We’ll email you about course availability, enrollment, and next steps.'],
      ),
      callout({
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
      callout({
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
      banner('/email/Release.jpg'),
      title('Ignite is live!'),
      text('Hi {{first_name}},', 'Ignite’s first courses are officially open, and we couldn’t be more excited to learn with you.'),
      text(`<strong>Start now:</strong> log in at <a href="${ORGANIZATION.learningHub}">learn.ignitefindyourfire.org</a> and pick your course.`),
      button('Log in and pick my course', '{{dashboard_link}}'),
      text('<strong>New here?</strong> Create your free account in two minutes.'),
      button('Create my free account', '{{account_setup_link}}', { variant: 'outline' }),
      callout({
        title: 'Not sure where to begin?',
        html: paragraphs('Open Week 1 and try the first activity. It’s the fastest way to get hooked.'),
      }),
      text('<strong>Meet Sol:</strong> Ignite’s flame mascot is also your AI learning helper. Hand in your work and Sol gives you feedback on it.'),
      text('This is just the beginning. Six more courses open on January 15, and your feedback will shape every one of them. Tell us what you love and what we can do better!'),
      text(`Happy holidays, and welcome to Ignite!<br>${SIGN_OFF}`),
      end(),
      footer(REASON.preEnrolled),
    ],
  },
  {
    id: 'course-completion',
    name: 'Course completion congratulations',
    description: 'Sent with the certificate attached when a student finishes a course.',
    category: 'Courses',
    audience: 'both',
    subject: 'You completed {{course_name|an Ignite course}}!',
    preheader: 'That took real work. Congratulations!',
    parentSubject: '{{student_name|Your student}} completed {{course_name|an Ignite course}}!',
    blocks: [
      logo(),
      banner('/email/Course Completion.jpg'),
      only('student', title('Congratulations, {{first_name|graduate}}!')),
      only('parent', title('Congratulations to {{student_name}}!')),
      only('student', text('You completed <strong>{{course_name|an Ignite course}}</strong>. That took real work, and we’re proud of you.', 'Your certificate is attached. You earned it!')),
      only('parent', text('Hi {{first_name}},', '{{student_name|Your student}} completed <strong>{{course_name|an Ignite course}}</strong>. That took real work, and we’re proud of them.')),
      callout({
        title: 'Course complete',
        html: paragraphs('The course is marked complete on the Learning Hub, and any badges earned along the way are in the Campfire collection.'),
      }),
      button('Explore more courses', '{{dashboard_link}}'),
      end(),
      footer(REASON.learning),
    ],
  },
  {
    // The Hub sends this one by itself, once Givebutter has confirmed the donation, and only to donors who asked for Embers.
    // Givebutter's own receipt already says thank you, so this is only about the code.
    id: 'gift-code',
    name: 'Gift code for a donor',
    description: 'Sent by the Learning Hub to a donor who asked for Embers, with the code a learner redeems.',
    category: 'Account',
    audience: 'both',
    subject: 'Your Ignite Embers Are Here! 🔥',
    preheader: 'Your gift code for {{ember_count}} Embers, and how to share it.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Donation.jpg'),
      title('Your Embers Are Here!'),
      text('Your gift code is worth <strong>{{ember_count}} Embers</strong> for an Ignite learner of your choice.'),
      // Big, on its own line and plain text, so it can be selected and copied in every email app.
      make('heading', { ...HEADING_PRESETS.heading, text: '{{gift_code}}', size: 28, align: 'center', background: BRAND.orangeTint, paddingTop: 24, paddingBottom: 24 }),
      heading('How to Share It'),
      text('Send the code to one learner: your child, a student you know, or anyone who learns with Ignite. The code works once, for the first learner who types it in, so share it privately. You don’t need an Ignite account yourself.'),
      heading('How the Learner Redeems It'),
      steps('number',
        ['Open the Shop', 'Sign in to the Ignite Learning Hub, then open the Shop. An account is free.'],
        ['Type the Code', 'It goes in the box called “Have a Gift Code?”'],
        ['Press Add Embers', 'The Embers are added to the learner’s count right away.']),
      button('Redeem in the Shop', '{{redeem_link}}'),
      text(`Is something wrong with your code? Email us at ${CONTACT}.`),
      end(),
      footer('You’re receiving this email because you donated to Ignite Education and asked for a gift code for Embers.', { showUnsubscribe: false }),
    ],
  },
  // Ignite Family Referrals: the Hub sends these six by itself, to a parent or guardian. Each private link is one person's own.
  {
    id: 'family-verify',
    name: 'Family referrals: join',
    description: 'Asks a parent or guardian whether they want to take part, when staff invite them. Whoever types their address on the page gets the welcome instead.',
    category: 'Account',
    audience: 'both',
    subject: 'Would you like to join Ignite Referrals?',
    preheader: 'Get your own link to share, and see how many students join.',
    parentSubject: 'Would you like to join Ignite Family Referrals?',
    parentPreheader: 'Share one link with {{student_name}} and follow along together.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Village.jpg'),
      title('Share Ignite Together'),
      only('parent', text('{{student_name|Your student}} uses Ignite, a free place to learn new skills, and has a link for inviting new students. As a parent or guardian, you can share the same link and see how many have joined.')),
      only('student', text('You can invite other students to Ignite, a free place to learn new skills. You get your own link to share, and a private page that shows how many have joined.')),
      only('parent', text('You don’t need an account. Just confirm that this is your email address.')),
      only('student', text('Just confirm that this is your email address.')),
      button('Confirm My Email', '{{confirm_link}}'),
      text('This link works for 7 days. If you don’t want to join, you don’t have to do anything.'),
      end(),
      only('parent', footer(REASON.family)),
      only('student', footer(REASON.learning)),
    ],
  },
  {
    id: 'family-welcome',
    name: 'Family referrals: welcome',
    description: 'What everyone gets first after typing their address on the page: how it works, and the link to share.',
    category: 'Account',
    audience: 'both',
    subject: 'Welcome to Ignite Referrals',
    preheader: 'Your link, and how it works.',
    parentSubject: 'Welcome to Ignite Family Referrals',
    parentPreheader: 'Your family’s link, and how it works.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Village.jpg'),
      title('Welcome, {{first_name|friend}}!'),
      text('Thank you for helping more students find Ignite. Here’s how it works.'),
      only('parent', steps('number',
        ['Share Your Family’s Link', 'Send it to families you know. Every new student who joins with it counts for you and {{student_name}}.'],
        ['New Students Join', 'A referral counts once a new student makes an account, confirms their email address and signs in.'],
        ['Celebrate Together', '{{student_name|Your student}} earns Embers at each milestone. {{gift_milestones}}'])),
      only('student', steps('number',
        ['Share Your Link', 'Send it to students you know. Every new student who joins with it counts for you.'],
        ['New Students Join', 'A referral counts once a new student makes an account, confirms their email address and signs in.'],
        ['Celebrate', 'You earn Embers at each milestone. {{gift_milestones}}'])),
      callout({ title: 'The Link to Share', html: paragraphs('<a href="{{referral_link}}">{{referral_link}}</a>', 'Anyone can have this one.'), imageSrc: '/email/sol/partnerships.png', imageAlt: '' }),
      button('Check Referral Progress', '{{progress_link}}'),
      text('The button opens your own private page, so please don’t forward this email. Share the link above instead.'),
      end(),
      only('parent', footer(REASON.family)),
      only('student', footer(REASON.learning)),
    ],
  },
  {
    id: 'family-access',
    name: 'Family referrals: private link',
    description: 'A new private link to the family’s page, when a parent or guardian asks for one.',
    category: 'Account',
    audience: 'both',
    subject: 'Your link to Ignite Referrals',
    preheader: 'See your referral progress.',
    parentSubject: 'Your link to Ignite Family Referrals',
    parentPreheader: 'See your family’s referral progress.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      letter(),
      title('Here’s Your Link'),
      only('parent', text('This button opens your family’s private referral page. It works for 30 days, and you can ask for a new one anytime.')),
      only('student', text('This button opens your private referral page. It works for 30 days, and you can ask for a new one anytime.')),
      button('Check Referral Progress', '{{progress_link}}'),
      text('Please keep this email to yourself. The link to share with others is on your page.'),
      text('Didn’t ask for this? You can ignore it.'),
      end(),
      only('parent', footer(REASON.family)),
      only('student', footer(REASON.learning)),
    ],
  },
  {
    id: 'family-milestone',
    name: 'Family referrals: gift card unlocked',
    description: 'Tells a parent or guardian that a gift card is ready to redeem. It is not sent for each referral.',
    category: 'Account',
    audience: 'both',
    subject: 'You unlocked your {{gift_reward}}! 🎉',
    preheader: 'You reached a referral milestone.',
    parentPreheader: 'Your family reached a referral milestone.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Donation.jpg'),
      title('You Did It!'),
      only('parent', text('Your family now has <strong>{{friend_count}} qualified referrals</strong>, so your <strong>{{gift_reward}}</strong> is ready to redeem. {{student_name|Your student}} has their Embers already.')),
      only('student', text('You now have <strong>{{friend_count}} qualified referrals</strong>, so your <strong>{{gift_reward}}</strong> is ready to redeem. You have your Embers already.')),
      button('See My Rewards', '{{progress_link}}'),
      text('Press Redeem on your page, and we’ll send you one more email to make sure it’s you.'),
      end(),
      only('parent', footer(REASON.family)),
      only('student', footer(REASON.learning)),
    ],
  },
  {
    id: 'family-claim',
    name: 'Family referrals: confirm a gift card',
    description: 'Checks once more that the address is theirs before a gift card is redeemed.',
    category: 'Account',
    audience: 'both',
    subject: 'Confirm your {{gift_reward}}',
    preheader: 'One more step. This link works for one hour.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      letter(),
      title('Is This You?'),
      only('parent', text('Someone asked to redeem your family’s <strong>{{gift_reward}}</strong>. If it was you, press the button and confirm on the page that opens.')),
      only('student', text('Someone asked to redeem your <strong>{{gift_reward}}</strong>. If it was you, press the button and confirm on the page that opens.')),
      button('Review My Gift Card', '{{claim_link}}'),
      text('This link works once, for one hour. Nothing is redeemed until you confirm.'),
      text(`Wasn’t you? You can ignore this email, or tell us at ${CONTACT}.`),
      end(),
      only('parent', footer(REASON.family)),
      only('student', footer(REASON.learning)),
    ],
  },
  {
    id: 'family-sent',
    name: 'Family referrals: gift card sent',
    description: 'Tells a parent or guardian that their gift card is on its way.',
    category: 'Account',
    audience: 'both',
    subject: 'Your {{gift_reward}} is on its way',
    preheader: 'Look for a separate email with the gift card.',
    replyTo: ORGANIZATION.contactEmail,
    blocks: [
      logo(),
      banner('/email/Lanterns.jpg'),
      title('It’s on Its Way!'),
      text('Your <strong>{{gift_reward}}</strong> comes in a separate email from {{gift_sender}}. If it isn’t there within a day, look in your spam folder first.'),
      text('Thank you for helping more students find Ignite.'),
      button('Check Referral Progress', '{{progress_link}}'),
      text(`Can’t find your gift card? Email us at ${CONTACT}.`),
      end(),
      only('parent', footer(REASON.family)),
      only('student', footer(REASON.learning)),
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
      title('You’re Unsubscribed...'),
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

/** Starters that have been taken out. A copy saved in a browser before then is dropped when it is next read. */
export const RETIRED_STARTER_IDS: readonly string[] = ['weekly-progress', 'campfire-recap', 'application-confirmation', 'course-enrollment'];

export const STARTER_TEMPLATES: EmailTemplate[] = starters.map(build);
