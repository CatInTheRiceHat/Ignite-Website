import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';
import type { Season, Walk } from './seasonScene';

const seasons: { id: Season; name: string; sky: string; picture: string }[] = [
  { id: 'fall', name: 'Fall', sky: '#3d86a5', picture: '/backgrounds/Fall.webp' },
  { id: 'winter', name: 'Winter', sky: '#4f72b4', picture: '/backgrounds/Winter.webp' },
  { id: 'spring', name: 'Spring', sky: '#3e93cb', picture: '/backgrounds/Spring.webp' },
  { id: 'summer', name: 'Summer', sky: '#2389c8', picture: '/backgrounds/Summer.webp' },
];
/** The season it is right now, starting with December. */
const thisSeason = () => seasons[(Math.floor(((new Date().getMonth() + 1) % 12) / 3) + 1) % 4].id;

/**
 * Sol walks around in the four seasons, drawn in 3D (seasonScene.ts). It starts with the season it is now. When Sol is
 * done there, the next season comes by itself, until someone picks one. The season paintings stand in for people who
 * turned motion off and for browsers that cannot draw it.
 */
export default function SolSeasons({ mood, line, onPoke }: { mood: Mood; line: string; onPoke: () => void }) {
  const still = useReducedMotion();
  const [season, setSeason] = useState<Season>(thisSeason);
  const [scene, setScene] = useState<'loading' | '3d' | 'painted'>('loading');
  const [changing, setChanging] = useState(false);
  const [talks, setTalks] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLParagraphElement>(null);
  const grip = useRef<HTMLButtonElement>(null);
  const walk = useRef<Walk | null>(null);
  const shown = useRef(season);
  const picked = useRef(false);
  const { sky, picture } = seasons.find(({ id }) => id === season)!;

  useEffect(() => {
    if (still) { setScene('painted'); return; }
    let left = false;
    void import('./seasonScene').then(async ({ createWalk }) => {
      if (left || !canvas.current) return;
      const made = await createWalk(canvas.current, shown.current, {
        spot: (x, y, tall) => {
          const box = place.current;
          if (!box) return;
          // The bubble comes in and goes along with Sol. Only a phone is so narrow that it has to move over to stay readable, once Sol is on the page.
          const [half, wide] = [(bubble.current?.offsetWidth ?? 0) / 2 + 12, canvas.current?.clientWidth ?? 0];
          const inside = Math.max(0, Math.min(1, Math.min(x, wide - x) / (half * 0.5)));
          const nudge = wide < 640 ? (Math.max(half, Math.min(wide - half, x)) - x) * inside : 0;
          box.style.setProperty('--nudge', `${nudge.toFixed(1)}px`);
          box.style.setProperty('--x', `${x.toFixed(1)}px`);
          box.style.setProperty('--y', `${y.toFixed(1)}px`);
          box.style.setProperty('--tall', `${tall.toFixed(1)}px`);
        },
        done: () => {
          if (picked.current) return false;
          setSeason((now) => seasons[(seasons.findIndex(({ id }) => id === now) + 1) % 4].id);
          return true;
        },
        lifted: () => setTalks(false),
      });
      if (left) { made.dispose(); return; }
      walk.current = made;
      setScene('3d');
    }).catch(() => { if (!left) setScene('painted'); });
    return () => {
      left = true;
      walk.current?.dispose();
      walk.current = null;
    };
  }, [still]);

  // One place fades out before the next one fades in.
  useEffect(() => {
    if (scene !== '3d') return;
    // Someone can come back to a season before Sol has left it.
    if (shown.current === season) { setChanging(false); return; }
    let left = false;
    setChanging(true);
    setTalks(false);
    const timer = window.setTimeout(() => {
      shown.current = season;
      walk.current?.show(season).then(() => { if (!left) setChanging(false); }).catch(() => {
        if (left) return;
        walk.current?.dispose();
        walk.current = null;
        setScene('painted');
      });
    }, 300);
    return () => { left = true; window.clearTimeout(timer); };
  }, [season, scene]);

  // The page does not scroll while a finger carries Sol.
  useEffect(() => {
    const button = grip.current;
    const stay = (event: TouchEvent) => { if (walk.current?.carried() && event.cancelable) event.preventDefault(); };
    button?.addEventListener('touchmove', stay, { passive: false });
    return () => button?.removeEventListener('touchmove', stay);
  }, [scene]);

  // Sol says something after every poke, and nothing before the first one.
  const said = useRef(line);
  useEffect(() => {
    if (line === said.current) return;
    said.current = line;
    walk.current?.poke(mood);
    setTalks(true);
  }, [line, mood]);
  useEffect(() => {
    if (!talks) return;
    const timer = window.setTimeout(() => setTalks(false), 6500);
    return () => window.clearTimeout(timer);
  }, [talks, line]);

  return (
    <>
      <div aria-hidden="true" style={{ backgroundColor: sky }} className="absolute inset-0 -z-20 transition-colors duration-300" />
      {scene === 'painted' ? (
        <>
          <img src={picture} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[rgb(26_26_46/0.8)] via-[rgb(26_26_46/0.45)] to-transparent" />
        </>
      ) : (
        <>
          <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-300 [touch-action:pan-y] ${scene === '3d' && !changing ? 'opacity-100' : 'opacity-0'}`} />
          <div ref={place} className={`pointer-events-none absolute left-0 top-0 h-[var(--tall)] w-[calc(var(--tall)*0.86)] [transform:translate(calc(var(--x)-50%),var(--y))] ${scene === '3d' && !changing ? '' : 'invisible'}`}>
            <button
              ref={grip}
              type="button"
              aria-label="Poke Sol"
              onPointerDown={(event) => { if (!event.button) walk.current?.hold(event); }}
              onClick={(event) => { if (!event.detail || !walk.current?.dropped()) onPoke(); }}
              onContextMenu={(event) => { if (walk.current?.carried()) event.preventDefault(); }}
              className="pointer-events-auto absolute inset-0 cursor-grab select-none rounded-[40%] [-webkit-touch-callout:none] [touch-action:pan-y] active:cursor-grabbing"
            />
            <p ref={bubble} role="status" className={`absolute bottom-[calc(100%+1rem)] left-1/2 w-max max-w-[18rem] text-balance text-center [transform:translateX(calc(-50%+var(--nudge,0px)))] rounded-2xl bg-[var(--bg-cream)] px-4 py-2.5 text-base font-bold leading-snug text-[var(--text-charcoal)] transition-opacity duration-200 before:absolute before:-bottom-2 before:left-[clamp(1.75rem,calc(50%-var(--nudge,0px)),calc(100%-1.75rem))] before:h-5 before:w-5 before:-translate-x-1/2 before:rotate-45 before:bg-[var(--bg-cream)] sm:max-w-none sm:px-5 sm:py-3 sm:text-xl ${talks ? 'opacity-100' : 'opacity-0'}`}><span className="relative">{line}</span></p>
          </div>
        </>
      )}
      <div role="group" aria-label="Pick a season" className="absolute bottom-[5.5rem] left-1/2 z-10 flex lg:bottom-6 -translate-x-1/2 gap-1 rounded-full bg-[var(--bg-cream)] p-1.5">
        {seasons.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={season === id} onClick={() => { picked.current = true; setSeason(id); }} className={`min-h-11 rounded-full px-3.5 text-base font-bold transition-colors sm:px-6 sm:text-lg ${season === id ? 'bg-[var(--primary-orange)] text-white' : 'text-[var(--text-charcoal)] hover:bg-orange-100'}`}>{name}</button>
        ))}
      </div>
    </>
  );
}