import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';
import { SOL_LANGUAGES } from '../../sol/shared/try';
import SolFace from '../ui/sol-face';
import type { Desk } from './deskScene';

const talents: { label: string; mood: Mood; says: string }[] = [
  { label: 'Stuck on a question', mood: 'idea', says: 'I’ll give you a small hint first. If you need more, just ask.' },
  { label: 'Reading in a second language', mood: 'sparkle', says: 'Highlight any words and I’ll explain them in one of 13 languages.' },
  { label: 'Not sure my draft is good', mood: 'love', says: 'Show me! I’ll tell you one thing you did well and one thing to try next.' },
  { label: 'I just want the answer', mood: 'wink', says: 'Nice try. I’ll help you find it yourself, so it stays in your head.' },
];

const hints = ['What can you take off both sides?', 'Hint 2', 'Hint 3'];

/** What the board beside Sol shows: one small example for each button. */
const boards = [
  {
    title: 'Question 4',
    body: <>
      <p className="font-display text-4xl font-bold sm:text-5xl">3x + 5 = 20</p>
      <ol className="mt-6 grid flex-1 gap-3">
        {hints.map((hint, i) => <li key={hint} className={`flex min-h-16 items-center text-balance rounded-2xl border-2 px-4 py-2 text-xl font-bold leading-snug ${i ? 'border-dashed border-orange-200 text-[var(--text-light)]' : 'border-[#FFE6CC] bg-[#FFE6CC]'}`}>{hint}</li>)}
      </ol>
    </>,
  },
  {
    title: 'Explain a Word',
    body: <>
      <p className="text-balance text-2xl font-bold leading-relaxed">She was <mark className="rounded-md bg-[#FFE6CC] px-1.5 py-0.5 text-inherit">curious</mark> about the sky.</p>
      <ul className="mt-5 flex flex-1 flex-wrap gap-2.5">
        {Object.values(SOL_LANGUAGES).map((language) => <li key={language} dir="auto" className="flex grow items-center justify-center rounded-2xl bg-[#FFE6CC] px-3 py-1.5 text-xl font-bold leading-snug">{language}</li>)}
      </ul>
    </>,
  },
  {
    title: 'My Draft',
    body: <>
      <div className="flex-1 text-xl font-semibold leading-loose">
        <p>I walked dogs all summer.</p>
        <p><mark className="bg-[#FFE6CC] text-inherit">I showed up, even in the rain.</mark></p>
        <p><span className="underline decoration-[var(--primary-orange)] decoration-[3px] underline-offset-4">It was good.</span></p>
      </div>
      <div className="mt-5 grid gap-3 text-xl font-bold leading-snug">
        <p className="flex min-h-16 items-center rounded-2xl border-2 border-[#FFE6CC] bg-[#FFE6CC] px-4 py-2">Did well: a real example</p>
        <p className="flex min-h-16 items-center rounded-2xl border-2 border-[var(--primary-orange)] px-4 py-2">Try next: what made it good?</p>
      </div>
    </>,
  },
  {
    title: 'The Answer',
    body: <p className="grid min-h-52 flex-1 place-content-center rounded-2xl bg-[#FFE6CC] font-rammetto text-9xl leading-none text-[var(--primary-orange)]">?</p>,
  },
];

/**
 * A short hello from Sol on the home page. The full story is on /sol.
 * Sol stands at a desk drawn in 3D (deskScene.ts), and each button gives Sol something else to do there and changes the flat board beside Sol.
 * The picture of Sol stands in for people who turned motion off and for browsers that cannot draw the desk.
 */
