import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { ChevronsDown } from 'lucide-react';
import { whyFacts } from '../../data/why';
import { ENROLL_PATH } from '../../lib/links';
import FounderQuote from '../program/FounderQuote';
import { RedirectArrow } from '../ui/redirect-arrow';

const school = ['MATH', 'SCIENCE', 'HISTORY', 'LANGUAGE'];
const load = ['HARD CLASSES', 'TESTS', 'CLUBS', 'APPLICATIONS'];
// One pair for each of the four books, in the same order as the facts.
const pairs = [
  { ai: 'AI can make you a budget.', you: 'You still have to stick to it.' },
  { ai: 'AI can write the message.', you: 'You still have to know what you want to say.' },
  { ai: 'AI can list ten paths.', you: 'You still have to choose one.' },
  { ai: 'AI can change the job you wanted.', you: 'You still have to learn the next one.' },
];

const THICK = 46;
const APART = 65;

// The story in order, with how much scrolling each part gets. Every movement below is timed from this list.
const parts = { school: 0.8, gaps: 0.8, fact0: 1, fact1: 1, fact2: 1, fact3: 1, ai: 1.3, left: 1, pair0: 0.85, pair1: 0.85, pair2: 0.85, pair3: 0.85, lasting: 1.5, when: 1, late: 1.5, tired: 1.6, early: 1.6, end: 1 };
type Part = keyof typeof parts;
const names = Object.keys(parts) as Part[];
const total = names.reduce((sum, name) => sum + parts[name], 0);
/** Where in the whole scroll (0 to 1) we are, `share` of the way through a part. */
const at = (name: Part, share = 0) => (names.slice(0, names.indexOf(name)).reduce((sum, item) => sum + parts[item], 0) + parts[name] * share) / total;
const chapters: { label: string; from: Part }[] = [{ label: 'School', from: 'school' }, { label: 'AI', from: 'ai' }, { label: 'Start younger', from: 'when' }];

type Progress = { p: MotionValue<number> };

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

/** The school books: a neat pile, then spread apart, then cleared one by one as the AI light passes over them. */
function SchoolBook({ label, i, p }: Progress & { label: string; i: number }) {
  const spread = (3.5 - 2 * i) * APART;
  const go = 0.2 + (3 - i) * 0.13;
  const y = useTransform(p, [at('school', 0.6), at('gaps', 0.8), at('ai', go), at('ai', go + 0.3)], [(1.5 - i) * THICK, spread, spread, spread - 150]);
  const x = useTransform(p, [at('ai', go), at('ai', go + 0.3)], [0, i % 2 ? 180 : -180]);
  const opacity = useTransform(p, [at('ai', go), at('ai', go + 0.26)], [1, 0]);
  const rotate = useTransform(p, [at('ai', go), at('ai', go + 0.3)], [0, i % 2 ? 14 : -14]);
  return <motion.div className="absolute left-0 top-0" style={{ x, y, opacity, rotate, zIndex: i * 2 }}><Book label={label} /></motion.div>;
}

/** Our books: they fill the gaps, stay when AI clears the rest, step aside, then come back as the base Sol stands on. */
function OurBook({ label, i, p }: Progress & { label: string; i: number }) {
  const fact = `fact${i}` as Part;
  const pair = `pair${i}` as Part;
  const side = i % 2 ? 620 : -620;
  const back = 0.2 + i * 0.07;
  const times = [at(fact, 0), at(fact, 0.45), at('when', 0), at('when', 0.35), at('early', back), at('early', back + 0.16)];
  const x = useTransform(p, times, [side, 0, 0, side, side, 0]);
  const rotate = useTransform(p, times, [side / 38, 0, 0, side / 38, side / 38, 0]);
  const opacity = useTransform(p, [at(fact, 0), at(fact, 0.25), at('when', 0.1), at('when', 0.35), at('early', back), at('early', back + 0.08)], [0, 1, 1, 0, 0, 1]);
  const spread = (2.5 - 2 * i) * APART;
  const y = useTransform(p, [at('ai', 0.75), at('left', 0.4), at('when', 0.4), at('when', 0.45)], [spread, (1.5 - i) * THICK, (1.5 - i) * THICK, (3.5 - i) * THICK]);
  // The book the words are about steps forward.
  const scale = useTransform(p, [at(pair, 0), at(pair, 0.2), at(pair, 0.8), at(pair, 1)], [1, 1.14, 1.14, 1]);
  return <motion.div className="absolute left-0 top-0" style={{ x, y, opacity, rotate, scale, zIndex: i * 2 + 1 }}><Book label={label} ours /></motion.div>;
}

