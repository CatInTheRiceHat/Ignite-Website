import { useEffect, useMemo, useRef, useState } from 'react';
import Camp from '../components/secondlife/Camp';
import Results from '../components/secondlife/Results';
import type { Life } from '../components/secondlife/scene/lifeScene';
import { THROWS } from '../components/secondlife/scene/throws';
import { OBJECTS } from '../secondlife/shared/objects';
import type { GameView, ResultsView } from '../secondlife/shared/protocol';
import { pointsFor, RATINGS, type Level } from '../secondlife/shared/ratings';
import { dayCurve, percentBeaten, type Histogram } from '../secondlife/shared/score';
import '../components/secondlife/secondlife.css';

// Only for development (see App.tsx): every throw, every fire and the results screen, each on its own.
// Nothing here talks to the server, and every number on this page is made up.

const button = 'rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-[var(--text-charcoal)]';
const chosen = 'rounded-full bg-[var(--primary-orange)] px-3 py-1 text-sm font-bold text-white';

/** The same made-up numbers every time, so that two looks at this page can be compared. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Made-up days: how many people finished, and how likely each rating was for them (no score first, Inferno last). */
const DAYS = [
  { name: 'First Player', players: 1, odds: [1, 2, 3, 3, 2, 1] },
  { name: 'Few Players', players: 4, odds: [1, 2, 3, 3, 2, 1] },
  { name: 'Small Day', players: 14, odds: [1, 2, 3, 3, 2, 1] },
  { name: 'Busy Day', players: 2400, odds: [1, 2, 3, 3, 2, 1] },
  { name: 'Hard Objects', players: 900, odds: [4, 5, 3, 2, 1, 0.3] },
  { name: 'Two Groups', players: 1200, odds: [5, 1, 0.5, 0.5, 2, 4] },
] as const;
/** Made-up games for the player, as the five ratings of the five rounds. */
const GAMES: Level[][] = [[0, 0, 0, 0, 0], [2, 1, 3, 2, 2], [3, 5, 0, 2, 4], [2, 4, 5, 3, 4], [5, 5, 5, 5, 5]];
const scoreOf = (levels: Level[]) => levels.reduce((sum, level) => sum + pointsFor(level), 0);

/** A whole made-up day for the results screen: the player's game, and everyone else's scores. */
function sampleDay(day: typeof DAYS[number], levels: Level[]): { game: GameView; results: ResultsView } {
  const random = dice(day.players * 31 + 7);
  const all = day.odds.reduce((sum, odd) => sum + odd, 0);
  const one = (): Level => {
    let left = random() * all;
    return day.odds.findIndex((odd) => (left -= odd) < 0) as Level;
  };
  // Most people are steadily good or steadily bad at this, so every made-up player leans one way.
  const histogram: Histogram = {};
  for (let player = 1; player < day.players; player++) {
    const lean = Math.round((random() - 0.5) * 2.4);
    const score = scoreOf(Array.from({ length: 5 }, () => Math.max(0, Math.min(5, one() + lean)) as Level));
    histogram[score] = (histogram[score] ?? 0) + 1;
  }
  const total = scoreOf(levels);
  histogram[total] = (histogram[total] ?? 0) + 1;
  // As on the server: while few have finished, the curve leans on a typical day.
  const curve = dayCurve(histogram);
  const enough = !curve.typical;
  const objects = OBJECTS.slice(0, 5);
  return {
    game: {
      day: '2027-02-11', number: 42, objects: objects.map((object) => object.id), order: [0, 1, 2, 3, 4],
      rounds: objects.map((object, round) => ({
        object: object.id, answer: `A made-up answer for the ${object.name.toLowerCase()}`, level: levels[round], points: pointsFor(levels[round]),
        reason: 'A made-up note about the score, about as long as a real one would be.',
      })),
      current: null, total, done: true, nextInMs: 5 * 3600000,
    },
    results: {
      players: day.players,
      histogram: curve.histogram,
      typical: curve.typical,
      beaten: percentBeaten(curve.histogram, total),
      rounds: objects.map((_, round) => ({
        similar: enough ? [34, 0, 12, 61, 3][round] : null,
        ideas: enough ? ['A made-up idea from another player', 'Another made-up idea'].slice(0, 2 - (round % 2)) : [],
      })),
    },
  };
}

