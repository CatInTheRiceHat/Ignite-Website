import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { coursePath } from '../../data/courseDetails';
import { developmentCourses } from '../../data/program';
import { quizCourses, quizPicks, quizQuestions, type QuizPick } from '../../data/skillQuiz';
import { RedirectArrow } from '../ui/redirect-arrow';

type Who = 'me' | 'child';
const answerStyles = 'rounded-2xl border-2 border-[#FFE6CC] bg-[var(--bg-cream)] text-[var(--text-charcoal)] transition-colors hover:border-[var(--primary-orange)] hover:bg-[#FFE6CC]';

function Burst() {
  return <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-20">{Array.from({ length: 26 }, (_, i) => {
    const angle = (i / 26) * Math.PI * 2;
    const far = 130 + (i % 4) * 55;
    return <motion.i key={i} className="absolute block h-3 w-3 rounded-full" style={{ background: ['#F07B2A', '#FFE6CC', '#1A1A2E'][i % 3] }} initial={{ x: 0, y: 0, scale: 1.4, opacity: 1 }} animate={{ x: Math.cos(angle) * far, y: Math.sin(angle) * far + 60, scale: 0, opacity: 0 }} transition={{ duration: 1.1 + (i % 3) * 0.2, ease: 'easeOut' }} />;
  })}</span>;
}

/** Four quick taps, then one course to start with. */
export default function SkillQuiz() {
  const [who, setWho] = useState<Who | null>(null);
  const [picks, setPicks] = useState<QuizPick[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const still = useReducedMotion();
  const step = !who ? 0 : 1 + picks.length;
  const finished = picks.length === quizQuestions.length;
  const question = quizQuestions[picks.length];
  // Later answers count a little more, so there is always one clear winner.
  const ranked = quizPicks.map((pick) => ({ pick, score: picks.reduce((sum, item, i) => sum + (item === pick ? 10 + i : 0), 0) })).sort((a, b) => b.score - a.score);
  const next = (change: () => void) => { moved.current = true; change(); };
  const restart = () => next(() => { setWho(null); setPicks([]); });
  const back = () => next(() => { if (picks.length) setPicks(picks.slice(0, -1)); else setWho(null); });
  /** Each new step starts at its title. On a phone the last tap was far down the page, so the page goes back up to the picture. */
  const arrive = useCallback((title: HTMLHeadingElement | null) => {
    if (!title || !moved.current) return;
    title.focus({ preventScroll: true });
    if (card.current && card.current.getBoundingClientRect().top < 0) card.current.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [still]);
  const [winner, second] = finished ? ranked.map(({ pick }) => ({ ...quizCourses[pick], course: developmentCourses.find((course) => course.title === quizCourses[pick].title)! })) : [];

  return (
    <section id="skill-quiz" className="scroll-mt-32 overflow-x-clip px-4 py-14 md:py-20" aria-labelledby="skill-quiz-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="skill-quiz-heading" className="text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">What Should You Learn First?</h2>
        <p className="mx-auto mb-10 mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Four quick taps and Sol will find your course. There are no wrong answers.</p>
        <div ref={card} className="relative scroll-mt-24 rounded-[2.5rem] border-2 border-orange-100 bg-white p-5 shadow-sm sm:p-8 md:p-10">
          <div role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={4} aria-valuenow={step} className="flex gap-2">
            {[0, 1, 2, 3].map((dot) => <span key={dot} className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#FFE6CC]"><motion.span className="block h-full rounded-full bg-[var(--primary-orange)]" initial={false} animate={{ width: step > dot ? '100%' : '0%' }} transition={{ duration: 0.35 }} /></span>)}
          </div>
          {/* The pictures for the questions come in early, so no question waits for its own. */}
          {step === 0 && <div aria-hidden="true" className="absolute h-px w-px overflow-hidden opacity-0">{quizQuestions.map(({ art }) => <img key={art} src={art} alt="" loading="lazy" />)}</div>}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: still ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -40 }} transition={{ duration: 0.2 }} className={`flex flex-col justify-center pt-7 md:pt-9 ${step ? 'md:min-h-[35rem]' : 'md:min-h-[38.75rem]'}`}>
              {step === 0 ? <>
                <h3 ref={arrive} tabIndex={-1} className="text-center text-2xl leading-snug outline-none sm:text-4xl">Who Is This For?</h3>
                <div className="mt-6 grid flex-1 grid-cols-2 gap-3 sm:gap-6 md:mt-8">
                  {([['me', 'Me', '/mascots/Grades.webp'], ['child', 'My Child', '/mascots/Mentors.webp']] as const).map(([value, label, art]) => <button key={value} type="button" onClick={() => next(() => setWho(value))} className={`flex flex-col items-center justify-center gap-4 px-3 py-6 text-xl font-bold sm:gap-6 sm:text-3xl ${answerStyles}`}><img src={art} alt="" className="h-28 w-auto max-w-full object-contain object-bottom sm:h-52 lg:h-72" />{label}</button>)}
                </div>
              </> : !finished ? <div className="grid items-center gap-6 md:grid-cols-2 md:gap-10">
                <img src={question.art} alt="" width={1080} height={806} className="mx-auto h-auto w-full max-w-sm md:max-w-none" />
                <div>
                  <h3 ref={arrive} tabIndex={-1} className="text-balance text-2xl leading-snug outline-none sm:text-3xl">{question[who!]}</h3>
                  <div className="mt-5 grid gap-3">
                    {quizPicks.map((pick) => <button key={pick} type="button" onClick={() => next(() => setPicks([...picks, pick]))} className={`min-h-14 px-5 py-3 text-left text-lg font-bold leading-snug ${answerStyles}`}>{question.answers[pick][who!]}</button>)}
                  </div>
                </div>
              </div> : <div className="grid items-center gap-6 md:grid-cols-2 md:gap-10">
                <div className="relative">
                  <img src={winner.course.headerImage} alt="" width={2752} height={1536} className="h-auto w-full rounded-3xl" />
                  {!still && <Burst />}
                </div>
                <div>
                  <p className="text-lg font-bold text-[var(--text-light)]">{who === 'me' ? 'Start here' : 'A great place to start'}</p>
                  <h3 ref={arrive} tabIndex={-1} className="mt-1 text-balance text-2xl leading-snug outline-none sm:text-4xl">{winner.title}</h3>
                  <p className="mt-4 text-xl leading-relaxed">{winner[who!]}</p>
                  <Link to={coursePath(winner.course)} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-7 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">See It and Try a Lesson<RedirectArrow /></Link>
                  <p className="mt-6 text-lg leading-relaxed">{ranked[1].score > 0 ? 'A close second: ' : 'Try this one next: '}<Link to={coursePath(second.course)} className="font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">{second.title}</Link></p>
                </div>
              </div>}
            </motion.div>
          </AnimatePresence>
          {step > 0 && <button type="button" onClick={finished ? restart : back} className="mt-4 min-h-11 text-lg font-bold underline underline-offset-4">{finished ? 'Play again' : 'Back'}</button>}
        </div>
      </div>
    </section>
  );
}