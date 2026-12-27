import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { canEnroll, courseStatus, coursesAreOpen, NEXT_COURSES_DAY } from '../src/config/launch';
import { pageMetadata } from '../src/config/pageMetadata';
import { developmentCourses, launchCourses, liveCourses, nextCourses } from '../src/data/program';
import { ENROLL_PATH } from '../src/lib/links';

const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  routes: { src?: string; dest?: string; status?: number; headers?: Record<string, string> }[];
};
const firstMatch = (path: string) => routes.find(route => route.src && new RegExp(`^${route.src}$`).test(path));

it('serves the enrollment page and sends the old application, program and enroll links to it', () => {
  expect(firstMatch(ENROLL_PATH)).toMatchObject({ dest: '/index.html' });
  expect(firstMatch(ENROLL_PATH)?.status).toBeUndefined();
  expect(firstMatch('/apply')?.headers?.Location).toBe(ENROLL_PATH);
  expect(firstMatch('/program')?.headers?.Location).toBe(ENROLL_PATH);
  expect(firstMatch('/enroll')?.headers?.Location).toBe(ENROLL_PATH);
  expect(pageMetadata[ENROLL_PATH]).toBeDefined();
  expect(pageMetadata['/program']).toBeUndefined();
});

it('lists the six launch courses, which open at launch', () => {
  expect(launchCourses).toHaveLength(6);
  for (const course of launchCourses) expect(course.headerImage).toBeTruthy();
  expect(coursesAreOpen(Date.parse('2026-12-24T19:29:59Z'))).toBe(false);
  expect(coursesAreOpen(Date.parse('2026-12-24T19:30:00Z'))).toBe(true);
});

it('opens the next six courses by themselves at midnight Pacific on January 15', () => {
  const before = Date.parse('2027-01-15T07:59:59Z');
  const after = Date.parse('2027-01-15T08:00:00Z');
  expect(nextCourses).toHaveLength(6);
  expect(NEXT_COURSES_DAY).toBe('January 15');
  for (const course of nextCourses) {
    expect(courseStatus(course, before)).toBe('Opens January 15');
    expect(canEnroll(course, before)).toBe(false);
    expect(courseStatus(course, after)).toBe('Open now');
    expect(canEnroll(course, after)).toBe(true);
  }
  expect(developmentCourses.filter(course => courseStatus(course, after) === 'In development')).toHaveLength(developmentCourses.length - 15);
});

it('keeps the three live courses for summer 2027, also after January 15', () => {
  const after = Date.parse('2027-01-15T08:00:00Z');
  expect(liveCourses.map(course => course.title)).toEqual(['Communication & Public Speaking', 'Game Development (Scratch)', 'Content Creation & Digital Storytelling']);
  for (const course of liveCourses) {
    expect(courseStatus(course, after)).toBe('Live, Summer 2027');
    expect(canEnroll(course, after)).toBe(false);
  }
});