import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { KeyPhrase, PracticeQuestion } from '../../data/samples';
import { SOL_LANGUAGES, TRY_LIMITS } from '../../sol/shared/try';
import type { SolChatState } from './useSolChat';

const chip = 'min-h-10 rounded-full border border-[#E0B890] bg-[var(--bg-cream)] px-3.5 py-1.5 text-base font-bold text-[var(--text-charcoal)] transition-colors hover:bg-[#FFE6CC] disabled:opacity-50';

/** The Ask Sol panel, laid out like the one in the courses (moodle/local/ignite_sol/sol.js). */
export function SolPanel({ chat, question, className = '' }: { chat: SolChatState; question: PracticeQuestion; className?: string }) {
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const draftBox = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [words, setWords] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' });
  }, [chat.turns.length, chat.busy, chat.help, chat.nextHint]);
  useEffect(() => {
    // The website's own Ask Sol button would sit on top of this panel, so it steps aside while the panel is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) document.body.dataset.solPanel = 'true';
      else delete document.body.dataset.solPanel;
    });
    if (panel.current) observer.observe(panel.current);
    return () => { observer.disconnect(); delete document.body.dataset.solPanel; };
  }, []);
  useEffect(() => { if (drafting) draftBox.current?.focus({ preventScroll: true }); }, [drafting]);
  const send = () => {
    if (!words.trim() || chat.busy) return;
    void chat.ask('ask', { message: words.trim() });
    setWords('');
  };
  const stuck = (level: 1 | 2 | 3) => {
    void chat.ask('stuck', { hintLevel: level, message: level === 1 ? words.trim() : '', sample: question.hints[level - 1] });
    if (level === 1) setWords('');
  };
  return (
    <section ref={panel} aria-label="Ask Sol" className={`flex min-w-0 flex-col overflow-hidden rounded-3xl bg-[var(--bg-cream)] text-left text-[var(--text-charcoal)] shadow-[0_16px_60px_rgba(26,26,46,.22)] ${className}`}>
      <div className="flex items-center gap-3 bg-[var(--primary-orange)] px-4 py-3 text-white">
        <img src="/mascots/Logo.webp" alt="" className="h-12 w-11 flex-none object-contain" />
        <div>
          <p className="font-rammetto text-[1.4rem] leading-tight">Sol</p>
          <p className="font-display text-sm font-bold">AI Learning Helper</p>
        </div>
      </div>
      <div ref={log} role="log" aria-label="Chat with Sol" tabIndex={0} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4">
        {chat.turns.map((turn, index) => (
          <div key={index} className={`max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-base leading-normal ${turn.from === 'you' ? 'self-end rounded-br bg-[#FFE6CC]' : turn.from === 'note' ? 'self-start rounded-bl border border-[#BD7854] bg-[#FFF1E4]' : 'self-start rounded-bl border border-[#EFDBC9] bg-white'}`}>
            <span className="mb-0.5 block font-display text-xs font-semibold text-[var(--text-light)]">{turn.from === 'you' ? 'You' : 'Sol'}</span>
            {turn.feedback && ([['One Strength', turn.feedback.strength], ['One Thing to Improve', turn.feedback.improve], ['A Question to Think About', turn.feedback.question]] as const).map(([name, text]) => (
              <p key={name} dir="auto" className="mb-2.5"><strong className="block font-display text-sm font-bold">{name}</strong>{text}</p>
            ))}
            <p dir="auto">{turn.text}</p>
          </div>
        ))}
        {chat.nextHint > 0 && <button type="button" className={`${chip} self-start`} onClick={() => stuck(chat.nextHint as 2 | 3)}>{chat.nextHint === 2 ? 'Give Me a Bigger Hint' : 'Show Me a Similar Example'}</button>}
        {chat.busy && (
          <p className="flex items-center gap-2 text-sm text-[var(--text-light)]">
            <span aria-hidden="true" className="flex gap-1">{[0, 1, 2].map((dot) => <i key={dot} style={{ animationDelay: `${dot * 150}ms` }} className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--primary-orange)]" />)}</span>
            Sol is thinking…
          </p>
        )}
        {chat.help && (
          <div role="region" aria-label="Need help now?" className="relative rounded-2xl border-2 border-[var(--text-charcoal)] bg-white p-4 text-base leading-normal">
            <button type="button" aria-label="Close" onClick={() => chat.setHelp(false)} className="absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-full"><X aria-hidden="true" className="h-5 w-5" /></button>
            <p className="pr-9 font-display text-lg font-bold leading-snug">You are not alone. Help is here.</p>
            <p className="mt-2">Tell an adult you trust, like a parent, a teacher or a relative. If you are in danger right now, call your local emergency number.</p>
            <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="inline-block py-1.5 font-bold underline underline-offset-4">Find a helpline in your country</a>
          </div>
        )}
      </div>
      <div className="border-t border-[#EFDBC9] bg-white px-3 pt-2">
        {drafting ? (
          <form onSubmit={(event) => { event.preventDefault(); if (!draft.trim()) return; setDrafting(false); void chat.ask('draft', { draft: draft.trim() }); }}>
            <label htmlFor={`${id}-draft`} className="mb-1 block text-base font-bold">Paste Your Draft Here</label>
            <textarea ref={draftBox} id={`${id}-draft`} rows={3} dir="auto" maxLength={TRY_LIMITS.draft} value={draft} onChange={(event) => setDraft(event.target.value)} className="mb-2 block w-full resize-none rounded-xl border border-[#BFA58E] bg-[var(--bg-cream)] px-3 py-2 text-base" />
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={chat.busy} className="min-h-10 rounded-xl bg-[var(--primary-orange)] px-4 py-1.5 text-base font-extrabold text-white transition-colors hover:bg-[var(--primary-orange-dark)] disabled:opacity-50">Get Feedback</button>
              <button type="button" className={chip} onClick={() => setDrafting(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={chip} disabled={chat.busy} onClick={() => stuck(1)}>I’m Stuck</button>
            <button type="button" className={chip} disabled={chat.busy} onClick={() => setDrafting(true)}>Check My Draft</button>
          </div>
        )}
        <form onSubmit={(event) => { event.preventDefault(); send(); }} className="mt-2 flex items-end gap-2 rounded-2xl border border-[#BFA58E] bg-[var(--bg-cream)] p-1.5 focus-within:border-[var(--primary-orange)] focus-within:shadow-[0_0_0_2px_rgba(240,123,42,.25)]">
          <textarea rows={1} dir="auto" maxLength={TRY_LIMITS.message} value={words} placeholder="Ask about this lesson" aria-label="Ask about this lesson" onChange={(event) => setWords(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); } }} className="h-11 min-w-0 flex-1 resize-none bg-transparent p-2.5 text-base leading-6 outline-none placeholder:text-[#626271]" />
          <button type="submit" disabled={chat.busy} className="h-11 min-w-16 flex-none rounded-xl bg-[var(--primary-orange)] px-3.5 text-base font-extrabold text-white transition-colors hover:bg-[var(--primary-orange-dark)] disabled:opacity-50">Send</button>
        </form>
        <div className="mt-2 flex items-center gap-2">
          <label htmlFor={`${id}-language`} className="text-sm font-bold text-[var(--text-light)]">Language</label>
          <select id={`${id}-language`} value={chat.language} onChange={(event) => chat.chooseLanguage(event.target.value)} className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#BFA58E] bg-white px-2 text-base">
            <option value="">Same as My Message</option>
            {Object.entries(SOL_LANGUAGES).map(([name, own]) => <option key={name} value={name}>{own}</option>)}
          </select>
        </div>
        <p className="pt-1.5 text-center text-sm leading-snug text-[var(--text-light)]">Sol is an AI and can be wrong.</p>
        <div className="flex items-center justify-between gap-2 pb-2.5 pt-1">
          <a href="mailto:contact@ignitefindyourfire.org" className="inline-flex min-h-11 items-center px-1 text-base font-bold underline underline-offset-4">Talk to a Person</a>
          <button type="button" onClick={() => chat.setHelp(true)} className="min-h-11 rounded-full border-2 border-[var(--text-charcoal)] bg-white px-4 py-1.5 text-base font-extrabold hover:bg-[var(--bg-cream)]">Need Help Now?</button>
        </div>
      </div>
    </section>
  );
}

