import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';
import SolFace from '../ui/sol-face';

const talents: { label: string; mood: Mood; says: string }[] = [
  { label: 'Stuck on a question', mood: 'idea', says: 'I’ll give you a small hint first. If you need more, just ask.' },
  { label: 'Reading in a second language', mood: 'sparkle', says: 'Highlight any words and I’ll explain them in one of 13 languages.' },
  { label: 'Not sure my draft is good', mood: 'love', says: 'Show me! I’ll tell you one thing you did well and one thing to try next.' },
  { label: 'I just want the answer', mood: 'wink', says: 'Nice try. I’ll help you find it yourself, so it stays in your head.' },
];

/** A short hello from Sol on the home page. The full story is on /sol. */
export default function MeetSol() {
  const [talent, setTalent] = useState(0);
  const still = useReducedMotion();
  return (
    <section className="relative overflow-hidden bg-[var(--primary-orange)] px-4 py-16 md:py-24" aria-labelledby="meet-sol-heading">
      <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[1fr_1.3fr] md:gap-14">
        <div className="text-center">
          <motion.div animate={still ? undefined : { y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}><SolFace mood={talents[talent].mood} className="h-52 w-52 drop-shadow-[0_18px_24px_rgba(26,26,46,.28)] md:h-80 md:w-80" /></motion.div>
        </div>
        <div>
          <h2 id="meet-sol-heading" className="font-rammetto text-3xl/[1.35] text-white md:text-5xl/[1.35]">Meet Sol, your AI mentor</h2>
          <p role="status" className="mt-6 min-h-[6.5rem] rounded-3xl bg-[var(--bg-cream)] px-6 py-5 text-xl font-bold leading-relaxed">“{talents[talent].says}”</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {talents.map((item, i) => <button key={item.label} type="button" aria-pressed={talent === i} onClick={() => setTalent(i)} className={`min-h-14 rounded-2xl px-5 py-3 text-left text-lg font-bold leading-snug transition-colors ${talent === i ? 'bg-[var(--text-charcoal)] text-white' : 'bg-white text-[var(--text-charcoal)] hover:bg-[#FFE6CC]'}`}>{item.label}</button>)}
          </div>
          <Link to="/sol" className="mt-7 inline-flex min-h-14 items-center rounded-full bg-white px-8 py-4 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Play with Sol and See Our Safety Rules</Link>
        </div>
      </div>
    </section>
  );
}
