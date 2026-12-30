import { ORGANIZATION } from './brand';
import type { Audience, Recipient } from './types';

// Made-up people for previews. No real student or family details belong in this file.
const sampleLinks = {
  application_link: ORGANIZATION.preEnrollmentForm,
  dashboard_link: ORGANIZATION.learningHub,
  unsubscribe_link: 'https://example.com/unsubscribe/sample',
};

const sampleProgress = {
  month_name: 'December',
  activities_completed: '4',
  xp_earned: '80',
  team_xp: '1,240',
  team_rank: '2nd',
  champion_team: 'Lanternlings',
};

// A made-up code. It opens nothing.
const sampleGift = { ember_count: '250', gift_code: 'SAMP-LE67-CODE' };

export const SAMPLE_RECIPIENTS: Recipient[] = [
  {
    id: 'elaine', label: 'Elaine', note: 'Student', audience: 'student', email: 'elaine@example.com',
    values: { first_name: 'Elaine', student_name: 'Elaine', parent_name: 'Michael', course_name: 'Productivity, Time Management & Organization', team_name: 'Forgelings', ...sampleLinks, ...sampleProgress, ...sampleGift },
  },
  {
    id: 'michael', label: 'Michael', note: 'Parent', audience: 'parent', email: 'michael@example.com',
    values: { first_name: 'Michael', student_name: 'Elaine', parent_name: 'Michael', course_name: 'Productivity, Time Management & Organization', team_name: 'Forgelings', ...sampleLinks, ...sampleProgress, ...sampleGift },
  },
  {
    id: 'austin', label: 'Austin', note: 'Student with a long course name', audience: 'student', email: 'austin@example.com',
    values: { first_name: 'Austin', student_name: 'Austin', parent_name: 'Michael', course_name: 'Entrepreneurship Essentials: Planning, Record-Keeping & Financial Tracking', team_name: 'Candlelings', ...sampleLinks, ...sampleProgress, ...sampleGift, team_rank: '1st', champion_team: 'Candlelings' },
  },
  {
    id: 'michael-long-course', label: 'Michael', note: 'Parent with a long course name', audience: 'parent', email: 'michael@example.com',
    values: { first_name: 'Michael', student_name: 'Austin', parent_name: 'Michael', course_name: 'Entrepreneurship Essentials: Planning, Record-Keeping & Financial Tracking', team_name: 'Candlelings', ...sampleLinks, ...sampleProgress, ...sampleGift, team_rank: '1st', champion_team: 'Candlelings' },
  },
  // Only an email address and an unsubscribe link: shows how each email reads when details are missing.
  { id: 'blank-student', label: 'Missing details', note: 'Student with no saved details', audience: 'student', email: 'student@example.com', values: { unsubscribe_link: sampleLinks.unsubscribe_link } },
  { id: 'blank-parent', label: 'Missing details', note: 'Parent with no saved details', audience: 'parent', email: 'parent@example.com', values: { unsubscribe_link: sampleLinks.unsubscribe_link } },
];

/** The matching sample person for the other audience: Elaine and Michael are one family, and so on. */
export function counterpart(recipientId: string, audience: Audience): Recipient {
  const index = SAMPLE_RECIPIENTS.findIndex((recipient) => recipient.id === recipientId);
  const current = SAMPLE_RECIPIENTS[index];
  if (current?.audience === audience) return current;
  const pair = SAMPLE_RECIPIENTS[index % 2 === 0 ? index + 1 : index - 1];
  return pair?.audience === audience ? pair : SAMPLE_RECIPIENTS.find((recipient) => recipient.audience === audience)!;
}

/**
 * Where recipients come from. Email Studio only has the sample people above. A later version can
 * read real enrollments here without the editor, the renderer or the sender changing.
 */
export interface RecipientSource {
  readonly id: string;
  list(audience?: Audience): Promise<Recipient[]>;
}

export const sampleRecipientSource: RecipientSource = {
  id: 'samples',
  list: async (audience) => SAMPLE_RECIPIENTS.filter((recipient) => !audience || recipient.audience === audience),
};
