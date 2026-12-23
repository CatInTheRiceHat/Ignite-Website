import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { whyFacts } from '../../data/why';
import Embers from '../ui/embers';

const school = ['MATH', 'SCIENCE', 'HISTORY', 'LANGUAGE'];
const THICK = 46;
const APART = 65;

/** One book lying flat, drawn from the corner: spine on the left, pages on the right between the two covers. */
function Book({ label, ours }: { label: string; ours?: boolean }) {
  const [top, spine, edge] = ours ? ['#FFA45F', '#F07B2A', '#D46A20'] : ['#6C6C83', '#4A4A5E', '#35354A'];
  return (
    <svg viewBox="0 0 400 176" className="w-[25rem]" aria-hidden="true">
      <path d="M200 164 392 104 384 101 200 158Z" fill={edge} />
      <path d="M200 126 384 68.5V104.5L200 162Z" fill="#FFF8F0" />
      <path d="M200 138 384 80.5M200 145 384 87.5M200 152 384 94.5" stroke="#E4D3C2" strokeWidth="2" />
      <path d="M200 163.5 392 103.5V110L200 170Z" fill={edge} />
      <path d="M200 126 392 66V72.5L200 132.5Z" fill={edge} />
      <path d="M200 6 392 66 200 126 8 66Z" fill={top} />
      <path d="M8 66 200 126V170L8 110Z" fill={spine} />
      <path d="M200 126 206 124V168L200 170Z" fill={edge} />
      <path d="M20 70V113.5M188 122.5V166" stroke={top} strokeWidth="3" />
      <text transform="translate(104 116.5) skewY(17.35)" textAnchor="middle" fill="#fff" fontFamily="'Rammetto One', Poppins, sans-serif" fontSize={label.length > 9 ? 16 : 20}>{label}</text>
    </svg>
  );
}

const enterAt = (i: number) => 0.25 + i * 0.125;

function SchoolBook({ label, i, p }: { label: string; i: number; p: MotionValue<number> }) {
  // From the bottom of the pile up. School books take every other place, with a gap above each one.
  const y = useTransform(p, [0, 0.08, 0.2, 0.77, 0.87], [(1.5 - i) * THICK, (1.5 - i) * THICK, (3.5 - 2 * i) * APART, (3.5 - 2 * i) * APART, (3.5 - 2 * i) * THICK]);
  return <motion.div className="absolute left-0 top-0" style={{ y, zIndex: i * 2 }}><Book label={label} /></motion.div>;
}

function OurBook({ label, i, p }: { label: string; i: number; p: MotionValue<number> }) {
  const at = enterAt(i);
  const slot = 2 * i + 1;
  const x = useTransform(p, [at - 0.02, at + 0.05], [i % 2 ? 620 : -620, 0]);
  const opacity = useTransform(p, [at - 0.02, at + 0.015], [0, 1]);
  const rotate = useTransform(p, [at - 0.02, at + 0.05], [i % 2 ? 16 : -16, 0]);
  const y = useTransform(p, [0.77, 0.87], [(3.5 - slot) * APART, (3.5 - slot) * THICK]);
  return <motion.div className="absolute left-0 top-0" style={{ x, y, opacity, rotate, zIndex: slot }}><Book label={label} ours /></motion.div>;
}

