import { destinations, type DestinationId } from '../../src/sol/shared/destinations.js';
import { courseCounts, launchCourses, courseFormats, developmentCourses, liveCourses, nextCourses, programCopy } from '../../src/data/program.js';
import { teamMembers } from '../../src/data/mentors.js';
import { HUB_GUIDE } from './hub.js';
import { siteContent } from './site-content.js';

export const knowledgeRevision = {
  repository: 'CatInTheRiceHat/Ignite-Website',
  commit: '4695804e4785f9e16074b0ddcaa04268d971238c',
  reviewed: '2026-10-11',
  routesSource: 'src/App.tsx',
  styleSource: 'IGNITE_STYLE_GUIDE.md',
};

type KnowledgeEntry = {
  id: string;
  destinationIds: DestinationId[];
  source: string;
  keywords: string[];
  facts: string;
};

const cofounders = teamMembers.filter(member => member.role.toLowerCase().startsWith('cofounder'));
const describeMember = (member: typeof teamMembers[number]) => [
  `${member.name}: ${member.role}`,
  member.school ? `School: ${member.school}${member.country ? `, ${member.country}` : ''}` : '',
  member.graduatingClass ? `Education: ${member.educationLevel ? `${member.educationLevel}, ` : ''}${member.graduatingClass}` : '',
  member.courses?.length ? `Courses listed on their profile: ${member.courses.join('; ')}` : '',
].filter(Boolean).join('. ');

