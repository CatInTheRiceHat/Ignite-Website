export type CourseFormat = 'live' | 'independent';

// Groups and order follow the Ignite Funding Pitch 2026-2027, page 4.
export const courseFields = [
  { id: 'personal', label: 'Personal Skills & Wellbeing', pitch: 'For everyone who has ever had one of those weeks. Friendships, stress, time and staying safe.', art: '/mascots/Productivity.webp' },
  { id: 'career', label: 'Career & Business', pitch: 'For the ones with big plans and an empty piggy bank. Money, markets, brands and work.', art: '/mascots/Finance.webp' },
  { id: 'technology', label: 'Technology & Creation', pitch: 'For the ones who take things apart to see how they work. Build games, stories, 3D models and your first programs.', art: '/mascots/Laptop.webp' },
  { id: 'leadership', label: 'Leadership & Discovery', pitch: 'For the ones who ask why, then go and do something about it. Teams, communities and big questions.', art: '/mascots/Project.webp' },
] as const;

export type CourseField = (typeof courseFields)[number]['id'];

// The October development catalog supersedes the August framework's course list.
// The frameworks describe plans, not published courses or an enrollment schedule.
// Instructor assignments reviewed against Courses in Development List.pdf (November 1, 2026).
// The two CAD courses are listed as one because they are being combined (Austin, December 23, 2026).
// CAD collaboration and Akshay Kolluru's name clarified by the user (November 1, 2026).
// Math and Onshape additions and their course teams verified against Moodle (October 24, 2026).
// Website summaries rewritten at the user's request from the course topics and available plans (November 1, 2026).
// Catalog: https://docs.google.com/document/d/1kxusd_hLaY7hyZFQ_EY-ysFiA3ApgHAe-qMjN4RBSeo/edit
// Independent framework: https://docs.google.com/document/d/1bhB1G1e-h1Pg0p4m_yYZu-hMPYt0CWK46k0vTt4ot3s/edit
// Live outline: https://docs.google.com/document/d/1FN4tvQ8E10CcOBMnHoBSq8m4eThc2DBHcaIWq7nguJ4/edit
export const courseFormats = {
  live: {
    label: 'Live',
    technicalLabel: 'Synchronous',
    duration: 'Two Weeks',
    commitment: 'Five 60-minute sessions per week, Monday through Friday, plus some work outside class.',
    description: 'Learn together through live lessons, guided practice, discussion, and applied tasks that build toward a final project.',
    icon: '/mascots/Zoom.webp',
  },
  independent: {
    label: 'Independent',
    technicalLabel: 'Asynchronous',
    duration: 'Varies by Course',
    commitment: 'The first six courses are six weeks each, at about 4 to 5 hours a week. Other courses may be shorter or longer.',
    description: 'Work through weekly lessons, practice, quizzes, and applied work. Use feedback to revise your work and build toward a final project.',
    icon: '/mascots/Laptop.webp',
  },
} as const;

export interface DevelopmentCourse {
  title: string;
  format: CourseFormat;
  field: CourseField;
  instructors?: { name: string; displayName?: string; grades?: string }[];
  icon: string;
  headerImage?: string;
  headerPosition?: string;
  duration?: string;
  commitment?: string;
  description?: string;
  prerequisites?: string;
  note?: string;
  /** Set on the courses that open with the December 25 launch; shown on the enrollment page. */
  launch?: { summary: string };
  /** Set on the six courses that open next, on January 15, 2027. Live courses wait until summer 2027. */
  opensNext?: true;
}

