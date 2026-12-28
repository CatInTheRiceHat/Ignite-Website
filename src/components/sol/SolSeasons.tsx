import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { seasonStills } from '../home/camp/files';
import { SceneStill } from '../ui/scene-still';
import type { Season, Walk } from './seasonScene';

const seasons: { id: Season; sky: string; picture: string }[] = [
  { id: 'fall', sky: '#3d86a5', picture: '/backgrounds/Fall.webp' },
  { id: 'winter', sky: '#4f72b4', picture: '/backgrounds/Winter.webp' },
  { id: 'spring', sky: '#3e93cb', picture: '/backgrounds/Spring.webp' },
  { id: 'summer', sky: '#2389c8', picture: '/backgrounds/Summer.webp' },
];
/** The season it is right now. Winter starts with December, spring with March, summer with June and fall with September. The page head picks the still the same way (config/earlyScenes.ts). */
const thisSeason = () => (Math.floor(((new Date().getMonth() + 1) % 12) / 3) + 1) % 4;

/**
 * Sol walks around in the season it is now, drawn in 3D (seasonScene.ts). A still of that place shows until it is ready, and stays in
 * browsers that cannot draw it. People who turned motion off get the season painting.
 */
export default function SolSeasons() {
  const still = useReducedMotion();
  const [now] = useState(thisSeason);
  const { id: season, sky, picture } = seasons[now];
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (still) return;
    let left = false;
    let walk: Walk | null = null;
    void import('./seasonScene').then(async ({ createWalk }) => {
      if (left || !canvas.current) return;
      const made = await createWalk(canvas.current, season);
      if (left) { made.dispose(); return; }
      walk = made;
      setReady(true);
    }).catch(() => { /* The still stays. */ });
    return () => {
      left = true;
      walk?.dispose();
    };
  }, [still, season]);

  return (
    <>
      <div aria-hidden="true" style={{ backgroundColor: sky }} className="absolute inset-0 -z-20" />
      {still ? <>
        <img src={picture} alt="" fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[rgb(26_26_46/0.8)] via-[rgb(26_26_46/0.45)] to-transparent" />
      </> : <>
        {/* Keeps the ground where the scene has it (resize in seasonScene.ts). */}
        <SceneStill stills={seasonStills[now]} className="inset-0 h-full w-full object-cover object-[50%_69.5%] min-[720px]:object-[50%_82%]" />
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`} />
      </>}
    </>
  );
}