const tools = [['explain', 'Explain'], ['simpler', 'Simpler'], ['example', 'Example'], ['translate', 'Translate']] as const;

/** The words in a range on one line, with a space between one block of text and the next. */
function wordsIn(range: Range) {
  const words = range.cloneContents();
  words.querySelectorAll('h3, h4, p, li, strong, button').forEach((block) => block.append(' '));
  return (words.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Lesson words that Sol can work on: highlight any of them, or tap the marked sentence, and the same four choices as in the courses appear. `after` is the rest of the lesson, below the marked sentence. */
export function SolLesson({ item, chat, children, after, onAsk, className }: { item: KeyPhrase; chat: SolChatState; children: ReactNode; after?: ReactNode; onAsk?: () => void; className?: string }) {
  const lesson = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  // True while the marked sentence is picked by a tap, which the browser does not count as a selection.
  const tapped = useRef(false);
  const [selection, setSelection] = useState('');
  const place = useCallback(() => {
    const box = bar.current;
    if (!box || !range.current) return;
    const rects = range.current.getClientRects();
    const last = rects[rects.length - 1];
    if (!last) return;
    // Phones show their own copy and paste handles below the words, so leave room for them.
    const gap = window.matchMedia('(pointer: coarse)').matches ? 38 : 8;
    const below = last.bottom + gap;
    const top = below + box.offsetHeight > window.innerHeight - 8 ? Math.max(8, range.current.getBoundingClientRect().top - box.offsetHeight - gap) : below;
    const left = Math.min(Math.max(8, last.left + last.width / 2 - box.offsetWidth / 2), document.documentElement.clientWidth - box.offsetWidth - 8);
    box.style.transform = `translate(${Math.round(Math.max(8, left))}px, ${Math.round(top)}px)`;
  }, []);
  useEffect(() => {
    let timer = 0;
    let pressing = false;
    const read = () => {
      const picked = window.getSelection();
      if (pressing || (tapped.current && picked?.isCollapsed !== false)) return;
      tapped.current = false;
      const box = lesson.current;
      if (!picked || picked.isCollapsed || !picked.rangeCount || !box) { setSelection(''); return; }
      const part = picked.getRangeAt(0).cloneRange();
      const starts = box.contains(part.startContainer);
      const ends = box.contains(part.endContainer);
      if (!starts && !ends) { setSelection(''); return; }
      // A triple click or a long drag can run past the lesson. Only the words in the lesson count.
      if (!ends) part.setEnd(box, box.childNodes.length);
      if (!starts) part.setStart(box, 0);
      const text = wordsIn(part);
      range.current = part;
      setSelection(text.length < 2 ? '' : text);
    };
    const later = (wait: number) => { window.clearTimeout(timer); timer = window.setTimeout(read, wait); };
    const onChange = () => later(250);
    const onDown = (event: PointerEvent) => { if (!bar.current?.contains(event.target as Node)) { pressing = true; tapped.current = false; setSelection(''); } };
    const onUp = () => { if (pressing) { pressing = false; later(60); } };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelection(''); };
    document.addEventListener('selectionchange', onChange);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onUp, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [place]);
  useEffect(place, [place, selection]);
  const mark = (event: MouseEvent<HTMLElement>) => {
    // Dragging across part of the sentence keeps just that part.
    if (window.getSelection()?.isCollapsed === false) return;
    tapped.current = true;
    range.current = document.createRange();
    range.current.selectNodeContents(event.currentTarget);
    setSelection(item.phrase);
    if (event.detail === 0) window.setTimeout(() => bar.current?.querySelector('button')?.focus());
  };
  return (
    <div ref={lesson} className={className}>
      {children}
      <button type="button" onClick={mark} className={`my-5 block select-text rounded-lg px-3 py-2 text-left text-xl font-bold leading-relaxed text-[var(--text-charcoal)] transition-colors ${selection === item.phrase ? 'bg-[#FFD9B0]' : 'bg-[#FFE6CC] hover:bg-[#FFD9B0]'}`}>{item.phrase}</button>
      <p className="-mt-3 mb-5 text-base font-bold text-[var(--text-light)]">Highlight any words here, or tap the marked sentence.</p>
      {after}
      {selection && createPortal(
        <div ref={bar} role="toolbar" aria-label="Ask Sol about the highlighted words" className="fixed left-0 top-0 z-[60] flex max-w-[calc(100%-16px)] gap-0.5 rounded-[14px] bg-[var(--text-charcoal)] p-1 shadow-[0_8px_26px_rgba(26,26,46,.3)]">
          {tools.map(([mode, name]) => (
            <button key={mode} type="button" disabled={chat.busy} onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()} className="min-h-10 whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-base font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-50 sm:px-3" onClick={() => {
              setSelection('');
              tapped.current = false;
              onAsk?.();
              void chat.ask(mode, { selection, sample: selection === item.phrase && mode !== 'translate' ? item[mode] : undefined });
            }}>{name}</button>
          ))}
        </div>, document.body)}
    </div>
  );
}
