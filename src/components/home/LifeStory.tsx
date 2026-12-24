import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { ArrowLeft, ArrowRight, ChevronsDown } from 'lucide-react';
import { whyFacts } from '../../data/why';
import { ENROLL_PATH } from '../../lib/links';
import FounderQuote from '../program/FounderQuote';
import { RedirectArrow } from '../ui/redirect-arrow';
import type { Story } from './storyScene';
import { at, names, type Part } from './storyTimeline';

// One pair for each of the four books, in the same order as the facts.
const pairs = [
  { ai: 'AI can make you a budget.', you: 'You still have to stick to it.' },
  { ai: 'AI can write the message.', you: 'You still have to know what you want to say.' },
  { ai: 'AI can list ten paths.', you: 'You still have to choose one.' },
  { ai: 'AI can change the job you wanted.', you: 'You still have to learn the next one.' },
];

const chapters: { label: string; from: Part }[] = [{ label: 'School', from: 'school' }, { label: 'AI', from: 'ai' }, { label: 'Start Younger', from: 'when' }];

type Progress = { p: MotionValue<number> };

/** `flip` is 1 while an arrow turns the story, so the words move sideways, and 0 while someone scrolls, so they move up. */
function Panel({ p, flip, part, children }: Progress & { flip: MotionValue<number>; part: Part; children: ReactNode }) {
  const from = at(part);
  const to = at(part, 1);
  const first = part === names[0];
  const last = part === names[names.length - 1];
  const opacity = useTransform(p, [from - 0.002, from + 0.01, to - 0.012, to - 0.002], [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  const shift = useTransform(p, [from - 0.002, from + 0.01, to - 0.012, to - 0.002], [first ? 0 : 50, 0, 0, last ? 0 : -50]);
  const x = useTransform([shift, flip], ([by, turned]: number[]) => by * turned * 2);
  const y = useTransform([shift, flip], ([by, turned]: number[]) => by * (1 - turned));
  const visibility = useTransform(opacity, (value) => (value > 0.01 ? 'visible' : 'hidden'));
  return <motion.div style={{ opacity, x, y, visibility }} className="absolute inset-x-0 top-0 md:top-1/2"><div className="md:-translate-y-1/2 xl:[&_figure]:max-w-[37.5rem] xl:[&_p]:max-w-[37.5rem]">{children}</div></motion.div>;
}

const heading = 'text-balance font-rammetto text-3xl/[1.3] text-white [@media(max-width:767px)_and_(max-height:719px)]:text-2xl/[1.3] md:text-5xl/[1.3] [@media(min-width:1280px)_and_(min-height:760px)]:text-6xl/[1.25]';
const body = 'mt-4 text-lg [@media(max-width:767px)_and_(max-height:719px)]:mt-2 [@media(max-width:767px)_and_(max-height:719px)]:leading-normal font-semibold leading-relaxed text-white md:text-2xl/relaxed [@media(min-width:1280px)_and_(min-height:760px)]:text-[1.75rem]/[1.6]';

function Fact({ fact }: { fact: (typeof whyFacts)[number] }) {
  return <>
    <p className="font-rammetto text-4xl text-[var(--primary-orange)] md:text-7xl">{fact.figure}</p>
    <p className={body}>{fact.text}</p>
    <a href={fact.url} target="_blank" rel="noopener noreferrer" className="pointer-events-auto mt-3 inline-block rounded py-2 text-base text-white underline underline-offset-4">{fact.source}</a>
  </>;
}

const Pair = ({ pair }: { pair: (typeof pairs)[number] }) => <>
  <p className="font-display text-2xl font-bold leading-snug text-white md:text-3xl/snug">{pair.ai}</p>
  <p className="mt-3 text-balance font-rammetto text-3xl/[1.3] text-[var(--primary-orange)] md:text-5xl/[1.3]">{pair.you}</p>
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
  school: 'School Teaches You a Lot.', gaps: 'But Look at the Gaps.', ai: 'Then AI Came Along.', left: 'What’s Left Is You.',
  when: 'Why Build These Skills Younger?', late: 'If You Wait', early: 'If You Start Young', end: 'So We Are Building the Missing Half.',
};

const Buttons = () => (
  <div className="pointer-events-auto mt-6 flex flex-wrap gap-3 [@media(max-width:767px)_and_(max-height:719px)]:mt-3">
    <Link to={ENROLL_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-7 py-4 text-button font-bold text-[var(--text-charcoal)] transition-transform hover:scale-105">Start Free<RedirectArrow /></Link>
    <Link to="/about#founders" className="hidden min-h-12 items-center justify-center rounded-full border-2 border-white md:inline-flex px-7 py-4 text-button font-bold text-white transition-colors hover:bg-white hover:text-[var(--text-charcoal)]">Meet the Founders</Link>
  </div>
);

/** The part of the story at a point of the scroll. */
const partAt = (value: number) => names.reduce((found, part, i) => (value >= at(part) - 0.004 ? i : found), 0);
/** Where the arrows stop: late enough in a part that its animation has played, and just before its words leave. */
const rest = (i: number) => (i === 0 ? 0 : at(names[i], 1) - (i === names.length - 1 ? 0.004 : 0.014));

function Arrow({ by, off, turn }: { by: 1 | -1; off: boolean; turn: (by: 1 | -1) => void }) {
  const Icon = by === 1 ? ArrowRight : ArrowLeft;
  return (
    <button type="button" aria-label={by === 1 ? 'Next part of the story' : 'Previous part of the story'} aria-disabled={off} onClick={() => { if (!off) turn(by); }} className={`absolute top-full mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-white bg-[var(--text-charcoal)] text-white transition-colors md:static md:mt-0 ${by === 1 ? 'right-3' : 'left-3'} ${off ? 'cursor-default opacity-40' : '[@media(hover:hover)]:hover:bg-white [@media(hover:hover)]:hover:text-[var(--text-charcoal)]'}`}>
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}

function Chapters({ p, go, turn }: Progress & { go: (part: Part) => void; turn: (by: 1 | -1) => void }) {
  const [now, setNow] = useState(0);
  const [part, setPart] = useState(0);
  useMotionValueEvent(p, 'change', (value) => {
    setNow(chapters.reduce((found, chapter, i) => (value >= at(chapter.from) - 0.004 ? i : found), 0));
    setPart(partAt(value));
  });
  return (
    <nav aria-label="Parts of this story" className="absolute inset-x-0 top-[9rem] z-40 mx-auto flex max-w-7xl justify-center gap-2 px-3 md:bottom-7 md:top-auto md:justify-start md:px-5">
      <Arrow by={-1} off={part === 0} turn={turn} />
      {chapters.map((chapter, i) => (
        <button key={chapter.label} type="button" aria-current={now === i ? 'step' : undefined} onClick={() => go(chapter.from)} className={`min-h-11 whitespace-nowrap rounded-full px-4 text-base font-bold transition-colors [@media(max-width:767px)_and_(max-height:719px)]:hidden sm:px-6 md:px-4 lg:px-6 lg:text-lg ${now === i ? 'bg-white text-[var(--text-charcoal)]' : 'bg-[rgb(21_16_42/0.6)] text-white hover:bg-[rgb(21_16_42/0.85)]'}`}>{chapter.label}</button>
      ))}
      <Arrow by={1} off={part === names.length - 1} turn={turn} />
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

function Scroller({ play, onFail }: { play: boolean; onFail: () => void }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  const [calm, setCalm] = useState(false);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 260, damping: 42, restDelta: 0.0001 });
  const flip = useMotionValue(0);
  /** The part an arrow is on its way to, so quick presses add up. */
  const aim = useRef<number | null>(null);
  const glide = useRef<ReturnType<typeof animate> | null>(null);

  /** Ends a turn, also one that is still going. */
  const halt = useCallback(() => {
    glide.current?.stop();
    aim.current = null;
    flip.set(0);
  }, [flip]);

  const turn = useCallback((by: 1 | -1) => {
    const element = section.current;
    if (!element) return;
    const next = Math.min(names.length - 1, Math.max(0, (aim.current ?? partAt(scrollYProgress.get())) + by));
    const top = element.getBoundingClientRect().top + window.scrollY;
    glide.current?.stop();
    aim.current = next;
    flip.set(1);
    glide.current = animate(window.scrollY, top + (element.offsetHeight - window.innerHeight) * rest(next), {
      duration: 1.8, ease: [0.25, 0.6, 0.35, 1],
      onUpdate: (y) => window.scrollTo({ top: y, behavior: 'instant' }),
      onComplete: halt,
    });
  }, [flip, halt, scrollYProgress]);

  // The left and right arrow keys turn the story while it fills the screen. Scrolling by hand always takes over.
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const box = section.current?.getBoundingClientRect();
      if (!by || !box || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (box.top > window.innerHeight * 0.4 || box.bottom < window.innerHeight * 0.8) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
      event.preventDefault();
      turn(by);
    };
    window.addEventListener('keydown', press);
    window.addEventListener('wheel', halt, { passive: true });
    window.addEventListener('touchmove', halt, { passive: true });
    return () => {
      halt();
      window.removeEventListener('keydown', press);
      window.removeEventListener('wheel', halt);
      window.removeEventListener('touchmove', halt);
    };
  }, [halt, turn]);

  // On a tall screen the story is close to the top, and building it would make the home opening stutter.
  // So it waits for the opening to end, or for the first scroll.
  useEffect(() => {
    if (!play || calm) return;
    const go = () => setCalm(true);
    if (window.scrollY > 0) { go(); return; }
    const timer = window.setTimeout(go, 4500);
    window.addEventListener('scroll', go, { once: true, passive: true });
    return () => { window.clearTimeout(timer); window.removeEventListener('scroll', go); };
  }, [play, calm]);

  // The scene is a big download, so it starts when the story is about to come into view.
  useEffect(() => {
    const element = section.current;
    if (!element || !calm) return;
    let left = false;
    let story: Story | null = null;
    let stop = () => {};
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      void import('./storyScene').then(async ({ createStory }) => {
        if (left || !canvas.current) return;
        const built = await createStory(canvas.current);
        if (left) { built.dispose(); return; }
        story = built;
        story.play(p.get());
        stop = p.on('change', built.play);
        setDrawn(true);
      }).catch(() => { if (!left) onFail(); });
    }, { rootMargin: '120% 0px' });
    watch.observe(element);
    return () => {
      left = true;
      watch.disconnect();
      stop();
      story?.dispose();
    };
  }, [p, onFail, calm]);
  const go = (part: Part) => {
    const element = section.current;
    if (!element) return;
    halt();
    const top = element.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (element.offsetHeight - window.innerHeight) * (at(part, part === 'school' ? 0 : 0.12)), behavior: 'auto' });
  };
  const skip = () => {
    halt();
    const element = section.current;
    if (element) window.scrollTo({ top: element.getBoundingClientRect().bottom + window.scrollY - 120, behavior: 'auto' });
  };
  const title = (part: keyof typeof titles) => (part === 'school'
    ? <h2 id="why-heading" className={heading}>{titles[part]}</h2>
    : <h3 className={heading}>{titles[part]}</h3>);
  return (
    <section ref={section} className="relative h-[1010vh] bg-[var(--text-charcoal)]" aria-labelledby="why-heading">
      <div className="sticky top-0 h-svh overflow-hidden">
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${drawn ? 'opacity-100' : 'opacity-0'}`} />
        <Chapters p={p} go={go} turn={turn} />
        <Skip p={p} skip={skip} />
        <div className="pointer-events-none relative mx-auto grid h-full max-w-7xl grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto] px-5 pt-48 [@media(max-width:767px)_and_(max-height:719px)]:pt-36 md:grid-cols-2 md:grid-rows-1 md:gap-10 md:pt-36 xl:grid-cols-[3fr_2fr]">
          <div className="relative row-start-2 h-[22.5rem] [@media(max-width:767px)_and_(max-height:719px)]:h-[21.5rem] md:row-start-1 md:h-auto">
            <Panel p={p} flip={flip} part="school">{title('school')}{words.school}<p className={body}>Keep scrolling, or use the arrows.</p></Panel>
            <Panel p={p} flip={flip} part="gaps">{title('gaps')}{words.gaps}</Panel>
            {whyFacts.map((fact, i) => <Panel key={fact.id} p={p} flip={flip} part={`fact${i}` as Part}><Fact fact={fact} /></Panel>)}
            <Panel p={p} flip={flip} part="ai">{title('ai')}{words.ai}</Panel>
            <Panel p={p} flip={flip} part="left">{title('left')}{words.left}</Panel>
            {pairs.map((pair, i) => <Panel key={pair.ai} p={p} flip={flip} part={`pair${i}` as Part}><Pair pair={pair} /></Panel>)}
            <Panel p={p} flip={flip} part="lasting"><FounderQuote quote="lasting" onDark /></Panel>
            <Panel p={p} flip={flip} part="when">{title('when')}{words.when}</Panel>
            <Panel p={p} flip={flip} part="late">{title('late')}{words.late}</Panel>
            <Panel p={p} flip={flip} part="tired"><FounderQuote quote="athlete" onDark /></Panel>
            <Panel p={p} flip={flip} part="early">{title('early')}{words.early}</Panel>
            <Panel p={p} flip={flip} part="end">{title('end')}{words.end}<Buttons /></Panel>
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
        <div><h2 id="why-heading" className={heading}>School Teaches You a Lot. But Look at the Gaps.</h2>{words.gaps}</div>
        <ul className="grid gap-10 md:grid-cols-2">{whyFacts.map((fact) => <li key={fact.id}><Fact fact={fact} /></li>)}</ul>
        <div><h3 className={heading}>{titles.ai}</h3>{words.ai}</div>
        <div><h3 className={heading}>{titles.left}</h3>{words.left}</div>
        <ul className="grid gap-10 md:grid-cols-2">{pairs.map((pair) => <li key={pair.ai}><Pair pair={pair} /></li>)}</ul>
        <div className="max-w-4xl"><FounderQuote quote="lasting" onDark /></div>
        <div><h3 className={heading}>{titles.when}</h3></div>
        <div className="grid gap-10 md:grid-cols-2"><div><h4 className="font-display text-3xl font-bold text-white">{titles.late}</h4>{words.late}</div><div><h4 className="font-display text-3xl font-bold text-[var(--primary-orange)]">{titles.early}</h4>{words.early}</div></div>
        <div className="max-w-4xl"><FounderQuote quote="athlete" onDark /></div>
        <div><h3 className={heading}>{titles.end}</h3>{words.end}<Buttons /></div>
      </div>
    </section>
  );
}

/** Why Ignite exists, in one scroll: what school leaves out, what AI changes, and why to start young. `play` holds the 3D scene back while something else covers the page. */
export default function LifeStory({ play }: { play: boolean }) {
  const reduce = useReducedMotion();
  const [still, setStill] = useState(false);
  // Set after the first render, so the server and the browser start from the same page.
  useEffect(() => setStill(!!reduce), [reduce]);
  const fail = useCallback(() => setStill(true), []);
  return still ? <Still /> : <Scroller play={play} onFail={fail} />;
}