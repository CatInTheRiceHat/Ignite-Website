import { developmentCourses, type DevelopmentCourse } from './program';

// What each course covers, taken from a full read of the lessons on the Learning Hub (December 21, 2026).
// Courses that are not on the Learning Hub yet keep to their catalog description.
interface CourseDetail {
  learn: string[];
  make?: string;
  inside?: string;
}

export const courseDetails: Record<string, CourseDetail> = {
  'Relationships, Boundaries & Social Skills': {
    learn: ['Set a personal boundary and say it out loud', 'Read social cues', 'Make and keep friends', 'Handle peer pressure', 'Stay safe with friends online'],
    make: 'A Boundaries & Friendship Playbook',
    inside: 'Slides, stories, worksheets and quiz games every week',
  },
  'Intro to Economics & Financial Literacy': {
    learn: ['Why things cost what they cost', 'Earn, budget and save', 'How banks and credit work', 'Shop smart and spot a trick', 'Supply and demand, with real examples'],
    make: 'My Money Plan',
    inside: 'Slides, quiz games, Money Labs and short projects',
  },
  'Leadership, Teamwork & Conflict Resolution': {
    learn: ['What good leaders do', 'How teams work well together', 'Settle a disagreement fairly', 'Share out the work', 'Plan a club from the first idea'],
    make: 'A Club Launch Leadership Plan',
    inside: 'Slides, quiz games, case studies and discussions',
  },
  'Introduction to the Stock Market and Investing': {
    learn: ['What a stock is', 'How the stock market works', 'What risk means', 'Why people spread their money out', 'How to spot an investment scam'],
    make: 'Your own investing plan, using pretend money',
    inside: 'Short, plain readings with a quiz and an activity each week',
  },
  'Marketing, Branding & Digital Design': {
    learn: ['Research an audience', 'Build a brand people remember', 'Design graphics that are easy to read', 'Plan a digital campaign', 'Read the numbers to see what worked'],
    make: 'A brand launch project',
    inside: 'A detailed weekly reader, design labs, quizzes and assignments',
  },
  'Productivity, Time Management & Organization': {
    learn: ['Set a goal you will actually reach', 'Decide what to do first', 'Plan a week with time blocks', 'Work in short bursts with the Pomodoro method', 'Remove distractions'],
    make: 'A productivity system that fits your life',
    inside: 'Short lessons, videos, quizzes and weekly practice',
  },
  'Introduction to Physics & Astronomy': {
    learn: ['Motion and forces', 'Gravity', 'Light and telescopes', 'Planets and stars', 'Galaxies and black holes'],
    make: 'A project on one discovery',
  },
  'Resilience & Stress-Management': {
    learn: ['What stress is', 'Ways to calm down', 'Make decisions under pressure', 'Recover from a setback', 'Let go of being perfect'],
    make: 'A Resilience Playbook',
  },
  'Career Exploration & Pathway Planning': {
    learn: ['Your interests, strengths and values', 'Skills every job needs', 'How to research a career', 'Education and training paths', 'How work is changing'],
    make: 'A Career Pathway Portfolio',
  },
  'Cybersecurity, Online Safety & Media Literacy': {
    learn: ['Protect your accounts', 'Keep your devices safe', 'Stay safe online', 'Judge what you see online'],
  },
  'Introduction to Computer Science (Python-Based)': {
    learn: ['Variables', 'If statements', 'Lists and dictionaries', 'Loops', 'Functions'],
    make: 'A fraction calculator you coded yourself',
  },
  'AI Literacy and Responsible Use': {
    learn: ['How AI works', 'Write better prompts', 'Check what AI tells you', 'Privacy, scams and deepfakes', 'Use AI honestly for schoolwork'],
  },
  'Social Impact & Project Development': {
    learn: ['Find an idea worth working on', 'Reach out to people', 'Build a simple website', 'Run a first event', 'Raise money and grow'],
  },
  'Emergency Preparedness & Safety': {
    learn: ['How to call for help', 'Find hazards at home', 'Pack an emergency kit', 'Prepare for natural disasters', 'Basic first aid and staying calm'],
    make: 'A Family Safety Portfolio',
  },
  'Scientific Research & Data Analysis': {
    learn: ['Ask a good research question', 'Read a scientific paper', 'Research ethics', 'Design an experiment', 'Collect and make sense of data'],
  },
  'Entrepreneurship Essentials: Planning, Record-Keeping & Financial Tracking': {
    learn: ['Organize business files', 'Track income and expenses', 'Understand cash flow', 'Put together a monthly report'],
  },
  'Civic Literacy & Community Action': {
    learn: ['Rights and duties of citizens', 'How government works', 'Solve a problem in your community'],
  },
  '3D Design and CAD Basics': {
    learn: ['Draw a first sketch in Onshape', 'Turn a flat drawing into a 3D object', 'Get comfortable with the main tools'],
  },
  'Onshape 3D CAD Foundations': {
    learn: ['Design parts that fit together', 'Build a working mechanism', 'Change a design when the plan changes'],
  },
  'Content Creation & Digital Storytelling': {
    learn: ['Find a story people can follow', 'Tell it with words, pictures and sound', 'Edit it into something finished'],
  },
  'Professional Communication & Public Speaking': {
    learn: ['Get comfortable speaking in front of others', 'Get your point across', 'Listen well and handle questions'],
  },
  'Game Development (Scratch)': {
    learn: ['Bring characters to life', 'Add rules to your game', 'Find out what went wrong and fix it'],
    make: 'A game of your own',
  },
};

export const courseSlug = (title: string) => title.split(':')[0].toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const coursePath = (course: DevelopmentCourse) => `/courses/${courseSlug(course.title)}`;
export const courseBySlug = (slug?: string) => developmentCourses.find((course) => courseSlug(course.title) === slug);