export const developmentCourses: DevelopmentCourse[] = [
  {
    title: 'Productivity, Time Management & Organization',
    field: 'personal',
    instructors: [{ name: 'Shivmanas Kamarsu' }],
    format: 'independent',
    icon: '/mascots/Productivity.webp',
    headerImage: '/courses/Productivity,%20Time%20Management%20&%20Organization.webp?v=f3b4083f',
    description: 'Make time for schoolwork and the things you enjoy. Try ways to plan your week, stay focused, and stop leaving everything until later.',
    launch: { summary: 'Set goals, plan your week and beat distractions with a system that works for you.' },
  },
  {
    title: 'Resilience & Stress Management',
    opensNext: true,
    field: 'personal',
    instructors: [{ name: 'Emma Zhou' }],
    format: 'independent',
    duration: 'Five weeks',
    icon: '/mascots/Curious.webp',
    headerImage: '/courses/Resilience%20&%20Stress%20Management.webp?v=2738cda3',
    description: 'Find ways to handle everyday stress and recover when things go wrong. Practice with fictional situations, without sharing personal stories.',
    note: 'Students are never asked to share personal stories in submitted work. Mentors are not licensed counselors and cannot provide personal counseling.',
  },
  {
    title: 'Relationships, Boundaries & Social Skills',
    field: 'personal',
    instructors: [{ name: 'Nikhil Tadepalli' }],
    format: 'independent',
    duration: 'Six weeks',
    commitment: 'About 4½ hours per week. All work is completed individually.',
    icon: '/mascots/Mentors.webp',
    headerImage: '/courses/Relationships,%20Boundaries%20&%20Social%20Skills.webp',
    description: 'Learn to say what you’re comfortable with and respect other people’s limits. Practice making friends, reading social cues, and handling peer pressure.',
    launch: { summary: 'Set limits, read social cues and handle peer pressure. Finish with your own friendship playbook.' },
  },
  {
    title: 'Emergency Preparedness & Safety',
    field: 'personal',
    instructors: [{ name: 'Alliyah Battad (Lyra)' }],
    format: 'independent',
    icon: '/mascots/Lightbulb.webp',
    headerImage: '/courses/Emergency%20Preparedness%20&%20Safety.webp',
    description: 'Know what to plan for before an emergency happens. Get familiar with home safety, basic first aid, and ways to prepare for a disaster.',
  },
  {
    title: 'Cybersecurity, Online Safety & Media Literacy',
    field: 'personal',
    instructors: [{ name: 'Akshay Kolluru' }],
    format: 'independent',
    icon: '/mascots/Laptop.webp',
    headerImage: '/courses/Cybersecurity,%20Online%20Safety%20&%20Media%20Literacy.webp?v=b666addf',
    description: 'Know what to watch out for online, from suspicious messages to misleading posts. Build habits for protecting your accounts and checking what you read.',
  },
  {
    title: 'Intro to Economics & Financial Literacy',
    field: 'career',
    instructors: [{ name: 'Nikhil Tadepalli' }],
    format: 'independent',
    commitment: 'About 4 to 5 hours a week.',
    icon: '/mascots/Finance.webp',
    headerImage: '/courses/Financial%20Literacy%20&%20Economics.webp?v=045e492c',
    description: 'Money decisions show up every day. Learn how spending, saving, and trade work, and how they connect to the wider economy.',
    launch: { summary: 'Earning, budgeting, saving and smart shopping. Finish with your own money plan.' },
  },
  {
    title: 'Marketing, Branding & Digital Design',
    field: 'career',
    instructors: [{ name: 'Dhruv Agarwal' }, { name: 'Rashell Gutierrez Meza' }],
    format: 'independent',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/Digital%20Design.webp?v=fce78e31',
    description: 'Give an idea a look and a voice. Put words, colors, and layouts together to make designs people can understand and remember.',
    launch: { summary: 'Research an audience, design a brand and plan its launch.' },
  },
  {
    title: 'Career Exploration & Pathway Planning',
    field: 'career',
    instructors: [{ name: 'Akshay Kolluru' }],
    format: 'independent',
    icon: '/mascots/Graduation.webp',
    headerImage: '/courses/Career%20Exploration%20&%20Pathway%20Planning.webp',
    description: 'You don’t need your whole future planned out. Get to know different careers and find ways to follow your interests.',
  },
  {
    title: 'Entrepreneurship & Business Building',
    field: 'career',
    instructors: [{ name: 'Benjamin Oluwadamilare Oluyemi' }],
    format: 'independent',
    icon: '/mascots/Project.webp',
    headerImage: '/courses/Entrepreneurship%20&%20Business%20Building.webp',
    description: 'Work through the everyday side of running a small business: planning tasks, keeping records, and knowing what’s coming in and going out.',
  },
  {
    title: 'Introduction to the Stock Market and Investing',
    field: 'career',
    instructors: [{ name: 'Marcus Chan' }],
    format: 'independent',
    duration: 'Six weeks',
    icon: '/mascots/Finance.webp',
    headerImage: '/courses/Stock%20Market.webp',
    description: 'Learn how markets work, what risk means, and how people invest over time. Practice with pretend money only.',
    launch: { summary: 'Learn how markets work and what risk means, using pretend money only.' },
  },
  {
    title: 'Communication & Public Speaking',
    field: 'career',
    instructors: [{ name: 'Anisa Doshi Chandra' }],
    format: 'live',
    icon: '/mascots/Microphone.webp',
    headerImage: '/courses/Communication.webp?v=59976f05',
    headerPosition: 'center top',
    description: 'Get more comfortable speaking in front of others. Work on getting your point across, listening well, and handling questions.',
  },
  {
    title: 'Game Development (Scratch)',
    field: 'technology',
    instructors: [{ name: 'Jake Hu' }],
    format: 'live',
    icon: '/mascots/Laptop.webp',
    headerImage: '/courses/Game%20Development%20(Scratch).jpg',
    description: 'Make a game of your own in Scratch. Bring characters to life, add rules, and figure out what to fix when things go wrong.',
  },
  {
    title: 'AI Literacy',
    opensNext: true,
    field: 'technology',
    instructors: [{ name: 'Kevin Liu' }],
    format: 'independent',
    duration: 'Six weeks',
    icon: '/mascots/AI.webp',
    headerImage: '/courses/AI%20Literacy.webp',
    description: 'See what AI can do, where it makes mistakes, and how to use it thoughtfully. Learn about privacy, bias, and content that looks real but isn’t.',
  },
  {
    title: '3D Design & CAD Fundamentals',
    field: 'technology',
    instructors: [{ name: 'Imoleayo Babatunde' }, { name: 'Achyut Karthikeyan' }, { name: 'Ridwanullah Ashiru' }],
    format: 'independent',
    duration: 'Six weeks',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/Onshape.webp?v=6e7221e9',
    description: 'Turn simple sketches into 3D designs in Onshape. Then build something with parts that work together, test it and change it when the plan changes.',
  },
  {
    title: 'Intro to Computer Science (Python)',
    opensNext: true,
    field: 'technology',
    instructors: [{ name: 'Yuenching Shao' }, { name: 'Daniel Yeh' }],
    format: 'independent',
    icon: '/mascots/Laptop.webp',
    headerImage: '/courses/Intro%20to%20Computer%20Science%20(Python).jpg',
    description: 'Write your first programs in Python and get a feel for how code works. Break a problem into steps a computer can follow.',
  },
  {
    title: 'Content Creation & Digital Storytelling',
    field: 'technology',
    format: 'live',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/Content%20Creation%20&%20Digital%20Storytelling.webp',
    description: 'Make stories people can follow, from the first idea to the final edit. Try telling them with words, pictures, and sound.',
  },
  {
    title: 'Leadership, Teamwork & Conflict Resolution',
    field: 'leadership',
    instructors: [{ name: 'Nikhil Tadepalli' }],
    format: 'independent',
    icon: '/mascots/Mentors.webp',
    headerImage: '/courses/Leadership,%20Teamwork%20&%20Conflict%20Resolution.webp',
    commitment: 'Work individually and at your own pace.',
    description: 'Help a group work well together, even when people disagree. Practice sharing responsibilities, listening to others, and finding a fair way forward.',
    launch: { summary: 'Help a group work well together, even when people disagree. Finish by planning your own club.' },
  },
  {
    title: 'Social Impact & Project Development',
    opensNext: true,
    field: 'leadership',
    instructors: [{ name: 'Anisa Doshi Chandra' }],
    format: 'independent',
    icon: '/mascots/Project.webp',
    headerImage: '/courses/Project%20and%20Nonprofit%20Building.webp',
    description: 'Take an idea for helping your community and work out how to make it happen. Choose a goal, plan the steps, and figure out what you need.',
  },
  {
    title: 'Civic Literacy & Community Action',
    field: 'leadership',
    instructors: [{ name: 'Kireeti Kotha' }],
    format: 'independent',
    icon: '/mascots/Project.webp',
    headerImage: '/courses/Civic%20Literacy%20&%20Community%20Action.webp',
    description: 'Get to know how your community and government work. Look at local problems, think through possible solutions, and find ways to speak up.',
  },
  {
    title: 'Scientific Research',
    opensNext: true,
    field: 'leadership',
    instructors: [{ name: 'Daniya Shivapur' }],
    format: 'independent',
    icon: '/mascots/Research.webp',
    headerImage: '/courses/Science%20Research.webp',
    description: 'Follow a question and see where the evidence leads. Plan an investigation, make sense of the data, and explain what you found.',
  },
  {
    title: 'Intro to Physics & Astronomy',
    opensNext: true,
    field: 'leadership',
    instructors: [{ name: 'Michelle Thomatis' }],
    format: 'independent',
    duration: 'Eight weeks',
    icon: '/mascots/Research.webp',
    headerImage: '/courses/Introductory%20Physics%20and%20Astronomy.webp',
    description: 'Find out how things move, why gravity matters, and what light tells us about space. Connect everyday physics to stars and galaxies.',
    prerequisites: 'No previous physics or astronomy experience or advanced math required.',
  },
];

