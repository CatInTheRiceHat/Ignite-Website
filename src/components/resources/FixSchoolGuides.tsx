import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUp, ChevronDown } from 'lucide-react';
import { FIX_SCHOOL_GUIDES_URL, GUIDE_QUERY_MAX, featuredGuides, findGuides, fixSchoolGuides, guideGroups, needsHelpNow, type FixSchoolGuide } from '../../data/fixSchoolGuides';
import { RedirectArrow } from '../ui/redirect-arrow';
import SolFace from '../ui/sol-face';

const byPath = (paths: string[]) => paths.flatMap((path) => fixSchoolGuides.find((guide) => guide.path === path) ?? []);

const chips = ['I got the wrong grade', 'My friend is ignoring me', 'I need an internship', 'Too many tests this week', 'My teacher says I used AI'];

/** Paper colors and tilts for the notes. */
const notes = [
  { paper: 'bg-[#FFE9A8]', tilt: '-rotate-2' },
  { paper: 'bg-[#CFE6F5]', tilt: 'rotate-1' },
  { paper: 'bg-[#FFD3C2]', tilt: '-rotate-1' },
];

interface Reply { message: string; guides: FixSchoolGuide[]; urgent: boolean }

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

/** Free guides from Doorstop Education's fix.school. A student tells Sol what is wrong, and Sol picks the guides that fit. */
const FixSchoolGuides = () => {
  const still = useReducedMotion();
  const [openGroup, setOpenGroup] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const search = async (text: string) => {
    const message = text.trim();
    if (!message) return;
    request.current?.abort();
    const current = new AbortController();
    request.current = current;
    setAsking(true);
    const answer = await ask(message, current.signal);
    if (current.signal.aborted) return;
    setReply(answer);
    setAsking(false);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void search(query); };

  const guides = reply ? reply.guides : byPath(featuredGuides);
  const mood = asking ? 'thinking' : !reply ? 'normal' : reply.urgent ? 'worried' : reply.guides.length ? 'idea' : 'confused';

  return (
    <section id="guides" className="relative isolate scroll-mt-[calc(var(--header)-1rem)] overflow-hidden px-4 py-16 md:py-24" aria-labelledby="guides-heading">
      <img src="/backgrounds/Learn%20Young.webp" alt="" width={1920} height={1072} loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_100%]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#FFF8F0] via-[#FFF8F0]/55 to-transparent" />
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <h2 id="guides-heading" className="text-balance font-rammetto text-4xl/[1.3] text-[var(--primary-orange)] md:text-6xl/[1.3]">What Do You Want to Fix?</h2>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-xl font-semibold leading-relaxed text-[var(--text-charcoal)]">
            Get a free guide from Doorstop Education’s{' '}
            <a href="https://fix.school" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">fix.school<span className="sr-only"> (opens in a new tab)</span></a>. Sol can find one for you, or you can look around yourself.
          </p>
          <div className="mt-8 inline-flex flex-col gap-1 rounded-[2rem] bg-white p-2 shadow-lg sm:flex-row sm:rounded-full" role="group" aria-label="How to find a guide">
            {[{ name: 'Let Sol Find One', own: false }, { name: 'Find Your Own', own: true }].map(({ name, own }) => (
              <button key={name} type="button" aria-pressed={browsing === own} onClick={() => setBrowsing(own)} className={`min-h-12 rounded-full px-7 py-2 font-sans text-lg font-bold transition-colors ${browsing === own ? 'bg-[var(--primary-orange)] text-white' : 'text-[var(--text-charcoal)] hover:bg-orange-50'}`}>{name}</button>
            ))}
          </div>
        </div>

        {browsing ? (
          <ul className="mt-10 gap-6 md:columns-2 lg:columns-3">
            {guideGroups.map((group) => (
              <li key={group.name} className="mb-3 break-inside-avoid rounded-[1.75rem] bg-white px-6 py-3 shadow-lg md:mb-6 md:rounded-[2rem] md:p-7 md:shadow-xl">
                {/* On phones each subject opens with a tap, so the list stays short. */}
                <h3 className="text-xl leading-snug text-[var(--primary-orange-dark)] md:text-2xl">
                  <span className="hidden md:inline">{group.name}</span>
                  <button type="button" aria-expanded={openGroup === group.name} onClick={() => setOpenGroup(openGroup === group.name ? '' : group.name)} className="flex min-h-11 w-full items-center justify-between text-left md:hidden">
                    {group.name}<ChevronDown className={`h-6 w-6 transition-transform ${openGroup === group.name ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </h3>
                <ul className={`mt-1 divide-y divide-orange-100 md:mt-3 md:block ${openGroup === group.name ? '' : 'hidden'}`}>
                  {byPath(group.paths).map((guide) => (
                    <li key={guide.path}><a href={`${FIX_SCHOOL_GUIDES_URL}/${guide.path}`} target="_blank" rel="noopener noreferrer" className="group flex min-h-12 items-center justify-between gap-3 py-2.5 text-lg font-semibold leading-snug text-[var(--text-charcoal)] hover:text-[var(--primary-orange-dark)]">{guide.title}<RedirectArrow /><span className="sr-only"> (opens fix.school in a new tab)</span></a></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (<>
        <div className="mx-auto mt-10 flex max-w-4xl flex-col items-center gap-2 md:flex-row md:gap-6">
          <SolFace mood={mood} className="h-36 w-36 md:h-56 md:w-56" />
          <div className="w-full min-w-0 flex-1">
            <div className="relative rounded-[2rem] bg-white p-5 shadow-xl sm:p-7">
              <span className="absolute -top-2 left-1/2 h-5 w-5 -translate-x-1/2 rotate-45 bg-white md:-left-2 md:top-1/2 md:-translate-y-1/2 md:translate-x-0" aria-hidden="true" />
              <div className="flex min-h-14 items-center" aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p key={asking ? 'asking' : reply?.message ?? 'start'} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="text-xl font-semibold leading-relaxed text-[var(--text-charcoal)]">
                    {asking ? (
                      <><span className="sr-only">Sol is thinking</span><span className="flex gap-2" aria-hidden="true">{[0, 1, 2].map((dot) => <motion.span key={dot} className="h-3 w-3 rounded-full bg-[var(--primary-orange)]" animate={still ? undefined : { y: [0, -8, 0] }} transition={{ duration: 0.7, repeat: Infinity, delay: dot * 0.12 }} />)}</span></>
                    ) : reply?.message ?? 'What is bugging you? Say it however you like.'}
                  </motion.p>
                </AnimatePresence>
              </div>
              {!asking && reply?.urgent && (
                <p className="mt-3 rounded-2xl bg-orange-50 p-4 text-lg leading-relaxed text-[var(--text-charcoal)]">
                  If you are in danger, contact local emergency services now. You can also talk to someone for free through{' '}
                  <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com<span className="sr-only"> (opens in a new tab)</span></a>.
                </p>
              )}
              <form role="search" onSubmit={submit} className="relative mt-4">
                <label htmlFor="guide-search" className="sr-only">Tell Sol what is going on</label>
                <input
                  id="guide-search"
                  type="text"
                  value={query}
                  maxLength={GUIDE_QUERY_MAX}
                  autoComplete="off"
                  enterKeyHint="search"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Type anything"
                  className="min-h-16 w-full rounded-full border-2 border-orange-200 bg-[var(--bg-cream)] pl-6 pr-20 text-lg text-[var(--text-charcoal)] placeholder:text-[var(--text-light)] focus:border-[var(--primary-orange)] focus:outline-none focus:ring-4 focus:ring-orange-100 md:text-xl"
                />
                <button type="submit" disabled={asking || !query.trim()} aria-label="Find a guide" className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--primary-orange)] text-white transition hover:bg-[var(--primary-orange-dark)] disabled:opacity-40">
                  <ArrowUp className="h-6 w-6" aria-hidden="true" />
                </button>
              </form>
              <p className="mt-3 px-2 text-base text-[var(--text-light)]">Sol is an AI. Leave out names and private details.</p>
            </div>
          </div>
        </div>

        <ul className="mx-auto mt-7 flex max-w-4xl flex-wrap justify-center gap-3" aria-label="Examples">
          {chips.map((chip, i) => (
            <li key={chip} className={i > 2 ? 'hidden sm:block' : undefined}><button type="button" disabled={asking} onClick={() => { setQuery(chip); void search(chip); }} className="min-h-11 rounded-full border-2 border-white bg-white/80 px-5 py-2 font-sans text-lg font-bold text-[var(--text-charcoal)] shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--primary-orange)] hover:bg-white">{chip}</button></li>
          ))}
        </ul>

        {guides.length > 0 && (
          <ul className={`mt-14 flex flex-wrap justify-center gap-8 transition-opacity duration-200 ${asking ? 'opacity-40' : ''}`}>
            {guides.map((guide, i) => (
              <motion.li key={guide.path} initial={still ? false : { opacity: 0, y: 30, rotate: i % 2 ? 6 : -6 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 13, delay: i * 0.1 }} className="w-full max-w-sm md:w-[calc(33.333%-1.334rem)]">
                <a href={`${FIX_SCHOOL_GUIDES_URL}/${guide.path}`} target="_blank" rel="noopener noreferrer" className={`group relative flex h-full min-h-60 flex-col rounded-md p-8 pt-10 md:p-6 md:pt-10 lg:p-8 lg:pt-10 text-[var(--text-charcoal)] shadow-[0_14px_28px_-10px_rgb(26_26_46/0.45)] transition-transform duration-300 hover:-translate-y-2 hover:rotate-0 ${notes[i].paper} ${notes[i].tilt}`}>
                  <span className="absolute left-1/2 top-3 h-5 w-5 -translate-x-1/2 rounded-full bg-[var(--primary-orange)] shadow-[inset_-2px_-3px_4px_rgb(0_0_0/0.25),0_3px_4px_rgb(0_0_0/0.3)]" aria-hidden="true" />
                  <h3 className="text-balance text-2xl leading-snug lg:text-3xl lg:leading-snug">{guide.title}</h3>
                  <p className="mt-3 flex-1 text-lg leading-relaxed">{guide.text}</p>
                  <span className="mt-5 inline-flex items-center gap-2 font-sans text-lg font-bold">Read the guide<RedirectArrow /><span className="sr-only"> (opens fix.school in a new tab)</span></span>
                </a>
              </motion.li>
            ))}
          </ul>
        )}
        </>)}

        <div className="mt-14 text-center">
          <a href={FIX_SCHOOL_GUIDES_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Open fix.school<RedirectArrow /><span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </div>
    </section>
  );
};

export default FixSchoolGuides;
