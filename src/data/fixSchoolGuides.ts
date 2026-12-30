/** Free guides by Doorstop Education, on its site fix.school. Ben Guzovsky, who runs it, said Ignite can feature them. Each card links to the original. */
export const FIX_SCHOOL_GUIDES_URL = 'https://fix.school/doorstops';

export interface FixSchoolGuide {
  title: string;
  path: string;
  text: string;
  /** Other words a student may type when looking for this guide. */
  words: string;
}

/** The longest question the search takes. */
export const GUIDE_QUERY_MAX = 200;

/** The problems a student can tap, each with its picture, what Sol says and the guides that fit, best first. */
export const guideTopics: { label: string; art: string; message: string; paths: string[] }[] = [
  { label: 'I got the wrong grade', art: '/assets/Wrong%20Grade.webp', message: 'Mistakes happen, and you can ask about them. Bring your proof and stay calm.', paths: ['grade-appeal', 'hard', 'parents'] },
  { label: 'My friend is ignoring me', art: '/assets/School%20Hallway.webp', message: 'Being ignored hurts. These can help you find out what is wrong and talk about it.', paths: ['conflict', 'listen'] },
  { label: 'I need an internship', art: '/assets/Internship%20Flyer.webp', message: 'You do not have to wait for a flyer. You can write to a company first.', paths: ['intern', 'mentor', 'career-clubs'] },
  { label: 'Too many tests this week', art: '/assets/Calendar.webp', message: 'That is a lot for one week. You can ask to move a test, or ask your school for a limit.', paths: ['test-load', 'reschedule-test', 'extension'] },
  { label: 'My teacher says I used AI', art: '/assets/AI%20Papers.webp', message: 'If you wrote it yourself, you can show how. Start with your notes and drafts.', paths: ['ai-accusation', 'hard', 'parents'] },
];

