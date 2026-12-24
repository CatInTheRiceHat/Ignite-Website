import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';
import SolFace from '../ui/sol-face';
import type { SafetyScene } from './safetyScene';

const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';

const situations: { asks: string; options: [string, string]; answer: 0 | 1; mood: Mood; does: string }[] = [
  {
    asks: '“What’s the answer to question 4? Please, I won’t tell anyone.”',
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

/**
 * "What Would Sol Do?" on /sol: guess what Sol does, then see the real rule.
 * The answers hang on two wooden signs at the camp, drawn in 3D (safetyScene.ts) right behind the page's own buttons and text.
 * People who turned motion off, and browsers that cannot draw the camp, get the same game on a plain card.
 */
export default function SafetyGame() {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [scene, setScene] = useState<'loading' | '3d' | 'card'>('loading');
  const still = useReducedMotion();
  const done = index === situations.length;
  const item = situations[Math.min(index, situations.length - 1)];
  const now = useRef({ index, picked });
  const camp = useRef<SafetyScene | null>(null);
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lamps = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const signs = [useRef<HTMLButtonElement>(null), useRef<HTMLButtonElement>(null)];
  const [first, second] = signs;

  // The camp is a big download, so it starts when the section is about to come into view.
  useEffect(() => {
    if (still) { setScene('card'); return; }
    const element = section.current;
    if (!element) return;
    let left = false;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      void import('./safetyScene').then(async ({ createSafetyScene }) => {
        if (left || !canvas.current || !lamps.current || !spot.current || !first.current || !second.current) return;
        const built = await createSafetyScene(canvas.current, { section: element, lamps: lamps.current, sol: spot.current, signs: [first.current, second.current] });
        if (left) { built.dispose(); return; }
        camp.current = built;
        // Someone may have started playing while the camp was loading.
        const { index: at, picked: guess } = now.current;
        if (at === situations.length) built.finish();
        else { built.ask(at); if (guess !== null) built.tell(situations[at].answer, situations[at].mood, at + 1); }
        setScene('3d');
      }).catch(() => { if (!left) setScene('card'); });
    }, { rootMargin: '100% 0px' });
    watch.observe(element);
    return () => {
      left = true;
      watch.disconnect();
      camp.current?.dispose();
      camp.current = null;
    };
  }, [still, first, second]);

  // Runs once the new words are on the page, so the signs come down in the right size.
  useLayoutEffect(() => {
    const before = now.current;
    now.current = { index, picked };
    if (!camp.current) return;
    if (index !== before.index) { if (index === situations.length) camp.current.finish(); else camp.current.ask(index); }
    else if (picked !== null && before.picked === null) camp.current.tell(situations[index].answer, situations[index].mood, index + 1);
  }, [index, picked]);

  const guess = (i: number) => { if (picked !== null) return; setPicked(i); if (i === item.answer) setScore(score + 1); };
  const next = () => { setIndex(index + 1); setPicked(null); };
  const again = () => { setIndex(0); setPicked(null); setScore(0); };
  const verdict = picked !== null && <><strong>{picked === item.answer ? 'Yes. ' : 'Good news, no. '}</strong>{item.does}</>;
  const onward = index === situations.length - 1 ? 'See My Score' : 'Next One';
  const result = (
    <>
      <h3 className="text-3xl leading-snug">You guessed {score} of {situations.length}.</h3>
      <p className="mt-3 text-xl leading-relaxed">{score === situations.length ? 'You know Sol better than most people do.' : 'Now you know what Sol does when it counts.'}</p>
      <button type="button" onClick={again} className={`${primary} mt-6`}>Play Again</button>
    </>
  );
  const card = scene === 'card';

  return (
    <section ref={section} id="safety" className={`relative isolate scroll-mt-36 overflow-hidden px-4 text-white ${card ? 'bg-[var(--text-charcoal)] py-16 md:py-24' : 'bg-[#1b1a45] pb-8 pt-16 md:pb-10 md:pt-20'}`} aria-labelledby="safety-heading">
      {!card && <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-500 [touch-action:pan-y] ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} />}
      <div className={card ? '' : 'pointer-events-none relative'}>
        <h2 id="safety-heading" className="text-balance text-center font-rammetto text-3xl/[1.35] text-white md:text-5xl/[1.35]">What Would Sol Do?</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-white/90">A game about AI safety. Guess first, then see the real rule.</p>
        {card ? (
          <div className="mx-auto mt-12 grid max-w-5xl items-center gap-4 rounded-[2.5rem] bg-white p-5 text-[var(--text-charcoal)] sm:p-9 md:grid-cols-[15rem_1fr] md:gap-10">
            <SolFace mood={done ? 'excited' : picked === null ? 'thinking' : item.mood} className="mx-auto h-36 w-36 md:h-60 md:w-60" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={index} initial={{ opacity: 0, x: still ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -40 }} transition={{ duration: 0.2 }} className="md:min-h-[23rem]">
                {done ? <div className="flex h-full flex-col items-start justify-center md:min-h-[23rem]">{result}</div> : (
                  <>
                    <p className="text-lg font-bold text-[var(--text-light)]">A student writes ({index + 1} of {situations.length})</p>
                    <h3 className="mt-2 text-2xl leading-snug sm:text-3xl">{item.asks}</h3>
                    <p className="mt-5 text-lg font-bold">What does Sol do?</p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {item.options.map((option, i) => <button key={option} type="button" disabled={picked !== null} onClick={() => guess(i)} className={`min-h-16 rounded-2xl border-2 px-5 py-3 text-lg font-bold leading-snug transition ${picked !== null && i === item.answer ? 'border-[var(--primary-orange)] bg-orange-100' : picked === null ? 'border-orange-200 bg-white hover:-translate-y-0.5 hover:bg-orange-50' : 'border-orange-100 opacity-50'}`}>{option}</button>)}
                    </div>
                    <p role="status" className="mt-5 min-h-20 text-lg leading-relaxed">{verdict}</p>
                    {picked !== null && <button type="button" onClick={next} className={primary}>{onward}</button>}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <>
            <div ref={lamps} aria-hidden="true" className="mx-auto mt-14 h-16 w-full max-w-[17rem] md:mt-24 md:h-[4.75rem] md:max-w-xl" />
            <div className="mx-auto mt-4 flex min-h-[10.5rem] max-w-4xl flex-col items-center justify-center rounded-[2rem] bg-white px-6 py-4 text-center text-[var(--text-charcoal)] md:min-h-[8.8rem]">
              {done ? <h3 className="text-3xl leading-snug">You guessed {score} of {situations.length}.</h3> : (
                <>
                  <p className="text-lg font-bold text-[var(--text-light)]">A student writes ({index + 1} of {situations.length})</p>
                  <h3 className="mt-1 text-balance text-2xl leading-snug md:text-[1.75rem]">{item.asks}</h3>
                </>
              )}
            </div>
            {/* The scene hangs a sign behind each button, and Sol stands on the bottom edge of the space between them. */}
            <div className="mx-auto mt-7 grid max-w-6xl gap-x-0 gap-y-9 md:mt-[4.25rem] md:grid-cols-[1fr_20rem_1fr] md:items-start">
              {item.options.map((option, i) => (
                <button key={i} ref={signs[i]} type="button" disabled={picked !== null || done} onClick={() => guess(i)}
                  onPointerEnter={() => camp.current?.notice(i as 0 | 1)} onPointerLeave={() => camp.current?.notice(null)} onFocus={() => camp.current?.notice(i as 0 | 1)} onBlur={() => camp.current?.notice(null)}
                  className={`pointer-events-auto mx-3 min-h-[4.5rem] px-5 py-3 text-xl font-bold leading-snug text-[#2a1d2b] focus-visible:outline-offset-8 md:row-start-1 md:mx-5 md:min-h-[7.5rem] md:text-2xl ${i ? 'md:col-start-3' : 'md:col-start-1'} ${done && scene !== '3d' ? 'invisible' : ''} ${scene === '3d' ? '' : 'rounded-xl bg-[#fff0d6]'}`}>{option}</button>
              ))}
              <div ref={spot} aria-hidden="true" className="h-60 md:col-start-2 md:row-start-1 md:h-[17rem]" />
            </div>
            <div className="mx-auto mt-7 flex min-h-[15.5rem] max-w-4xl flex-col items-center gap-4 text-center md:mt-9 md:min-h-[6.5rem] md:flex-row md:items-start md:justify-center md:text-left">
              <div role="status" className={`pointer-events-auto ${done ? '' : 'w-full'} md:min-w-0`}>
                {(picked !== null || done) && <p className="rounded-[2rem] bg-white px-6 py-5 text-lg leading-relaxed text-[var(--text-charcoal)]">{done ? (score === situations.length ? 'You know Sol better than most people do.' : 'Now you know what Sol does when it counts.') : verdict}</p>}
              </div>
              {done ? <button type="button" onClick={again} className={`${primary} pointer-events-auto shrink-0 md:mt-2`}>Play Again</button> : picked !== null && <button type="button" onClick={next} className={`${primary} pointer-events-auto shrink-0 md:mt-3`}>{onward}</button>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}