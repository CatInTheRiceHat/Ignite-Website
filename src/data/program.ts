export type CourseFormat = 'live' | 'independent';

export const courseFields = [
  { id: 'technology', label: 'Technology & Creation', track: 'Make It', pitch: 'For the ones who take things apart to see how they work. Build games, stories, 3D models and your first programs.', art: '/mascots/Laptop.webp' },
  { id: 'career', label: 'Career & Business', track: 'Earn It', pitch: 'For the ones with big plans and an empty piggy bank. Money, markets, brands and work.', art: '/mascots/Finance.webp' },
  { id: 'personal', label: 'Personal Skills & Wellbeing', track: 'Handle It', pitch: 'For everyone who has ever had one of those weeks. Friendships, stress, time and staying safe.', art: '/mascots/Productivity.webp' },
  { id: 'leadership', label: 'Leadership & Discovery', track: 'Lead It', pitch: 'For the ones who ask why, then go and do something about it. Teams, communities and big questions.', art: '/mascots/Project.webp' },
] as const;

export type CourseField = (typeof courseFields)[number]['id'];

// The October development catalog supersedes the August framework's course list.
// The frameworks describe plans, not published courses or an enrollment schedule.
// Instructor assignments reviewed against Courses in Development List.pdf (November 1, 2026).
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
    duration: 'Two weeks',
    commitment: 'Five 60-minute sessions per week, Monday through Friday, plus course-specific work outside class.',
    description: 'Learn together through live lessons, guided practice, discussion, and applied tasks that build toward a final project.',
    icon: '/mascots/Zoom.webp',
  },
  independent: {
    label: 'Independent',
    technicalLabel: 'Asynchronous',
    duration: 'Varies by course',
    commitment: 'Course lengths and workloads vary. Published course plans include five-, six-, and eight-week courses, plus a 40-hour economics course. See individual descriptions for details.',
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
  audience?: string;
  commitment?: string;
  description?: string;
  prerequisites?: string;
  note?: string;
  /** Set on the courses that open with the December 25 launch; shown on the enrollment page. */
  launch?: { grades: string; summary: string };
}