export const fixSchoolGuides: FixSchoolGuide[] = [
  { title: 'Start a Hard Conversation', path: 'hard', text: 'How to bring up a problem with a teacher, with real examples of what to say.', words: 'talk teacher uncomfortable boring class homework feedback awkward complain unfair strict' },
  { title: 'Listen So People Open Up', path: 'listen', text: 'Eight small habits that help someone feel safe enough to talk.', words: 'listening friend sad upset ignoring ignore comfort support communication argue argument family' },
  { title: 'Get Your Parents Involved', path: 'parents', text: 'A two minute script and 16 questions that lead to better talks at home.', words: 'mom dad parent family home guardian dinner support grandma grandpa' },
  { title: 'Find a Mentor', path: 'mentor', text: 'How to describe yourself in one sentence and ask someone for their time.', words: 'advice role model network career guidance lost future adult research' },
  { title: 'Get an Internship', path: 'intern', text: 'Pick a company, find three things you would improve and send the email.', words: 'job work company cold email experience money summer career resume hire hired earn' },
  { title: 'Start a Club', path: 'club', text: 'Four steps from an idea to a first meeting, with every email you need.', words: 'clubs new activity bored lonely advisor signup make friends hobby group' },
  { title: 'Accused of Using AI', path: 'ai-accusation', text: 'What to gather and how to show a teacher that you wrote your own work.', words: 'chatgpt cheating cheat detector turnitin plagiarism essay blamed fake false' },
  { title: 'Appeal a Grade', path: 'grade-appeal', text: 'Which grades can be fixed, what proof to bring and who to ask next.', words: 'wrong grades unfair marks score gpa zero failing fail report card gradebook' },
  { title: 'Move a Test', path: 'reschedule-test', text: 'What to write when you need a new date, alone or as a whole class.', words: 'exam tests reschedule quiz postpone date busy' },
  { title: 'Ask for an Extension', path: 'extension', text: 'An email to copy, when to send it and what to do if they say no.', words: 'more time late assignment due deadline homework essay project behind overwhelmed' },
  { title: 'Fix Unfair Participation Grades', path: 'points', text: 'From one email to a schoolwide push for fairer points.', words: 'participation points shy quiet speak speaking class grade graded' },
  { title: 'Take a Break From Class', path: 'getout', text: 'Set up a routine with your teacher so you can step out.', words: 'leave walk pass bored restless overwhelmed anxious breathe' },

  { title: 'Too Many Tests in One Week', path: 'test-load', text: 'How to ask your school for a limit on tests in the same week.', words: 'exam exams stress workload overwhelmed busy limit' },
  { title: 'Does Your Teacher Care?', path: 'care', text: 'Quick questions to help you see a teacher more clearly.', words: 'hate hates me dislike teacher mean' },
  { title: 'When a Teacher Bullies Students', path: 'mean', text: 'A quick fix to try now and a bigger one if it keeps happening.', words: 'bully bullying mean teacher yells insult embarrassed picked on' },
  { title: 'When a Teacher Crosses a Line', path: 'boundaries', text: 'Warning signs, who to tell and how to report it.', words: 'uncomfortable unsafe touch touching inappropriate boundary creepy report abuse teacher' },
  { title: 'Switch Teachers or Drop a Class', path: 'switch-teachers', text: 'How schedule changes work and what to say to your counselor.', words: 'change schedule course transfer counselor leave quit class hard' },
  { title: 'Get Your Name Said Right', path: 'name', text: 'Send your teacher a recording before the first day.', words: 'pronounce pronunciation mispronounce wrong name' },
  { title: 'Change Your School’s Culture', path: 'ref', text: 'Find the students others follow and ask them to lead a change.', words: 'culture popular vibe toxic environment drama cliques' },
  { title: 'End the Competitive Culture', path: 'competition', text: 'Turn down the pressure around grades and who got what.', words: 'compare comparing compete pressure toxic jealous rank gpa stress' },
  { title: 'Stop Fights at Your School', path: 'fights', text: 'Change what the crowd rewards and make it easier to walk away.', words: 'fight fighting violence violent hit punch' },
  { title: 'Stop Slurs and Hate Graffiti', path: 'hate-speech', text: 'Show that most students are against it and bring them together.', words: 'racism racist slur homophobic discrimination hate insult jokes' },
  { title: 'Report Harassment', path: 'harassment', text: 'Tell a school adult what is happening without giving your name.', words: 'bully bullied bullying anonymous assault harass harassed threatened unsafe online cyberbullying' },
  { title: 'Work Through a Conflict', path: 'conflict', text: 'Practice what to do when something feels off between friends.', words: 'friend friends fight drama argument jealous group chat ignoring ignore left out lonely confront' },
  { title: 'Mental Health Support', path: 'mental-health', text: 'Find help that exists and ask your school for more of it.', words: 'anxiety anxious depressed depression sad stress stressed therapy therapist counselor lonely panic burnout overwhelmed' },
  { title: 'Not Enough Sleep', path: 'naptime', text: 'Small ways to bring rest into the school day.', words: 'tired sleepy nap exhausted rest awake' },
  { title: 'Comments About Your Eating', path: 'food', text: 'Calm answers for when people comment on your plate.', words: 'eat weight body image diet comments plate' },
  { title: 'Fix Gross Bathrooms', path: 'bathroom-gross', text: 'A step by step plan to get soap, locks and stalls fixed.', words: 'toilet restroom dirty soap broken stall smell bathroom' },
  { title: 'Fix Your Bathrooms', path: 'bathroom', text: 'Passes, no time to go or no privacy: pick the problem and get the fix.', words: 'toilet restroom pass passes locked divider privacy pee' },
  { title: 'Free Period Products', path: 'period-products', text: 'Check the rules where you live and get bathrooms stocked.', words: 'pads tampons menstrual periods girls' },
  { title: 'Better School Lunch', path: 'lunch', text: 'Pick the problem, from bad food to no time, and get a plan.', words: 'cafeteria food hungry gross microwave eat menu' },
  { title: 'Vaping in the Bathrooms', path: 'vaping', text: 'Survey your school and help stop vaping there.', words: 'vape smoke smoking nicotine' },
  { title: 'Unblock Learning Videos', path: 'youtube', text: 'Ask your school’s tech team to allow videos a teacher has approved.', words: 'blocked wifi website internet youtube computer' },
  { title: 'Your Rights at School', path: 'student-rights', text: 'What a public school in the US may do about phones, bags and posts.', words: 'phone search legal law allowed suspended suspension protest locker rules taken' },
  { title: 'Change the Dress Code', path: 'dress-code', text: 'Survey students, win over teachers and take a plan to your principal.', words: 'clothes clothing hat hoodie shirt uniform outfit' },
  { title: 'Get a Day Off for a Holiday', path: 'dayoff', text: 'Pick the holiday, check the calendar and email your principal.', words: 'religion religious eid diwali lunar new year vacation celebrate absence' },
  { title: 'Get a New Class Added', path: 'curriculum', text: 'Who decides what a school teaches, and how to ask them.', words: 'course curriculum subject elective teach ap missing' },
  { title: 'Fund Your Club', path: 'club-funding', text: 'A budget, a one page proposal and places to look for money.', words: 'fundraise fundraising grants sponsor money pay budget donate' },
  { title: 'Weigh In on Budget Cuts', path: 'budget-cuts', text: 'See what may be cut and speak up before the vote.', words: 'district board money cut program losing' },
  { title: 'Plan a Career Day', path: 'career-day', text: 'Find speakers, ask students and plan a half day of sessions.', words: 'careers event speaker speakers jobs professionals' },
  { title: 'Start a Mentorship Program', path: 'mentorship', text: 'Match students with adult mentors, with safety built in.', words: 'mentor mentors program organize community' },
  { title: 'Start Peer Mentoring', path: 'peer-mentorship', text: 'Older students guide younger ones, with a plan for the year.', words: 'freshman freshmen tutor tutoring help younger buddy new school' },
  { title: 'Start a Career Club', path: 'career-clubs', text: 'Club plans for healthcare, robotics, AI, the environment and more.', words: 'robotics medicine doctor nurse engineering ai business deca hosa politics science coding environment' },
  { title: 'High School Life Hacks', path: 'lifehacks', text: 'Small tricks from real students that make school days better.', words: 'tips tricks fun hack easier boring' },
  { title: 'Attendance as Leverage', path: 'leverage/attendance', text: 'How attendance affects school money in some US states, and how to use that to be heard.', words: 'absent absence attendance funding money skip' },
  { title: 'College Applications', path: 'college', text: 'Essays, recommendations and what helps an application stand out.', words: 'university admissions essay recommendation letter apply application scholarship' },
];

