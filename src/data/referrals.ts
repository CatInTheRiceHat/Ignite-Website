/** The gift cards a family can earn, in US dollars, by how many new students have joined with their link or code. The Learning
 * Hub is what counts and pays: this is the same list as family_rewards::USUAL there, and tests/referrals.test.ts compares them. */
export const REFERRAL_MILESTONES = [
  { students: 5, gift: 5 },
  { students: 10, gift: 10 },
  { students: 25, gift: 25 },
  { students: 50, gift: 50 },
  { students: 100, gift: 100 },
  { students: 250, gift: 110 },
  { students: 500, gift: 200 },
  { students: 1000, gift: 300 },
  { students: 2000, gift: 400 },
  { students: 3000, gift: 400 },
  { students: 4000, gift: 400 },
  { students: 5000, gift: 500 },
];

/** The most one person can earn: every gift card together. */
export const REFERRAL_MOST = REFERRAL_MILESTONES.reduce((total, { gift }) => total + gift, 0);

/** The Embers a student on Ignite earns, by how many new students have joined: the same as referrals::MILESTONES on the Learning Hub. */
export const REFERRAL_EMBERS: Record<number, number> = { 1: 10, 3: 30, 5: 50, 10: 100, 25: 250, 50: 500, 100: 1000 };
export const REFERRAL_EMBERS_MOST = Object.values(REFERRAL_EMBERS).reduce((total, embers) => total + embers, 0);
