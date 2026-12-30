import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SUGGESTION_LIMITS } from '../../lib/suggestion';

const field = 'mt-2 block w-full rounded-2xl border-2 border-[#BFA58E] bg-[var(--bg-cream)] px-5 py-3 text-lg leading-relaxed outline-none placeholder:text-[#626271] focus:border-[var(--primary-orange)] focus:shadow-[0_0_0_2px_rgba(240,123,42,.25)]';

/** Two questions and no personal details, because many visitors are children. Each idea goes to a private list that only the team can open. */
const SuggestCourse = () => {
  const [idea, setIdea] = useState('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'writing' | 'sending' | 'sent' | 'failed' | 'busy'>('writing');
  const thanks = useRef<HTMLHeadingElement>(null);
  const ideaBox = useRef<HTMLInputElement>(null);
  const again = useRef(false);

  useEffect(() => {
    if (state === 'sent') thanks.current?.focus();
    if (state === 'writing' && again.current) { again.current = false; ideaBox.current?.focus(); }
  }, [state]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (state === 'sending') return;
    if (!idea.trim()) { setIdea(''); ideaBox.current?.focus(); return; }
    setState('sending');
    try {
      const response = await fetch('/api/suggest', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea, details }), signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) { setState(response.status === 429 ? 'busy' : 'failed'); return; }
      setIdea(''); setDetails(''); setState('sent');
    } catch { setState('failed'); }
  };

  return (
    <section id="suggest" className="scroll-mt-[calc(var(--header)-1rem)] bg-white px-4 py-20 md:py-24" aria-labelledby="suggest-heading">
      <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[18rem_1fr] md:gap-12 lg:gap-16">
        <img src="/sol/idea.webp" alt="" width={1000} height={1000} loading="lazy" className="mx-auto h-auto w-44 md:w-full" />
        <div>
          <h2 id="suggest-heading" className="text-balance text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-left md:text-5xl/[1.35]">Suggest a Course</h2>
          {state === 'sent' ? (
            <div className="mt-6 text-center md:text-left">
              <h3 ref={thanks} tabIndex={-1} className="text-2xl outline-none">Thank you! Your idea is on its way to our team.</h3>
              <button type="button" onClick={() => { again.current = true; setState('writing'); }} className="mt-4 min-h-11 text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">Suggest Another</button>
            </div>
          ) : (
            <form onSubmit={(event) => void send(event)} className="mt-4">
              <p className="text-center text-xl leading-relaxed md:text-left">Is there something you wish school taught? Tell us and we may build it.</p>
              <label htmlFor="suggest-idea" className="mt-6 block text-lg font-bold">What should we teach?</label>
              <input ref={ideaBox} id="suggest-idea" type="text" required dir="auto" autoComplete="off" maxLength={SUGGESTION_LIMITS.idea} value={idea} onChange={(event) => setIdea(event.target.value)} placeholder="A new course, or a topic to add to one" className={field} />
              <label htmlFor="suggest-details" className="mt-5 block text-lg font-bold">What would you want to learn in it? <span className="font-normal">(optional)</span></label>
              <textarea id="suggest-details" rows={3} dir="auto" maxLength={SUGGESTION_LIMITS.details} value={details} onChange={(event) => setDetails(event.target.value)} aria-describedby="suggest-privacy" className={`${field} resize-y`} />
              <p id="suggest-privacy" className="mt-3 text-base leading-relaxed text-[var(--text-light)]">Please leave out your name, school and contact details. We don’t need them.</p>
              <div className="mt-5 text-center md:text-left">
                <button type="submit" disabled={state === 'sending'} className="inline-flex min-h-14 items-center justify-center rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)] disabled:opacity-60">{state === 'sending' ? 'Sending…' : 'Send My Idea'}</button>
              </div>
              <p role="alert" className="mt-4 text-lg font-bold leading-relaxed empty:hidden">
                {state === 'failed' && <>That didn’t send. Please try again, or email your idea to <a href="mailto:contact@ignitefindyourfire.org" className="underline underline-offset-4">contact@ignitefindyourfire.org</a>.</>}
                {state === 'busy' && 'We are getting a lot of ideas right now. Please wait a minute and try again.'}
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default SuggestCourse;
