import { useCallback, useEffect, useRef, useState } from 'react';
import type { Mood } from '../../data/samples';

export interface Turn { from: 'you' | 'sol'; text: string; lang?: string }

/** Sol's side of a sample chat. Replies are written in advance; a short pause stands in for thinking. */
export function useSolChat(greeting: string) {
  const [turns, setTurns] = useState<Turn[]>([{ from: 'sol', text: greeting }]);
  const [mood, setMood] = useState<Mood>('normal');
  const [thinking, setThinking] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const ask = useCallback((you: string, sol: string, feeling: Mood = 'happy', lang?: string) => {
    window.clearTimeout(timer.current);
    setTurns((all) => [...all, { from: 'you', text: you }]);
    setThinking(true);
    setMood('thinking');
    timer.current = window.setTimeout(() => {
      setThinking(false);
      setMood(feeling);
      setTurns((all) => [...all, { from: 'sol', text: sol, lang }]);
    }, 800);
  }, []);
  return { turns, mood, thinking, ask, setMood };
}

export const chipStyles = 'min-h-11 rounded-full border border-[#E0B890] bg-[var(--bg-cream)] px-4 py-1.5 text-base font-bold text-[var(--text-charcoal)] transition-colors hover:bg-[#FFE6CC] disabled:opacity-50';
