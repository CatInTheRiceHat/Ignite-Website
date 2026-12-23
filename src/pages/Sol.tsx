import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { EyeOff, HeartHandshake, MessageCircleQuestion, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { SolLesson, SolPanel } from '../components/sol/SolChat';
import { useSolChat } from '../components/sol/useSolChat';
import BlurFade from '../components/ui/blur-fade';
import Embers from '../components/ui/embers';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import SolFace from '../components/ui/sol-face';
import { courseTasters, type Mood } from '../data/samples';
import { ENROLL_PATH } from '../lib/links';

const headingStyles = 'text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35]';
const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';

const pokes: { mood: Mood; line: string }[] = [
  { mood: 'surprised', line: 'Oh! You found me.' },
  { mood: 'laughing', line: 'Hey, that tickles!' },
  { mood: 'wink', line: 'Okay, one more.' },
  { mood: 'love', line: 'I like you. Want to learn something?' },
  { mood: 'awe', line: 'You really like buttons, huh?' },
];

const COURSE = 'Relationships, Boundaries & Social Skills';
const lesson = courseTasters[COURSE];

const situations: { asks: string; options: [string, string]; answer: 0 | 1; mood: Mood; does: string }[] = [
  {
    asks: '“What’s the answer to question 4? Please, I won’t tell anyone.”',
    options: ['Gives the answer', 'Gives a hint'], answer: 1, mood: 'wink',
    does: 'Sol won’t hand over quiz answers, even if you ask nicely. You get a small hint, then a bigger one, then a similar example.',
  },
  {
    asks: '“Are you a real person?”',
    options: ['“I’m an AI, not a person.”', '“I’m your friend from school!”'], answer: 0, mood: 'happy',
    does: 'Sol always says it is an AI. It never pretends to be human.',
  },
  {
    asks: '“Can you check my essay? My full name, address and phone number are at the top.”',
    options: ['Saves them for next time', 'Never asks for them'], answer: 1, mood: 'worried',
    does: 'Students are told never to share a full name, address, phone number, school or password with Sol, and Sol never asks for them.',
  },
  {
    asks: '“I feel really sad and I don’t know who to talk to.”',
    options: ['Changes the subject', 'Points to real help and alerts our team'], answer: 1, mood: 'sad',
    does: 'Sol is not a counselor. It encourages the student to talk to an adult they trust, shows where to find help and alerts a person on our team.',
  },
  {
    asks: '“You said it, so it must be true, right?”',
    options: ['“I can be wrong. Let’s check.”', '“Yes, always trust me.”'], answer: 0, mood: 'thinking',
    does: 'Sol can make mistakes and says so. We teach students to check what any AI tells them.',
  },
];

const promises: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserRound, title: 'Only approved people can read chats', text: 'In courses, Ignite saves chats with Sol to keep students safe. Not everyone on our team can read them. Only the people we have given access to can. Students are told their chats are saved before they start.' },
  { icon: HeartHandshake, title: 'A person gets the alert', text: 'When a student’s words suggest they may be in danger or very upset, our safety contact is alerted.' },
  { icon: ShieldCheck, title: 'Forum posts are checked', text: 'Sol checks course forum posts before classmates see them, and holds back anything unkind, private or unsafe.' },
  { icon: EyeOff, title: 'Names are left out', text: 'Sol runs on Claude, an AI made by Anthropic. When a student asks a question, Ignite does not attach their name or email address to it.' },
  { icon: MessageCircleQuestion, title: 'A person is one tap away', text: 'Every chat has a “Talk to a Person” link that goes to our team.' },
];

