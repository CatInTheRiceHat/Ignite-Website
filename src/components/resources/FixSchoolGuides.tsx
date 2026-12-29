import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { FIX_SCHOOL_GUIDES_URL, fixSchoolGuides, guideGroups, guideTopics } from '../../data/fixSchoolGuides';
import { RedirectArrow } from '../ui/redirect-arrow';

const byPath = (paths: string[]) => paths.flatMap((path) => fixSchoolGuides.find((guide) => guide.path === path) ?? []);

/** Words that stand right on the hallway picture. The shadow is the one the page's other pictures use, because the floor and the windows are almost white. */
const onPicture = 'text-white [text-shadow:0_2px_8px_rgb(0_0_0/0.6)]';

/** Free guides from Doorstop Education's fix.school, laid out like the course quiz on the home page. A student taps the picture of a problem, and the guides that fit come next. */
const FixSchoolGuides = () => {
  const still = useReducedMotion();
  const [openGroup, setOpenGroup] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [topic, setTopic] = useState<(typeof guideTopics)[number] | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const next = (choice: typeof topic) => { moved.current = true; setTopic(choice); };
  /** Each new step starts at its title, as in the quiz. The page only moves when the title is off the screen. */
  const arrive = useCallback((title: HTMLHeadingElement | null) => {
    if (!title || !moved.current) return;
    title.focus({ preventScroll: true });
    const hidden = title.getBoundingClientRect().bottom > window.innerHeight - 120 || card.current!.getBoundingClientRect().top < 0;
    if (hidden) card.current!.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [still]);

  return (
    <section id="guides" className="relative isolate scroll-mt-[calc(var(--header)-1rem)] overflow-clip px-4 py-14 md:py-20" aria-labelledby="guides-heading">
      {/* From md up the picture is as tall as the longest step, so it does not zoom when a step is shorter. */}
      <img src="/backgrounds/Learn%20Young.webp" alt="" width={1920} height={1072} loading="lazy" className="absolute inset-x-0 top-0 -z-10 h-full w-full object-cover object-[50%_100%] md:min-h-[68rem]" />
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <h2 id="guides-heading" className={`text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35] ${onPicture}`}>What Do You Want to Fix?</h2>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 md:flex-row md:gap-5">
            <img src="/partnerships/Doorstop.svg" alt="Doorstop Education logo" width={256} height={256} loading="lazy" className="h-24 w-24 shrink-0 -translate-x-2 md:translate-x-0" />
            <p className={`text-balance text-xl font-semibold leading-relaxed md:text-left ${onPicture}`}>
              Get a free guide from Doorstop Education’s{' '}
              <a href="https://fix.school" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">fix.school<span className="sr-only"> (opens in a new tab)</span></a>. <br className="hidden md:inline" />Sol can find one for you, or you can look around yourself.
            </p>
          </div>
          <div className="mt-8 inline-flex flex-col gap-1 rounded-[2rem] border-2 border-[#FFE6CC] bg-white p-1.5 sm:flex-row sm:rounded-full" role="group" aria-label="How to find a guide">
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
              <motion.div key={topic ? 'answer' : 'start'} initial={{ opacity: 0, x: still ? 0 : 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -40 }} transition={{ duration: 0.2 }}>
                {!topic ? <>
                  <h3 ref={arrive} tabIndex={-1} className={`text-center text-2xl leading-snug outline-none sm:text-3xl ${onPicture}`}>What Is Bugging You?</h3>
                  <ul className="mt-5 flex flex-wrap justify-center gap-x-3 gap-y-5 sm:gap-x-6">
                    {guideTopics.map((choice) => (
                      <li key={choice.label} className="w-[calc(50%-.375rem)] sm:w-[calc(33.333%-1rem)] lg:w-[calc(20%-1.2rem)]">
                        <button type="button" onClick={() => next(choice)} className="group flex w-full flex-col items-center gap-2 rounded-2xl"><img src={choice.art} alt="" width={1080} height={806} loading="lazy" className="h-auto w-full" /><span className={`text-balance text-lg font-bold leading-snug decoration-2 underline-offset-4 group-hover:underline md:text-xl md:leading-snug ${onPicture}`}>{choice.label}</span></button>
                      </li>
                    ))}
                  </ul>
                </> : <div className="mx-auto grid w-full max-w-5xl items-center gap-4 md:grid-cols-[5fr_6fr] md:gap-10">
                  <img src={topic.art} alt="" width={1080} height={806} className="mx-auto h-44 w-auto sm:h-56 md:h-auto md:w-full" />
                  <div>
                    <h3 ref={arrive} tabIndex={-1} className={`text-balance text-2xl leading-snug outline-none ${onPicture}`}>{topic.message}</h3>
                    <ul className="mt-4 grid gap-2">
                      {byPath(topic.paths).map((guide) => (
                        <li key={guide.path}><a href={`${FIX_SCHOOL_GUIDES_URL}/${guide.path}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-4 rounded-2xl border-2 border-[#FFE6CC] bg-white px-5 py-3 text-lg leading-snug text-[var(--text-charcoal)] transition-colors hover:border-[var(--primary-orange)] hover:bg-[#FFE6CC]">
                          <span><span className="block text-xl font-bold">{guide.title}</span><span className="mt-1 block">{guide.text}</span></span><RedirectArrow /><span className="sr-only"> (opens fix.school in a new tab)</span>
                        </a></li>
                      ))}
                    </ul>
                    <button type="button" onClick={() => next(null)} className={`mt-4 min-h-11 text-lg font-bold underline underline-offset-4 ${onPicture}`}>Back</button>
                  </div>
                </div>}
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        <div className="mt-10 text-center">
          <a href={FIX_SCHOOL_GUIDES_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Open fix.school<RedirectArrow /><span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </div>
    </section>
  );
};

export default FixSchoolGuides;