// Public content from the same data as the website. Do not infer live availability.
export const knowledge: KnowledgeEntry[] = [
  {
    id: 'about', destinationIds: ['about'], source: 'src/pages/About.tsx; src/data/program.ts',
    keywords: ['about', 'ignite', 'mission', 'what', 'mentorship', 'free', 'cost', 'price'],
    facts: `Ignite is a student-led nonprofit building free courses in practical life skills. Summer 2026 brought students and high school mentors together. Its mission emphasizes access, connection and practice. ${programCopy.direction} ${programCopy.expansion}`,
  },
  {
    id: 'legal-status', destinationIds: ['faq', 'contact'], source: 'src/data/program.ts; src/pages/Enroll.tsx',
    keywords: ['nonprofit', 'non-profit', 'charity', '501c3', '501(c)(3)', '501', 'ein', 'tax', 'deductible', 'deduct', 'donate', 'donation', 'donations', 'donor', 'legal', 'status', 'corporation'],
    facts: 'Ignite Education is a 501(c)(3) public charity and a California nonprofit public benefit corporation. Its EIN is 43-2286233. Donations are tax deductible in the United States as the law allows. Do not give tax advice or say how much someone can deduct; suggest a tax adviser, and use the contact page for questions about donating or receipts.',
  },
  {
    id: 'format', destinationIds: ['program', 'faq'], source: 'src/pages/FAQ.tsx; src/data/program.ts; src/pages/Enroll.tsx',
    keywords: ['program', 'online', 'zoom', 'where', 'location', 'weeks', 'duration', 'schedule', 'summer', 'live', 'independent', 'asynchronous', 'synchronous', 'format', 'formats', 'time', 'commitment'],
    facts: `Both formats are online. The first courses to open are independent; live courses are planned for summer 2027. Live: ${courseFormats.live.duration}; ${courseFormats.live.commitment} Independent: ${courseFormats.independent.duration}; ${courseFormats.independent.commitment} Both draft formats build toward a final project, with practice, feedback and revision. ${programCopy.availability} The three-week Summer 2026 program is historical, not an upcoming schedule.`,
  },
  {
    id: 'courses', destinationIds: ['program'], source: 'src/pages/Enroll.tsx; src/data/program.ts',
    keywords: ['course', 'courses', 'classes', 'learn', 'ai', 'research', 'design', 'communication', 'productivity', 'project', 'financial', 'money', 'physics', 'astronomy', 'python', 'scratch', 'game', 'leadership', 'cybersecurity', 'safety', 'career', 'stress', 'resilience', 'storytelling', 'marketing', 'civic', 'relationships', 'emergency', 'entrepreneurship'],
    facts: `The catalog has ${courseCounts.all} courses: ${courseCounts.live} live and ${courseCounts.independent} independent. The first ${courseCounts.launch} to open are ${launchCourses.map(course => course.title).join('; ')}. Six more are available from January 15, 2027: ${nextCourses.map(course => course.title).join('; ')}. The live courses are planned for summer 2027, with no exact date yet: ${liveCourses.map(course => course.title).join('; ')}. Every other course is still in development with no confirmed date. Every course is for any age, and students can take more than one at a time. Full catalog: ${developmentCourses.map(course => `${course.title} (${course.format})${course.instructors?.length ? `; course team: ${course.instructors.map(instructor => `${instructor.name}${instructor.grades ? ` (Grades ${instructor.grades})` : ''}`).join(', ')}` : ''}`).join('; ')}. ${programCopy.availability}`,
  },
  {
    id: 'student-faq', destinationIds: ['apply', 'faq', 'program', 'contact'], source: 'src/pages/FAQ.tsx; src/data/program.ts; src/pages/Enroll.tsx',
    keywords: ['apply', 'application', 'student', 'grade', 'eligible', 'eligibility', 'experience', 'grades', 'fee', 'tuition', 'certificate', 'enroll', 'enrollment', 'pre-enrollment', 'preenrollment', 'sign up'],
    facts: `Every Ignite course is free, with no card needed. ${programCopy.eligibility} Every course is for any age. Campfire has two separate moderated forums, one for high school students and one for college students and adults. Neither group can see the other. Younger students do not have a forum. Physics & Astronomy needs no previous experience or advanced math. A student who finishes every activity in one of the courses open now with a final grade of 70% or higher can get a certificate from the course card on Home in the learning hub, once everything they handed in is graded. ${programCopy.availability} To enroll, read the enrollment page at ${destinations.apply.path} and press Create free account; offer the apply destination and refer to the website's Enroll Now buttons. The old pre-enrollment form did not create an account, so students who filled it out still need one. The learning hub is where students with an account log in. The internship has ended.`,
  },
  {
    id: 'founders', destinationIds: ['team', 'about'], source: 'src/data/mentors.ts; src/pages/Mentors.tsx',
    keywords: ['cofounder', 'cofounders', 'co-founder', 'co-founders', 'co founder', 'co founders', 'founder', 'founders', 'founded', 'started', 'founding', 'runs', 'leads', 'ceo', 'cpto', 'cto', 'coo', 'chief', 'executive', 'product', 'technology', 'operations'],
    facts: `Ignite's cofounders listed on the website are ${cofounders.map(member => `${member.name} (${member.role})`).join('; ')}. These names and roles come directly from the public team profiles.`,
  },
  {
    id: 'team', destinationIds: ['team', 'hiring'], source: 'src/data/mentors.ts; src/pages/Mentors.tsx; src/pages/Hiring.tsx; src/lib/links.ts',
    keywords: ['team', 'mentor', 'mentors', 'staff', 'former', 'developer', 'developers', 'ambassador', 'ambassadors', 'teach', 'teaches', 'teaching', 'instructor', 'instructors', 'intern', 'interns', 'internship', 'hiring', 'join', 'volunteer', 'job', 'compensation', 'paid', ...teamMembers.flatMap(member => [member.name, member.name.split(' ')[0]])],
    facts: `The website's current staff profiles: ${teamMembers.filter(member => member.role !== 'Former Staff').map(describeMember).join(' | ')}. Former staff profiles: ${teamMembers.filter(member => member.role === 'Former Staff').map(describeMember).join(' | ')}. Course associations are the published profile labels, not confirmed teaching schedules. The internship has ended and Ignite is not taking new interns. Answer questions about listed people using these profiles and preserve the distinction between current and former staff.`,
  },
  {
    id: 'hiring', destinationIds: ['hiring'], source: 'src/pages/Hiring.tsx',
    keywords: ['hiring', 'intern', 'interns', 'internship', 'roles', 'developer', 'mentor', 'sponsor', 'sponsorship', 'researcher', 'marketing', 'ambassador', 'miscellaneous', 'payout', 'payment', 'paid', 'compensation', 'salary', 'college', 'portfolio', 'portfolios', 'résumé', 'resume', 'ownership', 'impact'],
    facts: 'The internship has ended and Ignite is not taking new interns, so do not offer an intern application or quote intern payouts. Ignite plans to look for subject specialists next. The details are not ready and will be shared on the Hiring page.',
  },
  {
    id: 'records', destinationIds: ['records'], source: 'src/pages/Records.tsx; src/config/records.ts',
    keywords: ['records', 'student work', 'projects', 'capstone', 'examples', 'results', 'statistics', 'stats', 'numbers', 'reach', 'cohorts', 'schools', 'countries', 'impact'],
    facts: 'The records route is /records. Its Summer 2026 statistics report 110 students, 295 course enrollments, 77 schools, five countries/regions, ten live cohorts over three weeks, and ten mentors. These are historical figures, not current enrollment or future projections. Student-work examples include a Cleanse Nonprofit pitch about misinformation, a Nice Tea campaign design, and a study comparing basil growth under red, green, blue and white light.',
  },
  {
    id: 'hub', destinationIds: ['learning', 'contact'], source: 'server/sol/hub.ts; moodle/local/ignite',
    keywords: ['hub', 'moodle', 'hall of flame', 'hall of flames', 'hall of fame', 'torchbearer', 'match', 'matches', 'contest', 'contests', 'competition', 'winner', 'winners', 'vote', 'voting', 'campfire', 'campfires', 'lanternlings', 'forgelings', 'candlelings', 'xp', 'level', 'levels', 'ember', 'embers', 'shop', 'prize', 'prizes', 'badge', 'badges', 'fuse', 'bomb', 'bombs', 'gift code', 'quiz', 'quizzes', 'assignment', 'assignments', 'certificate', 'certificates'],
    facts: `${HUB_GUIDE} Sol on the website cannot see anyone's account, XP, Embers, team or entries, which Matches are open or who has won.`,
  },
  {
    id: 'help', destinationIds: ['contact', 'faq', 'learning'], source: 'src/pages/FAQ.tsx; src/data/program.ts; src/pages/Hiring.tsx; src/lib/links.ts; src/components/program/ProgramNextSteps.tsx',
    keywords: ['help', 'contact', 'email', 'moodle', 'login', 'password', 'learning', 'platform', 'lesson', 'grades', 'account'],
    facts: 'Verified contact is ignitefindyourfire@gmail.com. The public Learning Hub link from LEARNING_HUB_URL opens a Moodle sign-in page. For learning-site questions, offer the learning destination and contact for account help. Sol cannot access Moodle accounts, lessons, grades or student information. Do not ask for passwords or private student information. A learning login does not establish course availability or enrollment.',
  },
];