/** Every object's small model in one grid, to see that each one reads at the size the game shows it. */
function ObjectGrid() {
  const [pictures, setPictures] = useState<string[]>();
  useEffect(() => {
    let left = false;
    void import('../components/secondlife/scene/objectModels').then(({ objectPictures }) => objectPictures(OBJECTS.map((object) => object.id), 180)).then((made) => {
      if (!left) setPictures(made);
    }).catch(() => {});
    return () => { left = true; };
  }, []);
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#2a1b6c] px-4 pb-10 pt-32">
      <div className="mx-auto grid max-w-6xl grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-4 text-center text-sm">
        {OBJECTS.map((object, at) => (
          <div key={object.id}>
            {pictures ? <img src={pictures[at]} alt="" className="mx-auto h-24 w-24" /> : <div className="mx-auto h-24 w-24" />}
            {object.name}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SecondLifePreview() {
  const life = useRef<Life | null>(null);
  const [view, setView] = useState<'camp' | 'results' | 'objects'>('camp');
  const [day, setDay] = useState(2);
  const [mine, setMine] = useState(3);
  const sample = useMemo(() => sampleDay(DAYS[day], GAMES[mine]), [day, mine]);
  const nextAt = useMemo(() => Date.now() + sample.game.nextInMs, [sample]);
  const [level, setLevel] = useState<Level>(4);
  const [speed, setSpeed] = useState(1);
  const [aside, setAside] = useState(true);
  const [still, setStill] = useState(false);
  const [held, setHeld] = useState('By The Clock');
  const [note, setNote] = useState('Loading the camp…');
  const [points, setPoints] = useState(0);
  const [words, setWords] = useState(0.1);
  const earned = useRef(level);
  earned.current = level;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[var(--text-charcoal)] text-white">
      <Camp
        key={String(still)}
        life={life}
        still={still}
        level={level}
        points={points}
        onKind={(kind) => {
          setNote(kind === '3d' ? 'Ready.' : 'Showing the flat camp.');
          life.current?.aside(aside);
          // So that a test script can run a throw without pressing the buttons.
          Object.assign(window, { secondLifePreview: life });
        }}
        hooks={{
          cue: (name, amount) => setNote(`Sound: ${name} ${amount.toFixed(1)}`),
          landed: () => { setNote('The log landed.'); life.current?.reveal(earned.current); },
          revealed: (shown) => setNote(`The fire stopped at ${shown ? RATINGS[shown - 1].name : 'nothing'}.`),
        }}
      />
      {view === 'results' && (
        <div className="second-life" translate="no">
          <Results key={`${day} ${mine}`} game={sample.game} results={sample.results} still={still} nextAt={nextAt} onNewDay={() => {}} />
        </div>
      )}
      {view === 'objects' && <ObjectGrid />}
      <div data-preview-bar className="absolute inset-x-0 top-0 z-50 flex flex-col gap-2 bg-black/60 p-3 text-sm">
        <p className="font-bold">Second Life preview (development only). <span className="font-normal" data-note>{view === 'camp' ? note : 'Every number and answer on this screen is made up.'}</span></p>
        <div className="flex flex-wrap items-center gap-2">
          <span>Show:</span>
          {(['camp', 'results', 'objects'] as const).map((name) => <button key={name} type="button" className={name === view ? chosen : button} onClick={() => { setView(name); life.current?.rest(name === 'objects'); }}>{name === 'camp' ? 'Camp' : name === 'results' ? 'Results' : 'Objects'}</button>)}
          {view === 'results' && <>
            <span className="ms-3">Day:</span>
            {DAYS.map(({ name }, at) => <button key={name} type="button" className={at === day ? chosen : button} onClick={() => setDay(at)}>{name}</button>)}
            <span className="ms-3">My score:</span>
            {GAMES.map((levels, at) => <button key={at} type="button" className={at === mine ? chosen : button} onClick={() => setMine(at)}>{scoreOf(levels)}</button>)}
          </>}
        </div>
        {view === 'camp' && <>
        <div className="flex flex-wrap items-center gap-2">
          <span>Throw:</span>
          {THROWS.map((name, kind) => <button key={name} type="button" className={button} onClick={() => life.current?.throwLog(kind)}>{name}</button>)}
          <button type="button" className={button} onClick={() => life.current?.skip()}>Skip</button>
          <button type="button" className={button} onClick={() => life.current?.next()}>Next Round</button>
          <span className="ms-3">Start over with Sol:</span>
          <button type="button" className={button} onClick={() => life.current?.restore(points, false)}>Here</button>
          <button type="button" className={button} onClick={() => life.current?.restore(points, true)}>Away</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span>Fire:</span>
          {(['No Score', ...RATINGS.map((rating) => rating.name)]).map((name, at) => (
            <button key={name} type="button" className={at === level ? chosen : button} onClick={() => { setLevel(at as Level); life.current?.reveal(at as Level); }}>{name}</button>
          ))}
          <span className="ms-3">Speed:</span>
          {[1, 0.5, 0.25, 0.1].map((value) => <button key={value} type="button" className={value === speed ? chosen : button} onClick={() => { setSpeed(value); life.current?.pace(value); }}>{value}×</button>)}
          <button type="button" className={aside ? chosen : button} onClick={() => { setAside(!aside); life.current?.aside(!aside); }}>Camera Close</button>
          <span className="ms-3">Points so far:</span>
          {[0, 100, 250, 400, 500].map((value) => <button key={value} type="button" className={value === points ? chosen : button} onClick={() => { setPoints(value); life.current?.restore(value, true); }}>{value}</button>)}
          <span className="ms-3">Words cover:</span>
          {[[0.1, 'Top Bar'], [0.42, 'Rating'], [0.56, 'Round']].map(([value, name]) => <button key={name} type="button" className={value === words ? chosen : button} onClick={() => { setWords(value as number); life.current?.words(value as number); }}>{name}</button>)}
          <button type="button" className={still ? chosen : button} onClick={() => setStill(!still)}>Flat Camp</button>
          <span className="ms-3">Time of day:</span>
          {([['By The Clock', null, 0], ['Night', 0, 0], ['Sunrise', 0.5, 1], ['Day', 1, 0], ['Sunset', 0.5, 0]] as const).map(([name, value, dawn]) => <button key={name} type="button" className={name === held ? chosen : button} onClick={() => { setHeld(name); life.current?.daylight(value, dawn); }}>{name}</button>)}
        </div>
        </>}
      </div>
    </div>
  );
}
