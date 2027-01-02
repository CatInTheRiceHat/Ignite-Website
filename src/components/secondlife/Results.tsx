import { useEffect, useRef, useState } from 'react';
import { objectById } from '../../secondlife/shared/objects';
import type { GameView, ResultsView } from '../../secondlife/shared/protocol';
import { colorOf, MAX_SCORE, ratingOf, type Level } from '../../secondlife/shared/ratings';
import { shareText } from '../../secondlife/shared/score';
import ObjectPicture from './ObjectPicture';
import ScoreCurve from './ScoreCurve';

// The end of the day's game: the total, where it stands among everyone who finished today, each round again, and words to share.
// Every number about other players comes from the server's count of finished games. None is made up here.

const two = (value: number) => String(value).padStart(2, '0');
/** Hours, minutes and seconds until a moment. */
function useCountdown(until: number) {
  const [left, setLeft] = useState(() => Math.max(0, until - Date.now()));
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, until - Date.now())), 500);
    return () => clearInterval(timer);
  }, [until]);
  const seconds = Math.ceil(left / 1000);
  return { over: left <= 0, words: `${two(Math.floor(seconds / 3600))}:${two(Math.floor((seconds % 3600) / 60))}:${two(seconds % 60)}` };
}

export function FlameIcon({ level, size = 44 }: { level: Level; size?: number }) {
  return (
    <svg viewBox="0 0 48 60" width={size} height={size * 1.25} aria-hidden="true">
      <path d="M24 3c5 12 18 20 18 36a18 18 0 0 1-36 0c0-9 5-14 8-20 2 6 4 8 7 9-1-9 0-17 3-25Z" fill={level ? colorOf(level) : 'none'} stroke={level ? 'none' : '#fff'} strokeOpacity=".6" strokeWidth="2.5" strokeDasharray={level ? undefined : '4 5'} strokeLinejoin="round" />
      {level > 0 && <path d="M24 26c3 7 9 11 9 19a9 9 0 0 1-18 0c0-4 2-7 4-10 1 3 2 4 3 4 0-5 0-9 2-13Z" fill="#fff" fillOpacity=".55" />}
    </svg>
  );
}

export default function Results({ game, results, still, nextAt, onNewDay }: {
  game: GameView;
  results: ResultsView | undefined;
  still: boolean;
  /** When tomorrow's game starts, on this computer's clock. */
  nextAt: number;
  onNewDay: () => void;
}) {
  const [picked, setPicked] = useState(0);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const heading = useRef<HTMLHeadingElement>(null);
  const countdown = useCountdown(nextAt);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const round = game.rounds[picked];
  const stats = results?.rounds[picked];
  const object = round ? objectById(round.object) : undefined;
  const beaten = results?.beaten ?? null;
  const words = shareText({ number: game.number, total: game.total, levels: game.rounds.map((item) => item.level), beaten });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(words);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <div className="sl-results">
      <div className="mx-auto flex w-full max-w-[44rem] flex-col items-center px-5 pb-16 pt-20 text-center sm:pt-24">
        <p className="sl-label text-base text-white/85">Second Life #{String(game.number).padStart(3, '0')}</p>
        <h1 ref={heading} tabIndex={-1} className="mt-2 font-rammetto leading-none text-white outline-none [font-size:clamp(3.4rem,15vw,6.5rem)]">
          {game.total}<span className="text-white/60 [font-size:.45em]"> / {MAX_SCORE}</span>
        </h1>

        <div className="mt-8 w-full">
          <ScoreCurve histogram={results?.histogram ?? null} players={results?.players ?? 0} score={game.total} />
        </div>
        {beaten !== null && <p className="sl-rise mt-5 font-display text-xl font-bold sm:text-2xl" style={{ animationDelay: '2.1s' }}>You scored higher than {beaten}% of today’s players!</p>}

        <h2 className="sl-label mt-12 text-base text-white/85">Your Five Rounds</h2>
        <div className="mt-3 flex w-full max-w-[26rem] justify-between">
          {game.rounds.map((item, i) => (
            <button key={i} type="button" className="sl-flame" aria-pressed={i === picked} aria-label={`Round ${i + 1}: ${ratingOf(item.level)?.name ?? 'No Score'}, ${item.points} points`} onClick={() => setPicked(i)}>
              <FlameIcon level={item.level} />
              <span>+{item.points}</span>
            </button>
          ))}
        </div>
        {round && object && (
          <div key={picked} className="sl-rise mt-5 flex w-full flex-col items-center">
            <ObjectPicture id={object.id} still={still} className="h-28 w-28" />
            <p className="sl-label text-sm text-white/80">Round {picked + 1}/5</p>
            <p className="font-rammetto text-2xl">{object.name}</p>
            <p className="mt-3 text-lg text-white/80">Your answer</p>
            <p dir="auto" className="max-w-[34rem] text-xl font-bold [overflow-wrap:anywhere]">{round.answer ? `“${round.answer}”` : 'No answer'}</p>
            <p className="mt-4 font-rammetto text-3xl uppercase" style={{ color: round.level ? colorOf(round.level) : '#d8d5e0' }}>{ratingOf(round.level)?.name ?? 'No Score'} <span className="text-white">+{round.points}</span></p>
            <p dir="auto" className="mt-2 max-w-[34rem] text-lg">{round.reason}</p>
            {stats && stats.similar !== null && <p className="mt-3 text-base text-white/85">{stats.similar === 0 ? 'No other player had this idea today.' : `${stats.similar}% of the other players had a similar idea.`}</p>}
            {stats && stats.ideas.length > 0 && <>
              <h3 className="sl-label mt-6 text-sm text-white/80">Ideas From Other Players</h3>
              <ul className="mt-2 flex max-w-[34rem] flex-col gap-1 text-lg">
                {stats.ideas.map((idea) => <li key={idea} dir="auto">{idea}</li>)}
              </ul>
            </>}
          </div>
        )}

        <button type="button" className="sl-button mt-12" onClick={() => void copy()}>{copied === 'yes' ? 'Copied' : 'Copy My Result'}</button>
        <p role="status" className="mt-2 min-h-6 text-sm text-white/85">{copied === 'yes' ? 'Your result is copied. It gives away nothing about today’s objects.' : copied === 'failed' ? 'This browser did not allow copying. Select the text below.' : ''}</p>
        <pre className="mt-2 select-all whitespace-pre-wrap text-center font-sans text-base leading-relaxed text-white/90">{words}</pre>

        <div className="mt-12">
          {countdown.over
            ? <button type="button" className="sl-button" onClick={onNewDay}>Play the New Game</button>
            : <><p className="sl-label text-base text-white/85">Next Challenge In</p><p role="timer" className="mt-1 font-rammetto text-4xl tabular-nums">{countdown.words}</p></>}
        </div>
      </div>
    </div>
  );
}
