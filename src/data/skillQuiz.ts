import type { Mood } from './samples';

type Pick = 'relationships' | 'economics' | 'leadership' | 'investing' | 'marketing' | 'productivity';
export const quizCourses: Record<Pick, { title: string; me: string; child: string }> = {
  relationships: { title: 'Relationships, Boundaries & Social Skills', me: 'You care about people. Now learn how to be kind and still say no.', child: 'Your child cares about people. This course helps them stay kind and still say no.' },
  economics: { title: 'Intro to Economics & Financial Literacy', me: 'You have plans for your money. Let’s give every coin a job.', child: 'Your child has plans for their money. This course helps them give every coin a job.' },
  leadership: { title: 'Leadership, Teamwork & Conflict Resolution', me: 'People already look at you when a plan is needed. Learn what to do next.', child: 'Your child already gets people moving. This course shows them how to bring everyone along.' },
  investing: { title: 'Introduction to the Stock Market and Investing', me: 'You want to know how the big money world works. Try it with pretend coins.', child: 'Your child wants to know how the big money world works. They can try it here with pretend money.' },
  marketing: { title: 'Marketing, Branding & Digital Design', me: 'You notice colors, words and why people stop and look. Turn that into a brand.', child: 'Your child notices colors, words and why people stop and look. This course turns that into a brand.' },
  productivity: { title: 'Productivity, Time Management & Organization', me: 'You have a lot going on. Let’s build a system that gives you some evenings back.', child: 'Your child has a lot going on. This course helps them build a system that gives everyone calmer evenings.' },
};
export type QuizPick = Pick;

/** Relationships and Economics are made for grades 4 to 8, and Marketing for grades 9 to 12 and adults. */
export const picksFor = (age: 'younger' | 'older'): Pick[] => age === 'younger'
  ? ['relationships', 'economics', 'leadership', 'investing', 'productivity']
  : ['leadership', 'investing', 'marketing', 'productivity'];

export const quizQuestions: { me: string; child: string; mood: Mood; answers: Record<Pick, { me: string; child: string }> }[] = [
  {
    me: 'It’s Saturday and you have nothing planned. What happens?', child: 'It’s Saturday and nothing is planned. What does your child do?', mood: 'sparkle',
    answers: {
      relationships: { me: 'I text a friend, then rewrite the text four times', child: 'Texts a friend, then worries about the text' },
      economics: { me: 'I count my savings. Again.', child: 'Counts their savings. Again.' },
      leadership: { me: 'I start a game and somehow end up in charge', child: 'Starts a game and ends up in charge' },
      investing: { me: 'I look up how a company got so huge', child: 'Asks how a company got so huge' },
      marketing: { me: 'I redesign something that was fine already', child: 'Redesigns something that was fine already' },
      productivity: { me: 'I remember the homework I forgot on Friday', child: 'Remembers the homework from Friday, on Sunday night' },
    },
  },
  {
    me: 'Sol offers you one superpower. Quick, pick!', child: 'Sol offers your child one superpower. Which one do they grab?', mood: 'awe',
    answers: {
      relationships: { me: 'Knowing what people really mean', child: 'Knowing what people really mean' },
      economics: { me: 'Money that never runs out before Friday', child: 'Pocket money that lasts the whole week' },
      leadership: { me: 'Ending any argument in ten seconds', child: 'Ending any argument in ten seconds' },
      investing: { me: 'Seeing how small things grow into big things', child: 'Seeing how small things grow into big things' },
      marketing: { me: 'Making anyone say “Ooh, I want that”', child: 'Making anyone say “Ooh, I want that”' },
      productivity: { me: 'Freezing time. Just for an hour.', child: 'Freezing time, right before bedtime' },
    },
  },
  {
    me: 'Last one. What makes you groan the loudest?', child: 'Last one. What do you hear about the most at home?', mood: 'laughing',
    answers: {
      relationships: { me: 'Saying yes when I meant no', child: '“I said yes, but I didn’t want to”' },
      economics: { me: 'Where did all my money go?', child: '“Can I have some money? Mine’s gone”' },
      leadership: { me: 'Group projects', child: '“Nobody in my group is doing anything”' },
      investing: { me: 'Grown ups talking about the stock market like it’s a secret', child: '“What even is a stock?”' },
      marketing: { me: 'A great idea that nobody notices', child: '“Nobody saw my post”' },
      productivity: { me: 'Everything being due tomorrow', child: '“It’s due tomorrow”' },
    },
  },
];
