import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { canEnroll } from '../../config/launch';
import { rememberSeasonIntro, season } from '../../config/season';
import { developmentCourses, launchCourses } from '../../data/program';
import { ENROLL_PATH } from '../../lib/links';
import Embers from '../ui/embers';

const later = developmentCourses.filter((course) => !canEnroll(course) && course.headerImage);
// Tiny copies of the course art, so the strip stays light on slow phones.
const thumb = (image: string) => image.replace('/courses/', '/courses/thumbs/').replace(/\.\w+(\?.*)?$/, '.webp');
// The short name on each card. Everyday skills first, so nobody thinks Ignite is mostly about investing.
const names = [['Relationships', 'Relationships'], ['Leadership', 'Leadership'], ['Productivity', 'Productivity'], ['Intro to Economics', 'Economics'], ['Marketing', 'Marketing'], ['Introduction to the Stock Market', 'Investing']];
const opening = names.flatMap(([start, name]) => launchCourses.filter((course) => course.title.startsWith(start)).map((course) => ({ ...course, name })));

const slam = [0.2, 1.6, 0.35, 1] as const;

/** A short opening, like a new season in a game: a spark catches, the winter scene bursts open, the first courses are dealt out and the rest roll past below. */
export default function SeasonIntro({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // The winter scene covers the first embers for good, so they stop there.
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    rememberSeasonIntro();
    const app = document.getElementById('root');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Hides the Ask Sol button and holds back anything else that opens by itself.
    document.body.dataset.introLoading = 'true';
    app?.setAttribute('inert', '');
    // Without this Safari can scroll the page down to the footer, because it may get here before the page's styles do.
    dialog.current?.focus({ preventScroll: true });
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
      {!covered && <Embers count={50} />}
      {/* The spark: a burst of orange lights the dark screen. */}
      <motion.div className="absolute inset-0" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(80% at 50% 50%)' }} transition={{ delay: 0.35, duration: 0.7, ease: [0.7, 0, 0.2, 1] }} onAnimationComplete={() => setCovered(true)}>
        <motion.img src={season.art} alt="" className="h-full w-full object-cover" initial={{ scale: 1.5 }} animate={{ scale: 1.04 }} transition={{ delay: 0.35, duration: 3.2, ease: [0.1, 0.7, 0.2, 1] }} />
        <div className="absolute inset-0 bg-gradient-to-b from-[rgb(26_26_46/0.78)] via-[rgb(26_26_46/0.42)] to-[rgb(26_26_46/0.82)]" />
        <Embers kind="snow" count={130} />
      </motion.div>
      <motion.div aria-hidden="true" className="absolute inset-0 bg-[var(--primary-orange)]" initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: ['circle(0% at 50% 50%)', 'circle(80% at 50% 50%)', 'circle(80% at 50% 50%)'], opacity: [1, 1, 0] }} transition={{ delay: 0.2, duration: 0.75, times: [0, 0.55, 1] }} />

      <motion.div className="relative flex h-full flex-col items-center justify-center overflow-y-auto overflow-x-hidden px-4 py-[2vh] [justify-content:safe_center]" animate={{ x: [0, 0, -9, 8, -5, 3, 0], y: [0, 0, 6, -5, 3, -2, 0] }} transition={{ delay: 1, duration: 0.6 }}>
        <motion.p initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.04em' }} transition={{ delay: 0.8, duration: 0.5 }} className="font-display text-base font-bold sm:text-[min(1.875rem,4vh)]">A new season is here</motion.p>
        <h2 id="season-title" className="mt-3 font-rammetto text-[2.6rem]/[1.15] text-white drop-shadow-[0_6px_0_#D46A20] sm:text-[min(4.5rem,11vh)]/[1.15] lg:text-[min(6rem,10.5vh)]/[1.15]">
          {words.map((word, i) => <motion.span key={word} className={`inline-block ${i < words.length - 1 ? 'mr-[0.28em]' : ''}`} initial={{ opacity: 0, scale: 3.4, rotate: i % 2 ? 7 : -7 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ delay: 0.85 + i * 0.16, duration: 0.42, ease: slam }}>{word}</motion.span>)}
        </h2>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5, duration: 0.4 }} className="mt-[2.5vh] text-lg font-bold sm:text-2xl">{season.line()}</motion.p>
        <ul aria-label="Courses this season" className="mt-[2.5vh] grid flex-none grid-cols-3 gap-2 sm:flex sm:gap-3">
          {opening.map((course, i) => (
            <motion.li key={course.title} className="w-[6.6rem] overflow-hidden rounded-xl border-[3px] border-white bg-white text-[var(--text-charcoal)] shadow-2xl sm:w-28 lg:w-[min(10.5rem,19vh)] lg:rounded-2xl" initial={{ y: 520, rotate: 40, rotateY: 180, opacity: 0 }} animate={{ y: Math.abs(i - 2.5) * 5, rotate: (i - 2.5) * 2.4, rotateY: 0, opacity: 1, transition: { delay: 1.65 + i * 0.11, type: 'spring', stiffness: 150, damping: 15 } }} whileHover={{ y: -12, rotate: 0, scale: 1.08, transition: { type: 'spring', stiffness: 300, damping: 20 } }}>
              <img src={thumb(course.headerImage!)} alt="" width={720} height={402} decoding="sync" className={`aspect-square h-auto w-full object-cover ${course.name === 'Investing' ? 'object-[8%_50%]' : course.name === 'Economics' ? 'object-[12%_50%]' : ''}`} />
              <p className="py-1 font-display text-[.8rem] font-bold sm:text-sm lg:py-1.5 lg:text-lg/6">{course.name}</p>
            </motion.li>
          ))}
        </ul>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.5, duration: 0.5 }} className="mt-[3vh] w-screen flex-none overflow-hidden">
          <p className="text-lg font-bold sm:text-2xl">{later.length} more on the way</p>
          <div className="mt-[1.5vh] flex w-max">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 || undefined} style={{ animationDuration: '70s' }} className="flex flex-none animate-marquee gap-4 pr-4">
                {later.map((course) => (
                  <li key={course.title} className="w-44 overflow-hidden rounded-xl bg-[var(--bg-cream)] text-[var(--text-charcoal)] sm:w-[min(16rem,27vh)]">
                    <img src={thumb(course.headerImage!)} alt="" width={720} height={402} className="aspect-video h-auto w-full object-cover" />
                    <p className="flex h-12 items-center justify-center text-balance px-2 font-display text-sm/tight font-bold sm:[@media(min-height:800px)]:text-base/tight">{course.title}</p>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </motion.div>
        {/* The only way on, so on a small screen it stays at the bottom while the rest scrolls under it. */}
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.9, duration: 0.4 }} className="sticky bottom-0 z-10">
          <div className="mt-[3vh] flex flex-wrap items-center justify-center gap-4">
            <button type="button" onClick={onClose} className="min-h-14 rounded-full bg-[var(--primary-orange)] px-10 [@media(max-width:359px)]:px-6 py-3 text-button font-bold text-white shadow-button-depth transition-transform hover:scale-105">Let’s Go</button>
            <Link to={ENROLL_PATH} onClick={onClose} className="inline-flex min-h-14 items-center rounded-full bg-white px-8 [@media(max-width:359px)]:px-5 py-3 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Enroll Free</Link>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
