import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUp, ChevronDown } from 'lucide-react';
import { FIX_SCHOOL_GUIDES_URL, GUIDE_QUERY_MAX, findGuides, fixSchoolGuides, guideGroups, guideTopics, needsHelpNow, type FixSchoolGuide } from '../../data/fixSchoolGuides';
import { RedirectArrow } from '../ui/redirect-arrow';
import SolFace from '../ui/sol-face';

const byPath = (paths: string[]) => paths.flatMap((path) => fixSchoolGuides.find((guide) => guide.path === path) ?? []);

interface Reply { message: string; guides: FixSchoolGuide[]; urgent: boolean; art?: string }

/** Asks Sol which guides fit. When Sol cannot answer, the page matches words by itself. */
async function ask(message: string, signal: AbortSignal): Promise<Reply> {
  try {
    const response = await fetch('/api/guides', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }), signal: AbortSignal.any([signal, AbortSignal.timeout(14000)]) });
    if (!response.ok) throw new Error('unavailable');
    const reply = await response.json() as { message: string; guides: string[]; urgent: boolean };
    return { message: reply.message, guides: byPath(reply.guides), urgent: reply.urgent || needsHelpNow(message) };
  } catch {
    const guides = findGuides(message);
    if (needsHelpNow(message)) return { message: 'I am sorry this is happening. You deserve help, so please tell an adult you trust.', guides, urgent: true };
    return { message: guides.length ? 'I think these could help. Pick the one that sounds most like you.' : 'I do not have a guide for that yet. Can you say it another way?', guides, urgent: false };
  }
}

