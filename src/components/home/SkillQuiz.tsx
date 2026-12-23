import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { coursePath } from '../../data/courseDetails';
import { developmentCourses } from '../../data/program';
import type { Mood } from '../../data/samples';
import { picksFor, quizCourses, quizQuestions, type QuizPick } from '../../data/skillQuiz';
import { RedirectArrow } from '../ui/redirect-arrow';
import SolFace from '../ui/sol-face';

type Who = 'me' | 'child';
type Age = 'younger' | 'older';
const answerStyles = 'min-h-14 w-full rounded-2xl border-2 border-orange-200 bg-white px-5 py-3 text-left text-lg font-bold leading-snug text-[var(--text-charcoal)] transition hover:-translate-y-0.5 hover:border-[var(--primary-orange)] hover:bg-orange-50 active:scale-[0.98]';

function Burst() {
  return <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-20">{Array.from({ length: 26 }, (_, i) => {
    const angle = (i / 26) * Math.PI * 2;
    const far = 130 + (i % 4) * 55;
    return <motion.i key={i} className="absolute block h-3 w-3 rounded-full" style={{ background: ['#F07B2A', '#FFE6CC', '#1A1A2E'][i % 3] }} initial={{ x: 0, y: 0, scale: 1.4, opacity: 1 }} animate={{ x: Math.cos(angle) * far, y: Math.sin(angle) * far + 60, scale: 0, opacity: 0 }} transition={{ duration: 1.1 + (i % 3) * 0.2, ease: 'easeOut' }} />;
  })}</span>;
}

/** Five quick taps, then one course to start with. */
export default function SkillQuiz() {
  const [who, setWho] = useState<Who | null>(null);
  const [age, setAge] = useState<Age | null>(null);
  const [picks, setPicks] = useState<QuizPick[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const still = useReducedMotion();
  const step = !who ? 0 : !age ? 1 : 2 + picks.length;
  const finished = picks.length === quizQuestions.length;
  const question = quizQuestions[picks.length];
  const mood: Mood = finished ? 'love' : step === 0 ? 'excited' : step === 1 ? 'thinking' : question.mood;
  // Later answers count a little more, so there is always one clear winner.
  const ranked = age ? picksFor(age).map((pick) => ({ pick, score: picks.reduce((sum, item, i) => sum + (item === pick ? 10 + i : 0), 0) })).sort((a, b) => b.score - a.score) : [];
  const next = (change: () => void) => { change(); requestAnimationFrame(() => heading.current?.focus({ preventScroll: true })); };
  const restart = () => next(() => { setWho(null); setAge(null); setPicks([]); });
  const back = () => next(() => { if (picks.length) setPicks(picks.slice(0, -1)); else if (age) setAge(null); else setWho(null); });
  const title = step === 0 ? 'Who is this for?' : step === 1 ? (who === 'me' ? 'What grade are you in?' : 'What grade is your child in?') : finished ? '' : question[who!];
  const options: { label: string; art?: string; choose: () => void }[] = step === 0
    ? [{ label: 'Me', art: '/mascots/Grades.webp', choose: () => setWho('me') }, { label: 'My child', art: '/mascots/Mentors.webp', choose: () => setWho('child') }]
    : step === 1
      ? [{ label: 'Grade 8 or below', art: '/mascots/Curious.webp', choose: () => setAge('younger') }, { label: who === 'me' ? 'Grade 9 or above, or finished with school' : 'Grade 9 or above', art: '/mascots/Graduation.webp', choose: () => setAge('older') }]
      : finished ? [] : picksFor(age!).map((pick) => ({ label: question.answers[pick][who!], choose: () => setPicks([...picks, pick]) }));
  const [winner, second] = finished ? ranked.map(({ pick }) => ({ ...quizCourses[pick], course: developmentCourses.find((course) => course.title === quizCourses[pick].title)! })) : [];

  return (
    <section id="skill-quiz" className="scroll-mt-32 px-4 py-14 md:py-20" aria-labelledby="skill-quiz-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="skill-quiz-heading" className="text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">What should you learn first?</h2>
        <p className="mx-auto mb-10 mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Five quick taps and Sol will find your course. There are no wrong answers.</p>
        <div className="relative grid items-center gap-2 rounded-[2.5rem] border-2 border-orange-100 bg-white p-5 shadow-sm sm:p-8 md:grid-cols-[17rem_1fr] md:gap-10 md:p-10">
          <div className="relative mx-auto">
            <motion.div animate={still ? undefined : { y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}><SolFace mood={mood} className="h-32 w-32 md:h-64 md:w-64" /></motion.div>
            {finished && !still && <Burst />}
          </div>
          <div className="min-w-0">
            <div role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={5} aria-valuenow={step} className="mb-6 flex gap-2">
              {[0, 1, 2, 3, 4].map((dot) => <span key={dot} className="h-2.5 flex-1 overflow-hidden rounded-full bg-orange-100"><motion.span className="block h-full rounded-full bg-[var(--primary-orange)]" initial={false} animate={{ width: step > dot ? '100%' : '0%' }} transition={{ duration: 0.35 }} /></span>)}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, x: still ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -40 }} transition={{ duration: 0.2 }} className="md:min-h-[24rem]">
                {!finished ? (
                  <>
                    <h3 ref={heading} tabIndex={-1} className="text-2xl leading-snug outline-none sm:text-3xl">{title}</h3>
                    <div className={`mt-5 grid gap-3 ${step < 2 ? 'grid-cols-2 sm:gap-5' : ''}`}>
                      {options.map((option, i) => <motion.button key={option.label} type="button" initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} onClick={() => next(option.choose)} className={`${answerStyles} ${option.art ? 'flex flex-col items-center gap-3 !p-5 !text-center' : ''}`}>{option.art && <img src={option.art} alt="" className="h-24 w-24 object-contain sm:h-40 sm:w-40" />}{option.label}</motion.button>)}
                    </div>
                  </>
                ) : (
                  <div className="overflow-hidden rounded-3xl bg-[var(--bg-cream)]">
                    <img src={winner.course.headerImage} alt="" width={2752} height={1536} className="aspect-[43/20] h-auto w-full object-cover" />
                    <div className="p-5 sm:p-7">
                      <p className="text-lg font-bold text-[var(--text-light)]">{who === 'me' ? 'Start here' : 'A great place to start'}</p>
                      <h3 ref={heading} tabIndex={-1} className="mt-1 text-2xl leading-snug outline-none sm:text-3xl">{winner.title}</h3>
                      <p className="mt-3 text-xl leading-relaxed">{winner[who!]}</p>
                      <Link to={coursePath(winner.course)} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-7 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">See It and Try a Lesson<RedirectArrow /></Link>
                      <p className="mt-6 text-lg leading-relaxed">{ranked[1].score > 0 ? 'A close second: ' : 'Try this one next: '}<Link to={coursePath(second.course)} className="font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">{second.title}</Link></p>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
            {step > 0 && <div className="mt-4 flex gap-6">{!finished && <button type="button" onClick={back} className="min-h-11 text-lg font-bold underline underline-offset-4">Back</button>}{finished && <button type="button" onClick={restart} className="min-h-11 text-lg font-bold underline underline-offset-4">Play again</button>}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
