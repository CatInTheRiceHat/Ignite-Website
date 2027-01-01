import { RedirectArrow } from '../ui/redirect-arrow';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ChevronDown, Globe, Heart, Megaphone, Menu, X } from 'lucide-react';
import SiteSearch from './SiteSearch';
import { navSections } from '../../config/navigation';
import { DONATION_AMOUNTS, formatDollars } from '../../lib/donations';
import { ENROLL_PATH, LEARNING_HUB_SIGNUP_URL } from '../../lib/links';
import { tierLooks } from '../thermometer/tiers';

/** The numbers in the dark bar under the menu. Change them here. */
const ENROLLMENT = { signedUp: '3,400+', inProcess: '35,000+' };

const focusStyles = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-orange)] focus-visible:ring-offset-2';
const barFocus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary-orange)]';

/** The languages whose own short name is clearer than their code. */
const SHORT_NAMES: Record<string, string> = { zh: '中文', ja: '日本語', ko: '한국어' };

/**
 * The language menu: a globe with the language in use, such as EN, and a white list under it. public/translate/translate.js
 * puts its own plain menu in the hidden div. The list shows the same languages and passes the choice on to it.
 */
const LanguageMenu = ({ onOpen }: { onOpen: () => void }) => {
  const [language, setLanguage] = useState(() => document.documentElement.lang || 'en');
  const [choices, setChoices] = useState<{ code: string; name: string }[] | null>(null);
  const place = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const open = choices !== null;
  const menu = () => place.current?.querySelector('select');

  useEffect(() => {
    const page = document.documentElement;
    const update = () => setLanguage(page.lang || 'en');
    update();
    const observer = new MutationObserver(update);
    observer.observe(page, { attributeFilter: ['lang'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !place.current?.contains(event.target)) setChoices(null);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      toggle.current?.focus();
      setChoices(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const choose = (code: string) => {
    const select = menu();
    if (select && select.value !== code) {
      select.value = code;
      select.dispatchEvent(new Event('change'));
    }
    toggle.current?.focus();
    setChoices(null);
  };

  return (
    <div
      ref={place}
      data-language-menu
      className="relative"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setChoices(null);
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-label="Language"
        aria-expanded={open}
        onClick={() => {
          if (open) return setChoices(null);
          onOpen();
          setChoices([...(menu()?.options ?? [])].map((option) => ({ code: option.value, name: option.text })));
        }}
        className={`flex h-11 items-center gap-1.5 rounded-full pl-3 pr-2.5 text-[var(--text-charcoal)] transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] max-[359px]:gap-1 max-[359px]:px-2 ${focusStyles}`}
      >
        <Globe className="h-6 w-6 flex-none max-[359px]:h-5 max-[359px]:w-5" aria-hidden="true" />
        <span translate="no" className="text-base font-extrabold leading-none">{SHORT_NAMES[language] ?? language.toUpperCase()}</span>
        <ChevronDown className={`h-4 w-4 flex-none transition-transform motion-reduce:transition-none max-[359px]:hidden ${open ? 'rotate-180' : ''}`} strokeWidth={2.5} aria-hidden="true" />
      </button>
      {open && (
        <ul translate="no" className="absolute -right-12 top-[calc(100%+0.75rem)] z-[60] grid max-h-[calc(100dvh-11.5rem)] w-72 grid-cols-2 gap-1 overflow-y-auto overscroll-contain rounded-2xl border border-orange-100 bg-white p-2 font-sans text-lg font-bold shadow-[0_12px_36px_rgba(26,26,46,0.12)] menu:right-0 menu:max-h-[calc(100dvh-7rem)] menu:w-[27rem] menu:grid-cols-3">
          {choices.map(({ code, name }) => (
            <li key={code}>
              <button
                type="button"
                lang={code}
                aria-current={code === language || undefined}
                onClick={() => choose(code)}
                className={`flex min-h-11 w-full items-center rounded-xl px-3 py-2 text-left leading-tight transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] ${focusStyles} focus-visible:ring-inset ${code === language ? 'bg-orange-50 text-[var(--primary-orange)]' : 'text-[var(--text-charcoal)]'}`}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div hidden><div data-ignite-language /></div>
    </div>
  );
};

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 });

  const numbers = `${ENROLLMENT.signedUp} students signed up and ${ENROLLMENT.inProcess} in the process.`;

  // On the enrollment page the buttons go on to the sign-up form, because Enroll Now would lead back to the same page.
  const onEnrollPage = location.pathname.replace(/\/+$/, '') === ENROLL_PATH;
  const enrollLink = onEnrollPage ? LEARNING_HUB_SIGNUP_URL : ENROLL_PATH;

  const closeMenus = () => {
    setIsOpen(false);
    setOpenSection(null);
  };

  useEffect(() => {
    setIsOpen(false);
    setOpenSection(null);
  }, [location.pathname]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 1160px)');
    const handleLayoutChange = () => {
      setIsOpen(false);
      setOpenSection(null);
    };

    desktopQuery.addEventListener('change', handleLayoutChange);
    return () => desktopQuery.removeEventListener('change', handleLayoutChange);
  }, []);

  useEffect(() => {
    if (!isOpen && !openSection) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) {
        setIsOpen(false);
        setOpenSection(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (openSection) {
        document.getElementById(`nav-${openSection}-toggle`)?.focus();
        setOpenSection(null);
      } else {
        mobileToggleRef.current?.focus();
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, openSection]);

  // The Ask Sol button would sit on top of the phone menu's Enroll button, so it steps aside while the menu is open.
  useEffect(() => {
    if (!isOpen) return;
    document.body.dataset.menuOpen = 'true';
    return () => { delete document.body.dataset.menuOpen; };
  }, [isOpen]);

  return (
    <nav
      ref={navRef}
      aria-label="Main navigation"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenus();
      }}
      className="fixed top-0 left-0 right-0 z-50 bg-white/85 backdrop-blur-md shadow-sm"
    >
      <motion.div
        style={{ scaleX }}
        className="absolute top-full left-0 right-0 h-[3px] bg-[var(--primary-orange)] origin-left z-50"
      />
      <div className="max-w-[83rem] mx-auto px-4 h-20 md:h-24 lg:h-[6.5rem] flex items-center justify-between transition-[height] duration-300">
        <Link to="/" onClick={closeMenus} aria-label="Ignite home" className={`flex flex-none items-center gap-2 rounded-lg text-[1.4rem] md:text-[1.65rem] lg:text-[1.85rem] xl:text-[2.1rem] brand-name text-[var(--primary-orange)] group ${focusStyles}`}>
          <img
            src="/mascots/Logo.webp"
            alt=""
            className="w-8 h-8 lg:w-10 lg:h-10 xl:w-11 xl:h-11 object-contain transition-transform group-hover:scale-105"
          />
          Ignite
        </Link>

        {/* Search and language are here twice: once for phones, once for computers. */}
        <div className="ml-auto flex flex-none items-center gap-1 pl-1 min-[360px]:mr-1 min-[360px]:gap-2 menu:hidden"><SiteSearch onOpen={closeMenus} /><LanguageMenu onOpen={closeMenus} /></div>

        <button
          ref={mobileToggleRef}
          className={`menu:hidden flex h-11 w-11 flex-none items-center justify-center rounded-full text-[var(--primary-orange)] transition-colors hover:bg-orange-50 ${focusStyles}`}
          onClick={() => {
            setIsOpen((open) => !open);
            setOpenSection(null);
          }}
          aria-label={isOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isOpen}
          aria-controls="navigation-links"
          type="button"
        >
          {isOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
        </button>

        <div
          id="navigation-links"
          className={`${isOpen ? 'flex' : 'hidden'} absolute left-0 right-0 top-full max-h-[calc(100dvh-var(--header))] flex-col overflow-y-auto border-t border-orange-100 bg-white px-4 py-3 shadow-lg menu:static menu:flex menu:ml-6 menu:max-h-none menu:flex-1 menu:flex-row menu:items-center menu:overflow-visible xl:ml-10 menu:border-0 menu:bg-transparent menu:p-0 menu:shadow-none menu:[html:not([lang=en])_&]:[zoom:0.9] font-sans font-bold text-xl`}
        >
          <ul className="flex flex-col menu:mr-auto menu:flex-row menu:items-center">
            {navSections.map((section) => {
              const isExpanded = openSection === section.id;
              const isActive = section.path === location.pathname || section.links?.some((link) => location.pathname === link.path);

              if (section.path) {
                return (
                  <li key={section.id} className="border-b border-orange-100 last:border-0 menu:border-0">
                    <Link
                      to={section.path}
                      onClick={closeMenus}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-11 w-full items-center rounded-xl px-3 py-2.5 text-xl transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] menu:w-auto menu:whitespace-nowrap menu:px-2 menu:text-lg xl:text-xl min-[1400px]:px-2.5 ${focusStyles} ${isActive ? 'text-[var(--primary-orange)]' : 'text-[var(--text-light)]'}`}
                    >
                      {section.name}
                    </Link>
                  </li>
                );
              }

              return (
                <li
                  key={section.id}
                  className="relative border-b border-orange-100 last:border-0 menu:border-0"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                      setOpenSection((current) => current === section.id ? null : current);
                    }
                  }}
                >
                  <button
                    id={`nav-${section.id}-toggle`}
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`nav-${section.id}-links`}
                    onClick={() => setOpenSection(isExpanded ? null : section.id)}
                    className={`flex min-h-11 w-full items-center justify-between gap-1.5 menu:gap-1 rounded-xl px-3 py-2.5 text-xl transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] menu:w-auto menu:whitespace-nowrap menu:px-2 menu:text-lg xl:text-xl min-[1400px]:px-2.5 ${focusStyles} ${isActive || isExpanded ? 'text-[var(--primary-orange)]' : 'text-[var(--text-light)]'}`}
                  >
                    {section.name}
                    <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                  <ul
                    id={`nav-${section.id}-links`}
                    hidden={!isExpanded}
                    aria-labelledby={`nav-${section.id}-toggle`}
                    className="space-y-1 pb-3 pl-3 menu:absolute menu:left-0 menu:top-[calc(100%+0.75rem)] menu:z-[60] menu:min-w-56 menu:rounded-2xl menu:border menu:border-orange-100 menu:bg-white menu:p-2 menu:shadow-[0_12px_36px_rgba(26,26,46,0.12)]"
                  >
                    {section.links?.map((link) => (
                      <li key={link.path}>
                        <NavLink
                          to={link.path}
                          onClick={closeMenus}
                          className={({ isActive: isLinkActive }) =>
                            `flex items-center rounded-xl px-3 py-2.5 text-lg transition-colors hover:bg-orange-50 hover:text-[var(--primary-orange)] ${focusStyles} ${isLinkActive && !link.path.includes('#') ? 'bg-orange-50 text-[var(--primary-orange)]' : 'text-[var(--text-light)]'}`
                          }
                        >
                          {link.name}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
          <div className="hidden flex-none items-center gap-2.5 menu:flex"><SiteSearch onOpen={closeMenus} /><LanguageMenu onOpen={closeMenus} /></div>
          {/* One width on every page, so the menu links stay in place. */}
          <Link to={enrollLink} onClick={closeMenus} className={`mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] shadow-button-depth px-5 py-2 text-white transition-colors hover:bg-[var(--primary-orange-dark)] font-sans font-bold text-xl menu:ml-3 menu:mt-0 menu:min-w-[10.6rem] menu:px-2 menu:text-lg xl:ml-5 xl:min-w-[11.6rem] xl:text-xl ${focusStyles}`}>
            {onEnrollPage ? 'Create Account' : 'Enroll Now'}
            <RedirectArrow size={16} />
          </Link>
        </div>
      </div>
      {/* The dark bar: joining on the first line, donating on the second, on a slightly lighter shade. Only the line being pointed at turns orange. Their heights are part of --header in index.css. */}
      <div className="bg-[var(--text-charcoal)] text-sm font-bold leading-tight text-white min-[390px]:text-base min-[390px]:leading-tight xl:text-lg xl:leading-tight">
        <Link
          to={enrollLink}
          onClick={closeMenus}
          className={`group flex h-12 items-center justify-center gap-2 px-3 text-center decoration-2 underline-offset-4 transition-colors hover:bg-[var(--primary-orange-dark)] hover:underline md:h-11 lg:gap-3 max-[359px]:[html:not([lang=en])_&]:text-xs ${barFocus}`}
        >
          <Megaphone className="hidden h-4 w-4 flex-none md:block lg:h-5 lg:w-5" aria-hidden="true" />
          <span className="min-w-0 text-balance">
            {numbers} <span className="hidden lg:inline">The Learning Hub is open! </span>Join now!
          </span>
          <RedirectArrow size={16} className="hidden transition-transform group-hover:translate-x-1 md:block lg:h-5 lg:w-5" />
        </Link>
        <div className="flex h-11 items-center justify-center bg-[#2E2E4D] transition-colors hover:bg-[var(--primary-orange-dark)]">
          <Link to="/donate" onClick={closeMenus} className={`flex h-full min-w-0 items-center gap-2 px-2 decoration-2 underline-offset-4 hover:underline lg:gap-3 ${barFocus}`}>
            <Heart className="hidden h-4 w-4 flex-none min-[350px]:block max-md:[html:not([lang=en])_&]:hidden lg:h-5 lg:w-5" aria-hidden="true" />
            <span className="max-md:[html:not([lang=en])_&]:text-sm max-md:[html:not([lang=en])_&]:leading-tight max-[359px]:[html:not([lang=en])_&]:text-xs"><span className="hidden md:inline">Help keep Ignite free. </span>Donate<span className="hidden md:inline">!</span></span>
          </Link>
          {/* Each amount has the color of its tier, as in the donation window it opens. */}
          {DONATION_AMOUNTS.map((amount, index) => (
            <Link key={amount} to={`/donate?amount=${amount}`} onClick={closeMenus} aria-label={`Donate ${formatDollars(amount)}`} className={`group flex h-full flex-none items-center px-0.5 min-[390px]:px-1 md:px-1.5 ${barFocus}`}>
              <span style={{ backgroundColor: tierLooks[index].color }} className="flex h-7 items-center rounded-full px-2 text-[var(--text-charcoal)] decoration-2 underline-offset-2 group-hover:underline md:px-3">{formatDollars(amount)}</span>
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;