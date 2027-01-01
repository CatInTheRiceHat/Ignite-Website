import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { isSearch, loadSearchLanguage, mayBeInDanger, SEARCH_MAX, searchSite, type SearchLanguage } from '../../lib/siteSearch';

const focusStyles = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-orange)]';

/**
 * The search bar under the top menu, with its results. It is on the page only while it is open.
 * The page around it stays as it is and can still be scrolled and pressed, which closes the search.
 */
const SearchLayer = ({ onClose }: { onClose: () => void }) => {
  const [query, setQuery] = useState('');
  const layer = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [language, setLanguage] = useState<SearchLanguage | null>(null);
  const results = useMemo(() => searchSite(query, 8, language), [query, language]);
  const searched = isSearch(query);
  const urgent = mayBeInDanger(query, language);

  // Until the other languages are here, or if they do not come, the search reads English.
  useEffect(() => {
    let open = true;
    loadSearchLanguage(document.documentElement.lang || 'en').then((loaded) => { if (open) setLanguage(loaded); }, () => undefined);
    return () => { open = false; };
  }, []);

  // Before the browser draws: a phone only opens its keyboard during the tap itself.
  useLayoutEffect(() => input.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    // The results end above a phone's keyboard.
    const seen = window.visualViewport;
    const fit = () => {
      if (!room.current || !seen) return;
      room.current.style.height = `${Math.max(140, seen.offsetTop + seen.height - room.current.getBoundingClientRect().top)}px`;
    };
    fit();
    seen?.addEventListener('resize', fit);
    seen?.addEventListener('scroll', fit);
    return () => {
      seen?.removeEventListener('resize', fit);
      seen?.removeEventListener('scroll', fit);
    };
  }, []);

  // The Ask Sol button would sit on top of the results.
  useEffect(() => {
    if (!searched) return;
    document.body.dataset.menuOpen = 'true';
    return () => { delete document.body.dataset.menuOpen; };
  }, [searched]);

  // Anything pressed outside the bar and its results closes the search. The magnifying glass does that itself.
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('[data-search-layer], [data-site-search]')) onClose();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [onClose]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const stops = [input.current, ...(layer.current?.querySelectorAll<HTMLElement>('[data-search-result]') ?? [])];
    const next = stops[stops.indexOf(document.activeElement as HTMLInputElement) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    <div
      ref={layer}
      data-search-layer
      onKeyDown={handleKeyDown}
      className="pointer-events-none absolute inset-x-0 top-full text-left font-sans"
    >
      <div ref={room} className="flex h-[calc(100dvh-var(--header))] flex-col px-4 pt-4 md:pt-6">
        <form
          role="search"
          className="pointer-events-auto relative mx-auto w-full max-w-2xl flex-none animate-fade-in motion-reduce:animate-none"
          onSubmit={(event) => {
            event.preventDefault();
            layer.current?.querySelector<HTMLElement>('[data-search-result]')?.click();
          }}
        >
          <Search className="pointer-events-none absolute left-5 top-4 h-6 w-6 text-[var(--text-light)]" aria-hidden="true" />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={SEARCH_MAX}
            placeholder="Search"
            aria-label="Search the website"
            autoComplete="off"
            enterKeyHint="search"
            className="h-14 w-full rounded-full border-2 border-[var(--text-charcoal)] bg-white pl-14 pr-5 text-xl font-semibold text-[var(--text-charcoal)] placeholder:text-[var(--text-light)] focus:outline-none [&::-webkit-search-cancel-button]:grayscale"
          />
        </form>

        <div className="mx-auto min-h-0 w-full max-w-2xl flex-1 pb-4 pt-3">
          {searched && (
            <div data-search-panel className="pointer-events-auto animate-fade-in motion-reduce:animate-none max-h-full overflow-y-auto overscroll-contain rounded-2xl border border-orange-100 bg-white p-2 shadow-[0_12px_36px_rgba(26,26,46,0.12)]">
              {urgent && (
                <p className="mb-2 rounded-xl bg-[#FFE6CC] p-4 text-lg font-normal leading-relaxed text-[var(--text-charcoal)]">
                  If you are in danger, contact local emergency services now. You can also talk to someone for free through{' '}
                  <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">findahelpline.com<span className="sr-only"> (opens in a new tab)</span></a>.
                </p>
              )}
              <ul>
                {results.map(({ title, path, kind, text }) => {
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
                      {path.startsWith('http')
                        ? <a data-search-result href={path} target="_blank" rel="noopener noreferrer" onClick={onClose} className={styles}>{inside}<span className="sr-only"> (opens in a new tab)</span></a>
                        : <Link data-search-result to={path} onClick={onClose} className={styles}>{inside}</Link>}
                    </li>
                  );
                })}
              </ul>
              {!results.length && !urgent && <p className="px-3 py-2.5 text-lg font-normal text-[var(--text-light)]">Nothing found. Try another word.</p>}
            </div>
          )}
          <p role="status" className="sr-only">{searched ? `${results.length} results` : ''}</p>
        </div>
      </div>
    </div>
  );
};

/** The website's search: a round button with a magnifying glass in the top menu that opens the search bar under it. */
const SiteSearch = ({ onOpen }: { onOpen: () => void }) => {
  // The menu the bar hangs under, while the search is open.
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const open = menu !== null;
  const close = useCallback(() => setMenu(null), []);

  useEffect(close, [close, pathname]);

  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      toggle.current?.focus();
      close();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [close, open]);

  return (
    <div
      data-site-search
      onBlur={(event) => {
        // The bar counts as part of this in React, but not on the page.
        const next = event.relatedTarget;
        if (next instanceof Element && !next.closest('[data-site-search], [data-search-layer]')) close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-label={open ? 'Close search' : 'Open search'}
        aria-expanded={open}
        onClick={() => {
          if (open) return close();
          onOpen();
          flushSync(() => setMenu(toggle.current!.closest('nav')));
        }}
        className={`flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE6CC] text-[var(--text-charcoal)] transition-colors hover:bg-[var(--primary-orange)] hover:text-white ${focusStyles}`}
      >
        {open ? <X className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" /> : <Search className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />}
      </button>
      {menu && createPortal(<SearchLayer onClose={close} />, menu)}
    </div>
  );
};

export default SiteSearch;
