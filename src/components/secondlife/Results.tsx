import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { objectById } from '../../secondlife/shared/objects';
import type { GameView, ResultsView } from '../../secondlife/shared/protocol';
import { colorOf, MAX_SCORE, ratingOf, type Level } from '../../secondlife/shared/ratings';
import { shareText } from '../../secondlife/shared/score';
import ObjectPicture from './ObjectPicture';
import ScoreCurve from './ScoreCurve';

// The end of the day's game: the total, where it stands on the day's curve, each round again, and words to share. It lies over the
// camp, which shows through a dark layer. While few players have finished, the curve leans on a typical day and the page says so.
// The total, the curve and the five rounds fit on one screen together, whatever its size. The rest is a short scroll further down.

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

const EMBER = { file: '/second%20life/ember.webp?v=1', wide: 270, tall: 313 };
const parts = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255);
const toward = (from: number[], to: number, much: number) => from.map((value) => value + (to - value) * much);
/**
 * The Ember logo is three flames, one inside the other. Its red and blue added up tell them apart: up to 0.54 is the outer flame,
 * around 0.6 the middle one, from 0.77 the heart. Each gets a shade of the rating's color: the color itself outside, lighter
 * toward the heart. These are the three lists an SVG filter needs for that, one for red, green and blue.
 */
function emberShades(color: string) {
  const base = parts(color);
  const stops: [number, number[]][] = [[0.43, toward(base, 0, 0.14)], [0.53, base], [0.585, toward(base, 1, 0.42)], [0.65, toward(base, 1, 0.5)], [0.77, toward(base, 1, 0.8)], [0.89, toward(base, 1, 0.93)]];
  return [0, 1, 2].map((channel) => Array.from({ length: 51 }, (_, i) => {
    const x = i / 50;
    const next = stops.findIndex(([at]) => at >= x);
    if (next === 0) return stops[0][1][channel];
    if (next < 0) return stops[stops.length - 1][1][channel];
    const [[fromAt, from], [toAt, to]] = [stops[next - 1], stops[next]];
    return from[channel] + ((to[channel] - from[channel]) * (x - fromAt)) / (toAt - fromAt);
  }).map((value) => value.toFixed(3)).join(' '));
}