export const developmentCourses: DevelopmentCourse[] = [
  {
    title: 'Content Creation & Digital Storytelling',
    field: 'technology',
    format: 'live',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/Content%20Creation%20&%20Digital%20Storytelling.webp',
    description: 'Make stories people can follow, from the first idea to the final edit. Try telling them with words, pictures, and sound.',
  },
  {
    title: 'Professional Communication & Public Speaking',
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
    title: 'Productivity, Time Management & Organization',
    field: 'personal',
    instructors: [{ name: 'Shivmanas Kamarsu' }],
    format: 'independent',
    icon: '/mascots/Productivity.webp',
    headerImage: '/courses/Productivity,%20Time%20Management%20&%20Organization.webp?v=f3b4083f',
    description: 'Make time for schoolwork and the things you enjoy. Try ways to plan your week, stay focused, and stop leaving everything until later.',
    launch: { grades: 'All ages', summary: 'Set goals, plan your week and beat distractions with a system that works for you.' },
  },
  {
    title: 'Marketing, Branding & Digital Design',
    field: 'career',
    instructors: [{ name: 'Dhruv Agarwal' }],
    format: 'independent',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/Digital%20Design.webp?v=fce78e31',
    description: 'Give an idea a look and a voice. Put words, colors, and layouts together to make designs people can understand and remember.',
    launch: { grades: 'Grades 9 to 12 and adults', summary: 'Research an audience, design a brand and plan its launch.' },
  },
  {
    title: 'Scientific Research & Data Analysis',
    field: 'leadership',
    instructors: [{ name: 'Daniya Shivapur' }],
    format: 'independent',
    icon: '/mascots/Research.webp',
    headerImage: '/courses/Science%20Research.webp',
    description: 'Follow a question and see where the evidence leads. Plan an investigation, make sense of the data, and explain what you found.',
  },
  {
    title: 'Social Impact & Project Development',
    field: 'leadership',
    instructors: [{ name: 'Anisa Doshi Chandra' }],
    format: 'independent',
    icon: '/mascots/Project.webp',
    headerImage: '/courses/Project%20and%20Nonprofit%20Building.webp',
    description: 'Take an idea for helping your community and work out how to make it happen. Choose a goal, plan the steps, and figure out what you need.',
  },
  {
    title: 'Resilience & Stress-Management',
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
    title: 'AI Literacy and Responsible Use',
    field: 'technology',
    instructors: [{ name: 'Kevin Liu' }],
    format: 'independent',
    duration: 'Six weeks',
    audience: 'Grades 4–8.',
    icon: '/mascots/AI.webp',
    headerImage: '/courses/AI%20Literacy.webp',
    description: 'See what AI can do, where it makes mistakes, and how to use it thoughtfully. Learn about privacy, bias, and content that looks real but isn’t.',
  },
  {
    title: '3D Design and CAD Basics',
    field: 'technology',
    instructors: [{ name: 'Imoleayo Babatunde', displayName: 'Babatunde Imoleayo' }, { name: 'Achyut Karthikeyan' }],
    format: 'independent',
    duration: 'Six weeks',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/3D%20Design%20&%20CAD%20Fundamentals.webp',
    description: 'Turn simple sketches into 3D designs in Onshape. Get comfortable with the tools and see how a flat drawing becomes an object.',
  },
  {
    title: 'Onshape 3D CAD Foundations',
    field: 'technology',
    instructors: [{ name: 'Ridwanullah Ashiru' }],
    format: 'independent',
    duration: 'Six weeks',
    icon: '/mascots/Artist.webp',
    headerImage: '/courses/Onshape.webp?v=6e7221e9',
    description: 'Design something with parts that work together. Build in Onshape, test your ideas, and adjust your model when the requirements change.',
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
    title: 'Career Exploration & Pathway Planning',
    field: 'career',
    instructors: [{ name: 'Akshay Kolluru' }],
    format: 'independent',
    icon: '/mascots/Graduation.webp',
    headerImage: '/courses/Career%20Exploration%20&%20Pathway%20Planning.webp',
    description: 'You don’t need your whole future planned out. Get to know different careers and find ways to follow your interests.',
  },
  {
    title: 'Intro to Economics & Financial Literacy',
    field: 'career',
    format: 'independent',
    audience: 'Grades 4–8.',
    commitment: '40 hours total.',
    icon: '/mascots/Finance.webp',
    headerImage: '/courses/Financial%20Literacy%20&%20Economics.webp?v=045e492c',
    description: 'Money decisions show up every day. Learn how spending, saving, and trade work, and how they connect to the wider economy.',
    launch: { grades: 'Grades 4 to 8', summary: 'Earning, budgeting, saving and smart shopping. Finish with your own money plan.' },
  },
  {
    title: 'Entrepreneurship Essentials: Planning, Record-Keeping & Financial Tracking',
    field: 'career',
    instructors: [{ name: 'Benjamin Oluwadamilare Oluyemi' }],
    format: 'independent',
    audience: 'Early-stage entrepreneurs and small business owners.',
    icon: '/mascots/Project.webp',
    headerImage: '/courses/Entrepreneurship%20&%20Business%20Building.webp',
    description: 'Work through the everyday side of running a small business: planning tasks, keeping records, and knowing what’s coming in and going out.',
  },
  {
    title: 'Introduction to the Stock Market and Investing',
    field: 'career',
    format: 'independent',
    duration: 'Six weeks',
    icon: '/mascots/Finance.webp',
    headerImage: '/courses/Stock%20Market.webp',
    description: 'Learn how markets work, what risk means, and how people invest over time. Practice with pretend money only.',
    launch: { grades: 'All ages', summary: 'Learn how markets work and what risk means, using pretend money only.' },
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
    launch: { grades: 'All ages', summary: 'Help a group work well together, even when people disagree. Finish by planning your own club.' },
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
    title: 'Relationships, Boundaries & Social Skills',
    field: 'personal',
    instructors: [{ name: 'Nikhil Tadepalli' }],
    format: 'independent',
    duration: 'Six weeks',
    audience: 'Grades 6–8, with support for grades 4–5.',
    commitment: 'About 4½ hours per week. All work is completed individually.',
    icon: '/mascots/Mentors.webp',
    headerImage: '/courses/Relationships,%20Boundaries%20&%20Social%20Skills.webp',
    description: 'Learn to say what you’re comfortable with and respect other people’s limits. Practice making friends, reading social cues, and handling peer pressure.',
    launch: { grades: 'Grades 4 to 8', summary: 'Set limits, read social cues and handle peer pressure. Finish with your own friendship playbook.' },
  },
  {
    title: 'Emergency Preparedness & Safety',
    field: 'personal',
    instructors: [{ name: 'Alliyah Battad (Lyra)', displayName: 'Alliyah (Lyra) Battad' }],
    format: 'independent',
    icon: '/mascots/Lightbulb.webp',
    headerImage: '/courses/Emergency%20Preparedness%20&%20Safety.webp',
    description: 'Know what to plan for before an emergency happens. Get familiar with home safety, basic first aid, and ways to prepare for a disaster.',
  },
  {
    title: 'Introduction to Physics & Astronomy',
    field: 'leadership',
    instructors: [{ name: 'Michelle Thomatis' }],
    format: 'independent',
    duration: 'Eight weeks',
    icon: '/mascots/Research.webp',
    headerImage: '/courses/Introductory%20Physics%20and%20Astronomy.webp',
    description: 'Find out how things move, why gravity matters, and what light tells us about space. Connect everyday physics to stars and galaxies.',
    prerequisites: 'No previous physics or astronomy experience or advanced math required.',
  },
  {
    title: 'Introduction to Computer Science (Python-Based)',
    field: 'technology',
    instructors: [{ name: 'Yuenching Shao' }, { name: 'Daniel Yeh' }],
    format: 'independent',
    icon: '/mascots/Laptop.webp',
    headerImage: '/courses/Intro%20to%20Computer%20Science%20(Python).jpg',
    description: 'Write your first programs in Python and get a feel for how code works. Break a problem into steps a computer can follow.',
  },
];

