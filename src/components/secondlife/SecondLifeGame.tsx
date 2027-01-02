import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SECOND_LIFE_SIGN_IN_URL, SECOND_LIFE_SIGN_UP_URL } from '../../lib/links';
import { dayKey, gameNumber } from '../../secondlife/shared/daily';
import { objectById } from '../../secondlife/shared/objects';
import { cleanAnswer, type GameView, type Reply, type ResultsView } from '../../secondlife/shared/protocol';
import { colorOf, FREE_ROUNDS, MAX_ANSWER, ratingOf, ROUND_SECONDS, ROUNDS, type Level } from '../../secondlife/shared/ratings';
import { SceneLoading } from '../SceneLoader';
import { ask, failureWords, GameFailure, needsSignIn, noteSignedIn } from './api';
import Camp from './Camp';
import { useDaylight } from './daylight';
import ObjectPicture from './ObjectPicture';
import Results from './Results';
import type { Life } from './scene/lifeScene';
import { createSound, soundWanted, type Sound } from './sound';
import './secondlife.css';

// The game itself: five rounds, one object each, 30 seconds a round, one answer a round. The server keeps the clock and the score
// (server/secondlife). The first round is open to everyone, the rest to people who are signed in to the Learning Hub. This page shows
// where the game stands, sends each answer once, and lets the camp act out what it earned.

type Screen = 'loading' | 'failed' | 'signin' | 'intro' | 'round' | 'throw' | 'reveal' | 'results';
/** The free round is played: the next one needs a sign-in. */
const usedUp = (game: GameView) => !!game.guest && game.rounds.length >= FREE_ROUNDS;
/** The loading screen gives way to the game after this long, even when the camp is still on its way. */
const LONGEST_WAIT = 8000;
/** How long the camp takes to fade in once it is drawn (Camp.tsx). */
const CAMP_FADE = 700;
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

/** Under a button that asks for a new account: the way in for someone who already has one. */
function LogIn({ className = '' }: { className?: string }) {
  return <p className={`text-base ${className}`}>Already have an account? <a className="inline-block rounded px-1 py-2 font-bold underline underline-offset-4 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#F8DB8A]" href={SECOND_LIFE_SIGN_IN_URL}>Log In</a></p>;
}