/** The Ember logo in the color of a rating. An answer that earned nothing gets an ash grey one. */
export function EmberIcon({ level, size = 44 }: { level: Level; size?: number }) {
  const paint = useId().replace(/:/g, '');
  const [red, green, blue] = useMemo(() => emberShades(colorOf(level)), [level]);
  return (
    <svg viewBox={`0 0 ${EMBER.wide} ${EMBER.tall}`} width={size} height={(size * EMBER.tall) / EMBER.wide} aria-hidden="true">
      <filter id={paint} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
        <feColorMatrix type="matrix" values="0.5 0 0.5 0 0  0.5 0 0.5 0 0  0.5 0 0.5 0 0  0 0 0 1 0" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues={red} />
          <feFuncG type="table" tableValues={green} />
          <feFuncB type="table" tableValues={blue} />
        </feComponentTransfer>
      </filter>
      <image href={EMBER.file} width={EMBER.wide} height={EMBER.tall} filter={`url(#${paint})`} opacity={level ? 1 : 0.7} />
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
  const typical = results?.typical ?? false;
  // What a player shares says nothing about other players until the day's curve is its own.
  const words = shareText({ number: game.number, total: game.total, levels: game.rounds.map((item) => item.level), beaten: typical ? null : beaten });
  const last = game.rounds.length - 1;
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
      <div className="mx-auto flex w-full max-w-[44rem] flex-col items-center px-5 pb-10 text-center">
        <div className="sl-first">
          <p className="sl-label text-base text-white/85">Second Life #{String(game.number).padStart(3, '0')}</p>
          <h1 ref={heading} tabIndex={-1} className="mt-1 font-rammetto leading-none text-white outline-none [font-size:clamp(3rem,min(14vw,12dvh),5.75rem)]">
            {game.total}<span className="text-white/60 [font-size:.45em]"> / {MAX_SCORE}</span>
          </h1>
          <ScoreCurve histogram={results?.histogram ?? null} players={results?.players ?? 0} typical={typical} score={game.total} />
          {beaten !== null && <p className="sl-rise mt-2 font-display text-xl font-bold sm:text-2xl" style={{ animationDelay: '2.1s' }}>{typical ? `Higher than about ${beaten}% of typical games.` : `You scored higher than ${beaten}% of today’s players!`}</p>}

          <h2 className="sl-label mt-5 text-base text-white/85">Your Five Rounds</h2>
          <div className="mt-1 flex w-full max-w-[26rem] justify-between">
          {game.rounds.map((item, i) => (
            <button key={i} type="button" className="sl-flame" aria-pressed={i === picked} aria-label={`Round ${i + 1}: ${ratingOf(item.level)?.name ?? 'No Score'}, ${item.points} points`} onClick={() => setPicked(i)}>
              <EmberIcon level={item.level} />
              <span>+{item.points}</span>
            </button>
          ))}
          </div>
        </div>
        {round && object && (
          <div className="flex w-full flex-col items-center">
            {/* The arrows stay where they are from one answer to the next, so they can be pressed again and again. */}
            <div className="flex w-full items-center justify-center gap-5 sm:gap-8">
              <button type="button" className="sl-arrow" aria-label="Previous Answer" disabled={picked <= 0} onClick={() => setPicked(picked - 1)}><ChevronLeft aria-hidden="true" /></button>
              <ObjectPicture id={object.id} still={still} className="-my-1 h-24 w-24" />
              <button type="button" className="sl-arrow" aria-label="Next Answer" disabled={picked >= last} onClick={() => setPicked(picked + 1)}><ChevronRight aria-hidden="true" /></button>
            </div>
          <div key={picked} className="sl-rise flex w-full flex-col items-center">
            <p className="sl-label text-sm text-white/80">Round {picked + 1}/5</p>
            <p className="font-rammetto text-2xl">{object.name}</p>
            <p className="mt-2 text-lg text-white/80">Your answer</p>
            <p dir="auto" className="max-w-[34rem] text-xl font-bold [overflow-wrap:anywhere]">{round.answer ? `“${round.answer}”` : 'No answer'}</p>
            <p className="mt-2 font-rammetto text-3xl uppercase" style={{ color: round.level ? colorOf(round.level) : '#d8d5e0' }}>{ratingOf(round.level)?.name ?? 'No Score'} <span className="text-white">+{round.points}</span></p>
            <p dir="auto" className="mt-1 max-w-[34rem] text-lg">{round.reason}</p>
            {stats && stats.similar !== null && <p className="mt-2 text-base text-white/85">{stats.similar === 0 ? 'No other player had this idea today.' : `${stats.similar}% of the other players had a similar idea.`}</p>}
            {stats && stats.ideas.length > 0 && <>
              <h3 className="sl-label mt-4 text-sm text-white/80">Ideas From Other Players</h3>
              <ul className="mt-1 flex max-w-[34rem] flex-col gap-1 text-lg">
                {stats.ideas.map((idea) => <li key={idea} dir="auto">{idea}</li>)}
              </ul>
            </>}
          </div>
          </div>
        )}

        {/* The button says Copied by itself, so nothing is written under it. Only a browser that refuses to copy gets a line, because then the text has to be selected by hand. */}
        <button type="button" className="sl-button mt-3" onClick={() => void copy()}>{copied === 'yes' ? 'Copied' : 'Copy My Result'}</button>
        <p role="status" className={copied === 'failed' ? 'mt-3.5 text-sm text-white/85' : 'sr-only'}>{copied === 'yes' ? 'Your result is copied.' : copied === 'failed' ? 'This browser did not allow copying. Select the text below.' : ''}</p>
        <pre className="mt-3.5 select-all whitespace-pre-wrap text-center font-sans text-base leading-relaxed text-white/90">{words}</pre>

        <div className="mt-7">
          {countdown.over
            ? <button type="button" className="sl-button" onClick={onNewDay}>Play the New Game</button>
            : <><p className="sl-label text-base text-white/85">Next Challenge In</p><p role="timer" className="mt-1 font-rammetto text-4xl tabular-nums">{countdown.words}</p></>}
        </div>
      </div>
    </div>
  );
}
