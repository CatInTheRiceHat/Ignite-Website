import { developmentCourses } from '../data/program';

// Add reviewed samples here, then change sampleWeek to choose the one the courses
// page offers. Each sample keeps its own URL and progress when that changes.
const boundariesCourse = developmentCourses.find(course => course.title === 'Relationships, Boundaries & Social Skills');
if (!boundariesCourse) throw new Error('The boundaries sample needs its course catalog entry.');

export const courseSamples = {
  boundaries: {
    path: '/demo',
    course: boundariesCourse,
    weekNumber: 1,
    weekTitle: 'What Are Boundaries?',
    workload: 'About 4½ hours',
    summary: 'Explore how boundaries can protect your time, privacy and belongings, and practice responding when someone crosses a limit.',
  },
} as const;

export const sampleWeek = courseSamples.boundaries;
export const DEMO_PATH = courseSamples.boundaries.path;
export const LEGACY_DEMO_PATH = '/demo/boundaries';
