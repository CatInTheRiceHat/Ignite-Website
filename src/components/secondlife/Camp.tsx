import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { colorOf, MAX_SCORE, type Level } from '../../secondlife/shared/ratings';
import { useDaylight } from './daylight';
import type { Life, LifeHooks } from './scene/lifeScene';

/**
 * The camp behind the game. It is the 3D camp (scene/lifeScene.ts) wherever a browser can draw one. People who turned motion off,
 * and browsers without 3D, get a flat camp instead: Sol's picture, and a fire that takes the color of the score. Both camps are in
 * daylight or under the night sky by the player's own clock (./daylight).
 * `life` is filled in once the 3D camp is ready. `flat` says which camp is showing, once that is known.
 */
export default function Camp({ life, hooks, still, level, points, onKind }: {
  life: MutableRefObject<Life | null>;
  hooks: LifeHooks;
  /** True for people who turned motion off. */
  still: boolean;
  /** What the flat fire shows: the rating just earned, and the day's points so far, which make it bigger. */
  level: Level | null;
  points: number;
  onKind: (kind: '3d' | 'flat') => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [kind, setKind] = useState<'loading' | '3d' | 'flat'>(still ? 'flat' : 'loading');
  const latest = useRef({ hooks, onKind });
  latest.current = { hooks, onKind };
  // For the flat camp, and for the color behind the 3D camp while it loads. The 3D camp looks at the clock itself.
  const { day, dawn } = useDaylight();

  useEffect(() => {
    if (still) { setKind('flat'); latest.current.onKind('flat'); return; }
    let left = false;
    let built: Life | null = null;
    const calls: LifeHooks = {
      cue: (name, amount) => latest.current.hooks.cue(name, amount),
      landed: () => latest.current.hooks.landed(),
      revealed: (earned) => latest.current.hooks.revealed(earned),
    };
    void import('./scene/lifeScene').then(async ({ createLife }) => {
      if (left || !canvas.current) return;
      const made = await createLife(canvas.current, calls);
      if (left) { made.dispose(); return; }
      built = made;
      life.current = made;
      setKind('3d');
      latest.current.onKind('3d');
    }).catch(() => {
      if (left) return;
      setKind('flat');
      latest.current.onKind('flat');
    });
    return () => {
      left = true;
      built?.dispose();
      life.current = null;
    };
  }, [still, life]);

  const color = level === null ? '#F07B2A' : colorOf(level);
  const tall = (0.78 + 0.82 * Math.min(1, points / MAX_SCORE) ** 0.85) * (level === 0 ? 0.6 : 1);
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[linear-gradient(#2a1b6c,#8449b0_46%,#f2a08f_74%,#5a3a70_74%,#3b2a52)]">
      <div className="absolute inset-0 bg-[linear-gradient(#1a4fb4,#2f74d4_46%,#bfe5fa_74%,#5f7f4a_74%,#4a6a3c)]" style={{ opacity: day }} />
      <div className="absolute inset-0 bg-[linear-gradient(#a35fb4,#e88a78_46%,#b0604e_74%,#6b5548_74%,#4f4138)]" style={{ opacity: dawn }} />
      {kind !== 'flat' && <canvas ref={canvas} className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${kind === '3d' ? 'opacity-100' : 'opacity-0'}`} />}
      {kind === 'flat' && (
        <div className="absolute inset-x-0 bottom-[6%] flex items-end justify-center gap-[6vw]">
          <img src="/sol/normal.webp" alt="" className="h-[min(34vh,42vw)] w-auto" />
          <svg viewBox="0 0 120 170" className="h-[min(40vh,48vw)] w-auto overflow-visible">
            <g data-flame transform={`translate(60 150) scale(${tall}) translate(-60 -150)`}>
              <path d="M60 6C72 38 104 58 104 100a44 44 0 0 1-88 0c0-22 12-34 20-50 4 14 10 20 16 22C50 50 52 28 60 6Z" fill={color} />
              <path d="M60 58c8 18 24 28 24 50a24 24 0 0 1-48 0c0-12 6-18 10-27 3 8 6 11 9 12-1-12 1-24 5-35Z" fill="#fff" fillOpacity=".62" />
            </g>
            <ellipse cx="60" cy="152" rx="52" ry="11" fill="#3a2a3f" />
            <path d="M18 150l84-12M18 138l84 12" stroke="#7d4c31" strokeWidth="11" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
