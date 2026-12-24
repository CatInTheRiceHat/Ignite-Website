// The story in order, with how much scrolling each part gets. The words and the 3D scene are both timed from this list.
const parts = { school: 0.8, gaps: 0.8, fact0: 1, fact1: 1, fact2: 1, fact3: 1, ai: 1.3, left: 1, pair0: 0.85, pair1: 0.85, pair2: 0.85, pair3: 0.85, lasting: 1.5, when: 1, late: 1.5, tired: 1.6, early: 1.6, end: 1 };
export type Part = keyof typeof parts;
export const names = Object.keys(parts) as Part[];
const total = names.reduce((sum, name) => sum + parts[name], 0);
/** Where in the whole scroll (0 to 1) we are, `share` of the way through a part. */
export const at = (name: Part, share = 0) => (names.slice(0, names.indexOf(name)).reduce((sum, item) => sum + parts[item], 0) + parts[name] * share) / total;
/** How far through a stretch of one part we are, from 0 to 1. */
export const through = (p: number, name: Part, from = 0, to = 1) => Math.min(1, Math.max(0, (p - at(name, from)) / (at(name, to) - at(name, from))));

export const schoolBooks = ['MATH', 'SCIENCE', 'HISTORY', 'LANGUAGE'];
export const busyBooks = ['HARD CLASSES', 'TESTS', 'CLUBS', 'APPLICATIONS', 'EVEN MORE'];
