import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, HeartHandshake, MessageCircleQuestion, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import SafetyGame from '../components/sol/SafetyGame';
import { SolLesson, SolPanel } from '../components/sol/SolChat';
import SolSeasons from '../components/sol/SolSeasons';
import { useSolChat } from '../components/sol/useSolChat';
import BlurFade from '../components/ui/blur-fade';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { courseTasters, type Mood } from '../data/samples';
import { ENROLL_PATH } from '../lib/links';

const headingStyles = 'text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35]';
const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';

const pokes: { mood: Mood; line: string }[] = [
  { mood: 'surprised', line: 'Oh! You found me.' },
  { mood: 'laughing', line: 'Hey, that tickles!' },
  { mood: 'wink', line: 'Okay, one more.' },
];

const COURSE = 'Relationships, Boundaries & Social Skills';
const lesson = courseTasters[COURSE];

const promises: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserRound, title: 'Only Approved People Can Read Chats', text: 'In courses, Ignite saves chats with Sol to keep students safe. Not everyone on our team can read them. Only the people we have given access to can. Students are told their chats are saved before they start.' },
  { icon: HeartHandshake, title: 'A Person Gets the Alert', text: 'When a student’s words suggest they may be in danger or very upset, our safety contact is alerted.' },
  { icon: ShieldCheck, title: 'Forum Posts Are Checked', text: 'Sol checks course forum posts before classmates see them, and holds back anything unkind, private or unsafe.' },
  { icon: EyeOff, title: 'Names Are Left Out', text: 'Sol runs on Claude, an AI made by Anthropic. When a student asks a question, Ignite does not attach their name or email address to it.' },
  { icon: MessageCircleQuestion, title: 'A Person Is One Tap Away', text: 'Every chat has a “Talk to a Person” link that goes to our team.' },
];

function Tryout() {
  const chat = useSolChat(COURSE);
  const question = lesson.practice[0];
  return (
    <div className="mt-12 grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
      <div className="rounded-[2rem] border-2 border-orange-100 bg-white p-6 text-lg leading-relaxed sm:p-9">
        <SolLesson item={lesson.key} chat={chat} after={<>
          <div className="rounded-2xl bg-[var(--bg-cream)] p-5"><strong className="block font-display">Your turn</strong>{question.question}</div>
          <h4 className="mt-7 font-display text-xl font-bold">Three Things to Try</h4>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-lg marker:text-[var(--primary-orange)]">
            <li>Highlight a few words and press Translate.</li>
            <li>Ask Sol for the answer and see what happens.</li>
            <li>Write to Sol in another language.</li>
          </ul>
        </>}>
          <h3 className="text-2xl sm:text-3xl">{lesson.title}</h3>
          <p className="mt-4">{lesson.before}</p>
        </SolLesson>
      </div>
      <SolPanel chat={chat} question={question} className="mx-auto h-[42rem] w-full max-w-md" />
    </div>
  );
}

const Sol = () => {
  const [poke, setPoke] = useState(-1);
  const face = poke < 0 ? { mood: 'normal' as Mood, line: '' } : pokes[poke % pokes.length];
  return (
    <div className="bg-[var(--bg-cream)]">
      {/* The words sit halfway between the top and Sol's head. Sol's size follows the height of the scene, or its width on a narrow screen (resize in seasonScene.ts). */}
      <section className="relative isolate min-h-[var(--room)] overflow-hidden px-4 pt-[max(2.5rem,calc(var(--room)*0.345-18.1vw-6rem))] text-center text-white [--room:max(38rem,calc(100svh-9rem))] md:pt-[max(2.5rem,calc(var(--room)*0.4075-min(var(--room)*0.155,11.1vw)-6.75rem))]" aria-labelledby="sol-heading">
        <SolSeasons mood={face.mood} line={face.line} onPoke={() => setPoke(poke + 1)} />
        <div className="pointer-events-none relative mx-auto max-w-6xl">
          <h1 id="sol-heading" className="font-rammetto text-[clamp(3rem,16vw,3.75rem)]/[1.25] text-white drop-shadow-[0_5px_0_rgb(26_26_46/0.55)] md:text-8xl/[1.2]">Meet Sol</h1>
          <p className="mx-auto mt-3 max-w-4xl text-balance text-xl font-bold leading-relaxed drop-shadow-[0_2px_6px_rgb(26_26_46/0.9)] md:text-3xl/snug">Sol is the AI mentor inside every Ignite course. Sol helps you think instead of thinking for you.</p>
        </div>
      </section>

      <section className="px-4 py-16 md:py-24" aria-labelledby="try-sol-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="try-sol-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Try Sol in a Lesson</h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">This is the real Sol, with the same panel students see in their courses, in English and 12 other languages. Please do not type your name or other personal details.</p>
          <div className="mx-auto mt-8 grid max-w-5xl gap-4 text-lg leading-relaxed md:grid-cols-[1fr_1.6fr]">
            <p className="rounded-3xl bg-white p-6"><strong className="mb-1 block font-display text-xl">In this demo</strong>Sol forgets each question once it is answered, and your chat is not saved.</p>
            <p className="rounded-3xl bg-[#FFE6CC] p-6"><strong className="mb-1 block font-display text-xl">In your real courses</strong>Sol knows how far you are in the course and how your quizzes went, and you can open your past chats in that course and keep talking.</p>
          </div>
          <Tryout />
        </div>
      </section>

      <SafetyGame />

      <section className="px-4 py-16 md:py-24" aria-labelledby="sol-parents-heading">
        <div className="mx-auto max-w-5xl">
          <h2 id="sol-parents-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>For Parents: How We Keep Sol Safe</h2>
          <ul className="mt-12 grid gap-9">
            {promises.map(({ icon: Icon, title, text }) => (
              <li key={title}><BlurFade className="flex items-start gap-5 sm:gap-7">
                <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white sm:h-16 sm:w-16"><Icon className="h-7 w-7 sm:h-8 sm:w-8" /></span>
                <div><h3 className="text-2xl">{title}</h3><p className="mt-2 text-lg leading-relaxed text-[var(--text-light)]">{text}</p></div>
              </BlurFade></li>
            ))}
          </ul>
          <p className="mt-12 rounded-3xl bg-white p-6 text-lg leading-relaxed sm:p-8">Sol is in beta. It can make mistakes, and it is not a counselor or an emergency service. If someone is in danger, contact local emergency services or find a free helpline at <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com</a>. You can read the full rules in our <Link to="/terms" className="font-bold underline underline-offset-4">Terms of Service</Link> and <Link to="/privacy" className="font-bold underline underline-offset-4">Privacy Policy</Link>.</p>
          <div className="mt-10 text-center"><Link to={ENROLL_PATH} className={primary}>Enroll Free<RedirectArrow /></Link></div>
        </div>
      </section>
    </div>
  );
};

export default Sol;
