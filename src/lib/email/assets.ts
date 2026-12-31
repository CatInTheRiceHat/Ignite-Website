import { courseFormats, developmentCourses } from '../../data/program';

// Ignite artwork that is ready for email. Every file here is an email-sized copy of existing
// artwork, made by scripts/build-email-assets.mjs (JPG and PNG only, since email apps cannot show WebP).
export type AssetGroup = 'Logos' | 'Email banners' | 'Scenes' | 'Sol' | 'Courses' | 'Campfire';

export interface BrandAsset {
  id: string;
  group: AssetGroup;
  label: string;
  src: string;
  alt: string;
  /** A sensible width in an email, in pixels. Banners and scenes fill the width instead. */
  width?: number;
}

const sol = (file: string, label: string, alt: string): BrandAsset => ({ id: `sol-${file}`, group: 'Sol', label, src: `/email/sol/${file}.png`, alt, width: 170 });
const scene = (file: string, label: string, alt: string): BrandAsset => ({ id: `scene-${file}`, group: 'Scenes', label, src: `/email/scenes/${file}.jpg`, alt });

// Course header files, by the name the website uses for each picture.
const COURSE_IMAGES: Record<string, string> = {
  'Content Creation & Digital Storytelling': 'content-creation',
  Communication: 'communication',
  'Game Development (Scratch)': 'game-development',
  'Productivity, Time Management & Organization': 'productivity',
  'Digital Design': 'digital-design',
  'Science Research': 'science-research',
  'Project and Nonprofit Building': 'social-impact',
  'Resilience & Stress Management': 'resilience',
  'AI Literacy': 'ai-literacy',
  '3D Design & CAD Fundamentals': '3d-design',
  Onshape: 'onshape',
  'Cybersecurity, Online Safety & Media Literacy': 'cybersecurity',
  'Career Exploration & Pathway Planning': 'career-exploration',
  'Financial Literacy & Economics': 'financial-literacy',
  'Entrepreneurship & Business Building': 'entrepreneurship',
  'Leadership, Teamwork & Conflict Resolution': 'leadership',
  'Civic Literacy & Community Action': 'civic-literacy',
  'Relationships, Boundaries & Social Skills': 'relationships',
  'Emergency Preparedness & Safety': 'emergency-preparedness',
  'Introductory Physics and Astronomy': 'physics-astronomy',
  'Intro to Computer Science (Python)': 'computer-science',
  Algebra: 'algebra',
};

export interface CatalogCourse { title: string; description: string; meta: string; imageSrc: string; imageAlt: string }

/** The website's course catalog, with each course's email-sized header picture. */
export const COURSE_CATALOG: CatalogCourse[] = developmentCourses.map((course) => {
  const picture = decodeURIComponent((course.headerImage ?? '').split('/').pop()?.split('?')[0] ?? '').replace(/\.\w+$/, '');
  const file = COURSE_IMAGES[picture];
  const duration = course.duration ?? (course.format === 'live' ? courseFormats.live.duration : '');
  const weeks = /week/i.test(duration) ? `, ${duration.toLowerCase()}` : '';
  return {
    title: course.title,
    description: course.description ?? '',
    meta: `${courseFormats[course.format].label} course${weeks}`,
    imageSrc: file ? `/email/courses/${file}.jpg` : '',
    imageAlt: file ? `Course artwork for ${course.title}.` : '',
  };
});

