import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Mood } from '../../data/samples';

/** Sol, with a feeling. A new feeling pops in with a small bounce. */
export default function SolFace({ mood = 'normal', className = 'h-40 w-40', alt = '' }: { mood?: Mood; className?: string; alt?: string }) {
  const still = useReducedMotion();
  return (
    <span className={`relative inline-block shrink-0 ${className}`}>
      <AnimatePresence initial={false}>
        <motion.img
          key={mood}
          src={`/sol/${mood}.webp`}
          alt={alt}
          width={480}
          height={480}
          className="absolute inset-0 h-full w-full object-contain"
          style={{ transformOrigin: '50% 95%' }}
          initial={still ? false : { scaleX: 1.18, scaleY: 0.78, opacity: 0 }}
          animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={still ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 13, opacity: { duration: 0.08 } }}
        />
      </AnimatePresence>
    </span>
  );
}
