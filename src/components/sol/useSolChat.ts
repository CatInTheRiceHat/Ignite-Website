import { useCallback, useEffect, useRef, useState } from 'react';
import { TRY_LIMITS, type TryMode, type TryReply } from '../../sol/shared/try';
import { askSol } from './askSol';

export interface Turn { from: 'you' | 'sol' | 'note'; text: string; feedback?: TryReply['feedback'] }
export interface Ask { message?: string; selection?: string; draft?: string; hintLevel?: 1 | 2 | 3; /** Written ahead of time, for when Sol cannot be reached. */ sample?: string }

const names: Record<TryMode, string> = {
  ask: '', explain: 'Explain', simpler: 'Simpler', example: 'Example', translate: 'Translate', stuck: 'I’m Stuck', draft: 'Check My Draft',
};
const hints = ['I’m Stuck', 'Give Me a Bigger Hint', 'Show Me a Similar Example'];

/** A chat with Sol about one sample lesson. It uses the same words and rules as Sol in the courses, and forgets each question once it is answered. */
export function useSolChat(course: string) {
  const [turns, setTurns] = useState<Turn[]>([{ from: 'sol', text: 'Hi! I’m Sol, an AI helper for your Ignite courses. Ask me about this lesson, or highlight any words on the page and I will explain them. I can answer in your language.' }]);
  const [busy, setBusy] = useState(false);
  const [language, setLanguage] = useState('');
  const [help, setHelp] = useState(false);
  const [nextHint, setNextHint] = useState<0 | 2 | 3>(0);
  const waiting = useRef<Ask | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const say = useCallback((turn: Turn) => setTurns((all) => [...all, turn]), []);

  const ask = useCallback(async (mode: TryMode, words: Ask, tongue = language) => {
    if (request.current) return;
    if (mode === 'translate' && !tongue) {
      waiting.current = words;
      say({ from: 'note', text: 'Choose a language below, and Sol will translate.' });
      return;
    }
    waiting.current = null;
    const selection = words.selection?.slice(0, TRY_LIMITS.selection);
    const level = words.hintLevel ?? 1;
    say({ from: 'you', text: mode === 'ask' ? words.message ?? '' : mode === 'stuck' ? hints[level - 1] : selection ? `${names[mode]}: “${selection.length > 200 ? `${selection.slice(0, 200).trim()}…` : selection}”` : names[mode] });
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 60000);
    setBusy(true);
    setNextHint(0);
    try {
      const reply = await askSol({ course, mode, message: words.message, selection, draft: words.draft, hintLevel: level, language: tongue || undefined }, controller.signal);
      if (reply.status === 'ok') say({ from: 'sol', text: reply.feedback ? 'Change your draft, then check it again.' : reply.answer, feedback: reply.feedback });
      else say({ from: 'note', text: 'Sol cannot help with that. Try asking in another way, or talk to a person.' });
      if (reply.concern !== 'none') setHelp(true);
      if (mode === 'stuck' && level < 3) setNextHint(level === 1 ? 2 : 3);
    } catch {
      if (words.sample && !tongue) {
        say({ from: 'note', text: 'Sol is busy right now, so here is an answer we wrote ahead of time.' });
        say({ from: 'sol', text: words.sample });
        if (mode === 'stuck' && level < 3) setNextHint(level === 1 ? 2 : 3);
      } else say({ from: 'note', text: 'Sol cannot answer right now. Please try again in a minute.' });
    } finally {
      window.clearTimeout(timer);
      request.current = null;
      setBusy(false);
    }
  }, [course, language, say]);

  const chooseLanguage = (name: string) => {
    setLanguage(name);
    // A translation that was waiting for a language can go now.
    if (name && waiting.current) void ask('translate', waiting.current, name);
  };
  return { turns, busy, language, chooseLanguage, help, setHelp, nextHint, ask };
}

export type SolChatState = ReturnType<typeof useSolChat>;
