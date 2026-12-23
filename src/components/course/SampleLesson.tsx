import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { CourseSample } from '../../data/samples';
import { ENROLL_PATH } from '../../lib/links';
import { RedirectArrow } from '../ui/redirect-arrow';
import { Link } from 'react-router-dom';
import SolFace from '../ui/sol-face';
import { Highlight, SolPanel } from '../sol/SolChat';
import { chipStyles, useSolChat } from '../sol/useSolChat';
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
  const [hint, setHint] = useState(0);
  const [showSol, setShowSol] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const chat = useSolChat('Hi! I’m Sol, an AI helper for your Ignite courses. Tap the highlighted words and I’ll explain them, or ask me for a hint.');
  const question = sample.practice[0];
  const finish = (index: number) => setDone((all) => (all.includes(index) ? all : [...all, index]));
  const go = (index: number) => {
    if (step === 0) finish(0);
    if (index === 3) { finish(3); chat.setMood('awe'); }
    setStep(index);
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const ask: typeof chat.ask = (...args) => { setShowSol(true); chat.ask(...args); };
  const stuck = () => {
    ask(['I’m stuck', 'Give me a bigger hint', 'Show me a similar example'][hint], question.hints[hint], (['thinking', 'idea', 'wink'] as const)[hint]);
    setHint(Math.min(2, hint + 1));
  };
  const solControls = step === 2
    ? <button type="button" className={chipStyles} disabled={chat.thinking} onClick={stuck}>{['I’m Stuck', 'Give Me a Bigger Hint', 'Show Me a Similar Example'][hint]}</button>
    : null;
  const extra = (
    <div className="flex flex-wrap gap-2">
      {solControls}
      {step === 2 && <button type="button" className={chipStyles} disabled={chat.thinking} onClick={() => ask('Just tell me the answer', 'I won’t give you the answer, because then it wouldn’t be yours. I’ll happily help you find it. Want a hint?', 'wink')}>Just Tell Me the Answer</button>}
      {step < 2 && <button type="button" className={chipStyles} disabled={chat.thinking} onClick={() => ask('Give me an example', sample.key.example, 'wink')}>Give Me an Example</button>}
      {step < 2 && <button type="button" className={chipStyles} disabled={chat.thinking} onClick={() => ask('Quiz me', question.question, 'determined')}>Quiz Me</button>}
      {step === 3 && <button type="button" className={chipStyles} disabled={chat.thinking} onClick={() => ask('How did I do?', 'You finished a whole lesson! Try using it once today. That is how it sticks.', 'love')}>How Did I Do?</button>}
    </div>
  );

  return (
    <div ref={top} className="scroll-mt-40 overflow-clip rounded-[2rem] border-2 border-orange-100 bg-white shadow-sm">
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
              <h3 className="mb-4 text-2xl sm:text-3xl">{steps[step].name}</h3>
              {step === 0 && (
                <div className="text-lg leading-relaxed">
                  <p>{sample.before}</p>
                  <Highlight item={sample.key} ask={ask} busy={chat.thinking} />
                  {sample.after.map((paragraph) => <p key={paragraph} className="mt-4">{paragraph}</p>)}
                </div>
              )}
              {step === 1 && <Game game={sample.game} onDone={() => finish(1)} onMood={chat.setMood} />}
              {step === 2 && (
                <div>
                  <p className="text-xl font-bold leading-relaxed">{question.question}</p>
                  <div className="mt-5 grid gap-3">
                    {question.options.map((option, index) => (
                      <button key={option} type="button" aria-pressed={chosen === index} onClick={() => { setChosen(index); chat.setMood(index === question.answer ? 'excited' : 'confused'); if (index === question.answer) finish(2); }} className={`flex min-h-12 items-center gap-3 rounded-2xl border-2 px-5 py-3 text-left text-lg font-bold leading-snug transition-colors ${chosen === index ? 'border-[var(--primary-orange)] bg-orange-100' : 'border-orange-200 bg-white hover:bg-orange-50'}`}>
                        {chosen === index && (index === question.answer ? <Check aria-hidden="true" className="h-6 w-6 flex-none text-[var(--primary-orange-dark)]" /> : <X aria-hidden="true" className="h-6 w-6 flex-none text-[var(--text-light)]" />)}{option}
                      </button>
                    ))}
                  </div>
                  <p role="status" className="mt-4 min-h-14 text-lg leading-relaxed">{chosen !== null && (chosen === question.answer ? `Yes! ${question.why}` : 'Not yet. Ask Sol for a hint and try again.')}</p>
                  <button type="button" onClick={stuck} disabled={chat.thinking} className={`${chipStyles} lg:hidden`}>I’m stuck, ask Sol</button>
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
          <SolPanel chat={chat} className="h-[32rem] lg:sticky lg:top-40">{extra}</SolPanel>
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
