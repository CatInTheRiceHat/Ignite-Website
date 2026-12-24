import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Season, Walk } from './seasonScene';

const seasons: { id: Season; sky: string; picture: string }[] = [
  { id: 'fall', sky: '#3d86a5', picture: '/backgrounds/Fall.webp' },
  { id: 'winter', sky: '#4f72b4', picture: '/backgrounds/Winter.webp' },
  { id: 'spring', sky: '#3e93cb', picture: '/backgrounds/Spring.webp' },
  { id: 'summer', sky: '#2389c8', picture: '/backgrounds/Summer.webp' },
];
/** The season it is right now. Winter starts with December, spring with March, summer with June and fall with September. */
const thisSeason = () => seasons[(Math.floor(((new Date().getMonth() + 1) % 12) / 3) + 1) % 4];

/**
 * Sol walks around in the season it is now, drawn in 3D (seasonScene.ts). The season painting stands in for people who
 * turned motion off and for browsers that cannot draw it.
 */
export default function SolSeasons() {
  const still = useReducedMotion();
  const [{ id: season, sky, picture }] = useState(thisSeason);
  const [scene, setScene] = useState<'loading' | '3d' | 'painted'>('loading');
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (still) { setScene('painted'); return; }
    let left = false;
    let walk: Walk | null = null;
    void import('./seasonScene').then(async ({ createWalk }) => {
      if (left || !canvas.current) return;
      const made = await createWalk(canvas.current, season);
      if (left) { made.dispose(); return; }
      walk = made;
      setScene('3d');
    }).catch(() => { if (!left) setScene('painted'); });
    return () => {
      left = true;
      walk?.dispose();
    };
  }, [still, season]);

  return (
    <>
      <div aria-hidden="true" style={{ backgroundColor: sky }} className="absolute inset-0 -z-20" />
      {scene === 'painted' ? (
        <>
          <img src={picture} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[rgb(26_26_46/0.8)] via-[rgb(26_26_46/0.45)] to-transparent" />
        </>
      ) : (
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} />
      )}
    </>
  );
}