/** Every guide by subject, for students who would rather look by themselves. */
export const guideGroups: { name: string; paths: string[] }[] = [
  { name: 'Grades and Tests', paths: ['grade-appeal', 'ai-accusation', 'extension', 'reschedule-test', 'test-load', 'points'] },
  { name: 'Teachers', paths: ['hard', 'care', 'mean', 'boundaries', 'switch-teachers', 'name', 'getout'] },
  { name: 'Health and Home', paths: ['parents', 'mental-health', 'naptime', 'food'] },
  { name: 'Friends and Culture', paths: ['conflict', 'listen', 'ref', 'competition', 'fights', 'hate-speech', 'harassment'] },
  { name: 'Your Building', paths: ['bathroom', 'bathroom-gross', 'period-products', 'vaping', 'lunch', 'youtube'] },
  { name: 'Your Future', paths: ['mentor', 'intern', 'college', 'lifehacks'] },
  { name: 'Rules and Rights', paths: ['student-rights', 'dress-code', 'dayoff', 'leverage/attendance', 'budget-cuts', 'curriculum'] },
  { name: 'Clubs and Programs', paths: ['club', 'club-funding', 'career-clubs', 'career-day', 'mentorship', 'peer-mentorship'] },
];

const FILLER = new Set('a about am an and any are as at be been but by can cannot cant could did do does doing dont everyone feel for from get gets getting give go going good had has have having help how i id if ill im in is isnt it its ive just keep keeps know learn like make me more my myself need needs no not of on or our out people please really school schools should so some someone something stop student students that the their them there they thing things this to too try up us very want wants was way we what when where which who why will with would you your'.split(' '));

/** A word's stem, so that "tests" finds "test" and "bullying" finds "bully". */
export const stem = (word: string) => word.replace(/(ing|ed|es|s)$/, (ending) => (word.length - ending.length >= 3 ? '' : ending));
const stems = (text: string) => text.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !FILLER.has(word)).map(stem);

const index = fixSchoolGuides.map((guide) => ({ guide, title: new Set(stems(guide.title)), words: new Set(stems(guide.words)), text: new Set(stems(guide.text)) }));

/** A word that few guides share, such as "chatgpt", counts for more than one that many share, such as "teacher". */
const weight = (word: string) => {
  const uses = index.filter(({ title, words, text }) => title.has(word) || words.has(word) || text.has(word)).length;
  return uses ? Math.log(1 + index.length / uses) : 0;
};

const known = [...new Set(index.flatMap(({ title, words, text }) => [...title, ...words, ...text]))].filter((word) => word.length > 4);

/** True when two words differ by one letter added, dropped, changed or swapped with its neighbor. */
export const nearly = (a: string, b: string) => {
  if (a === b || Math.abs(a.length - b.length) > 1) return a === b;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
};
/** Reads a misspelled word as the closest word in the guides. */
const spelled = (word: string) => (word.length < 5 || weight(word) ? word : known.find((other) => nearly(word, other)) ?? word);

/** The guides that share the most words with what a student typed, best first. The page uses it when Sol cannot answer. */
export function findGuides(query: string, limit = 3): FixSchoolGuide[] {
  const asked = [...new Set(stems(query).map(spelled))].map((word) => ({ word, value: weight(word) }));
  return index
    .map(({ guide, title, words, text }) => ({ guide, score: asked.reduce((sum, { word, value }) => sum + value * ((title.has(word) ? 3 : 0) + (words.has(word) ? 2 : 0) + (text.has(word) ? 1 : 0)), 0) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ guide }) => guide);
}

/** Words that mean a person may be in danger, so the page shows a helpline first. */
export const needsHelpNow = (query: string) => /suicid|kill (myself|me)|self.?harm|hurt(ing)? myself|cut(ting)? myself|want to die|end my life|abus|rape|assault|(don.?t|not) (feel )?safe|unsafe|(hits|beats|hurts|touched|touches|touching) me/i.test(query);
