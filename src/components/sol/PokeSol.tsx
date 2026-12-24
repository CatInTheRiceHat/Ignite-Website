import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';
import SolFace from '../ui/sol-face';
import type { SolStage } from './solStage';

/**
 * Sol in 3D: tap to poke, drag to spin. The drawing stands in while the 3D model loads, for people
 * who turned motion off and for browsers that cannot draw it.
 */
export default function PokeSol({ mood, onPoke }: { mood: Mood; onPoke: () => void }) {
  const still = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<SolStage | null>(null);
  const [scene, setScene] = useState<'loading' | '3d' | 'drawn'>('loading');

  useEffect(() => {
    if (still) { setScene('drawn'); return; }
    let left = false;
    void import('./solStage').then(({ createSolStage }) => (left || !canvas.current ? null : createSolStage(canvas.current))).then((made) => {
      if (left) { made?.dispose(); return; }
      stage.current = made;
      setScene(made ? '3d' : 'drawn');
    }).catch(() => { if (!left) setScene('drawn'); });
    return () => {
      left = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [still]);
  useEffect(() => { stage.current?.feel(mood); }, [mood, scene]);

  return (
    <button
      type="button"
      aria-label="Poke Sol"
      onClick={() => {
        if (stage.current?.spun()) return;
        stage.current?.hop();
        onPoke();
      }}
      className={`relative mx-auto mt-2 block h-80 w-80 max-w-full rounded-[3rem] md:h-[28rem] md:w-[28rem] ${scene === '3d' ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      {scene !== 'drawn' && <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-300 [touch-action:pan-y] ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} />}
      {scene !== '3d' && (
        <motion.span animate={still ? undefined : { y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }} className="absolute inset-0 flex items-center justify-center">
          <SolFace mood={mood} className="h-60 w-60 md:h-80 md:w-80" />
        </motion.span>
      )}
    </button>
  );
}