export default function SecondLifeGame() {
  const still = useReducedMotion() ?? false;
  /** The daylight and the sunrise of the camp by the player's clock. The dark layer under the words is lighter in the day, and warmer at sunrise. */
  const { day, dawn } = useDaylight();
  const life = useRef<Life | null>(null);
  const sound = useRef<Sound | null>(null);
  if (!sound.current) sound.current = createSound();
  const [screen, setScreen] = useState<Screen>('loading');
  /** The loading screen lies over the page until the game and its camp are both there. */
  const [opening, setOpening] = useState(true);
  const [campReady, setCampReady] = useState(false);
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
  const onward = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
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
    // The camp stays in the picture behind the results, with Sol at the fire.
    setScreen('results');
    life.current?.aside(false);
  }, []);

  /** Puts the page where the player's game stands: a refresh never gives a round back. */
  const load = useCallback(async () => {
    setScreen('loading');
    setProblem('');
    try {
      const reply = await ask({ action: 'state' });
      noteSignedIn(!reply.game.guest);
      take(reply);
      const { done, current } = reply.game;
      setTotal(reply.game.total);
      // The fire is as big as the day's answers have made it, and Sol is away fetching a log while a round is open.
      life.current?.restore(reply.game.total, !done && !!current);
      life.current?.aside(false);
      if (done) showResults();
      else if (current) showRound(current.round, current.leftMs);
      else setScreen(usedUp(reply.game) ? 'signin' : 'intro');
    } catch (failure) {
      if (needsSignIn(failure)) { noteSignedIn(false); setGame(null); setScreen('signin'); return; }
      setProblem(failureWords(failure));
      setScreen('failed');
    }
  }, [take, showRound, showResults]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => { sound.current?.dispose(); sound.current = null; clearTimeout(safety.current); }, []);
  useEffect(() => {
    if (!opening) return;
    const timer = setTimeout(() => setOpening(false), LONGEST_WAIT);
    return () => clearTimeout(timer);
  }, [opening]);
  useEffect(() => {
    if (!opening || screen === 'loading') return;
    // A round that was open before a refresh has its clock running, so the player gets it back at once, camp or not.
    if (screen === 'round') { setOpening(false); return; }
    if (!campReady) return;
    const timer = setTimeout(() => setOpening(false), CAMP_FADE);
    return () => clearTimeout(timer);
  }, [opening, screen, campReady]);
  // The campfire is heard from the title screen on. It is tried the moment the page opens. Most browsers keep a page silent until
  // the visitor has pressed something on the site, and there the fire starts at the first tap, click or key, wherever it lands.
  useEffect(() => {
    const start = () => { sound.current ??= createSound(); sound.current.wake(); };
    sound.current ??= createSound();
    sound.current.early();
    const presses = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;
    presses.forEach((name) => window.addEventListener(name, start, { capture: true, passive: true }));
    return () => presses.forEach((name) => window.removeEventListener(name, start, { capture: true }));
  }, []);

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
      if (needsSignIn(failure)) { void load(); return; }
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
      // The day changed while the round was open, or the player signed out of the Hub: show where that leaves them.
      if (needsSignIn(failure) || (failure instanceof GameFailure && failure.code === 'not_started')) { void load(); return; }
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
    if (opening) return;
    if (screen === 'round') input.current?.focus({ preventScroll: true });
    if (screen === 'reveal') onward.current?.focus({ preventScroll: true });
  }, [screen, round, opening]);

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
  const bar = useRef<HTMLElement>(null);
  const measure = useCallback(() => {
    const at = now.current.screen;
    const close = at === 'throw' || at === 'reveal';
    const box = (at === 'round' ? boxes.round : close ? boxes.reveal : boxes.intro).current;
    const high = box?.offsetParent?.clientHeight;
    if (!box || !high) return;
    // The results lie over the whole camp, so the fire only has to stay clear of the top bar. What an answer earned stands
    // halfway between the top bar and the tip of the flame: the camp keeps as much room under those words as there is over
    // them, and the words then move down to the middle of the room the fire leaves under the logo and the sound button.
    life.current?.words(at === 'results' ? 0.1 : close ? (2 * box.offsetTop + box.offsetHeight) / high - 0.035 : (box.offsetTop + box.offsetHeight) / high);
    if (!close) return;
    const flat = document.querySelector('.second-life [data-flame]');
    const tip = life.current ? life.current.tip() * high : flat ? flat.getBoundingClientRect().top : 0;
    const under = bar.current ? bar.current.offsetHeight - parseFloat(getComputedStyle(bar.current).paddingBottom) : 0;
    boxes.reveal.current!.style.transform = `translateY(${Math.max(0, Math.round((tip + under - box.offsetHeight) / 2 - box.offsetTop))}px)`;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the three boxes are refs, which never change
  }, []);
  useLayoutEffect(() => {
    measure();
    // The camp hears of a new window size a moment after the page does.
    let again = 0;
    const resized = () => { measure(); cancelAnimationFrame(again); again = requestAnimationFrame(measure); };
    window.addEventListener('resize', resized);
    return () => { window.removeEventListener('resize', resized); cancelAnimationFrame(again); };
  }, [measure, screen, round, game, problem, total]);

  // The finished models of the day's objects are fetched ahead, so that each is there when its round begins.
  const todays = game?.objects.join(' ');
  useEffect(() => {
    if (todays) void import('./scene/objectModels').then(({ fetchObjects }) => fetchObjects(todays.split(' '))).catch(() => { /* The game then shows the object's name alone. */ });
  }, [todays]);

  const today = game?.objects.map((id) => objectById(id));
  const object = today?.[round];
  const result = game?.rounds[round];
  const shown = screen === 'reveal' && result ? result : null;
  const rating = shown ? ratingOf(shown.level) : undefined;
  const played = game?.rounds.length ?? 0;
  /** An attribute that is there or not. */
  const flag = (on: boolean) => (on ? '' : undefined);
  const close = screen === 'throw' || screen === 'reveal';

  return (<>
    <main className="second-life" translate="no" {...(opening ? { inert: '' } : {})} style={{ '--sl-day': day, '--sl-dawn': dawn } as CSSProperties}>
      <Camp
        life={life}
        still={still}
        level={shown ? shown.level : null}
        points={total}
        hooks={{ cue: (name, amount) => sound.current?.cue(name, amount), landed: () => {}, revealed: reveal }}
        onKind={() => {
          setCampReady(true);
          const { game: playing, screen: at, round: which } = now.current;
          if (playing) life.current?.restore(playing.total, at === 'round');
          life.current?.aside(at === 'throw' || at === 'reveal');
          measure();
          // The camp started over in the middle of a throw whose score is already known: nothing will report back, so the score shows now.
          const scored = playing?.rounds[which];
          if (at === 'throw' && scored) reveal(scored.level);
        }}
      />
      <div className="sl-veil" data-thin={flag(close)} />
      <div className="sl-veil sl-veil-low" data-on={flag(close)} />

      {/* Before the first round, and when a player comes back between rounds */}
      <section className="sl-layer" data-away={flag(screen !== 'intro' && screen !== 'loading' && screen !== 'failed' && screen !== 'signin')}>
        <div ref={boxes.intro} className="mt-[clamp(max(4.2rem,11vh),31vh-9rem,10rem)] flex max-w-[40rem] flex-col items-center px-5 text-center">
          <p className="sl-label text-base text-white/85">Daily Game #{String(game?.number ?? gameNumber(dayKey())).padStart(3, '0')}</p>
          <h1 className="-mb-[.075em] mt-[calc(.25rem-.075em)] font-rammetto leading-[1.15] [font-size:clamp(2.8rem,11vw,5.5rem)]">Second Life</h1>
          <p className="mt-4 font-display text-xl font-bold sm:text-2xl">Give everyday objects a second life.</p>
          {/* Someone who comes back in the middle of the day's game has read the rest, and their fire needs the room. */}
          {!played && <p className="mt-2 text-lg text-white/90">Five objects, 30 seconds each. Think of the most creative new use that would really work, and the campfire shows what it is worth.</p>}
          {screen === 'loading' && <p role="status" className="mt-6 text-lg">Lighting the fire…</p>}
          {screen === 'failed' && <button type="button" className="sl-button mt-6" onClick={() => void load()}>Try Again</button>}
          {/* The game is a way into the Hub, so someone who is not signed in is asked to make an account first. Log In is for those who have one. */}
          {screen === 'signin' && <>
            <a className="sl-button mt-6" href={SECOND_LIFE_SIGN_UP_URL}>Sign Up to Play</a>
            <p className="mt-3 text-base font-bold">It is free with an Ignite account.</p>
            <LogIn />
          </>}
          {screen === 'intro' && <button type="button" className="sl-button mt-6" disabled={busy} onClick={() => void begin(played)}>{played ? `Continue With Round ${played + 1}/${ROUNDS}` : game?.guest ? 'Play One Round' : 'Play Today’s Game'}</button>}
          {screen === 'intro' && game?.guest && <p className="mt-3 text-base font-bold">Sign in to play all five.</p>}
          {problem && screen !== 'throw' && screen !== 'reveal' && <p role="alert" className="mt-4 text-lg font-bold">{problem}</p>}
          {!played && screen !== 'signin' && <p className="mt-5 text-sm text-white/75">An AI scores your answers, so please leave out names and other personal details.</p>}
        </div>
      </section>

      {/* A round: the object, the clock and the one answer */}
      <section className="sl-layer sl-layer-round" data-away={flag(screen !== 'round')}>
        <form ref={boxes.round} className="sl-round mt-14 flex w-full max-w-[36rem] flex-col items-center px-4 text-center sm:mt-[var(--bar-top)]" onSubmit={(event: FormEvent) => { event.preventDefault(); sound.current?.press(); submit(text); }}>
          {/* The round, the clock and the total. On a wide screen they stand in the top bar's own line, between the logo and the sound
              button; on a phone, right under it. The clock has the middle column to itself, so it is over the middle of the ring
              whatever stands to its left and right. */}
          <div className="sl-label grid h-9 w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center text-base sm:h-11 sm:max-w-[calc(100vw-2*var(--bar-left)-19.5rem)] sm:text-lg">
            <span className="justify-self-start">Round {round + 1}/{ROUNDS}</span>
            <span role="timer" aria-label={`${left} seconds left`} className="relative top-[2px] font-rammetto text-3xl leading-none tabular-nums" style={{ color: left <= 5 ? '#F5A49B' : undefined }}>{left}</span>
            <span className="justify-self-end">Total {shownTotal}</span>
          </div>
          <div className="sl-round-ring relative aspect-square h-[clamp(6.5rem,21vh,10.5rem)]">
            <svg key={`${round}-${clock.endsAt}`} viewBox="0 0 160 160" className="sl-ring absolute inset-0 h-full w-full -rotate-90" data-late={flag(left <= 5)} aria-hidden="true" style={{ ['--around' as string]: AROUND }}>
              <circle className="sl-ring-track" cx="80" cy="80" r="74" />
              <circle className="sl-ring-left" cx="80" cy="80" r="74" style={{ animationDuration: `${ROUND_SECONDS}s`, animationDelay: `${clock.had - ROUND_SECONDS}s`, animationPlayState: screen === 'round' ? 'running' : 'paused' }} />
            </svg>
            {object && <ObjectPicture id={object.id} still={still} resting={screen !== 'round'} className="absolute inset-[8%] h-[84%] w-[84%]" />}
          </div>
          <h2 className="sl-round-name font-rammetto leading-tight [font-size:clamp(1.7rem,6.5vw,2.6rem)]">{object?.name}</h2>
          <p className="text-lg sm:text-xl">Give this object a second life.</p>
          <div className="sl-round-answer flex w-full gap-2">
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
        <div ref={boxes.reveal} className="sl-earned mt-[clamp(3.6rem,9vh,6rem)] flex flex-col items-center px-4 text-center">
          <p className="sl-label text-base sm:text-lg">Round {round + 1}/{ROUNDS}</p>
          {/* The two lines keep their room while they are empty, so the camp knows how far down the words will reach. */}
          <p key={shown ? round : 'empty'} className={`sl-rating [font-size:clamp(2.7rem,12vw,6.5rem)] ${shown ? '' : 'invisible'}`} style={{ color: shown?.level ? colorOf(shown.level) : '#d8d5e0' }} aria-hidden="true">
            {[...(shown ? rating?.name ?? 'No Score' : '0')].map((letter, i) => <span key={i} style={{ animationDelay: `${i * 55}ms` }}>{letter === ' ' ? '\u00a0' : letter}</span>)}
          </p>
          <p key={shown ? `points ${round}` : 'no points'} className={`sl-points font-rammetto [font-size:clamp(1.9rem,7vw,3.4rem)] ${shown ? 'sl-rise' : 'invisible'}`} style={{ animationDelay: '.45s' }} aria-hidden="true">+{shown?.points ?? 0}</p>
          <p role="status" className="sr-only">{shown ? `${rating?.name ?? 'No score'}, plus ${shown.points} points. ${shown.reason}` : ''}</p>
        </div>
        {/* Under the fire there is only the button, and for a visitor the way in under it. Why an answer earned what it did is read out above, and shown with the five rounds at the end. */}
        <div className="mb-[max(clamp(2.5rem,6.5vh,3.5rem),env(safe-area-inset-bottom))] flex w-full max-w-[40rem] flex-col items-center gap-4 px-4 text-center">
          {problem && <p role="alert" className="text-lg font-bold">{problem}</p>}
          {game && usedUp(game)
            ? <><a ref={onward} className="sl-button" href={SECOND_LIFE_SIGN_UP_URL}>Sign Up to Play All Five</a><LogIn className="-mt-3" /></>
            : <button ref={onward} type="button" className="sl-button" disabled={busy || screen !== 'reveal'} onClick={() => { if (round + 1 < ROUNDS) void begin(round + 1); else { sound.current?.press(); showResults(); } }}>{round + 1 < ROUNDS ? 'Next Round' : 'See My Results'}</button>}
        </div>
      </section>

      {screen === 'results' && !opening && game && (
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

      {/* Presses go through the empty part of the bar, to the link back to the Hub that the results put there. */}
      <header ref={bar} className="sl-bar pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between [&>*]:pointer-events-auto">
        <Link to="/" aria-label="Ignite home" className="brand-name flex items-center gap-2 font-rammetto text-xl text-white"><img src="/mascots/Logo.png" width="32" height="32" alt="" />Ignite</Link>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* While a log is thrown and scored, the total so far is in this corner: the Next Round button stands alone under the fire. */}
          {close && game && <span className="sl-label text-base sm:text-lg">Total {shownTotal}</span>}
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
        </div>
      </header>
      {game?.practice && <p className="absolute bottom-1 left-2 text-xs text-white/70">Practice scoring, on this computer only</p>}
    </main>
    {opening && <SceneLoading />}
  </>);
}
