import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { coursesAreOpen } from '../src/config/launch';
import { pageMetadata } from '../src/config/pageMetadata';
import { launchCourses } from '../src/data/program';
import { ENROLL_PATH } from '../src/lib/links';

const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  routes: { src?: string; dest?: string; status?: number; headers?: Record<string, string> }[];
};
const firstMatch = (path: string) => routes.find(route => route.src && new RegExp(`^${route.src}$`).test(path));

it('serves the enrollment page and sends the old application link to it', () => {
  expect(firstMatch(ENROLL_PATH)).toMatchObject({ dest: '/index.html' });
  expect(firstMatch(ENROLL_PATH)?.status).toBeUndefined();
  expect(firstMatch('/apply')?.headers?.Location).toBe(ENROLL_PATH);
  expect(pageMetadata[ENROLL_PATH]).toBeDefined();
});

it('lists the six launch courses, which open at launch', () => {
  expect(launchCourses).toHaveLength(6);
  for (const course of launchCourses) expect(course.headerImage).toBeTruthy();
  expect(coursesAreOpen(Date.parse('2026-12-25T07:59:59Z'))).toBe(false);
  expect(coursesAreOpen(Date.parse('2026-12-25T08:00:00Z'))).toBe(true);
});
