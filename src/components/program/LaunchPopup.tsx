import { Fragment, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock, LockOpen, X } from 'lucide-react';
import { COURSE_LAUNCH, COURSE_LAUNCH_DAY, COURSE_LAUNCH_NEWS_ENDS, LAUNCH_POPUP_ENABLED } from '../../config/launch';
import { timeUntil } from '../../lib/countdown';
import { LEARNING_HUB_SIGNUP_URL, STUDENT_PREENROLLMENT_URL } from '../../lib/links';
import { RedirectArrow } from '../ui/redirect-arrow';

const launch = COURSE_LAUNCH.getTime();
const SEEN_KEY = 'ignite:launch-popup-seen';
// Also kept here, so the popup stays closed on this page load when the browser blocks session storage.
let closedOnThisLoad = false;
const wasClosed = () => {
  if (closedOnThisLoad) return true;
  try { return sessionStorage.getItem(SEEN_KEY) === 'true'; } catch { return false; }
};
const rememberClosed = () => {
  closedOnThisLoad = true;
  try { sessionStorage.setItem(SEEN_KEY, 'true'); } catch { /* Still closed for this page load. */ }
};

const numberStyles = 'font-display text-3xl font-bold leading-[1.15] tabular-nums text-[var(--primary-orange)] min-[380px]:text-4xl sm:text-5xl';
const buttonStyles = 'mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';

/**
 * The launch announcement, modelled on the Learning Hub's login page. It opens over the home page
 * once per visit and closes with its button, the Escape key, or a click outside it.
 */
export default function LaunchPopup() {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const current = LAUNCH_POPUP_ENABLED && now < COURSE_LAUNCH_NEWS_ENDS.getTime();

  useEffect(() => {
    const element = dialog.current;
    if (!element || wasClosed()) return;
    // The intro and the page loader mark the body while they cover the page: wait for them.
    const show = () => {
      if (document.body.dataset.introLoading || document.body.dataset.pageLoading) return;
      observer.disconnect();
      if (!element.open) element.showModal();
      // Start reading at the title instead of on the first button.
      title.current?.focus();
      setOpen(true);
    };
    const observer = new MutationObserver(show);
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-intro-loading', 'data-page-loading'] });
    // After this render's effects, so a loader that is about to cover the page has said so.
    const frame = requestAnimationFrame(show);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const page = document.documentElement;
    const previousOverflow = page.style.overflow;
    page.style.overflow = 'hidden';
    let timer = 0;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      // At launch the countdown gives way to the open courses, even on a page left open.
      if (time < launch) timer = window.setTimeout(tick, 1000 - time % 1000);
    };
    tick();
    return () => {
      window.clearTimeout(timer);
      page.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!current) return null;
  const units = timeUntil(launch, now);
  const Badge = units ? Lock : LockOpen;
  const close = () => dialog.current?.close();

  return <motion.dialog
    ref={dialog}
    aria-labelledby="launch-popup-title"
    aria-describedby="launch-popup-text"
    initial={false}
    animate={open ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: 0.97 }}
    transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.21, 0.47, 0.32, 0.98] }}
    onClose={() => { setOpen(false); rememberClosed(); }}
    // The dialog has no padding, so only a click on the backdrop lands on the dialog itself.
    onClick={event => { if (event.target === event.currentTarget) close(); }}
    // As wide as the window's height allows with the whole popup in view.
    style={{ width: 'min(100vw - 2rem, 52rem, max(18rem, (100dvh - 26rem) * 2.357))' }}
    className="m-auto max-h-[calc(100dvh-2rem)] max-w-none overflow-x-hidden overflow-y-auto rounded-3xl bg-white p-0 text-center text-[var(--text-charcoal)] shadow-2xl backdrop:bg-[rgb(26_26_46/0.65)]"
  >
    {/* The whole artwork at its own 3168 × 1344 shape, never cropped. */}
    <img
      src="/backgrounds/Launch.webp?v=2b5b35a2"
      alt="Sol bursting through confetti at a snowy holiday market while other flame mascots celebrate under fireworks."
      width={3168}
      height={1344}
      className="block h-auto w-full"
    />
    <div className="px-4 pb-7 sm:px-10 sm:pb-9">
      <span aria-hidden="true" className="relative mx-auto -mt-8 mb-3 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[var(--primary-orange)] text-white">
        <Badge className="h-7 w-7" strokeWidth={2.2} />
      </span>
      <h2 ref={title} id="launch-popup-title" tabIndex={-1} className="font-display text-2xl font-bold text-[var(--text-charcoal)] outline-none sm:text-3xl md:text-4xl">
        {units ? `Launching ${COURSE_LAUNCH_DAY}` : 'Courses are open!'}
      </h2>
      {units && (
        // The label carries the time for screen readers; the numbers are its visual form.
        <div role="timer" aria-label={`${units.map(unit => `${unit.count} ${unit.label}`).join(', ')} until launch`} className="mt-3 flex items-start justify-center gap-1 sm:gap-3">
          {units.map((unit, index) => (
            <Fragment key={unit.name}>
              {index > 0 && <span aria-hidden="true" className={numberStyles}>:</span>}
              <span aria-hidden="true" className="min-w-12 text-xs text-[var(--text-charcoal)] min-[380px]:min-w-[3.75rem] min-[380px]:text-sm sm:min-w-24 sm:text-base">
                <strong className={`block ${numberStyles}`}>{unit.value}</strong>
                {unit.label}
              </span>
            </Fragment>
          ))}
        </div>
      )}
      <p id="launch-popup-text" className="mx-auto mt-4 max-w-md text-balance text-base leading-relaxed text-[var(--text-light)] sm:text-lg">
        Our first six courses {units ? 'open' : 'are live'} on the{' '}
        <a href={LEARNING_HUB_SIGNUP_URL} target="_blank" rel="noopener noreferrer" className="rounded font-bold text-[var(--primary-orange)] underline underline-offset-4">Learning Hub</a>, free for every student.
      </p>
      {units
        ? <a href={STUDENT_PREENROLLMENT_URL} target="_blank" rel="noopener noreferrer" onClick={close} className={buttonStyles}>Enroll Now<RedirectArrow /></a>
        : <a href={LEARNING_HUB_SIGNUP_URL} target="_blank" rel="noopener noreferrer" onClick={close} className={buttonStyles}>Go to the Learning Hub<RedirectArrow /></a>}
    </div>
    <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[var(--text-charcoal)] shadow-md transition-colors hover:bg-white">
      <X className="h-5 w-5" aria-hidden="true" />
    </button>
  </motion.dialog>;
}
