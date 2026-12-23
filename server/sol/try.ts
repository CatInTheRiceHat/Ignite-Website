import { courseTasters } from '../../src/data/samples.js';
import { SOL_LANGUAGES, TRY_LIMITS, TRY_MODES, type TryMode } from '../../src/sol/shared/try.js';
import { parseMentorInput, type MentorInput } from './mentor.js';

/** The sample lesson as Sol sees it. The answer to the practice question is left out, so it cannot slip. */
function lessonText(course: string) {
  const lesson = courseTasters[course];
  const question = lesson.practice[0];
  return [
    lesson.title, lesson.before, lesson.key.phrase, ...lesson.after,
    'Practice question: ' + question.question, ...question.options.map((option, i) => 'ABC'[i] + '. ' + option),
  ].join('\n\n');
}

/** Only these fields are read. The lesson comes from here, never from the visitor, and earlier messages are not accepted. */
export function parseTryInput(value: unknown): MentorInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid request.');
  const { course, mode, message, selection, draft, hintLevel, language } = value as Record<string, unknown>;
  if (typeof course !== 'string' || !Object.hasOwn(courseTasters, course)) throw new Error('Unknown course.');
  if (!TRY_MODES.includes(mode as TryMode)) throw new Error('Unknown mode.');
  if (language && (typeof language !== 'string' || !Object.hasOwn(SOL_LANGUAGES, language))) throw new Error('Unknown language.');
  for (const [text, max] of [[message, TRY_LIMITS.message], [selection, TRY_LIMITS.selection], [draft, TRY_LIMITS.draft]] as const) {
    if (typeof text === 'string' && text.length > max) throw new Error('That is too long.');
  }
  return parseMentorInput({
    mode, message, selection, draft, hintLevel, language,
    place: { course, section: 'Sample lesson on the website', activity: courseTasters[course].title, activityType: 'lesson with a practice question', graded: true, content: lessonText(course) },
  });
}
