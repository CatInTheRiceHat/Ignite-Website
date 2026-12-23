import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { rememberSeasonIntro, season } from '../../config/season';
import { launchCourses } from '../../data/program';
import { ENROLL_PATH } from '../../lib/links';
import Embers from '../ui/embers';

const slam = [0.2, 1.6, 0.35, 1] as const;

/** A short opening, like a new season in a game: a spark catches, the winter scene bursts open, and the six courses are dealt out. */
export default function SeasonIntro({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    rememberSeasonIntro();
    const app = document.getElementById('root');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Hides the Ask Sol button and holds back anything else that opens by itself.
    document.body.dataset.introLoading = 'true';
    app?.setAttribute('inert', '');
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      delete document.body.dataset.introLoading;
      app?.removeAttribute('inert');
    };
  }, []);

  const words = season.name.split(' ');
  return createPortal(
    <motion.div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="season-title" tabIndex={-1} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.45 }} className="fixed inset-0 z-[2147483000] overflow-hidden bg-[var(--text-charcoal)] text-center text-white outline-none">
      <Embers count={50} />
      {/* The spark: Sol drops in out of the dark, squashes, and lights the screen. */}
      <motion.img src="/sol/determined.webp" alt="" className="absolute left-1/2 top-1/2 -ml-20 -mt-24 h-40 w-40" style={{ transformOrigin: '50% 95%' }} initial={{ y: -700, scaleX: 0.85, scaleY: 1.2 }} animate={{ y: [-700, 0, 0, 0, 0], scaleX: [0.85, 1.35, 1, 1, 9], scaleY: [1.2, 0.6, 1, 1, 9], opacity: [1, 1, 1, 1, 0] }} transition={{ duration: 1.35, times: [0, 0.32, 0.5, 0.78, 1], ease: 'easeInOut' }} />
      <motion.div className="absolute inset-0" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(80% at 50% 50%)' }} transition={{ delay: 1.1, duration: 0.7, ease: [0.7, 0, 0.2, 1] }}>
        <motion.img src={season.art} alt="" className="h-full w-full object-cover" initial={{ scale: 1.5 }} animate={{ scale: 1.04 }} transition={{ delay: 1.1, duration: 3.2, ease: [0.1, 0.7, 0.2, 1] }} />
        <div className="absolute inset-0 bg-gradient-to-b from-[rgb(26_26_46/0.78)] via-[rgb(26_26_46/0.42)] to-[rgb(26_26_46/0.82)]" />
        <Embers kind="snow" count={130} />
      </motion.div>
      <motion.div aria-hidden="true" className="absolute inset-0 bg-[var(--primary-orange)]" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: ['circle(0% at 50% 50%)', 'circle(80% at 50% 50%)', 'circle(80% at 50% 50%)'], opacity: [1, 1, 0] }} transition={{ delay: 0.95, duration: 0.75, times: [0, 0.55, 1] }} />

      <motion.div className="relative flex h-full flex-col items-center justify-center overflow-y-auto px-4 py-16" animate={{ x: [0, 0, -9, 8, -5, 3, 0], y: [0, 0, 6, -5, 3, -2, 0] }} transition={{ delay: 1.75, duration: 0.6 }}>
        <motion.p initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.04em' }} transition={{ delay: 1.55, duration: 0.5 }} className="font-display text-xl font-bold sm:text-3xl">A new season is here</motion.p>
        <h2 id="season-title" className="mt-3 font-rammetto text-[2.6rem]/[1.15] text-white drop-shadow-[0_6px_0_#D46A20] sm:text-7xl/[1.15] lg:text-8xl/[1.15]">
          {words.map((word, i) => <motion.span key={word} className={`inline-block ${i < words.length - 1 ? 'mr-[0.28em]' : ''}`} initial={{ opacity: 0, scale: 3.4, rotate: i % 2 ? 7 : -7 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ delay: 1.6 + i * 0.16, duration: 0.42, ease: slam }}>{word}</motion.span>)}
        </h2>
        <ul aria-label="Courses this season" className="mt-8 grid grid-cols-3 gap-2 sm:mt-10 sm:flex sm:gap-3">
          {launchCourses.map((course, i) => (
            <motion.li key={course.title} className="w-[6.4rem] overflow-hidden rounded-xl border-[3px] border-white bg-white shadow-2xl sm:w-28 lg:w-40 lg:rounded-2xl" initial={{ y: 520, rotate: 40, rotateY: 180, opacity: 0 }} animate={{ y: Math.abs(i - 2.5) * 5, rotate: (i - 2.5) * 2.4, rotateY: 0, opacity: 1 }} transition={{ delay: 2.4 + i * 0.11, type: 'spring', stiffness: 150, damping: 15 }} whileHover={{ y: -12, rotate: 0, scale: 1.08 }}>
              <img src={course.headerImage} alt={course.title} width={2752} height={1536} className={`aspect-[4/5] h-auto w-full object-cover ${course.title.includes('Stock Market') ? 'object-[8%_50%]' : course.title.includes('Economics') ? 'object-[12%_50%]' : ''}`} />
            </motion.li>
          ))}
        </ul>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.4, duration: 0.4 }}>
          <p className="mt-9 text-xl font-bold sm:text-3xl">{season.line()}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <button type="button" onClick={onClose} className="min-h-14 rounded-full bg-[var(--primary-orange)] px-10 py-4 text-button font-bold text-white shadow-button-depth transition-transform hover:scale-105">Let’s Go</button>
            <Link to={ENROLL_PATH} onClick={onClose} className="inline-flex min-h-14 items-center rounded-full bg-white px-8 py-4 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Enroll Free</Link>
          </div>
        </motion.div>
      </motion.div>
      <motion.img src="/sol/excited.webp" alt="" className="pointer-events-none absolute bottom-0 left-[4%] hidden h-56 w-56 md:block" style={{ transformOrigin: '50% 100%' }} initial={{ y: 300 }} animate={{ y: [300, -60, 10], scaleY: [1.2, 1.1, 1] }} transition={{ delay: 3.1, duration: 0.6 }} />
      <button type="button" onClick={onClose} className="absolute right-4 top-4 min-h-12 rounded-full bg-[rgb(26_26_46/0.7)] px-5 text-lg font-bold text-white hover:bg-[var(--text-charcoal)]">Skip</button>
    </motion.div>,
    document.body,
  );
}