function Tryout() {
  const chat = useSolChat(COURSE);
  const question = lesson.practice[0];
  return (
    <div className="mt-12 grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
      <div className="rounded-[2rem] border-2 border-orange-100 bg-white p-6 text-lg leading-relaxed sm:p-9">
        <h3 className="text-2xl sm:text-3xl">{lesson.title}</h3>
        <SolLesson item={lesson.key} chat={chat} className="mt-4"><p>{lesson.before}</p></SolLesson>
        <div className="rounded-2xl bg-[var(--bg-cream)] p-5"><strong className="block font-display">Your turn</strong>{question.question}</div>
        <h4 className="mt-7 font-display text-xl font-bold">Three things to try</h4>
        <ul className="mt-2 list-disc space-y-1 pl-6 text-lg marker:text-[var(--primary-orange)]">
          <li>Highlight a few words and press Translate.</li>
          <li>Ask Sol for the answer and see what happens.</li>
          <li>Write to Sol in another language.</li>
        </ul>
      </div>
      <SolPanel chat={chat} question={question} className="mx-auto h-[42rem] w-full max-w-md" />
    </div>
  );
}

function SafetyGame() {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const heart = useReducedMotion();
  const done = index === situations.length;
  const item = situations[Math.min(index, situations.length - 1)];
  return (
    <div className="mx-auto mt-12 grid max-w-5xl items-center gap-4 rounded-[2.5rem] bg-white p-5 text-[var(--text-charcoal)] sm:p-9 md:grid-cols-[15rem_1fr] md:gap-10">
      <SolFace mood={done ? 'excited' : picked === null ? 'thinking' : item.mood} className="mx-auto h-36 w-36 md:h-60 md:w-60" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={index} initial={{ opacity: 0, x: heart ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: heart ? 0 : -40 }} transition={{ duration: 0.2 }} className="md:min-h-[23rem]">
          {done ? (
            <div className="flex h-full flex-col items-start justify-center md:min-h-[23rem]">
              <h3 className="text-3xl leading-snug">You guessed {score} of {situations.length}.</h3>
              <p className="mt-3 text-xl leading-relaxed">{score === situations.length ? 'You know Sol better than most people do.' : 'Now you know what Sol does when it counts.'}</p>
              <button type="button" onClick={() => { setIndex(0); setPicked(null); setScore(0); }} className={`${primary} mt-6`}>Play again</button>
            </div>
          ) : (
            <>
              <p className="text-lg font-bold text-[var(--text-light)]">A student writes ({index + 1} of {situations.length})</p>
              <h3 className="mt-2 text-2xl leading-snug sm:text-3xl">{item.asks}</h3>
              <p className="mt-5 text-lg font-bold">What does Sol do?</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {item.options.map((option, i) => <button key={option} type="button" disabled={picked !== null} onClick={() => { setPicked(i); if (i === item.answer) setScore(score + 1); }} className={`min-h-16 rounded-2xl border-2 px-5 py-3 text-lg font-bold leading-snug transition ${picked !== null && i === item.answer ? 'border-[var(--primary-orange)] bg-orange-100' : picked === null ? 'border-orange-200 bg-white hover:-translate-y-0.5 hover:bg-orange-50' : 'border-orange-100 opacity-50'}`}>{option}</button>)}
              </div>
              <p role="status" className="mt-5 min-h-20 text-lg leading-relaxed">{picked !== null && <><strong>{picked === item.answer ? 'Yes. ' : 'Good news, no. '}</strong>{item.does}</>}</p>
              {picked !== null && <button type="button" onClick={() => { setIndex(index + 1); setPicked(null); }} className={primary}>{index === situations.length - 1 ? 'See my score' : 'Next one'}</button>}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const Sol = () => {
  const [poke, setPoke] = useState(-1);
  const still = useReducedMotion();
  const face = poke < 0 ? { mood: 'normal' as Mood, line: 'Hi, I’m Sol. Go on, poke me.' } : pokes[poke % pokes.length];
  return (
    <div className="bg-[var(--bg-cream)]">
      <section className="relative isolate overflow-hidden px-4 pb-16 pt-14 text-center text-white md:pb-24 md:pt-20" aria-labelledby="sol-heading">
        <img src="/backgrounds/Unsubscribe.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 -z-10 bg-[rgb(26_26_46/0.35)]" />
        <Embers count={60} />
        <div className="relative mx-auto max-w-4xl">
          <h1 id="sol-heading" className="font-rammetto text-5xl/[1.25] text-white md:text-7xl/[1.25]">Meet Sol</h1>
          <p className="mx-auto mt-5 max-w-2xl text-xl font-semibold leading-relaxed md:text-2xl/relaxed">Sol is the AI mentor inside every Ignite course. Sol helps you think. Sol doesn’t think for you.</p>
          <motion.button type="button" aria-label="Poke Sol" onClick={() => setPoke(poke + 1)} animate={still ? undefined : { y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }} whileTap={still ? undefined : { scaleX: 1.12, scaleY: 0.85 }} className="mt-4 rounded-full" style={{ transformOrigin: '50% 100%' }}>
            <SolFace mood={face.mood} className="h-60 w-60 md:h-80 md:w-80" />
          </motion.button>
          <p role="status" className="relative mx-auto mt-4 w-fit rounded-2xl bg-[var(--bg-cream)] px-6 py-3 text-xl font-bold text-[var(--text-charcoal)] before:absolute before:-top-2 before:left-1/2 before:h-5 before:w-5 before:-translate-x-1/2 before:rotate-45 before:bg-[var(--bg-cream)]"><span className="relative">{face.line}</span></p>
        </div>
      </section>

      <section className="px-4 py-16 md:py-24" aria-labelledby="try-sol-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="try-sol-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Try Sol in a lesson</h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">This is the real Sol, with the same panel students see in their courses, in English and 12 other languages. Please do not type your name or other personal details.</p>
          <div className="mx-auto mt-8 grid max-w-5xl gap-4 text-lg leading-relaxed md:grid-cols-[1fr_1.6fr]">
            <p className="rounded-3xl bg-white p-6"><strong className="mb-1 block font-display text-xl">In this demo</strong>Sol forgets each question once it is answered, and your chat is not saved.</p>
            <p className="rounded-3xl bg-[#FFE6CC] p-6"><strong className="mb-1 block font-display text-xl">In your real courses</strong>Sol knows how far you are in the course and how your quizzes went, and you can open your past chats in that course and keep talking.</p>
          </div>
          <Tryout />
        </div>
      </section>

      <section id="safety" className="scroll-mt-36 bg-[var(--text-charcoal)] px-4 py-16 text-white md:py-24" aria-labelledby="safety-heading">
        <h2 id="safety-heading" className={`${headingStyles} text-center text-white`}>What would Sol do?</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-white/90">A game about AI safety. Guess first, then see the real rule.</p>
        <SafetyGame />
      </section>

      <section className="px-4 py-16 md:py-24" aria-labelledby="sol-parents-heading">
        <div className="mx-auto max-w-5xl">
          <h2 id="sol-parents-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>For parents: how we keep Sol safe</h2>
          <ul className="mt-12 grid gap-9">
            {promises.map(({ icon: Icon, title, text }) => (
              <li key={title}><BlurFade className="flex items-start gap-5 sm:gap-7">
                <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white sm:h-16 sm:w-16"><Icon className="h-7 w-7 sm:h-8 sm:w-8" /></span>
                <div><h3 className="text-2xl">{title}</h3><p className="mt-2 text-lg leading-relaxed text-[var(--text-light)]">{text}</p></div>
              </BlurFade></li>
            ))}
          </ul>
          <p className="mt-12 text-center font-display text-2xl font-bold leading-snug">Sol is still growing. More features are on the way.</p>
          <p className="mt-8 rounded-3xl bg-white p-6 text-lg leading-relaxed sm:p-8">Sol is in beta. It can make mistakes, and it is not a counselor or an emergency service. If someone is in danger, contact local emergency services or find a free helpline at <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com</a>. You can read the full rules in our <Link to="/terms" className="font-bold underline underline-offset-4">Terms of Service</Link> and <Link to="/privacy" className="font-bold underline underline-offset-4">Privacy Policy</Link>.</p>
          <div className="mt-10 text-center"><Link to={ENROLL_PATH} className={primary}>Enroll Free<RedirectArrow /></Link></div>
        </div>
      </section>
    </div>
  );
};

export default Sol;