/** Free guides from Doorstop Education's fix.school, laid out like the course quiz on the home page. A student taps a picture or tells Sol what is wrong, and the guides that fit come next. */
const FixSchoolGuides = () => {
  const still = useReducedMotion();
  const [openGroup, setOpenGroup] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const request = useRef<AbortController | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => () => request.current?.abort(), []);

  /** Every tap drops a question Sol is still working on, so a late answer never replaces a newer one. */
  const next = (answer: Reply | null) => { request.current?.abort(); moved.current = true; setAsking(false); setReply(answer); };
  const search = async (event: FormEvent) => {
    event.preventDefault();
    const message = query.trim();
    if (!message) return;
    next(null);
    const current = new AbortController();
    request.current = current;
    setAsking(true);
    const answer = await ask(message, current.signal);
    if (current.signal.aborted) return;
    setReply(answer);
    setAsking(false);
  };
  /** Each new step starts at its title, as in the quiz. The page only moves when the title is off the screen. */
  const arrive = useCallback((title: HTMLHeadingElement | null) => {
    if (!title || !moved.current) return;
    title.focus({ preventScroll: true });
    const hidden = title.getBoundingClientRect().bottom > window.innerHeight - 120 || card.current!.getBoundingClientRect().top < 0;
    if (hidden) card.current!.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [still]);

  const mood = !reply ? 'thinking' : reply.urgent ? 'worried' : reply.guides.length ? 'idea' : 'confused';
  const form = (
    <form role="search" onSubmit={search} className="mx-auto w-full max-w-2xl">
      <div className="relative">
        <label htmlFor="guide-search" className="sr-only">Tell Sol what is going on</label>
        <input
          id="guide-search"
          type="text"
          value={query}
          maxLength={GUIDE_QUERY_MAX}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Something else? Tell Sol"
          className="min-h-16 w-full rounded-2xl border-2 border-[#FFE6CC] bg-white pl-5 pr-20 text-lg text-[var(--text-charcoal)] placeholder:text-[var(--text-light)] focus:border-[var(--primary-orange)] focus:outline-none focus:ring-4 focus:ring-orange-100 md:text-xl"
        />
        <button type="submit" disabled={!query.trim()} aria-label="Find a guide" className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-xl bg-[var(--primary-orange)] text-white transition-colors hover:bg-[var(--primary-orange-dark)] disabled:opacity-40">
          <ArrowUp className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <p className={`mt-3 text-base font-semibold text-[var(--text-charcoal)] ${reply ? 'px-2' : 'text-center'}`}>Sol is an AI. Leave out names and private details.</p>
    </form>
  );

  return (
    <section id="guides" className="scroll-mt-[calc(var(--header)-1rem)]" aria-labelledby="guides-heading">
      <div className="bg-[var(--bg-cream)] px-4 pb-10 pt-14 text-center md:pb-12 md:pt-20">
          <h2 id="guides-heading" className="text-balance font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">What Do You Want to Fix?</h2>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 md:flex-row md:gap-5">
            <img src="/partnerships/Doorstop.svg" alt="Doorstop Education logo" width={256} height={256} loading="lazy" className="h-24 w-24 shrink-0 -translate-x-2 md:translate-x-0" />
            <p className="text-balance text-xl leading-relaxed text-[var(--text-charcoal)] md:text-left">
              Get a free guide from Doorstop Education’s{' '}
              <a href="https://fix.school" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">fix.school<span className="sr-only"> (opens in a new tab)</span></a>. <br className="hidden md:inline" />Sol can find one for you, or you can look around yourself.
            </p>
          </div>
      </div>

      <div className="relative isolate overflow-x-clip px-4 py-12 md:py-16">
        <img src="/backgrounds/Learn%20Young.webp" alt="" width={1920} height={1072} loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_100%]" />
        <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <div className="inline-flex flex-col gap-1 rounded-[2rem] border-2 border-[#FFE6CC] bg-white p-1.5 sm:flex-row sm:rounded-full" role="group" aria-label="How to find a guide">
            {[{ name: 'Let Sol Find One', own: false }, { name: 'Find Your Own', own: true }].map(({ name, own }) => (
              <button key={name} type="button" aria-pressed={browsing === own} onClick={() => { moved.current = false; setBrowsing(own); }} className={`min-h-12 rounded-full px-7 py-2 font-sans text-lg font-bold transition-colors ${browsing === own ? 'bg-[var(--primary-orange)] text-white' : 'text-[var(--text-charcoal)] hover:bg-orange-50'}`}>{name}</button>
            ))}
          </div>
        </div>

        {browsing ? (
          <ul className="mt-10 gap-6 md:columns-2 lg:columns-3">
            {guideGroups.map((group) => (
              <li key={group.name} className="mb-3 break-inside-avoid rounded-2xl border-2 border-[#FFE6CC] bg-white px-6 py-3 md:mb-6 md:p-7">
                {/* On phones each subject opens with a tap, so the list stays short. */}
                <h3 className="text-xl leading-snug text-[var(--primary-orange)] md:text-2xl">
                  <span className="hidden md:inline">{group.name}</span>
                  <button type="button" aria-expanded={openGroup === group.name} onClick={() => setOpenGroup(openGroup === group.name ? '' : group.name)} className="flex min-h-11 w-full items-center justify-between text-left md:hidden">
                    {group.name}<ChevronDown className={`h-6 w-6 transition-transform ${openGroup === group.name ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </h3>
                <ul className={`mt-1 divide-y divide-orange-100 md:mt-3 md:block ${openGroup === group.name ? '' : 'hidden'}`}>
                  {byPath(group.paths).map((guide) => (
                    <li key={guide.path}><a href={`${FIX_SCHOOL_GUIDES_URL}/${guide.path}`} target="_blank" rel="noopener noreferrer" className="group flex min-h-12 items-center justify-between gap-3 py-2.5 text-lg font-semibold leading-snug text-[var(--text-charcoal)] hover:text-[var(--primary-orange)]">{guide.title}<RedirectArrow /><span className="sr-only"> (opens fix.school in a new tab)</span></a></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <div ref={card} className="mt-10 scroll-mt-[calc(var(--header)+1rem)]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={asking || reply ? 'answer' : 'start'} initial={{ opacity: 0, x: still ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -40 }} transition={{ duration: 0.2 }} className="flex flex-col justify-center md:min-h-[31rem]">
                {!asking && !reply ? <>
                  <h3 ref={arrive} tabIndex={-1} className="text-center text-2xl leading-snug outline-none sm:text-3xl">What Is Bugging You?</h3>
                  <ul className="mb-8 mt-5 flex flex-wrap justify-center gap-x-3 gap-y-5 sm:gap-x-6">
                    {guideTopics.map(({ label, art, message, paths }) => (
                      <li key={label} className="w-[calc(50%-.375rem)] sm:w-[calc(33.333%-1rem)] lg:w-[calc(20%-1.2rem)]">
                        <button type="button" onClick={() => next({ message, guides: byPath(paths), urgent: false, art })} className="flex w-full flex-col items-center gap-2 text-balance rounded-2xl text-lg font-bold leading-snug text-[var(--text-charcoal)] transition-colors hover:text-[var(--primary-orange)] md:text-xl md:leading-snug"><img src={art} alt="" width={1080} height={806} loading="lazy" className="h-auto w-full" />{label}</button>
                      </li>
                    ))}
                  </ul>
                  {form}
                </> : <div className="mx-auto grid w-full max-w-5xl items-center gap-4 md:grid-cols-[5fr_6fr] md:gap-10">
                  {reply?.art ? <img src={reply.art} alt="" width={1080} height={806} className="mx-auto h-44 w-auto sm:h-56 md:h-auto md:w-full" /> : <SolFace mood={mood} className="mx-auto h-36 w-36 md:h-72 md:w-72" />}
                  <div>
                    <h3 key={asking ? 'asking' : 'reply'} ref={arrive} tabIndex={-1} className="text-balance text-2xl leading-snug outline-none">
                      {reply?.message ?? <><span className="sr-only">Sol is thinking</span><span className="flex justify-center gap-2 py-3 md:justify-start" aria-hidden="true">{[0, 1, 2].map((dot) => <motion.span key={dot} className="h-3 w-3 rounded-full bg-[var(--primary-orange)]" animate={still ? undefined : { y: [0, -8, 0] }} transition={{ duration: 0.7, repeat: Infinity, delay: dot * 0.12 }} />)}</span></>}
                    </h3>
                    {reply?.urgent && (
                      <p className="mt-4 rounded-2xl bg-[#FFE6CC] p-4 text-lg leading-relaxed text-[var(--text-charcoal)]">
                        If you are in danger, contact local emergency services now. You can also talk to someone for free through{' '}
                        <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com<span className="sr-only"> (opens in a new tab)</span></a>.
                      </p>
                    )}
                    {reply && reply.guides.length > 0 && (
                      <ul className="mt-4 grid gap-2">
                        {reply.guides.map((guide) => (
                          <li key={guide.path}><a href={`${FIX_SCHOOL_GUIDES_URL}/${guide.path}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-4 rounded-2xl border-2 border-[#FFE6CC] bg-white px-5 py-3 text-lg leading-snug text-[var(--text-charcoal)] transition-colors hover:border-[var(--primary-orange)] hover:bg-[#FFE6CC]">
                            <span><span className="block text-xl font-bold">{guide.title}</span><span className="mt-1 block">{guide.text}</span></span><RedirectArrow /><span className="sr-only"> (opens fix.school in a new tab)</span>
                          </a></li>
                        ))}
                      </ul>
                    )}
                    {reply && !reply.guides.length && !reply.urgent && <div className="mt-5">{form}</div>}
                    <button type="button" onClick={() => next(null)} className="mt-4 min-h-11 text-lg font-bold underline underline-offset-4">Back</button>
                  </div>
                </div>}
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        <div className="mt-12 text-center">
          <a href={FIX_SCHOOL_GUIDES_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Open fix.school<RedirectArrow /><span className="sr-only"> (opens in a new tab)</span></a>
        </div>
        </div>
      </div>
    </section>
  );
};

export default FixSchoolGuides;
