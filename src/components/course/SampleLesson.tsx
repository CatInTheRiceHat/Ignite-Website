import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { CourseSample, Mood } from '../../data/samples';
import { ENROLL_PATH } from '../../lib/links';
import { RedirectArrow } from '../ui/redirect-arrow';
import { Link } from 'react-router-dom';
import SolFace from '../ui/sol-face';
import { SolLesson, SolPanel } from '../sol/SolChat';
import { useSolChat } from '../sol/useSolChat';
import Game from './games';

const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-7 py-3 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';

/** A five-minute lesson that looks like the Learning Hub: numbered steps, a clear label on each one, and Sol beside it. */
export default function SampleLesson({ sample, course }: { sample: CourseSample; course: string }) {
  const steps = [
    { tag: 'Learn', name: sample.title },
    { tag: 'Play', name: sample.game.title },
    { tag: 'Practice', name: 'Try one yourself' },
    { tag: 'Finish', name: 'What you learned' },
  ];
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [mood, setMood] = useState<Mood>('normal');
  const [showSol, setShowSol] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const chat = useSolChat(course);
  const question = sample.practice[0];
  const finish = (index: number) => setDone((all) => (all.includes(index) ? all : [...all, index]));
  const go = (index: number) => {
    if (step === 0) finish(0);
    if (index === 3) finish(3);
    setMood('normal');
    setStep(index);
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  return (
    <div ref={top} className="scroll-mt-[calc(var(--header)+1rem)] overflow-clip rounded-[2rem] border-2 border-orange-100 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-[var(--text-charcoal)] px-5 py-3 text-white">
        <img src="/mascots/Logo.webp" alt="" className="h-8 w-8 object-contain" />
        <p className="min-w-0 flex-1 font-display text-base font-bold leading-snug sm:text-lg">{course}</p>
        <p className="w-full text-base font-bold sm:w-auto text-white/90">Sample lesson, 5 minutes</p>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0">
          <ol className="grid grid-cols-2 gap-2 border-b-2 border-orange-100 bg-gradient-to-r from-[#FFF0E4] to-[var(--bg-cream)] p-3 sm:grid-cols-4">
            {steps.map((item, index) => (
              <li key={item.tag}>
                <button type="button" aria-current={step === index ? 'step' : undefined} onClick={() => go(index)} className={`flex min-h-12 w-full items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-left text-lg font-bold transition-colors ${step === index ? 'border-[var(--primary-orange)] bg-white' : 'border-transparent hover:bg-white/70'}`}>
                  <span aria-hidden="true" className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-base ${done.includes(index) ? 'bg-[var(--primary-orange)] text-white' : 'bg-[#FBE3D2] text-[var(--text-charcoal)]'}`}>{done.includes(index) ? <Check className="h-4 w-4" strokeWidth={3} /> : index + 1}</span>
                  {item.tag}<span className="sr-only">{done.includes(index) ? ' (done)' : ''}</span>
                </button>
              </li>
            ))}
          </ol>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }} className="p-5 sm:p-8">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="text-2xl sm:text-3xl">{steps[step].name}</h3>
                {(step === 1 || step === 2) && <SolFace mood={mood} className="h-20 w-20 flex-none sm:h-24 sm:w-24" />}
              </div>
              {step === 0 && (
                <div className="text-lg leading-relaxed">
                  <SolLesson item={sample.key} chat={chat} onAsk={() => setShowSol(true)} after={sample.after.map((paragraph) => <p key={paragraph} className="mt-4">{paragraph}</p>)}><p>{sample.before}</p></SolLesson>
                </div>
              )}
              {step === 1 && <Game game={sample.game} onDone={() => finish(1)} onMood={setMood} />}
              {step === 2 && (
                <div>
                  <p className="text-xl font-bold leading-relaxed">{question.question}</p>
                  <div className="mt-5 grid gap-3">
                    {question.options.map((option, index) => (
                      <button key={option} type="button" aria-pressed={chosen === index} onClick={() => { setChosen(index); setMood(index === question.answer ? 'excited' : 'confused'); if (index === question.answer) finish(2); }} className={`flex min-h-12 items-center gap-3 rounded-2xl border-2 px-5 py-3 text-left text-lg font-bold leading-snug transition-colors ${chosen === index ? 'border-[var(--primary-orange)] bg-orange-100' : 'border-orange-200 bg-white hover:bg-orange-50'}`}>
                        {chosen === index && (index === question.answer ? <Check aria-hidden="true" className="h-6 w-6 flex-none text-[var(--primary-orange-dark)]" /> : <X aria-hidden="true" className="h-6 w-6 flex-none text-[var(--text-light)]" />)}{option}
                      </button>
                    ))}
                  </div>
                  <p role="status" className="mt-4 min-h-14 text-lg leading-relaxed">{chosen !== null && (chosen === question.answer ? `Yes! ${question.why}` : 'Not yet. Ask Sol for a hint and try again.')}</p>
                  <button type="button" onClick={() => { setShowSol(true); void chat.ask('stuck', { hintLevel: 1, sample: question.hints[0] }); }} disabled={chat.busy} className="min-h-11 rounded-full border border-[#E0B890] bg-[var(--bg-cream)] px-4 py-1.5 text-base font-bold disabled:opacity-50 lg:hidden">I’m stuck, ask Sol</button>
                </div>
              )}
              {step === 3 && (
                <div className="text-center">
                  <SolFace mood="awe" className="h-44 w-44" />
                  <p className="mx-auto mt-3 max-w-lg font-display text-2xl font-bold leading-snug">{sample.takeaway}</p>
                  <p className="mx-auto mt-4 max-w-lg text-lg leading-relaxed text-[var(--text-light)]">That was five minutes. The full course is six weeks of lessons, games and projects, and it is free.</p>
                  <Link to={ENROLL_PATH} className={`${primary} mt-6`}>Enroll Free<RedirectArrow /></Link>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-orange-100 bg-[var(--bg-cream)] px-5 py-4 sm:px-8">
            {step > 0 ? <button type="button" onClick={() => go(step - 1)} className="min-h-12 rounded-full px-4 text-lg font-bold underline underline-offset-4">Back</button> : <span />}
            {step < 3 && <button type="button" onClick={() => go(step + 1)} className={primary}>Next: {steps[step + 1].tag}</button>}
          </div>
        </div>
        <div className={`border-orange-100 bg-[#FFF0E4] p-4 max-lg:border-t-2 lg:border-l-2 ${showSol ? '' : 'max-lg:hidden'}`}>
          <SolPanel chat={chat} question={question} className="h-[40rem] lg:sticky lg:top-32" />
        </div>
        {!showSol && (
          <div className="border-t-2 border-orange-100 bg-[#FFF0E4] p-4 text-center lg:hidden">
            <button type="button" onClick={() => setShowSol(true)} className="inline-flex min-h-14 items-center gap-2 rounded-full bg-[var(--bg-cream)] py-1 pl-2 pr-6 text-xl font-bold shadow-[0_8px_30px_rgba(26,26,46,.13)]"><SolFace className="h-12 w-12" />Ask Sol</button>
          </div>
        )}
      </div>
    </div>
  );
}
