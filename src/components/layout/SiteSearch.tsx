import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { needsHelpNow } from '../../data/fixSchoolGuides';
import { SEARCH_MAX, searchSite } from '../../lib/siteSearch';

const focusStyles = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-orange)]';

/**
 * The website's search. On a wide screen the bar is always in the top menu and its results drop down under it.
 * On a smaller screen a magnifying glass opens the bar under the menu.
 */
const SiteSearch = ({ onOpen }: { onOpen: () => void }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const barId = useId();
  const results = useMemo(() => searchSite(query), [query]);
  const searched = query.trim().length > 1;
  const urgent = needsHelpNow(query);

  const close = () => setOpen(false);
  const show = () => {
    onOpen();
    // The bar has to be on the page before it can take the cursor, and a phone only opens its keyboard during the tap itself.
    flushSync(() => setOpen(true));
    input.current?.focus();
  };
  const choose = () => {
    setQuery('');
    close();
  };

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  // The Ask Sol button would sit on top of the results.
  useEffect(() => {
    if (!open || !searched) return;
    document.body.dataset.menuOpen = 'true';
    return () => { delete document.body.dataset.menuOpen; };
  }, [open, searched]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      // Chrome empties a search box on Escape, which would count as typing and open the results again.
      event.preventDefault();
      close();
      // On a wide screen the magnifying glass is not there, and the cursor stays in the bar.
      toggle.current?.focus();
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const stops = [input.current, ...(root.current?.querySelectorAll<HTMLElement>('[data-search-result]') ?? [])];
    const next = stops[stops.indexOf(document.activeElement as HTMLInputElement) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    <div
      ref={root}
      data-site-search
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-label={open ? 'Close search' : 'Open search'}
        aria-expanded={open}
        aria-controls={barId}
        onClick={() => (open ? close() : show())}
        className={`flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-light)] transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] bar:hidden ${focusStyles}`}
      >
        {open ? <X className="h-6 w-6 menu:h-5 menu:w-5" aria-hidden="true" /> : <Search className="h-6 w-6 menu:h-5 menu:w-5" aria-hidden="true" />}
      </button>

      <div id={barId} className={`${open ? 'block' : 'hidden'} absolute inset-x-0 top-full max-h-[calc(100dvh-var(--header))] overflow-y-auto border-t border-orange-100 bg-white px-4 py-3 text-left font-sans shadow-lg bar:static bar:block bar:max-h-none bar:overflow-visible bar:border-0 bar:bg-transparent bar:p-0 bar:shadow-none`}>
        <div className="relative mx-auto max-w-2xl">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              root.current?.querySelector<HTMLElement>('[data-search-result]')?.click();
            }}
          >
            <Search className="pointer-events-none absolute left-3.5 top-3 h-5 w-5 text-[var(--text-light)]" aria-hidden="true" />
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
              }}
              onFocus={() => {
                if (open) return;
                onOpen();
                setOpen(true);
              }}
              maxLength={SEARCH_MAX}
              placeholder="Search"
              aria-label="Search the website"
              autoComplete="off"
              enterKeyHint="search"
              className="h-11 w-full rounded-full border-2 border-orange-100 bg-white pl-11 pr-3 text-lg font-semibold bar:text-xl text-[var(--text-charcoal)] placeholder:text-[var(--text-light)] focus:border-[var(--primary-orange)] focus:outline-none [&::-webkit-search-cancel-button]:grayscale"
            />
          </form>

          <div className={`${open && searched ? 'block' : 'hidden'} pt-2 bar:absolute bar:right-0 bar:top-[calc(100%+0.75rem)] bar:z-[60] bar:max-h-[calc(100dvh-var(--header))] bar:w-[30rem] bar:overflow-y-auto bar:rounded-2xl bar:border bar:border-orange-100 bar:bg-white bar:p-2 bar:shadow-[0_12px_36px_rgba(26,26,46,0.12)]`}>
            {urgent && (
              <p className="mb-2 rounded-xl bg-[#FFE6CC] p-4 text-lg font-normal leading-relaxed text-[var(--text-charcoal)]">
                If you are in danger, contact local emergency services now. You can also talk to someone for free through{' '}
                <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com<span className="sr-only"> (opens in a new tab)</span></a>.
              </p>
            )}
            <ul>
              {results.map(({ title, path, kind, text }) => {
                const outside = path.startsWith('http');
                const inside = <>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-bold leading-snug">{title}</span>
                    <span className="flex-none text-sm font-semibold text-[var(--text-light)]">{kind}</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-base font-normal leading-snug text-[var(--text-light)]">{text}</span>
                </>;
                const styles = `block rounded-xl px-3 py-2.5 text-[var(--text-charcoal)] transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] ${focusStyles} focus-visible:ring-inset`;
                return (
                  <li key={path}>
                    {outside
                      ? <a data-search-result href={path} target="_blank" rel="noopener noreferrer" onClick={choose} className={styles}>{inside}<span className="sr-only"> (opens in a new tab)</span></a>
                      : <Link data-search-result to={path} onClick={choose} className={styles}>{inside}</Link>}
                  </li>
                );
              })}
            </ul>
            {!results.length && !urgent && <p className="px-3 py-2.5 text-lg font-normal text-[var(--text-light)]">Nothing found. Try another word.</p>}
          </div>
          <p role="status" className="sr-only">{open && searched ? `${results.length} results` : ''}</p>
        </div>
      </div>
    </div>
  );
};

export default SiteSearch;
