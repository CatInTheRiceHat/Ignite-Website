import { useEffect, useState, type ComponentType } from 'react';
import { art } from './thermometer/tiers';

type LoadPage = () => Promise<{ default: ComponentType }>;

/** What the first screen of Sponsors and Donate is made of. The other tiers may still be on their way. */
const FIRST_PICTURES = ['Thermo Background.jpg', 'Thermometer.png', 'Ember.png'];
/** A slow connection gets the page without all of its pictures after this long. */
const LONGEST_WAIT = 8000;

/** Pages already shown in this visit. Coming back to one skips the loading screen. */
const shown = new Map<LoadPage, ComponentType>();
let asked: Promise<unknown> | undefined;
const loadPictures = () => asked ??= Promise.allSettled(FIRST_PICTURES.map((name) => {
  const picture = new Image();
  picture.src = art(name);
  return picture.decode();
}));

/** The loading screen itself: Sol on beige. Second Life shows it too. */
export function SceneLoading() {
  return <div data-page-loading role="status" className="scene-loader fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[var(--bg-cream)]">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet="/mascots/Logo.webp" />
      <img src="/backgrounds/Loading.webp" alt="" width={144} height={144} />
    </picture>
    <p className="text-center font-rammetto text-3xl text-[var(--primary-orange)] md:text-4xl">Loading...</p>
  </div>;
}

/** The loading screen, until the page and its first pictures are ready. */
export default function SceneLoader({ load }: { load: LoadPage }) {
  const [Page, setPage] = useState<ComponentType | undefined>(() => shown.get(load));

  useEffect(() => {
    if (shown.has(load)) return;
    let active = true;
    let timer = 0;
    const waited = new Promise((done) => { timer = window.setTimeout(done, LONGEST_WAIT); });
    Promise.all([load(), Promise.race([loadPictures(), waited])]).then(([page]) => {
      shown.set(load, page.default);
      if (active) setPage(() => page.default);
    }).catch((error: unknown) => { if (active) setPage(() => { throw error; }); });
    return () => { active = false; window.clearTimeout(timer); };
  }, [load]);

  return Page ? <Page /> : <SceneLoading />;
}