export default function MeetSol() {
  const [talent, setTalent] = useState(0);
  const [scene, setScene] = useState<'loading' | '3d' | 'picture'>('loading');
  const still = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const desk = useRef<Desk | null>(null);
  const picked = useRef(0);

  // The desk is a big download, so it starts when the section is about to come into view.
  useEffect(() => {
    if (still) { setScene('picture'); return; }
    const element = section.current;
    if (!element) return;
    let left = false;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      void import('./deskScene').then(async ({ createDesk }) => {
        if (left || !canvas.current) return;
        const wordsFrom = () => {
          const [side, all] = [words.current?.getBoundingClientRect(), canvas.current?.getBoundingClientRect()];
          // On phones and tablets the words come below the desk, so the desk gets the whole width.
          return side && all && side.top < all.bottom - 40 ? side.left - all.left - 16 : all?.width ?? 0;
        };
        const built = await createDesk(canvas.current, wordsFrom);
        if (left) { built.dispose(); return; }
        desk.current = built;
        built.act(picked.current);
        setScene('3d');
      }).catch(() => { if (!left) setScene('picture'); });
    }, { rootMargin: '100% 0px' });
    watch.observe(element);
    return () => {
      left = true;
      watch.disconnect();
      desk.current?.dispose();
      desk.current = null;
    };
  }, [still]);
  const pick = (index: number) => { picked.current = index; setTalent(index); desk.current?.act(index); };
  const picture = scene === 'picture';

  return (
    <section ref={section} className={`relative isolate overflow-hidden bg-[var(--primary-orange)] ${picture ? 'py-16 md:py-24' : 'pb-16 xl:flex xl:min-h-[min(44vw+1rem,42rem)] xl:items-center xl:py-16'}`} aria-labelledby="meet-sol-heading">
      {!picture && <div className="relative h-[23rem] xl:absolute xl:inset-0 xl:h-auto"><canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} /></div>}
      <div className={`relative mx-auto grid w-full max-w-6xl items-center px-4 ${picture ? 'gap-8 md:grid-cols-[1fr_1.3fr] md:gap-14' : 'pt-8 xl:max-w-7xl xl:grid-cols-[1fr_34rem] xl:pt-0'}`}>
        {picture ? <div className="text-center">
          <motion.div animate={still ? undefined : { y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}><SolFace mood={talents[talent].mood} className="h-52 w-52 drop-shadow-[0_18px_24px_rgba(26,26,46,.28)] md:h-80 md:w-80" /></motion.div>
        </div> : <div className="hidden xl:block" />}
        <div ref={words} className={`relative ${picture ? '' : 'md:max-xl:grid md:max-xl:grid-cols-[1.25fr_1fr] md:max-xl:gap-x-8'}`}>
          <h2 id="meet-sol-heading" className="text-balance font-rammetto text-3xl/[1.35] text-white md:text-5xl/[1.35] md:max-xl:col-span-2">Meet Sol, Your AI Mentor</h2>
          <p role="status" className="mt-6 min-h-[6.5rem] text-balance rounded-3xl bg-[var(--bg-cream)] px-6 py-5 text-xl font-bold leading-relaxed">“{talents[talent].says}”</p>
          {/* The board stands between Sol and the words on a wide screen, and under Sol's words on a small one. */}
          {!picture && <div className="mt-4 flex min-h-[27rem] flex-col rounded-3xl bg-white p-6 md:max-xl:col-start-2 md:max-xl:row-span-3 md:max-xl:row-start-2 md:max-xl:mt-6 md:max-lg:min-h-[30.5rem] xl:absolute xl:bottom-10 xl:right-full xl:top-0 xl:mr-6 xl:mt-0 xl:w-[clamp(22rem,27.5vw,28rem)] xl:p-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={talent} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="flex flex-1 flex-col">
                <h3 className="mb-4 font-rammetto text-2xl leading-snug text-[var(--primary-orange)]">{boards[talent].title}</h3>
                {boards[talent].body}
              </motion.div>
            </AnimatePresence>
          </div>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {talents.map((item, i) => <button key={item.label} type="button" aria-pressed={talent === i} onClick={() => pick(i)} className={`min-h-14 rounded-2xl px-5 py-3 text-center text-lg font-bold leading-snug transition-colors ${talent === i ? 'bg-[var(--text-charcoal)] text-white' : 'bg-white text-[var(--text-charcoal)] hover:bg-[#FFE6CC]'}`}>{item.label}</button>)}
          </div>
          <Link to="/sol" className="mt-7 inline-flex min-h-14 items-center md:max-xl:justify-self-start rounded-full bg-white px-8 py-4 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Play with Sol and See Our Safety Rules</Link>
        </div>
      </div>
    </section>
  );
}