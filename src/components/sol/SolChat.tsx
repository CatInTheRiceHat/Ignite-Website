import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { KeyPhrase } from '../../data/samples';
import SolFace from '../ui/sol-face';
import type { useSolChat } from './useSolChat';

/** The Ask Sol panel, with the same look as in the courses. */
export function SolPanel({ chat, children, className = '' }: { chat: ReturnType<typeof useSolChat>; children?: ReactNode; className?: string }) {
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' });
  }, [chat.turns.length, chat.thinking]);
  return (
    <div className={`flex min-w-0 flex-col overflow-hidden rounded-3xl bg-[var(--bg-cream)] text-left text-[var(--text-charcoal)] shadow-[0_16px_60px_rgba(26,26,46,.22)] ${className}`}>
      <div className="flex items-center gap-3 bg-[var(--primary-orange)] px-4 py-2 text-white">
        <SolFace mood={chat.mood} className="h-14 w-14" />
        <div>
          <p className="font-rammetto text-2xl leading-tight">Sol</p>
          <p className="font-display text-sm font-bold">AI Learning Helper</p>
        </div>
      </div>
      <div ref={log} role="log" aria-label="Sample chat with Sol" tabIndex={0} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4">
        {chat.turns.map((turn, index) => (
          <div key={index} className={`max-w-[92%] rounded-2xl px-4 py-2.5 text-base leading-relaxed ${turn.from === 'you' ? 'self-end rounded-br bg-[#FFE6CC]' : 'self-start rounded-bl border border-[#EFDBC9] bg-white'}`}>
            <span className="block font-display text-xs font-semibold text-[var(--text-light)]">{turn.from === 'you' ? 'You' : 'Sol'}</span>
            <span dir="auto">{turn.text}</span>
          </div>
        ))}
        {chat.thinking && (
          <p className="flex items-center gap-2 text-sm text-[var(--text-light)]">
            <span aria-hidden="true" className="flex gap-1">{[0, 1, 2].map((dot) => <i key={dot} style={{ animationDelay: `${dot * 150}ms` }} className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--primary-orange)]" />)}</span>
            Sol is thinking…
          </p>
        )}
      </div>
      <div className="border-t border-[#EFDBC9] bg-white p-3">
        {children}
        <p className="mt-2 text-center text-sm text-[var(--text-light)]">This is a sample with replies written ahead of time. Sol is an AI and can be wrong.</p>
      </div>
    </div>
  );
}

/** A sentence from the lesson that Sol can work on, with the same four choices as in the courses. */
export function Highlight({ item, ask, busy }: { item: KeyPhrase; ask: ReturnType<typeof useSolChat>['ask']; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [languages, setLanguages] = useState(false);
  const tool = 'min-h-11 rounded-lg px-3 py-1.5 text-base font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-50';
  return (
    <span className="my-5 block">
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setLanguages(false); }} className={`rounded-lg px-3 py-2 text-left text-xl font-bold leading-relaxed text-[var(--text-charcoal)] transition-colors ${open ? 'bg-[#FFD9B0]' : 'bg-[#FFE6CC] hover:bg-[#FFD9B0]'}`}>
        {item.phrase}
      </button>
      {!open && <span className="mt-2 block text-base font-bold text-[var(--text-light)]">Tap the highlighted words to ask Sol about them.</span>}
      {open && (
        <span role="group" aria-label="Ask Sol about the highlighted words" className="mt-2 inline-flex max-w-full flex-wrap gap-0.5 rounded-2xl bg-[var(--text-charcoal)] p-1 shadow-lg">
          {languages ? (
            <>
              {Object.entries(item.translate).map(([language, text]) => <button key={language} type="button" disabled={busy} className={tool} onClick={() => ask(`Translate this into ${language}`, text, 'sparkle')}>{language}</button>)}
              <button type="button" className={tool} onClick={() => setLanguages(false)}>Back</button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} className={tool} onClick={() => ask('Explain this', item.explain, 'idea')}>Explain</button>
              <button type="button" disabled={busy} className={tool} onClick={() => ask('Say it more simply', item.simpler, 'happy')}>Simpler</button>
              <button type="button" disabled={busy} className={tool} onClick={() => ask('Give me an example', item.example, 'wink')}>Example</button>
              <button type="button" disabled={busy} className={tool} onClick={() => setLanguages(true)}>Translate</button>
            </>
          )}
        </span>
      )}
    </span>
  );
}