function Panel({ p, from, to, children }: { p: MotionValue<number>; from: number; to: number; children: React.ReactNode }) {
  const first = from <= 0;
  const last = to >= 1;
  const opacity = useTransform(p, [from - 0.02, from + 0.015, to - 0.03, to], [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  const y = useTransform(p, [from - 0.02, from + 0.015, to - 0.03, to], [first ? 0 : 50, 0, 0, last ? 0 : -50]);
  const pointerEvents = useTransform(p, (value) => (value >= from - 0.01 && value <= to ? 'auto' : 'none'));
  return <motion.div style={{ opacity, y, pointerEvents }} className="absolute inset-x-0 top-0 md:top-1/2"><div className="md:-translate-y-1/2">{children}</div></motion.div>;
}

const heading = 'text-balance font-rammetto text-3xl/[1.3] text-white md:text-5xl/[1.3]';
const body = 'mt-4 text-lg font-semibold leading-relaxed text-white md:text-2xl/relaxed';

function Fact({ fact }: { fact: (typeof whyFacts)[number] }) {
  return <>
    <p className="font-rammetto text-4xl text-[#FFA45F] md:text-7xl">{fact.figure}</p>
    <p className={body}>{fact.text}</p>
    <a href={fact.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded py-2 text-base text-white/90 underline underline-offset-4">{fact.source}</a>
  </>;
}

const Ending = () => <>
  <h3 className={heading}>So we are building the missing half.</h3>
  <p className={body}>Three high school students started Ignite in January 2026 to teach the skills that school leaves out. Every course is free.</p>
  <Link to="/about#founders" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Meet the Founders</Link>
</>;

function Scroller() {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const sol = useTransform(p, [0.87, 0.93], [-520, 0]);
  const solShown = useTransform(p, [0.86, 0.88], [0, 1]);
  const squash = useTransform(p, [0.925, 0.94, 0.96], [1, 0.8, 1]);
  const landed = useTransform(p, [0.9, 0.93], [0, 1]);
  const glow = useTransform(p, [0.86, 0.96], [0, 1]);
  const turn = useTransform(p, [0, 0.2, 0.77, 0.87, 0.93, 0.945, 0.96], [0, -3, 3, 0, 0, 1.5, 0]);
  return (
    <section ref={section} className="relative h-[620vh] bg-[var(--text-charcoal)]" aria-labelledby="why-heading">
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div style={{ opacity: glow }} className="absolute inset-0"><Embers count={70} /></motion.div>
        <div className="relative mx-auto grid h-full max-w-7xl grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto] px-5 pt-36 md:grid-cols-2 md:grid-rows-1 md:gap-10">
          <div className="relative order-2 h-[21rem] md:order-1 md:h-auto">
            <Panel p={p} from={0} to={0.12}><h2 id="why-heading" className={heading}>School teaches you a lot.</h2><p className={body}>Math, science, history, language. We love those classes. Keep scrolling.</p></Panel>
            <Panel p={p} from={0.13} to={0.24}><h3 className={heading}>But look at the gaps.</h3><p className={body}>Who teaches you how to handle money, people, a job or whatever comes next?</p></Panel>
            {whyFacts.map((fact, i) => <Panel key={fact.id} p={p} from={enterAt(i)} to={i === 3 ? 0.85 : enterAt(i) + 0.125}><Fact fact={fact} /></Panel>)}
            <Panel p={p} from={0.87} to={1}><Ending /></Panel>
          </div>
          <div aria-hidden="true" className="order-1 flex items-center justify-center md:order-2">
            <motion.div style={{ rotate: turn }}>
              <div className="relative h-44 w-[25rem] scale-[0.5] min-[400px]:scale-[0.56] md:scale-75 lg:scale-100">
                {school.map((label, i) => <SchoolBook key={label} label={label} i={i} p={p} />)}
                {whyFacts.map((fact, i) => <OurBook key={fact.id} label={fact.book} i={i} p={p} />)}
                {/* Light and a soft shadow, so Sol looks like part of the same scene as the books. */}
                <motion.div style={{ opacity: glow, zIndex: 19 }} className="absolute left-1/2 top-[-21rem] -ml-64 h-[32rem] w-[32rem] bg-[radial-gradient(circle,rgb(255_164_95/0.38),transparent_65%)]" />
                <motion.div style={{ opacity: landed, zIndex: 19 }} className="absolute left-1/2 top-[-5.9rem] -ml-16 h-8 w-32 rounded-[50%] bg-[rgb(120_45_10/0.55)] blur-md" />
                <motion.img src="/sol/excited.webp" alt="" width={480} height={480} style={{ y: sol, opacity: solShown, scaleY: squash, transformOrigin: '50% 100%', zIndex: 20 }} className="absolute left-1/2 top-[-17.7rem] -ml-28 h-56 w-56 max-w-none" />
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Still() {
  return (
    <section className="bg-[var(--text-charcoal)] px-5 py-20" aria-labelledby="why-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="why-heading" className={heading}>School teaches you a lot. But look at the gaps.</h2>
        <p className={body}>Who teaches you how to handle money, people, a job or whatever comes next?</p>
        <ul className="my-12 grid gap-10 md:grid-cols-2">{whyFacts.map((fact) => <li key={fact.id}><Fact fact={fact} /></li>)}</ul>
        <Ending />
      </div>
    </section>
  );
}

/** Why Ignite exists. The pile of school books comes apart as you scroll, and the missing ones slide in. */
export default function WhyIgnite() {
  const reduce = useReducedMotion();
  const [still, setStill] = useState(false);
  // Set after the first render, so the server and the browser start from the same page.
  useEffect(() => setStill(!!reduce), [reduce]);
  return still ? <Still /> : <Scroller />;
}