/** The busy years. First they land on Sol. The second time there is a base under them, and Sol ends up on top. */
function Load({ label, i, p }: Progress & { label: string; i: number }) {
  const land = 0.16 + i * 0.13;
  const off = 0.02 + (3 - i) * 0.03;
  const again = 0.5 + i * 0.07;
  const y = useTransform(p, [at('late', land), at('late', land + 0.1), at('early', off), at('early', off + 0.14), at('early', again), at('early', again + 0.1)], [-760, 78 - i * THICK, 78 - i * THICK, -760, -760, (-0.5 - i) * THICK]);
  const opacity = useTransform(p, [at('late', land), at('late', land + 0.03)], [0, 1]);
  const rotate = useTransform(p, [at('late', land + 0.09), at('late', land + 0.12), at('early', again), at('early', again + 0.1)], [0, i % 2 ? 4 : -4, 0, 0]);
  return <motion.div className="absolute left-0 top-0" style={{ y, opacity, rotate, zIndex: 30 + i }}><Book label={label} /></motion.div>;
}

/** One more book for a Sol who is already worn out, while the words are about the injured athlete. */
function OneMore({ p }: Progress) {
  const times = [at('tired', 0.3), at('tired', 0.45), at('early', 0), at('early', 0.12)];
  const y = useTransform(p, times, [-760, 78 - load.length * THICK, 78 - load.length * THICK, -760]);
  const opacity = useTransform(p, [at('tired', 0.3), at('tired', 0.34), at('early', 0.06), at('early', 0.12)], [0, 1, 1, 0]);
  const rotate = useTransform(p, [at('tired', 0.44), at('tired', 0.48)], [0, 5]);
  return <motion.div className="absolute left-0 top-0" style={{ y, opacity, rotate, zIndex: 30 + load.length }}><Book label="EVEN MORE" /></motion.div>;
}

function Sol({ p }: Progress) {
  const y = useTransform(p, [at('when', 0.35), at('when', 0.7), at('early', 0.14), at('early', 0.3), at('early', 0.46), at('early', 0.8), at('early', 0.88), at('early', 0.94)], [-620, 85, 85, -330, -330, -330, -330, -288]);
  const opacity = useTransform(p, [at('when', 0.35), at('when', 0.45)], [0, 1]);
  const hits = load.flatMap((_, i) => [at('late', 0.16 + i * 0.13 + 0.08), at('late', 0.16 + i * 0.13 + 0.12)]);
  const scaleY = useTransform(p, [at('when', 0.68), at('when', 0.76), at('when', 0.86), ...hits, at('tired', 0.42), at('tired', 0.48), at('early', 0.1), at('early', 0.18), at('early', 0.93), at('early', 0.96), at('early', 1)], [1, 0.8, 1, 1, 0.72, 0.72, 0.62, 0.62, 0.55, 0.55, 0.5, 0.5, 0.42, 0.42, 1.1, 1, 0.8, 1]);
  const scaleX = useTransform(scaleY, (value) => 1 + (1 - value) * 0.45);
  // Under the pile first, then in front of it, standing on the top cover.
  const zIndex = useTransform(p, (value) => (value > at('early', 0.3) ? 60 : 20));
  const worried = useTransform(p, [at('late', 0.2), at('late', 0.24), at('early', 0.1), at('early', 0.14)], [0, 1, 1, 0]);
  const proud = useTransform(p, [at('early', 0.1), at('early', 0.14)], [0, 1]);
  const calm = useTransform(p, [at('late', 0.2), at('late', 0.24)], [1, 0]);
  const face = 'absolute inset-0 h-56 w-56 max-w-none';
  return (
    <motion.div style={{ y, opacity, scaleX, scaleY, transformOrigin: '50% 88%', zIndex }} className="absolute left-1/2 top-0 -ml-28 h-56 w-56">
      <motion.img src="/sol/normal.webp" alt="" style={{ opacity: calm }} className={face} />
      <motion.img src="/sol/worried.webp" alt="" style={{ opacity: worried }} className={face} />
      <motion.img src="/sol/excited.webp" alt="" style={{ opacity: proud }} className={face} />
    </motion.div>
  );
}

