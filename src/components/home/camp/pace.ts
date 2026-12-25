// Building a 3D scene is a lot of work. Here it is cut into small steps between two pictures of the page, and done early, so nobody feels it while they scroll.

/** How long building may hold up the page at a time, in milliseconds. */
const MOMENT = 6;
let began = -Infinity;
let queue = Promise.resolve();
let touched = -Infinity;
/** True while someone scrolls, or did a moment ago. */
export const moving = () => performance.now() - touched < 250;
const waiting: (() => void)[] = [];
let line: MessageChannel | null = null;
/** Ends this piece of work and goes on in the next one. Whatever the page has to do goes first. */
const soon = (go: () => void) => {
  // Opened by the first scene. Open from the start, it would keep the script that reads the pages for Sol running forever.
  if (!line) { line = new MessageChannel(); line.port1.onmessage = () => waiting.shift()?.(); }
  waiting.push(go);
  line.port2.postMessage(0);
};
/** While someone scrolls, every picture of the page gets one step of work. Otherwise the steps follow each other right away. */
const nextTurn = () => (queue = queue.then(() => new Promise<void>((go) => {
  const next = () => { began = performance.now(); go(); };
  if (moving() && !document.hidden) requestAnimationFrame(() => soon(next)); else soon(next);
})));
/** Goes between two steps of slow work. It gives the page a turn when the work has taken long enough. */
export const breathe = () => (performance.now() - began < MOMENT ? Promise.resolve() : nextTurn());

/** Like `map`, but the page gets its turn between the items. */
export async function inSteps<Item, Made>(items: readonly Item[], make: (item: Item, index: number) => Made) {
  const made: Made[] = [];
  for (const [i, item] of items.entries()) { made.push(make(item, i)); await breathe(); }
  return made;
}

// ---- When to build ----

let listening = false;
let underway = 0;
/** True while a scene that `whenNear` started is being built. */
export const building = () => underway > 0;
const touch = () => { touched = performance.now(); };

/**
 * Runs `start` once: when `element` is about to come into view, or earlier, while nobody is scrolling. By the time someone gets there
 * it is ready. Phones only build what is near, to save data. A scene waits for an intro or a window on top of the page, and for the first
 * scene of its page, unless it is that one (`leads`).
 */
export function whenNear(element: Element, margin: string, start: () => Promise<unknown>, leads = false) {
  if (!listening) {
    listening = true;
    for (const name of ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(name, touch, { passive: true, capture: true });
  }
  const asked = performance.now();
  const stop = () => { watch.disconnect(); clearInterval(timer); };
  const begin = () => {
    stop();
    underway++;
    void start().finally(() => { underway--; });
  };
  const watch = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) begin(); }, { rootMargin: margin });
  const timer = window.setInterval(() => {
    const now = performance.now();
    const saving = window.innerWidth < 768 || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || underway || document.hidden || document.readyState !== 'complete' || element.closest('[inert]') || document.querySelector('[aria-modal="true"]')) return;
    if (now - Math.max(touched, asked) > 900 && now - began > 1500 && (leads || began > 0)) begin();
  }, 300);
  watch.observe(element);
  return stop;
}