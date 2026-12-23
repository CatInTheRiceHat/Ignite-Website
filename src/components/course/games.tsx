import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Mood, SampleGame, SceneGame, SortGame } from '../../data/samples';

interface GameProps { onDone: () => void; onMood: (mood: Mood) => void }

const primary = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--primary-orange)] px-7 py-3 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';
const choice = 'min-h-12 rounded-2xl border-2 border-orange-200 bg-white px-5 py-3 text-left text-lg font-bold leading-snug text-[var(--text-charcoal)] transition hover:-translate-y-0.5 hover:border-[var(--primary-orange)] hover:bg-orange-50';

function Sort({ game, onDone, onMood }: GameProps & { game: SortGame }) {
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<{ right: boolean; bin: number } | null>(null);
  const item = game.items[index];
  const last = index === game.items.length - 1;
  const pick = (bin: number) => {
    const right = bin === item.bin;
    setResult({ right, bin });
    onMood(right ? 'excited' : 'confused');
    if (right && last) onDone();
  };
  return (
    <div>
      <div aria-hidden="true" className="mb-4 flex gap-2">{game.items.map((entry, i) => <span key={entry.text} className={`h-2.5 flex-1 rounded-full transition-colors ${i < index || (i === index && result?.right) ? 'bg-[var(--primary-orange)]' : 'bg-orange-100'}`} />)}</div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={index} initial={{ x: 60, opacity: 0, rotate: 3 }} animate={{ x: 0, opacity: 1, rotate: 0 }} exit={{ y: -50, opacity: 0, scale: 0.8 }} transition={{ duration: 0.28 }} className="rounded-3xl bg-[var(--text-charcoal)] px-6 py-10 text-center text-2xl font-bold leading-snug text-white">{item.text}</motion.p>
      </AnimatePresence>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {game.bins.map((bin, i) => <button key={bin} type="button" disabled={result?.right} onClick={() => pick(i)} className={`${choice} text-center ${result?.bin === i ? (result.right ? '!border-[var(--primary-orange)] !bg-orange-100' : 'opacity-50') : ''}`}>{bin}</button>)}
      </div>
      <div role="status" className="mt-4 min-h-14 text-lg leading-relaxed">
        {result && (result.right ? item.why : 'Not quite. Look at what the person needs, and try another one.')}
      </div>
      {result?.right && !last && <button type="button" className={primary} onClick={() => { setIndex(index + 1); setResult(null); onMood('normal'); }}>Next one</button>}
    </div>
  );
}