function Panel({ p, part, children }: Progress & { part: Part; children: ReactNode }) {
  const from = at(part);
  const to = at(part, 1);
  const first = part === names[0];
  const last = part === names[names.length - 1];
  const opacity = useTransform(p, [from - 0.002, from + 0.01, to - 0.012, to - 0.002], [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  const y = useTransform(p, [from - 0.002, from + 0.01, to - 0.012, to - 0.002], [first ? 0 : 50, 0, 0, last ? 0 : -50]);
  const visibility = useTransform(opacity, (value) => (value > 0.01 ? 'visible' : 'hidden'));
  return <motion.div style={{ opacity, y, visibility }} className="absolute inset-x-0 top-0 md:top-1/2"><div className="md:-translate-y-1/2">{children}</div></motion.div>;
}

const heading = 'text-balance font-rammetto text-3xl/[1.3] text-white [@media(max-width:767px)_and_(max-height:719px)]:text-2xl/[1.3] md:text-5xl/[1.3]';
const body = 'mt-4 text-lg [@media(max-width:767px)_and_(max-height:719px)]:mt-2 [@media(max-width:767px)_and_(max-height:719px)]:leading-normal font-semibold leading-relaxed text-white md:text-2xl/relaxed';

function Fact({ fact }: { fact: (typeof whyFacts)[number] }) {
  return <>
    <p className="font-rammetto text-4xl text-[#FFA45F] md:text-7xl">{fact.figure}</p>
    <p className={body}>{fact.text}</p>
    <a href={fact.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded py-2 text-base text-white/90 underline underline-offset-4">{fact.source}</a>
  </>;
}

const Pair = ({ pair }: { pair: (typeof pairs)[number] }) => <>
  <p className="font-display text-2xl font-bold leading-snug text-white/75 md:text-3xl/snug">{pair.ai}</p>
  <p className="mt-3 text-balance font-rammetto text-3xl/[1.3] text-[#FFA45F] md:text-5xl/[1.3]">{pair.you}</p>
</>;

const words = {
  school: <p className={body}>Math, science, history, language. We love those classes.</p>,
  gaps: <p className={body}>Who teaches you how to handle money, people, a job or whatever comes next?</p>,
  ai: <p className={body}>It can solve the equation, write the essay and translate the page. School still matters, but knowing the answer is not enough anymore.</p>,
  left: <p className={body}>So much can be replaced now. A person who can think, talk to people, decide and adapt can’t be.</p>,
  when: <p className={body}>Most people wait until they need these skills. Here is what happens to Sol.</p>,
  late: <p className={body}>In high school, everything lands at once. By then you are too busy and too tired to learn the habits that would have helped.</p>,
  early: <p className={body}>A 10 year old has years to practice while the mistakes are still small. When the busy years come, there is something strong underneath.</p>,
  end: <p className={body}><span className="hidden md:inline">Three high school students started Ignite in January 2026. </span>We teach the skills that school leaves out. Every course is free, at any age.</p>,
};
const titles = {
  school: 'School teaches you a lot.', gaps: 'But look at the gaps.', ai: 'Then AI came along.', left: 'What’s left is you.',
  when: 'Why build these skills younger?', late: 'If you wait', early: 'If you start young', end: 'So we are building the missing half.',
};

const Buttons = () => (
  <div className="mt-6 flex flex-wrap gap-3 [@media(max-width:767px)_and_(max-height:719px)]:mt-3">
    <Link to={ENROLL_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-7 py-4 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Start Free<RedirectArrow /></Link>
    <Link to="/about#founders" className="hidden min-h-12 items-center justify-center rounded-full border-2 border-white md:inline-flex px-7 py-4 text-button font-bold text-white transition-colors hover:bg-white hover:text-[var(--text-charcoal)]">Meet the Founders</Link>
  </div>
);

function Chapters({ p, go }: Progress & { go: (part: Part) => void }) {
  const [now, setNow] = useState(0);
  useMotionValueEvent(p, 'change', (value) => setNow(chapters.reduce((found, chapter, i) => (value >= at(chapter.from) - 0.004 ? i : found), 0)));
  return (
    <nav aria-label="Parts of this story" className="absolute inset-x-0 top-[9rem] z-40 mx-auto flex max-w-7xl [@media(max-width:767px)_and_(max-height:719px)]:hidden justify-center gap-2 px-3 md:bottom-7 md:top-auto md:justify-start md:px-5">
      {chapters.map((chapter, i) => (
        <button key={chapter.label} type="button" aria-current={now === i ? 'step' : undefined} onClick={() => go(chapter.from)} className={`min-h-11 whitespace-nowrap rounded-full px-4 text-base font-bold transition-colors sm:px-6 md:text-lg ${now === i ? 'bg-white text-[var(--text-charcoal)]' : 'bg-white/15 text-white hover:bg-white/30'}`}>{chapter.label}</button>
      ))}
    </nav>
  );
}

/** Jumps past the story. It sits beside the Ask Sol button and leaves once the story is over. */
function Skip({ p, skip }: Progress & { skip: () => void }) {
  const opacity = useTransform(p, [at('end'), at('end', 0.2)], [1, 0]);
  const visibility = useTransform(opacity, (value) => (value > 0.01 ? 'visible' : 'hidden'));
  return (
    <motion.button type="button" onClick={skip} style={{ opacity, visibility }} className="absolute bottom-7 left-5 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-white bg-[var(--text-charcoal)] px-5 text-base font-bold text-white transition-colors hover:bg-white hover:text-[var(--text-charcoal)] md:left-auto md:right-56 md:text-lg">
      Skip<ChevronsDown aria-hidden="true" className="h-5 w-5" />
    </motion.button>
  );
}

function Scroller() {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 260, damping: 42, restDelta: 0.0001 });
  const turn = useTransform(p, [0, at('gaps', 1), at('fact3', 1), at('left', 0.5), at('pair3', 1), at('when', 0.4)], [0, -3, 3, 0, 0, 0]);
  // Step back when the pile gets tall, so it always fits on the screen.
  const zoom = useTransform(p, [at('school', 0.6), at('gaps', 0.6), at('ai', 0.75), at('left', 0.4), at('early', 0.2), at('early', 0.45)], [1, 0.8, 0.8, 1, 1, 0.74]);
  // The AI light passes twice: it clears the school books, then leaves ours where they are.
  const beam = useTransform(p, [at('ai', 0.1), at('ai', 0.75), at('lasting', 0.2), at('lasting', 0.21), at('lasting', 0.7)], [-330, 330, 330, -330, 330]);
  const beamShown = useTransform(p, [at('ai', 0.02), at('ai', 0.12), at('ai', 0.7), at('ai', 0.8), at('lasting', 0.21), at('lasting', 0.28), at('lasting', 0.62), at('lasting', 0.7)], [0, 1, 1, 0, 0, 1, 1, 0]);
  const glow = useTransform(p, [at('ai', 0.8), at('left', 0.4), at('when', 0), at('when', 0.4)], [0, 1, 1, 0]);
  const warm = useTransform(p, [at('early', 0.25), at('early', 0.95)], [0, 1]);
  const floor = useTransform(p, [at('when', 0.5), at('when', 0.7)], [0, 1]);
  const go = (part: Part) => {
    const element = section.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (element.offsetHeight - window.innerHeight) * (at(part, part === 'school' ? 0 : 0.12)), behavior: 'auto' });
  };
  const skip = () => {
    const element = section.current;
    if (element) window.scrollTo({ top: element.getBoundingClientRect().bottom + window.scrollY - 120, behavior: 'auto' });
  };
  const title = (part: keyof typeof titles) => (part === 'school'
    ? <h2 id="why-heading" className={heading}>{titles[part]}</h2>
    : <h3 className={heading}>{titles[part]}</h3>);
  return (
    <section ref={section} className="relative h-[1010vh] bg-[var(--text-charcoal)]" aria-labelledby="why-heading">
      <div className="sticky top-0 h-svh overflow-hidden">
        <motion.div aria-hidden="true" style={{ opacity: warm }} className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,#F07B2A,#C25A17_45%,#7a3617_100%)] md:bg-[radial-gradient(circle_at_74%_55%,#F9A050,#D46A20_32%,#a34c14_62%,#7a3617_100%)]" />
        <Chapters p={p} go={go} />
        <Skip p={p} skip={skip} />
        <div className="relative mx-auto grid h-full max-w-7xl grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto] px-5 pt-48 [@media(max-width:767px)_and_(max-height:719px)]:pt-36 md:grid-cols-2 md:grid-rows-1 md:gap-10 md:pt-36">
          <div className="relative order-2 h-[20rem] md:order-1 md:h-auto">
            <Panel p={p} part="school">{title('school')}{words.school}<p className={body}>Keep scrolling.</p></Panel>
            <Panel p={p} part="gaps">{title('gaps')}{words.gaps}</Panel>
            {whyFacts.map((fact, i) => <Panel key={fact.id} p={p} part={`fact${i}` as Part}><Fact fact={fact} /></Panel>)}
            <Panel p={p} part="ai">{title('ai')}{words.ai}</Panel>
            <Panel p={p} part="left">{title('left')}{words.left}</Panel>
            {pairs.map((pair, i) => <Panel key={pair.ai} p={p} part={`pair${i}` as Part}><Pair pair={pair} /></Panel>)}
            <Panel p={p} part="lasting"><FounderQuote quote="lasting" onDark /></Panel>
            <Panel p={p} part="when">{title('when')}{words.when}</Panel>
            <Panel p={p} part="late">{title('late')}{words.late}</Panel>
            <Panel p={p} part="tired"><FounderQuote quote="athlete" onDark /></Panel>
            <Panel p={p} part="early">{title('early')}{words.early}</Panel>
            <Panel p={p} part="end">{title('end')}{words.end}<Buttons /></Panel>
          </div>
          <div aria-hidden="true" className="order-1 flex items-center justify-center md:order-2 md:pb-14">
            <motion.div style={{ rotate: turn, scale: zoom }}>
              <div className="relative h-44 w-[25rem] scale-[0.48] [@media(max-width:767px)_and_(max-height:719px)]:scale-[0.38] md:scale-[.72] lg:scale-[.94] [@media(min-width:1280px)_and_(min-height:900px)]:scale-[1.2]">
                <motion.div style={{ opacity: glow }} className="absolute left-1/2 top-1/2 h-[46rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(circle,rgb(255_164_95/0.42),transparent_65%)]" />
                <motion.div style={{ opacity: floor }} className="absolute left-1/2 top-[15.4rem] -ml-32 h-14 w-64 rounded-[50%] bg-black/35 blur-md" />
                {school.map((label, i) => <SchoolBook key={label} label={label} i={i} p={p} />)}
                {whyFacts.map((fact, i) => <OurBook key={fact.id} label={fact.book} i={i} p={p} />)}
                <Sol p={p} />
                {load.map((label, i) => <Load key={label} label={label} i={i} p={p} />)}
                <OneMore p={p} />
                <motion.div style={{ y: beam, opacity: beamShown, zIndex: 50 }} className="absolute -inset-x-16 top-1/2 flex h-1.5 items-center justify-center rounded-full bg-[#FFF8F0] shadow-[0_0_45px_14px_rgb(255_248_240/0.55)]"><span className="rounded-2xl bg-[#FFF8F0] px-6 py-2 font-rammetto text-4xl text-[var(--text-charcoal)]">AI</span></motion.div>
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
      <div className="mx-auto max-w-6xl space-y-16">
        <div><h2 id="why-heading" className={heading}>School teaches you a lot. But look at the gaps.</h2>{words.gaps}</div>
        <ul className="grid gap-10 md:grid-cols-2">{whyFacts.map((fact) => <li key={fact.id}><Fact fact={fact} /></li>)}</ul>
        <div><h3 className={heading}>{titles.ai}</h3>{words.ai}</div>
        <div><h3 className={heading}>{titles.left}</h3>{words.left}</div>
        <ul className="grid gap-10 md:grid-cols-2">{pairs.map((pair) => <li key={pair.ai}><Pair pair={pair} /></li>)}</ul>
        <div className="max-w-4xl"><FounderQuote quote="lasting" onDark /></div>
        <div><h3 className={heading}>{titles.when}</h3></div>
        <div className="grid gap-10 md:grid-cols-2"><div><h4 className="font-display text-3xl font-bold text-white">{titles.late}</h4>{words.late}</div><div><h4 className="font-display text-3xl font-bold text-[#FFA45F]">{titles.early}</h4>{words.early}</div></div>
        <div className="max-w-4xl"><FounderQuote quote="athlete" onDark /></div>
        <div><h3 className={heading}>{titles.end}</h3>{words.end}<Buttons /></div>
      </div>
    </section>
  );
}

/** Why Ignite exists, in one scroll: what school leaves out, what AI changes, and why to start young. */
export default function LifeStory() {
  const reduce = useReducedMotion();
  const [still, setStill] = useState(false);
  // Set after the first render, so the server and the browser start from the same page.
  useEffect(() => setStill(!!reduce), [reduce]);
  return still ? <Still /> : <Scroller />;
}
