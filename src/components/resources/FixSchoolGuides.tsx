import { useState } from 'react';
import { Search } from 'lucide-react';
import { FEATURED_GUIDE_COUNT, FIX_SCHOOL_GUIDES_URL, findGuides, fixSchoolGuides, needsHelpNow } from '../../data/fixSchoolGuides';
import { RedirectArrow } from '../ui/redirect-arrow';

/** Free guides from Doorstop Education's fix.school. A student types a problem and sees the guides that fit. */
const FixSchoolGuides = () => {
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 1;
  const found = searching ? findGuides(query) : [];
  const guides = searching ? found : fixSchoolGuides.slice(0, FEATURED_GUIDE_COUNT);

  return (
    <section id="guides" className="scroll-mt-32 bg-white px-4 py-16 md:py-24" aria-labelledby="guides-heading">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <h2 id="guides-heading" className="text-balance font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">What Do You Want to Fix?</h2>
          <p className="mx-auto mt-4 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">
            Free guides for real problems at school, from Doorstop Education’s{' '}
            <a href="https://fix.school" target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--text-charcoal)] underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">fix.school<span className="sr-only"> (opens in a new tab)</span></a>.
          </p>
        </div>

        <form role="search" onSubmit={(event) => event.preventDefault()} className="relative mx-auto mt-10 max-w-2xl">
          <label htmlFor="guide-search" className="sr-only">Tell us what is going on</label>
          <Search className="pointer-events-none absolute left-6 top-1/2 h-6 w-6 -translate-y-1/2 text-[var(--primary-orange)]" aria-hidden="true" />
          <input
            id="guide-search"
            type="search"
            value={query}
            maxLength={200}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try: my friend is ignoring me"
            className="min-h-16 w-full rounded-full border-2 border-orange-200 bg-[var(--bg-cream)] pl-16 pr-6 text-lg text-[var(--text-charcoal)] placeholder:text-[var(--text-light)] focus:border-[var(--primary-orange)] focus:outline-none focus:ring-4 focus:ring-orange-100 md:text-xl"
          />
        </form>

        <div aria-live="polite">
          {searching && needsHelpNow(query) && (
            <p className="mx-auto mt-6 max-w-2xl rounded-2xl border-l-8 border-[var(--primary-orange)] bg-orange-50 p-6 text-lg leading-relaxed text-[var(--text-charcoal)]">
              If you are in danger, contact local emergency services now. You can also talk to someone for free through{' '}
              <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com<span className="sr-only"> (opens in a new tab)</span></a>.
              {' '}You deserve support, and an adult you trust can help too.
            </p>
          )}
          {searching && <p className="mt-8 text-center text-lg font-semibold text-[var(--text-charcoal)]">{found.length ? 'These guides may help.' : 'We did not find a match. Try other words, or see every guide below.'}</p>}
        </div>

        <ul className="mt-8 flex flex-wrap justify-center gap-5">
          {guides.map((guide) => (
            <li key={guide.path} className="w-full sm:w-[calc(50%-.625rem)] lg:w-[calc(33.333%-.834rem)]">
              <a href={`${FIX_SCHOOL_GUIDES_URL}/${guide.path}`} target="_blank" rel="noopener noreferrer" className="group flex h-full flex-col rounded-[2rem] border-2 border-orange-100 bg-[var(--bg-cream)] p-7 transition hover:-translate-y-1 hover:border-[var(--primary-orange)] hover:shadow-lg">
                <h3 className="text-2xl leading-snug text-[var(--text-charcoal)]">{guide.title}</h3>
                <p className="mt-3 flex-1 text-lg leading-relaxed text-[var(--text-light)]">{guide.text}</p>
                <span className="mt-5 inline-flex items-center gap-2 font-sans font-bold text-[var(--text-charcoal)]">Read on fix.school<RedirectArrow /><span className="sr-only"> (opens in a new tab)</span></span>
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-10 text-center">
          <a href={FIX_SCHOOL_GUIDES_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">See Every Guide<RedirectArrow /><span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </div>
    </section>
  );
};

export default FixSchoolGuides;