export const courseCounts = {
  all: developmentCourses.length,
  live: developmentCourses.filter((course) => course.format === 'live').length,
  independent: developmentCourses.filter((course) => course.format === 'independent').length,
  launch: developmentCourses.filter((course) => course.launch).length,
};

export const launchCourses = developmentCourses.filter((course) => course.launch);

export const programCopy = {
  direction: 'Practical skills for everyday life: managing your time, communicating clearly, staying safe online, understanding money, and turning ideas into projects.',
  availability: 'Our first six courses open on December 25, 2026. Students can create a free account now and use it to start any of them.',
  eligibility: 'Ignite welcomes all students. Bring your curiosity and a willingness to learn.',
  expansion: 'After Summer 2026, Ignite is working toward free online learning that combines live classes with independent courses. The goal is to help more students build useful skills, wherever they learn.',
  proposals: 'Professional curriculum review, new partnerships, and broader reach are proposals. Their launch, approval, and growth targets have not been confirmed.',
};

export const programFaqs = [
  { question: 'Is it free?', answer: 'Yes. Every Ignite course is free, and we never ask for a card.' },
  { question: 'How do I start?', answer: 'Press any Enroll Now button, create a free account, choose a course and begin with Week 1. Our first six courses open on December 25, 2026, and you can create your account now.' },
  { question: 'Which courses open first?', answer: `${launchCourses.map((course) => course.title).join('; ')}. More courses are in development.` },
  { question: 'How long does a course take?', answer: 'Each of the first six courses is six weeks, at about 4 to 5 hours a week. You can go faster or slower.' },
  { question: 'Who are the courses for?', answer: 'Ignite welcomes all students. Relationships and Economics are made for grades 4 to 8. Marketing is for grades 9 to 12 and adults. The other three work for all ages.' },
  { question: 'Who helps me when I am stuck?', answer: 'Sol, our AI mentor, is inside every course. Sol gives hints, explains things more simply and checks your drafts. Sol is in beta and can make mistakes, so you can also write to our team.' },
  { question: 'Where will learning happen?', answer: 'Online, on the Ignite Learning Hub. Courses include weekly lessons, practice, quizzes, feedback and a final project.' },
  { question: 'I filled out the pre-enrollment form. Do I need to do anything?', answer: 'Yes. Please create your free account to start. The form saved your interest but did not make an account.' },
  { question: 'How do you keep students safe?', answer: 'Every student agrees to our safety rules before joining. Forum posts may be checked before other students see them, and students are told never to share private details.' },
  { question: 'How is Ignite expanding?', answer: `${programCopy.expansion} ${programCopy.proposals}` },
  { question: 'How do I contact you?', answer: 'Email contact@ignitefindyourfire.org with questions about the program.' },
];
