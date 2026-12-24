import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ENROLL_PATH } from '../../lib/links';
import { RedirectArrow } from '../ui/redirect-arrow';
import type { Camp } from './campScene';

// Where each extra star sits in the painted sky, and how big it is.
const stars = [[4, 9, 3], [12, 20, 4], [19, 5, 3], [27, 15, 5], [34, 26, 3], [41, 8, 4], [48, 20, 3], [57, 5, 4], [63, 25, 5], [76, 7, 3], [82, 22, 4], [89, 11, 5], [95, 27, 3], [97, 5, 4]];
const words = [['Find', 'Your', 'Fire.'], ['Build', 'Skills', 'for', 'Life.']];

/**
 * The first thing people see: a fire catches in the dark, the view pulls back over the camp, and
 * more fires light up across the hills. The camp is drawn in 3D (campScene.ts). The painted camp
 * stands in for people who turned motion off and for browsers that cannot draw it.
 * The words stay in the sky and the buttons on the ground, so nothing covers Sol.
 * `play` holds the opening back while something else covers the page. The camp takes a lot of work to
 * build, so it also waits until that cover has finished opening, or has faded away.
 */
export default function HomeHero({ play }: { play: boolean }) {
  const section = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] });
  const drift = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const canvas = useRef<HTMLCanvasElement>(null);
  const camp = useRef<Camp | null>(null);
  const [scene, setScene] = useState<'loading' | '3d' | 'painted'>('loading');
  const mayLight = useRef(false);
  const [build, setBuild] = useState(play);
  const state = still || (play && scene !== 'loading') ? 'lit' : 'dark';

  // The camp can finish loading before or after the title appears, so both of them light the fire.
  useEffect(() => {
    mayLight.current = state === 'lit';
    if (mayLight.current) camp.current?.light();
  }, [state]);

  useEffect(() => {
    if (build) return;
    const timer = window.setTimeout(() => setBuild(true), play ? 500 : 5000);
    return () => window.clearTimeout(timer);
  }, [build, play]);

  useEffect(() => {
    if (still) { setScene('painted'); return; }
    if (!build) return;
    let left = false;
    // Never keep the title waiting for a slow download.
    const late = window.setTimeout(() => setScene((now) => (now === 'loading' ? '3d' : now)), 3500);
    void import('./campScene').then(({ createCamp }) => {
      if (left || !canvas.current) return;
      camp.current = createCamp(canvas.current);
      if (mayLight.current) camp.current.light();
      return camp.current.ready.then(() => { if (!left) setScene('3d'); });
    }).catch(() => { if (!left) setScene('painted'); });
    return () => {
      left = true;
      window.clearTimeout(late);
      camp.current?.dispose();
      camp.current = null;
    };
  }, [still, build]);
  useMotionValueEvent(scrollYProgress, 'change', (amount) => camp.current?.scroll(amount));
  return (
    <motion.section ref={section} initial={still ? false : 'dark'} animate={state} className="relative isolate flex min-h-[max(38rem,calc(100svh-9rem))] md:min-h-[max(34rem,calc(100svh-9rem))] flex-col items-center justify-between overflow-hidden bg-[#1b1645] px-4 pb-24 pt-7 text-center md:pb-8 md:pt-7">
      {scene !== 'painted' && <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-500 [touch-action:pan-y] ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} />}
      {scene === 'painted' && <motion.div aria-hidden="true" style={still ? undefined : { y: drift }} className="absolute inset-0 -z-10 [container-type:size]">
        {/* As wide or as tall as it must be to cover the section, so the glow always sits on the painted fire. */}
        <div className="absolute top-[max(100cqh-160px-.77*max(100cqh,55.8cqw),100cqh-max(100cqh,55.8cqw))] aspect-[2752/1536] w-[max(100cqw,179.2cqh)] left-[calc((100cqw-max(100cqw,179.2cqh))*.34)] md:top-[max(100cqh-96px-.77*max(100cqh,55.8cqw),100cqh-max(100cqh,55.8cqw))] md:left-[calc((100cqw-max(100cqw,179.2cqh))*.5)]">
          <img src="/backgrounds/Hero.webp?v=4ec25f88" alt="" fetchPriority="high" className="h-full w-full object-cover [mask-image:linear-gradient(transparent,black_14%)]" />
          {/* Paints over the moon, which would sit right behind the title. */}
          <div className="absolute left-[70.5%] hidden lg:block top-[12.4%] aspect-square w-[15%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(circle,#30205f_52%,transparent_70%)]" />
          {stars.map(([left, top, size], i) => (
            <motion.span key={left} style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }} className="absolute rounded-full bg-[#FFF8F0]" animate={still ? undefined : { opacity: [0.15, 1, 0.15], scale: [0.8, 1.3, 0.8] }} transition={{ duration: 2.4 + (i % 4) * 0.8, delay: i * 0.35, repeat: Infinity, ease: 'easeInOut' }} />
          ))}
          <motion.div variants={{ dark: { opacity: 1 }, lit: { opacity: 0, transition: { delay: 0.35, duration: 1.1 } } }} className="absolute -inset-x-full -bottom-1/2 -top-1/2 bg-[rgb(16_13_38/0.82)]" />
          <motion.div variants={{ dark: { opacity: 0, scale: 0.1 }, lit: { opacity: 1, scale: 1, transition: { delay: 0.25, duration: 0.9, ease: [0.2, 1.3, 0.4, 1] } } }} className="absolute left-[33%] top-[66%] aspect-square w-[62%] -translate-x-1/2 -translate-y-1/2">
            <motion.div animate={still ? undefined : { opacity: [0.75, 1, 0.8, 0.95, 0.75], scale: [1, 1.05, 0.98, 1.03, 1] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} className="h-full w-full bg-[radial-gradient(circle,rgb(255_170_90/0.55),rgb(240_123_42/0.22)_38%,transparent_68%)] mix-blend-screen" />
          </motion.div>
        </div>
      </motion.div>}
      <div className="pointer-events-none relative w-full">
        <h1 aria-label="Find Your Fire. Build Skills for Life." className="font-rammetto md:whitespace-nowrap leading-[1.14] [font-size:min(12.6vw,7.4svh)] text-white drop-shadow-[0_5px_0_rgb(26_26_46/0.55)] md:leading-[1.12] md:[font-size:min(7.5vw,12.6svh)]">
          {words.map((line, row) => (
            <span key={line[0]} aria-hidden="true" className="block">
              {line.map((word, i) => (
                <motion.span key={word} variants={{ dark: { opacity: 0, y: 60, scale: 0.8 }, lit: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 170, damping: 14, delay: 1.5 + (row * 3 + i) * 0.12 } } }} className={`inline-block ${i < line.length - 1 ? 'mr-[0.26em]' : ''} ${word === 'Fire.' ? 'text-[#FFA45F] [text-shadow:0_0_0.5em_rgb(240_123_42/0.9)]' : ''}`}>{word}</motion.span>
              ))}
            </span>
          ))}
        </h1>
        <motion.p variants={{ dark: { opacity: 0, y: 20 }, lit: { opacity: 1, y: 0, transition: { delay: 2.5, duration: 0.5 } } }} className="mt-3 text-balance md:whitespace-nowrap text-xl/snug font-bold text-white drop-shadow-[0_2px_6px_rgb(26_26_46/0.9)] md:[font-size:min(2.2rem,4.2svh,2.7vw)]">Free life skills courses for any age. Learn what school leaves out.</motion.p>
      </div>
      <motion.div variants={{ dark: { opacity: 0, y: 30 }, lit: { opacity: 1, y: 0, transition: { delay: 2.7, duration: 0.5 } } }} className="relative grid w-full grid-cols-2 gap-3 sm:flex sm:justify-center sm:gap-5">
        <Link to={ENROLL_PATH} className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-2 py-4 font-sans text-base min-[380px]:text-lg font-bold text-white shadow-button-depth transition-transform hover:scale-105 hover:bg-[var(--primary-orange-dark)] active:scale-95 sm:px-12 sm:text-xl">Enroll Now<RedirectArrow /></Link>
        <Link to="/program" className="inline-flex items-center justify-center rounded-full bg-white px-2 py-4 font-sans text-base min-[380px]:text-lg font-bold text-[var(--primary-orange-dark)] transition-transform hover:scale-105 active:scale-95 sm:px-12 sm:text-xl">Explore Courses</Link>
      </motion.div>
    </motion.section>
  );
}