function Scene({ game, onDone, onMood }: GameProps & { game: SceneGame }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [points, setPoints] = useState(0);
  const scene = game.scenes[index];
  const last = index === game.scenes.length - 1;
  const total = game.scenes.length * 2;
  const pick = (i: number) => {
    const { points: earned } = scene.options[i];
    setPicked(i);
    setPoints(points + earned);
    onMood((['worried', 'thinking', 'love'] as const)[earned]);
    if (last) onDone();
  };
  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <span className="text-base font-bold">{game.meter}</span>
        <div role="meter" aria-label={game.meter} aria-valuemin={0} aria-valuemax={total} aria-valuenow={points} className="h-5 flex-1 overflow-hidden rounded-full bg-orange-100">
          <motion.div className="h-full rounded-full bg-[var(--primary-orange)]" initial={false} animate={{ width: `${(points / total) * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 14 }} />
        </div>
      </div>
      <p className="rounded-3xl bg-[var(--text-charcoal)] px-6 py-7 text-xl font-bold leading-snug text-white">{scene.say}</p>
      <div className="mt-4 grid gap-3">
        {scene.options.map((option, i) => <button key={option.text} type="button" disabled={picked !== null} onClick={() => pick(i)} className={`${choice} ${picked === i ? '!border-[var(--primary-orange)] !bg-orange-100' : picked !== null ? 'opacity-50' : ''}`}>{option.text}</button>)}
      </div>
      <p role="status" className="mt-4 min-h-14 text-lg leading-relaxed">{picked !== null && scene.options[picked].reply}</p>
      {picked !== null && !last && <button type="button" className={primary} onClick={() => { setIndex(index + 1); setPicked(null); onMood('normal'); }}>What happens next?</button>}
      {picked !== null && last && points < total && <button type="button" className={primary} onClick={() => { setIndex(0); setPicked(null); setPoints(0); onMood('determined'); }}>Try a different way</button>}
    </div>
  );
}

const jars = [
  { id: 'needs', label: 'Needs', note: 'Food, shoes, the bus' },
  { id: 'wants', label: 'Wants', note: 'Games, going out' },
  { id: 'saved', label: 'Savings', note: 'Later, and surprises' },
] as const;

function Budget({ onDone, onMood }: GameProps) {
  const [coins, setCoins] = useState({ needs: 40, wants: 40, saved: 20 });
  const [played, setPlayed] = useState(false);
  const left = 120 - coins.needs - coins.wants - coins.saved;
  const move = (id: keyof typeof coins, by: number) => {
    setPlayed(false);
    onMood('thinking');
    setCoins({ ...coins, [id]: Math.max(0, coins[id] + by) });
  };
  const short = Math.max(0, 60 - coins.needs);
  const outcome = [
    short === 0 ? 'Food, the bus and new shoes cost 60 coins. You had it covered.' : `Food, the bus and new shoes cost 60 coins, but you planned ${coins.needs}. You are ${short} short.`,
    coins.wants >= 20 ? 'Friday with friends cost 20 coins. It was worth it.' : 'Friday with friends cost 20 coins, so you had to skip it.',
    coins.saved >= 20 ? `Then your bag broke. Fixing it took 15 coins from savings, and you still have ${coins.saved - 15} left for the bike.` : coins.saved >= 15 ? 'Then your bag broke. Savings paid for it, with almost nothing left for the bike.' : 'Then your bag broke. Fixing it costs 15 coins, and your savings could not cover it.',
  ];
  return (
    <div>
      <p className="mb-4 text-center text-xl font-bold" role="status">{left === 0 ? 'Every coin has a job.' : left > 0 ? `${left} coins still need a job.` : `That is ${-left} coins too many.`}</p>
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
        {jars.map((jar) => (
          <div key={jar.id} className="text-center">
            <div aria-hidden="true" className="relative mx-auto h-44 max-w-36 overflow-hidden rounded-b-3xl rounded-t-lg border-4 border-[var(--text-charcoal)] bg-white">
              <motion.div className="absolute inset-x-0 bottom-0 bg-[var(--primary-orange)]" initial={false} animate={{ height: `${Math.min(100, (coins[jar.id] / 80) * 100)}%` }} transition={{ type: 'spring', stiffness: 160, damping: 12 }} />
              <span className="absolute inset-x-0 bottom-3 font-rammetto text-3xl text-[var(--text-charcoal)]">{coins[jar.id]}</span>
            </div>
            <p className="mt-3 font-display text-lg font-bold">{jar.label}</p>
            <p className="min-h-12 text-base leading-snug text-[var(--text-light)]">{jar.note}</p>
            <div className="mt-2 flex justify-center gap-2">
              <button type="button" aria-label={`Take 10 coins out of ${jar.label}`} disabled={coins[jar.id] === 0} onClick={() => move(jar.id, -10)} className="h-12 w-12 rounded-full border-2 border-orange-200 bg-white text-2xl font-bold hover:bg-orange-50 disabled:opacity-40">−</button>
              <button type="button" aria-label={`Put 10 coins into ${jar.label}`} disabled={left <= 0} onClick={() => move(jar.id, 10)} className="h-12 w-12 rounded-full border-2 border-orange-200 bg-white text-2xl font-bold hover:bg-orange-50 disabled:opacity-40">+</button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 text-center"><button type="button" disabled={left !== 0} className={`${primary} disabled:opacity-50`} onClick={() => { setPlayed(true); onDone(); onMood(short === 0 && coins.saved >= 20 ? 'excited' : 'surprised'); }}>Play the month</button></div>
      <ul role="status" className="mt-5 space-y-3 text-lg leading-relaxed">
        {played && outcome.map((line, i) => <motion.li key={line} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.7 }} className="rounded-2xl bg-[var(--bg-cream)] px-5 py-3">{line}</motion.li>)}
      </ul>
      {played && <p className="mt-4 text-lg font-bold">Change your plan and play again. For 120 coins, 50/30/20 is 60, 36 and 24.</p>}
    </div>
  );
}

// Made up numbers: what 1 coin is worth after each pretend year.
const paths = {
  one: [1, 1.5, 2.1, 1.3, 0.6, 0.9, 1.4, 1.9, 1.1, 0.7, 0.8],
  many: [1, 1.08, 1.18, 1.05, 0.93, 1.06, 1.2, 1.33, 1.24, 1.4, 1.52],
  cash: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
};
const places = [
  { id: 'one', label: 'One company' },
  { id: 'many', label: 'A mix of 100 companies' },
  { id: 'cash', label: 'Keep it as cash' },
] as const;

function Invest({ onDone, onMood }: GameProps) {
  const [split, setSplit] = useState({ one: 50, many: 30, cash: 20 });
  const [year, setYear] = useState(0);
  const [playing, setPlaying] = useState(false);
  const still = useReducedMotion();
  const calls = useRef({ onDone, onMood });
  calls.current = { onDone, onMood };
  const left = 100 - split.one - split.many - split.cash;
  const worth = (at: number) => Math.round(split.one * paths.one[at] + split.many * paths.many[at] + split.cash);
  useEffect(() => {
    if (!playing) return;
    if (year === 10) { setPlaying(false); calls.current.onDone(); return; }
    const timer = window.setTimeout(() => {
      calls.current.onMood(worth(year + 1) >= worth(year) ? 'excited' : 'worried');
      setYear(still ? 10 : year + 1);
    }, still ? 0 : 620);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, year, still]);
  const top = Math.max(...paths.one.map((_, i) => worth(i)), 120);
  const points = Array.from({ length: year + 1 }, (_, i) => `${20 + i * 38},${170 - (worth(i) / top) * 150}`);
  const move = (id: keyof typeof split, by: number) => { setYear(0); setSplit({ ...split, [id]: Math.max(0, split[id] + by) }); };
  return (
    <div>
      <ul className="grid gap-3">
        {places.map((place) => (
          <li key={place.id} className="flex items-center gap-3 rounded-2xl bg-[var(--bg-cream)] px-4 py-2">
            <span className="flex-1 text-lg font-bold leading-snug">{place.label}</span>
            <button type="button" aria-label={`Take 10 coins out of ${place.label}`} disabled={playing || split[place.id] === 0} onClick={() => move(place.id, -10)} className="h-12 w-12 rounded-full border-2 border-orange-200 bg-white text-2xl font-bold disabled:opacity-40">−</button>
            <span className="w-12 text-center font-rammetto text-2xl">{split[place.id]}</span>
            <button type="button" aria-label={`Put 10 coins into ${place.label}`} disabled={playing || left <= 0} onClick={() => move(place.id, 10)} className="h-12 w-12 rounded-full border-2 border-orange-200 bg-white text-2xl font-bold disabled:opacity-40">+</button>
          </li>
        ))}
      </ul>
      <div className="mt-5 rounded-3xl bg-[var(--text-charcoal)] p-4 text-white">
        <div className="flex items-baseline justify-between gap-3 text-lg font-bold"><span>Year {year} of 10</span><span className="font-rammetto text-3xl">{left === 0 ? worth(year) : 100 - left} coins</span></div>
        <svg viewBox="0 0 420 180" role="img" aria-label={`After ${year} pretend years, 100 coins became ${worth(year)}`} className="mt-2 w-full">
          <line x1="20" x2="400" y1={170 - (100 / top) * 150} y2={170 - (100 / top) * 150} stroke="#fff" strokeOpacity=".35" strokeDasharray="5 6" />
          <polyline points={points.join(' ')} fill="none" stroke="#F07B2A" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={points[year].split(',')[0]} cy={points[year].split(',')[1]} r="8" fill="#FFF8F0" />
        </svg>
      </div>
      <div className="mt-5 text-center"><button type="button" disabled={playing || left !== 0} className={`${primary} disabled:opacity-50`} onClick={() => { setYear(0); setPlaying(true); }}>{left === 0 ? (year === 10 ? 'Play again' : 'Play ten years') : `${left} coins left to place`}</button></div>
      <p role="status" className="mt-4 min-h-14 text-lg leading-relaxed">{year === 10 && 'The one company jumped the highest and fell the hardest. The mix had bad years too, but no single company could sink it. Cash stayed the same. These numbers are made up, and real markets can turn out very differently.'}</p>
    </div>
  );
}

const audiences = [
  { id: 'runners', label: 'Tired runners', best: 'Ice cold. Ten steps away.', why: 'Runners want it cold and close, and they read it while moving.' },
  { id: 'kids', label: 'Kids after school', best: 'Sour enough to make a face!', why: 'Kids stop for something fun to try with friends.' },
  { id: 'grandparents', label: 'Grandparents in the park', best: 'Fresh lemonade and a seat in the shade.', why: 'A calm sign with big letters and somewhere to sit is hard to walk past.' },
];
const looks = [
  { label: 'Sunny', background: '#F07B2A', color: '#FFFFFF' },
  { label: 'Calm', background: '#FFF8F0', color: '#1A1A2E' },
  { label: 'Bold', background: '#1A1A2E', color: '#FFFFFF' },
];

function Brand({ onDone, onMood }: GameProps) {
  const [who, setWho] = useState(0);
  const [look, setLook] = useState(0);
  const [words, setWords] = useState<number | null>(null);
  const right = words === who;
  const pill = (on: boolean) => `min-h-12 rounded-full border-2 px-5 py-2 text-lg font-bold transition-colors ${on ? 'border-[var(--primary-orange)] bg-orange-100' : 'border-orange-200 bg-white hover:bg-orange-50'}`;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <motion.div key={`${look}-${words}`} initial={{ rotate: -4, scale: 0.94 }} animate={{ rotate: -1.5, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 11 }} style={{ background: looks[look].background, color: looks[look].color }} className="flex min-h-64 flex-col items-center justify-center gap-3 self-start rounded-3xl border-4 border-[var(--text-charcoal)] p-5 text-center shadow-lg">
        <svg viewBox="0 0 80 80" aria-hidden="true" className="h-20 w-20"><circle cx="40" cy="40" r="34" fill="#FFF8F0" stroke="currentColor" strokeWidth="5" />{[0, 45, 90, 135].map((turn) => <line key={turn} x1="14" x2="66" y1="40" y2="40" stroke="#F07B2A" strokeWidth="4" strokeLinecap="round" transform={`rotate(${turn} 40 40)`} />)}</svg>
        <p className="font-rammetto text-3xl leading-snug">Lemonade</p>
        <p className="text-xl font-bold leading-snug">{words === null ? 'Your words go here' : audiences[words].best}</p>
      </motion.div>
      <div className="space-y-5">
        <fieldset><legend className="mb-2 font-display text-lg font-bold">Who is it for?</legend><div className="flex flex-wrap gap-2">{audiences.map((item, i) => <button key={item.id} type="button" aria-pressed={who === i} className={pill(who === i)} onClick={() => { setWho(i); if (words !== null) onMood(words === i ? 'love' : 'thinking'); if (words === i) onDone(); }}>{item.label}</button>)}</div></fieldset>
        <fieldset><legend className="mb-2 font-display text-lg font-bold">What should it look like?</legend><div className="flex flex-wrap gap-2">{looks.map((item, i) => <button key={item.label} type="button" aria-pressed={look === i} className={pill(look === i)} onClick={() => setLook(i)}>{item.label}</button>)}</div></fieldset>
        <fieldset><legend className="mb-2 font-display text-lg font-bold">What does it say?</legend><div className="flex flex-wrap gap-2">{[2, 0, 1].map((i) => <button key={i} type="button" aria-pressed={words === i} className={`${pill(words === i)} !rounded-2xl text-left`} onClick={() => { setWords(i); onMood(i === who ? 'love' : 'thinking'); if (i === who) onDone(); }}>{audiences[i].best}</button>)}</div></fieldset>
        <p role="status" className="min-h-14 text-lg leading-relaxed">{words !== null && (right ? `That would stop them. ${audiences[who].why}` : `Nice sign, but would ${audiences[who].label.toLowerCase()} care? Try different words.`)}</p>
      </div>
    </div>
  );
}

export default function Game({ game, ...props }: GameProps & { game: SampleGame }) {
  return (
    <div>
      <p className="mb-6 text-lg leading-relaxed text-[var(--text-light)]">{game.intro}</p>
      {game.kind === 'sort' && <Sort game={game} {...props} />}
      {game.kind === 'scene' && <Scene game={game} {...props} />}
      {game.kind === 'budget' && <Budget {...props} />}
      {game.kind === 'invest' && <Invest {...props} />}
      {game.kind === 'brand' && <Brand {...props} />}
    </div>
  );
}

