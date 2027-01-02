import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { objectById } from '../../secondlife/shared/objects';
import { cleanAnswer, type GameView, type Reply, type ResultsView } from '../../secondlife/shared/protocol';
import { colorOf, MAX_ANSWER, ratingOf, ROUND_SECONDS, ROUNDS, type Level } from '../../secondlife/shared/ratings';
import { ask, failureWords, GameFailure } from './api';
import Camp from './Camp';
import ObjectPicture from './ObjectPicture';
import Results from './Results';
import type { Life } from './scene/lifeScene';
import { createSound, soundWanted, type Sound } from './sound';
import './secondlife.css';

// The game itself: five rounds, one object each, 30 seconds a round, one answer a round. The server keeps the clock and the score
// (server/secondlife). This page shows where the game stands, sends each answer once, and lets the camp act out what it earned.

type Screen = 'loading' | 'failed' | 'intro' | 'round' | 'throw' | 'reveal' | 'results';
/** Once around the countdown ring, in the units of its drawing. */
const AROUND = 2 * Math.PI * 74;

/** A number that counts up to its new value instead of jumping. */
function useCounted(value: number, still: boolean) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (still || from.current === value) { from.current = value; setShown(value); return; }
    const [start, began] = [from.current, performance.now()];
    let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / 700);
      const at = Math.round(start + (value - start) * (1 - (1 - k) ** 3));
      from.current = at;
      setShown(at);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return shown;
}