export const courseCounts = {
  all: developmentCourses.length,
  live: developmentCourses.filter((course) => course.format === 'live').length,
  independent: developmentCourses.filter((course) => course.format === 'independent').length,
  launch: developmentCourses.filter((course) => course.launch).length,
};

export const launchCourses = developmentCourses.filter((course) => course.launch);
export const nextCourses = developmentCourses.filter((course) => course.opensNext);
export const liveCourses = developmentCourses.filter((course) => course.format === 'live');

export const programCopy = {
  direction: 'Practical skills for everyday life: managing your time, communicating clearly, staying safe online, understanding money, and turning ideas into projects.',
  availability: 'Our first six courses are open now, and six more open January 15, 2027. Students can create a free account now and use it to start any of them. Three live courses are planned for summer 2027.',
  eligibility: 'Every Ignite course is for any age. Bring your curiosity and a willingness to learn.',
  expansion: 'After Summer 2026, Ignite is working toward free online learning that combines live classes with independent courses. The goal is to help more students build useful skills, wherever they learn.',
  proposals: 'Professional curriculum review, new partnerships, and broader reach are proposals. Their launch, approval, and growth targets have not been confirmed.',
};

/** `lists` show as bullet points above the answer. */
// Set to false to hide the Suggest a Course form, its link under the course list and its FAQ question together.
export const SUGGESTIONS_OPEN: boolean = true;