export function relevantKnowledge(message: string, previousUserMessages: string[] = []) {
  const normalize = (text: string) => text.toLowerCase().replace(/[-\u2010-\u2015]/g, ' ').replace(/\s+/g, ' ');
  const query = normalize(message);
  const history = normalize(previousUserMessages.slice(-2).join(' '));
  const score = (entry: KnowledgeEntry, text: string) => [...new Set(entry.keywords.map(normalize))].reduce((n, word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return n + (new RegExp(`\\b${escaped}\\b`, 'i').test(text) ? 1 : 0);
  }, 0);
  const ranked = knowledge.filter(entry => entry.id !== 'help').map((entry, index) => ({
    entry, index, currentScore: score(entry, query), historyScore: score(entry, history),
  })).filter(item => item.currentScore > 0 || item.historyScore > 0)
    .sort((a, b) => b.currentScore - a.currentScore || b.historyScore - a.historyScore || a.index - b.index)
    .slice(0, 4).map(item => item.entry);
  return [...(ranked.length ? ranked : [knowledge[0]]), knowledge.find(entry => entry.id === 'help')!];
}

const searchStopWords = new Set('a an and are as at be been but by can could do does for from had has have how i in into is it its me my of on or our s should that the their them there these they this to us was we were what when where which who why will with would you your ignite tell please many much'.split(' '));
function siteSearchTerms(text: string) {
  const normalized = text.toLowerCase().replace(/[-\u2010-\u2015]/g, ' ')
    .replace(/\b(?:co\s*founders?|founders?|founded)\b/g, 'founder')
    .replace(/\bceo\b/g, 'chief executive officer')
    .replace(/\b(?:cpto|cto)\b/g, 'chief product and technology officer')
    .replace(/\bcoo\b/g, 'chief operations officer');
  return new Set((normalized.match(/[a-z0-9]+/g) || []).filter(word => !searchStopWords.has(word)));
}

// Actual page text supplements the structured facts, including questions without a curated keyword.
export function relevantSiteContent(message: string, previousUserMessages: string[] = []) {
  const query = siteSearchTerms(message);
  const history = siteSearchTerms(previousUserMessages.slice(-2).join(' '));
  const summaries = relevantKnowledge(message, previousUserMessages).filter(entry => entry.id !== 'help');
  return siteContent.map((page, index) => {
    const terms = siteSearchTerms(page.text);
    const sourceRank = summaries.findIndex(entry => entry.source.split('; ').includes(page.source));
    return {
      page, index, sourceRank: sourceRank === -1 ? Infinity : sourceRank,
      score: [...query].filter(word => terms.has(word)).length,
      historyScore: [...history].filter(word => terms.has(word)).length,
    };
  }).filter(item => item.score > 0 || item.historyScore > 0 || item.sourceRank !== Infinity)
    .sort((a, b) => b.score - a.score || a.sourceRank - b.sourceRank || b.historyScore - a.historyScore || a.index - b.index)
    .slice(0, 3).map(item => item.page);
}