export default function SecondLifeGame() {
  const still = useReducedMotion() ?? false;
  const life = useRef<Life | null>(null);
  const sound = useRef<Sound | null>(null);
  if (!sound.current) sound.current = createSound();
  const [screen, setScreen] = useState<Screen>('loading');
  const [game, setGame] = useState<GameView | null>(null);
  const [results, setResults] = useState<ResultsView>();
  const [round, setRound] = useState(0);
  /** When the round's clock runs out, and how many seconds it had left when it came on screen. */
  const [clock, setClock] = useState({ endsAt: 0, had: ROUND_SECONDS });
  const [left, setLeft] = useState(ROUND_SECONDS);
  const [text, setText] = useState('');
  const [sent, setSent] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [total, setTotal] = useState(0);
  const [nextAt, setNextAt] = useState(0);
  const [soundOn, setSoundOn] = useState(soundWanted);
  const input = useRef<HTMLInputElement>(null);
  const onward = useRef<HTMLButtonElement>(null);
  /** The round whose answer has gone out, so that no round sends two. */
  const answered = useRef(-1);
  const safety = useRef(0);
  const now = useRef({ screen, game, round, text });
  now.current = { screen, game, round, text };
  const shownTotal = useCounted(total, still);

  const take = useCallback((reply: Reply) => {
    setGame(reply.game);
    now.current.game = reply.game;
    if (reply.results) setResults(reply.results);
    setNextAt(Date.now() + reply.game.nextInMs);
  }, []);

  const showRound = useCallback((at: number, leftMs: number) => {
    answered.current = -1;
    setRound(at);
    setText('');
    setProblem('');
    setClock({ endsAt: performance.now() + leftMs, had: leftMs / 1000 });
    setLeft(Math.ceil(leftMs / 1000));
    setScreen('round');
  }, []);

  const showResults = useCallback(() => {
    setScreen('results');
    life.current?.rest(true);
  }, []);

  /** Puts the page where the player's game stands: a refresh never gives a round back. */
  const load = useCallback(async () => {
    setScreen('loading');
    setProblem('');
    try {
      const reply = await ask({ action: 'state' });
      take(reply);
      const { done, current } = reply.game;
      setTotal(reply.game.total);
      // The fire is as big as the day's answers have made it, and Sol is away fetching a log while a round is open.
      life.current?.restore(reply.game.total, !done && !!current);
      life.current?.aside(false);
      if (done) showResults();
      else if (current) showRound(current.round, current.leftMs);
      else setScreen('intro');
    } catch (failure) {
      setProblem(failureWords(failure));
      setScreen('failed');
    }
  }, [take, showRound, showResults]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => { sound.current?.dispose(); sound.current = null; clearTimeout(safety.current); }, []);

  /** Starts the clock of a round. The server starts it, so it cannot be started twice. */
  const begin = async (at: number) => {
    sound.current?.wake();
    sound.current?.press();
    setBusy(true);
    setProblem('');
    try {
      const reply = await ask({ action: 'start', round: at });
      take(reply);
      const { done, current } = reply.game;
      setTotal(reply.game.total);
      if (done) { showResults(); return; }
      // Sol goes off for the next log, and the fire keeps the size it has grown to.
      life.current?.next();
      life.current?.aside(false);
      if (current) showRound(current.round, current.leftMs);
      else setScreen('intro');
    } catch (failure) {
      setProblem(failureWords(failure));
    } finally {
      setBusy(false);
    }
  };

  /** The fire has shown what the answer earned, so the page may say it. */
  const reveal = useCallback((level: Level) => {
    clearTimeout(safety.current);
    if (now.current.screen !== 'throw') return;
    setScreen('reveal');
    setTotal(now.current.game?.total ?? 0);
    sound.current?.rating(level);
  }, []);

  const score = useCallback(async (at: number, answer: string) => {
    setProblem('');
    setWaiting(true);
    try {
      const reply = await ask({ action: 'answer', round: at, answer });
      take(reply);
      const result = reply.game.rounds[at];
      if (!result) throw new GameFailure('offline');
      setWaiting(false);
      if (life.current) {
        life.current.reveal(result.level);
        // Should the camp never report back, the score still shows. Sol's walk, the throw and the longest climb take about 15 seconds.
        safety.current = window.setTimeout(() => reveal(result.level), 25000);
      } else reveal(result.level);
    } catch (failure) {
      setWaiting(false);
      // The day changed while the round was open: show the new day.
      if (failure instanceof GameFailure && failure.code === 'not_started') { void load(); return; }
      setProblem(failureWords(failure));
    }
  }, [take, reveal, load]);

  /** Sends the round's one answer. When the clock runs out, whatever is in the box is sent. */
  const submit = useCallback((raw: string) => {
    const { screen: at, game: playing, round: which } = now.current;
    if (at !== 'round' || !playing || answered.current === which) return;
    answered.current = which;
    const answer = cleanAnswer(raw);
    setSent(answer);
    setScreen('throw');
    now.current.screen = 'throw';
    sound.current?.wake();
    if (life.current) {
      life.current.aside(true);
      life.current.throwLog(playing.order[which] ?? which);
    }
    void score(which, answer);
  }, [score]);

  // The round's clock
  const lastTick = useRef(0);
  useEffect(() => {
    if (screen !== 'round') return;
    const check = () => {
      const ms = clock.endsAt - performance.now();
      const seconds = Math.max(0, Math.ceil(ms / 1000));
      setLeft(seconds);
      if (seconds !== lastTick.current && seconds <= 5 && seconds > 0) sound.current?.tick();
      lastTick.current = seconds;
      if (ms <= 0) submit(now.current.text);
    };
    check();
    const timer = setInterval(check, 200);
    return () => clearInterval(timer);
  }, [screen, clock, submit]);
  useEffect(() => {
    if (screen === 'round') input.current?.focus({ preventScroll: true });
    if (screen === 'reveal') onward.current?.focus({ preventScroll: true });
  }, [screen, round]);

  // The curve and the comparison grow as more players finish.
  useEffect(() => {
    if (screen !== 'results') return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void ask({ action: 'results' }, 1).then(take).catch(() => { /* The next try is soon. */ });
    }, 30000);
    return () => clearInterval(timer);
  }, [screen, take]);

  // The camp keeps its fire under the words, so it is told how far down the screen they reach right now.
  const boxes = { intro: useRef<HTMLDivElement>(null), round: useRef<HTMLFormElement>(null), reveal: useRef<HTMLDivElement>(null) };
  const wordsReach = useRef(0.1);
  const measure = useCallback(() => {
    const at = now.current.screen;
    const box = (at === 'round' ? boxes.round : at === 'throw' || at === 'reveal' ? boxes.reveal : boxes.intro).current;
    const high = box?.offsetParent?.clientHeight;
    if (box && high) wordsReach.current = (box.offsetTop + box.offsetHeight) / high;
    life.current?.words(wordsReach.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the three boxes are refs, which never change
  }, []);
  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, screen, round, game, problem]);

  const today = game?.objects.map((id) => objectById(id));
  const object = today?.[round];
  const result = game?.rounds[round];
  const shown = screen === 'reveal' && result ? result : null;
  const rating = shown ? ratingOf(shown.level) : undefined;
  const played = game?.rounds.length ?? 0;
  /** An attribute that is there or not. */
  const flag = (on: boolean) => (on ? '' : undefined);
  const close = screen === 'throw' || screen === 'reveal';

  return (
    <main className="second-life">
      <Camp
        life={life}
        still={still}
        level={shown ? shown.level : null}
        points={total}
        hooks={{ cue: (name, amount) => sound.current?.cue(name, amount), landed: () => {}, revealed: reveal }}
        onKind={() => {
          const { game: playing, screen: at } = now.current;
          if (playing) life.current?.restore(playing.total, at === 'round');
          life.current?.aside(at === 'throw' || at === 'reveal');
          life.current?.words(wordsReach.current);
          if (at === 'results') life.current?.rest(true);
        }}
      />
      <div className="sl-veil" data-thin={flag(close)} />
      <div className="sl-veil sl-veil-low" data-on={flag(close)} />

      {/* Before the first round, and when a player comes back between rounds */}
      <section className="sl-layer" data-away={flag(screen !== 'intro' && screen !== 'loading' && screen !== 'failed')}>
        <div ref={boxes.intro} className="mt-[clamp(4.2rem,11vh,7.5rem)] flex max-w-[40rem] flex-col items-center px-5 text-center">
          {game && <p className="sl-label text-base text-white/85">Daily Game #{String(game.number).padStart(3, '0')}</p>}
          <h1 className="mt-1 font-rammetto leading-none [font-size:clamp(2.8rem,11vw,5.5rem)]">Second Life</h1>
          <p className="mt-4 font-display text-xl font-bold sm:text-2xl">Give everyday objects a second life.</p>
          {/* Someone who comes back in the middle of the day's game has read the rest, and their fire needs the room. */}
          {!played && <p className="mt-2 text-lg text-white/90">Five objects, 30 seconds each. Think of the most creative new use that would really work, and the campfire shows what it is worth.</p>}
          {screen === 'loading' && <p role="status" className="mt-6 text-lg">Lighting the fire…</p>}
          {screen === 'failed' && <button type="button" className="sl-button mt-6" onClick={() => void load()}>Try Again</button>}
          {screen === 'intro' && <button type="button" className="sl-button mt-6" disabled={busy} onClick={() => void begin(played)}>{played ? `Continue With Round ${played + 1}/${ROUNDS}` : 'Play Today’s Game'}</button>}
          {problem && screen !== 'throw' && screen !== 'reveal' && <p role="alert" className="mt-4 text-lg font-bold">{problem}</p>}
          {!played && <p className="mt-5 text-sm text-white/75">An AI scores your answers, so please leave out names and other personal details.</p>}
        </div>
      </section>

      {/* A round: the object, the clock and the one answer */}
      <section className="sl-layer" data-away={flag(screen !== 'round')}>
        <form ref={boxes.round} className="mt-[clamp(3.5rem,8vh,5rem)] flex w-full max-w-[36rem] flex-col items-center px-4 text-center" onSubmit={(event: FormEvent) => { event.preventDefault(); sound.current?.press(); submit(text); }}>
          <div className="sl-label flex w-full items-center justify-between text-base sm:text-lg">
            <span>Round {round + 1}/{ROUNDS}</span>
            <span role="timer" aria-label={`${left} seconds left`} className="font-rammetto text-3xl tabular-nums" style={{ color: left <= 5 ? '#F5A49B' : undefined }}>{left}</span>
            <span>Total {shownTotal}</span>
          </div>
          <div className="relative mt-1 aspect-square h-[clamp(6.5rem,21vh,10.5rem)]">
            <svg key={`${round}-${clock.endsAt}`} viewBox="0 0 160 160" className="sl-ring absolute inset-0 h-full w-full -rotate-90" data-late={flag(left <= 5)} aria-hidden="true" style={{ ['--around' as string]: AROUND }}>
              <circle className="sl-ring-track" cx="80" cy="80" r="74" />
              <circle className="sl-ring-left" cx="80" cy="80" r="74" style={{ animationDuration: `${ROUND_SECONDS}s`, animationDelay: `${clock.had - ROUND_SECONDS}s`, animationPlayState: screen === 'round' ? 'running' : 'paused' }} />
            </svg>
            {object && <ObjectPicture id={object.id} still={still} resting={screen !== 'round'} className="absolute inset-[8%] h-[84%] w-[84%]" />}
          </div>
          <h2 className="mt-2 font-rammetto leading-tight [font-size:clamp(1.7rem,6.5vw,2.6rem)]">{object?.name}</h2>
          <p className="text-lg sm:text-xl">Give this object a second life.</p>
          <div className="mt-3 flex w-full gap-2">
            <input ref={input} className="sl-input" value={text} maxLength={MAX_ANSWER} onChange={(event) => setText(event.target.value)} placeholder="A new use for it" aria-label={object ? `Your new use for the ${object.name}` : 'Your answer'} autoComplete="off" autoCapitalize="sentences" enterKeyHint="send" disabled={screen !== 'round'} />
            <button type="submit" className="sl-button" disabled={screen !== 'round'}>Submit</button>
          </div>
        </form>
      </section>

      {/* The throw: the words are out of the way */}
      <section className="sl-layer justify-end" data-away={flag(screen !== 'throw')}>
        <div className="mb-[max(1.5rem,env(safe-area-inset-bottom))] flex w-full max-w-[40rem] flex-col items-center gap-2 px-4 text-center">
          <p dir="auto" className="text-lg font-bold [overflow-wrap:anywhere] sm:text-xl">{sent ? `“${sent}”` : 'No answer this round'}</p>
          {problem
            ? <><p role="alert" className="text-lg font-bold">{problem}</p><button type="button" className="sl-button" onClick={() => void score(round, sent)}>Try Again</button></>
            : <div className="flex min-h-11 items-center gap-3">
              <p role="status" className="text-base text-white/85">{waiting ? 'The fire is making up its mind…' : ''}</p>
              {life.current && <button type="button" className="sl-plain" onClick={() => life.current?.skip()}>Skip</button>}
            </div>}
        </div>
      </section>

      {/* What the answer earned, once the fire has stopped climbing */}
      <section className="sl-layer justify-between" data-away={flag(screen !== 'reveal')}>
        <div ref={boxes.reveal} className="mt-[clamp(3.6rem,9vh,6rem)] flex flex-col items-center px-4 text-center">
          <p className="sl-label text-base sm:text-lg">Round {round + 1}/{ROUNDS}</p>
          {/* The two lines keep their room while they are empty, so the camp knows how far down the words will reach. */}
          <p key={shown ? round : 'empty'} className={`sl-rating mt-1 [font-size:clamp(2.7rem,12vw,6.5rem)] ${shown ? '' : 'invisible'}`} style={{ color: shown?.level ? colorOf(shown.level) : '#d8d5e0' }} aria-hidden="true">
            {[...(shown ? rating?.name ?? 'No Score' : '0')].map((letter, i) => <span key={i} style={{ animationDelay: `${i * 55}ms` }}>{letter === ' ' ? '\u00a0' : letter}</span>)}
          </p>
          <p key={shown ? `points ${round}` : 'no points'} className={`mt-1 font-rammetto [font-size:clamp(1.9rem,7vw,3.4rem)] ${shown ? 'sl-rise' : 'invisible'}`} style={{ animationDelay: '.45s' }} aria-hidden="true">+{shown?.points ?? 0}</p>
          <p role="status" className="sr-only">{shown ? `${rating?.name ?? 'No score'}, plus ${shown.points} points. ${shown.reason}` : ''}</p>
        </div>
        <div className="mb-[max(1.5rem,env(safe-area-inset-bottom))] flex w-full max-w-[40rem] flex-col items-center gap-4 px-4 text-center">
          {shown && <p dir="auto" className="sl-rise text-lg font-semibold sm:text-xl" style={{ animationDelay: '.7s' }}>{shown.reason}</p>}
          {problem && <p role="alert" className="text-lg font-bold">{problem}</p>}
          <div className="flex items-center gap-4">
            <span className="sl-label text-base">Total {shownTotal}</span>
            <button ref={onward} type="button" className="sl-button" disabled={busy || screen !== 'reveal'} onClick={() => { if (round + 1 < ROUNDS) void begin(round + 1); else { sound.current?.press(); showResults(); } }}>{round + 1 < ROUNDS ? 'Next Round' : 'See My Results'}</button>
          </div>
        </div>
      </section>

      {screen === 'results' && game && (
        <Results
          game={game}
          results={results}
          still={still}
          nextAt={nextAt}
          onNewDay={() => {
            life.current?.rest(false);
            life.current?.next();
            life.current?.aside(false);
            void load();
          }}
        />
      )}

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" aria-label="Ignite home" className="brand-name flex items-center gap-2 font-rammetto text-xl text-white"><img src="/mascots/Logo.png" width="32" height="32" alt="" />Ignite</Link>
        <button
          type="button"
          className="sl-plain flex h-11 w-11 items-center justify-center !p-0"
          aria-pressed={soundOn}
          aria-label="Sound"
          title={soundOn ? 'Turn Sound Off' : 'Turn Sound On'}
          onClick={() => { const next = !soundOn; setSoundOn(next); sound.current?.setOn(next); if (next) sound.current?.press(); }}
        >
          {soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
        </button>
      </header>
      {game?.practice && <p className="absolute bottom-1 left-2 text-xs text-white/70">Practice scoring, on this computer only</p>}
    </main>
  );
}
