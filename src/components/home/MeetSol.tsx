import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';
import { SceneStill } from '../ui/scene-still';
import SolFace from '../ui/sol-face';
import { deskStills } from './camp/files';
import { whenNear } from './camp/pace';
import type { Desk } from './deskScene';

const talents: { label: string; mood: Mood; says: string }[] = [
  { label: 'Stuck on a question', mood: 'idea', says: 'I’ll give you a small hint first. If you need more, just ask.' },
  { label: 'Reading in a second language', mood: 'sparkle', says: 'Highlight any words and I’ll explain them in one of 13 languages.' },
  { label: 'Not sure my draft is good', mood: 'love', says: 'Show me! I’ll tell you one thing you did well and one thing to try next.' },
  { label: 'I just want the answer', mood: 'wink', says: 'Nice try. I’ll help you find it yourself, so it stays in your head.' },
];

/**
 * A short hello from Sol on the home page. The full story is on /sol.
 * Sol stands at a desk drawn in 3D (deskScene.ts), and each button changes the big card and gives Sol something else to do there.
 * A still of the desk shows while it loads. The picture of Sol stands in for people who turned motion off and for browsers that cannot draw the desk.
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
    const stop = whenNear(element, '100% 0px', () => import('./deskScene').then(async ({ createDesk }) => {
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
      }).catch(() => { if (!left) setScene('picture'); }));
    return () => {
      left = true;
      stop();
      desk.current?.dispose();
      desk.current = null;
    };
  }, [still]);
  const pick = (index: number) => { picked.current = index; setTalent(index); desk.current?.act(index); };
  const picture = scene === 'picture';

  return (
    <section ref={section} className={`relative isolate overflow-hidden bg-[var(--primary-orange)] ${picture ? 'py-16 md:py-24' : 'pb-16 xl:flex xl:min-h-[min(44vw+1rem,42rem)] xl:items-center xl:py-16'}`} aria-labelledby="meet-sol-heading">
      {!picture && <div className="relative h-[23rem] md:h-[31rem] xl:absolute xl:inset-0 xl:h-auto"><SceneStill stills={deskStills} lazy className="inset-0 h-full w-full object-cover object-bottom" /><canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} /></div>}
      <div className={`relative mx-auto grid w-full max-w-6xl items-center px-4 ${picture ? 'gap-8 md:grid-cols-[1fr_1.3fr] md:gap-14' : 'pt-8 xl:max-w-7xl xl:grid-cols-[1fr_34rem] xl:pt-0'}`}>
        {picture ? <div className="text-center">
          <motion.div animate={still ? undefined : { y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}><SolFace mood={talents[talent].mood} className="h-52 w-52 drop-shadow-[0_18px_24px_rgba(26,26,46,.28)] md:h-80 md:w-80" /></motion.div>
        </div> : <div className="hidden xl:block" />}
        <div ref={words} className="relative">
          <h2 id="meet-sol-heading" className="text-balance font-rammetto text-3xl/[1.35] text-white md:text-5xl/[1.35]">Meet Sol, Your AI Mentor</h2>
          <p role="status" className="mt-6 flex min-h-[6.5rem] items-center justify-center text-balance rounded-3xl bg-[var(--bg-cream)] px-6 py-5 text-center text-xl font-bold leading-relaxed">“{talents[talent].says}”</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {talents.map((item, i) => <button key={item.label} type="button" aria-pressed={talent === i} onClick={() => pick(i)} className={`min-h-14 rounded-2xl px-5 py-3 text-center text-lg font-bold leading-snug transition-colors ${talent === i ? 'bg-[var(--text-charcoal)] text-white' : 'bg-white text-[var(--text-charcoal)] hover:bg-[#FFE6CC]'}`}>{item.label}</button>)}
          </div>
          <Link to="/sol" className="mt-7 inline-flex min-h-14 items-center rounded-full bg-white px-8 py-4 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Play with Sol and See Our Safety Rules</Link>
        </div>
      </div>
    </section>
  );
}