/** The place of a question on the FAQ page, so the search can lead straight to it. */
export const faqAnchor = (question: string) => question.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const programFaqs: { question: string; answer: string; lists?: { title: string; items: string[] }[]; link?: { to: string; label: string } }[] = [
  { question: 'Is It Free?', answer: 'Yes. Every Ignite course is free, and we never ask for a card.' },
  { question: 'How Do I Start?', answer: 'Press any Enroll Now button, create a free account, choose a course and begin with Week 1. You can take more than one course at a time. Our first six courses are open now.' },
  {
    question: 'Which Courses Open First?',
    answer: 'The rest of our courses are in development.',
    lists: [
      { title: 'Open now', items: launchCourses.map((course) => course.title) },
      { title: 'From January 15, 2027', items: nextCourses.map((course) => course.title) },
      { title: 'Live classes in summer 2027', items: liveCourses.map((course) => course.title) },
    ],
  },
  { question: 'How Long Does a Course Take?', answer: 'Each of the first six courses is six weeks, at about 4 to 5 hours a week. You can go faster or slower.' },
  { question: 'Who Are the Courses For?', answer: 'Anyone. Every Ignite course is for any age, and you do not need any experience.' },
  { question: 'Who Helps Me When I Am Stuck?', answer: 'Sol, our AI mentor, is inside every course. Sol gives hints, explains things more simply and checks your drafts. Sol is in beta and can make mistakes, so you can also write to our team.' },
  { question: 'Where Will Learning Happen?', answer: 'Online, on the Ignite Learning Hub. Courses include weekly lessons, practice, quizzes, feedback and a final project.' },
  { question: 'I Filled Out the Pre-Enrollment Form. Do I Need to Do Anything?', answer: 'Yes. Please create your free account to start. The form saved your interest but did not make an account.' },
  { question: 'How Do You Keep Students Safe?', answer: 'Every student agrees to our safety rules before joining. Sol checks course forum posts before other students see them, and students are told never to share private details.' },
  { question: 'How Is Ignite Expanding?', answer: 'We started with live classes on Zoom in Summer 2026. Now we are adding courses you can take at your own pace, with more on the way, so more students can learn wherever they are.' },
  { question: 'Is Ignite a Nonprofit?', answer: 'Yes. Ignite Education is a 501(c)(3) public charity, and our EIN is 43-2286233. Donations are tax deductible in the United States as the law allows.' },
  ...(SUGGESTIONS_OPEN ? [{ question: 'Can I Suggest a Course?', answer: 'Yes. Tell us what you want to learn in the short form on our Overview page. You don’t need an account.', link: { to: '/overview#suggest', label: 'Suggest a Course' } }] : []),
  { question: 'How Do I Contact You?', answer: 'Email contact@ignitefindyourfire.org with questions about the program.' },
];