export const BRAND_ASSETS: BrandAsset[] = [
  { id: 'logo-full', group: 'Logos', label: 'Ignite logo', src: '/email/logo-full.png', alt: 'Ignite', width: 150 },
  { id: 'logo-mark', group: 'Logos', label: 'Sol logo mark', src: '/email/logo-mark.png', alt: 'Ignite', width: 64 },

  { id: 'banner-launch', group: 'Email banners', label: 'Launch', src: '/email/Launch.jpg', alt: 'Sol bursting through confetti in a snowy holiday market as fireworks light the sky and a party hat flies off.' },
  { id: 'banner-release', group: 'Email banners', label: 'Release', src: '/email/Release.jpg', alt: 'Ignite’s flame mascots leaning in to look down at you in a sunny forest campsite hung with bunting.' },
  { id: 'banner-student-welcome', group: 'Email banners', label: 'Student welcome', src: '/email/Student Welcome.jpg', alt: 'Ignite’s flame mascots roasting marshmallows around a campfire beside a tent at dusk.' },
  { id: 'banner-parent-welcome', group: 'Email banners', label: 'Parent welcome', src: '/email/Parent Welcome.jpg', alt: 'Looking out of a tent at night: a flame mascot reading a big open book while friends roast marshmallows around a campfire.' },
  { id: 'banner-continue', group: 'Email banners', label: 'Continue', src: '/email/Continue.jpg', alt: 'Sol holding a long checklist at a cozy desk on a snowy evening.' },
  { id: 'banner-last-reminder', group: 'Email banners', label: 'Last reminder', src: '/email/Last_Reminder.jpg', alt: 'Sol leaping through the snow after a checklist that is blowing toward a winter village.' },
  { id: 'banner-course-completion', group: 'Email banners', label: 'Course completion', src: '/email/Course Completion.jpg', alt: 'Ignite’s flame mascots gathered in a wide circle on a curved landscape under a blue sky full of clouds.' },
  { id: 'banner-donation', group: 'Email banners', label: 'Donation', src: '/email/Donation.jpg', alt: 'Sol leaping in a party hat among cheering flame mascots, with balloons, confetti and string lights.' },
  { id: 'banner-village', group: 'Email banners', label: 'Village', src: '/email/Village.jpg', alt: 'Ignite’s flame mascots in a storybook village of cottages.' },
  { id: 'banner-lanterns', group: 'Email banners', label: 'Lanterns', src: '/email/Lanterns.jpg', alt: 'Sol holding a glowing paper lantern on a hillside at night, with more lanterns in the sky.' },
  { id: 'banner-referrals', group: 'Email banners', label: 'Referrals', src: '/email/Referrals.jpg', alt: 'Three of Ignite’s flame mascots around a campfire on a hillside at sunset, one of them holding a letter.' },
  { id: 'banner-referral-link', group: 'Email banners', label: 'Referral link', src: '/email/Referral Link.jpg', alt: 'Sol holding up a big sealed letter above a city at night.' },
  { id: 'banner-gift-card', group: 'Email banners', label: 'Gift card', src: '/email/Gift Card.jpg', alt: 'Sol jumping on a sunny hill by a fair, holding a gift card with an orange bow.' },
  { id: 'banner-unsubscribe', group: 'Email banners', label: 'Unsubscribe', src: '/email/Unsubscribe.jpg', alt: 'Sol waving beside a snowy mailbox as a sealed letter flies off at sunset.' },

  scene('launch', 'Launch party', 'Sol bursting through confetti in a snowy holiday market, with fireworks overhead and other flame mascots celebrating.'),
  scene('winter', 'Winter', 'Ignite’s flame mascots in winter hats, skating on a frozen pond in a snowy forest.'),
  scene('fall', 'Fall', 'Ignite’s flame mascots playing in a pile of autumn leaves.'),
  scene('spring', 'Spring', 'Ignite’s flame mascots in a spring meadow under cherry blossoms.'),
  scene('summer', 'Summer', 'Ignite’s flame mascots building sandcastles at the beach.'),
  scene('lanterns', 'Lanterns', 'Sol releasing a paper lantern into a night sky full of lanterns.'),
  scene('together', 'Together', 'Two of Ignite’s flame mascots walking through rolling green hills.'),
  scene('campfire', 'Campfire', 'A campfire glowing beside a tent at the edge of a forest at dusk.'),
  scene('daisies', 'Daisies', 'Sol standing in a wide field of daisies under a blue sky.'),
  scene('stargazing', 'Stargazing', 'Three of Ignite’s flame mascots looking up at a starry night sky.'),
  scene('stadium', 'Stadium', 'Two of Ignite’s flame mascots on a stadium field at sunset.'),
  scene('classroom', 'Classroom', 'Ignite’s flame mascots learning together in a cozy classroom.'),
  scene('apple-tree', 'Apple tree', 'Sol resting under an apple tree in a quiet meadow.'),
  scene('village', 'Village', 'Ignite’s flame mascots in a storybook village of cottages.'),
  scene('studio', 'Studio', 'Ignite’s flame mascots at work in a bright studio.'),
  scene('summit', 'Summit', 'Sol standing on a mountain peak above the clouds.'),

  sol('celebrate', 'Celebrating', 'Sol, Ignite’s flame mascot, waving and winking.'),
  sol('confirmation-email', 'Holding a letter', 'Sol happily holding a sealed envelope with a check mark.'),
  sol('graduation', 'Graduation', 'Sol wearing a graduation cap and holding a diploma.'),
  sol('trophy', 'Trophy', 'Sol peeking out of a golden trophy.'),
  sol('mascot', 'Sol', 'Sol, Ignite’s flame mascot.'),
  sol('laptop', 'Laptop', 'Sol working on a laptop.'),
  sol('lightbulb', 'Bright idea', 'Sol with a glowing light bulb overhead.'),
  sol('curious', 'Reading', 'Sol reading an open book.'),
  sol('zoom', 'Online class', 'Sol holding a laptop for an online class.'),
  sol('puzzled', 'Puzzled', 'Sol looking puzzled beside a question mark.'),
  sol('microphone', 'Microphone', 'Sol holding a microphone.'),
  sol('research', 'Scientist', 'Sol wearing lab goggles and holding a flask.'),
  sol('artist', 'Artist', 'Sol in a beret, holding a paintbrush and palette.'),
  sol('mentors', 'Mentor and friend', 'Sol in glasses beside a smaller flame friend.'),
  sol('mentor', 'Storyteller', 'Sol in glasses reading a storybook.'),
  sol('grades', 'Backpack', 'Sol wearing a backpack with a pencil in it.'),
  sol('project', 'Flag', 'Sol holding a red flag.'),
  sol('productivity', 'Focused', 'Sol winking in a headband.'),
  sol('finance', 'Money', 'Sol with dollar-sign eyes, holding a money bag.'),
  sol('ai', 'Robot friend', 'Sol standing beside a friendly robot.'),
  sol('miscellaneous', 'Tool belt', 'Sol wearing a tool belt beside a toolbox.'),
  sol('partnerships', 'Friends', 'Two of Ignite’s flame mascots side by side.'),

  ...COURSE_CATALOG.filter((course) => course.imageSrc).map((course): BrandAsset => ({
    id: `course-${course.imageSrc}`, group: 'Courses', label: course.title, src: course.imageSrc, alt: course.imageAlt,
  })),
  // On the Learning Hub, not in the website's catalog yet.
  { id: 'course-stock-market', group: 'Courses', label: 'Introduction to the Stock Market and Investing', src: '/email/courses/stock-market.jpg', alt: 'Course artwork for Introduction to the Stock Market and Investing.' },

  { id: 'campfire-candlelings', group: 'Campfire', label: 'Candlelings', src: '/email/campfire/candlelings.jpg', alt: 'The Candlelings reading by candlelight on a rainy night.' },
  { id: 'campfire-forgelings', group: 'Campfire', label: 'Forgelings', src: '/email/campfire/forgelings.jpg', alt: 'The Forgelings building a mechanical dragon in their workshop.' },
  { id: 'campfire-lanternlings', group: 'Campfire', label: 'Lanternlings', src: '/email/campfire/lanternlings.jpg', alt: 'The Lanternlings releasing glowing lanterns into the night.' },
  { id: 'medal-candlelings', group: 'Campfire', label: 'Candlelings medal', src: '/email/campfire/candlelings-medal.png', alt: 'The Candlelings medal.', width: 140 },
  { id: 'medal-forgelings', group: 'Campfire', label: 'Forgelings medal', src: '/email/campfire/forgelings-medal.png', alt: 'The Forgelings medal.', width: 140 },
  { id: 'medal-lanternlings', group: 'Campfire', label: 'Lanternlings medal', src: '/email/campfire/lanternlings-medal.png', alt: 'The Lanternlings medal.', width: 140 },
  { id: 'badge-december-2026', group: 'Campfire', label: 'December 2026 badge', src: '/email/badges/december-2026.jpg', alt: 'The December 2026 badge: Sol warming a patch of grass in the snow.', width: 220 },
  { id: 'badge-january-2027', group: 'Campfire', label: 'January 2027 badge', src: '/email/badges/january-2027.jpg', alt: 'The January 2027 badge: Sol in a bow tie holding a sparkler under fireworks.', width: 220 },
];

export const ASSET_GROUPS: AssetGroup[] = ['Logos', 'Email banners', 'Scenes', 'Sol', 'Courses', 'Campfire'];
const ASSET_BY_SRC = new Map(BRAND_ASSETS.map((asset) => [asset.src, asset]));
export const brandAsset = (src: string) => ASSET_BY_SRC.get(src);

/** Pictures added in the editor are saved in this browser and referenced as upload:<id>. */
export const UPLOAD_PREFIX = 'upload:';
export const isUpload = (src: string) => src.startsWith(UPLOAD_PREFIX);
