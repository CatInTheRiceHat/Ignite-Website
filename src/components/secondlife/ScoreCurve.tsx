import { useId, useMemo } from 'react';
import { MAX_SCORE, RATINGS } from '../../secondlife/shared/ratings';
import { curveAt, playersIn, scoreCurve, type Histogram } from '../../secondlife/shared/score';

// The day's scores as one curve: how many players ended on each total, and where this player stands on it.
// The server sends what to draw. While few have finished it is a typical day with the day's finished games mixed in, and the
// words under the curve say so. Once enough have finished it is the day's own players alone.

const [WIDE, TALL, SIDE, TOP, BASE] = [640, 268, 30, 44, 228];
const across = (score: number) => SIDE + (Math.min(MAX_SCORE, Math.max(0, score)) / MAX_SCORE) * (WIDE - SIDE * 2);
const up = (share: number) => BASE - share * (BASE - TOP);

export default function ScoreCurve({ histogram, players, typical, score }: {
  /** Null until the server has answered. */
  histogram: Histogram | null;
  /** How many games have finished today. */
  players: number;
  /** True while the curve still leans on a typical day. */
  typical: boolean;
  score: number;
}) {
  const paint = useId().replace(/:/g, '');
  const curve = useMemo(() => (histogram && playersIn(histogram) ? scoreCurve(histogram) : null), [histogram]);
  const line = curve?.map((share, i) => `${i ? 'L' : 'M'}${across((i / (curve.length - 1)) * MAX_SCORE).toFixed(1)} ${up(share).toFixed(1)}`).join('') ?? '';
  const you = { x: across(score), y: curve ? up(curveAt(curve, score)) : BASE };
  // The word YOU stays inside the picture when the score is at either end.
  const anchor = you.x < 70 ? 'start' : you.x > WIDE - 70 ? 'end' : 'middle';
  const labelX = anchor === 'start' ? you.x - 8 : anchor === 'end' ? you.x + 8 : you.x;
  const labelY = Math.max(16, Math.min(you.y - 24, TOP - 8 + (you.y - TOP) * 0.5));

  return (
    <figure className="sl-curve">
      {/* On a short screen the picture gets less high and keeps its shape, so that the results still fit. */}
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} style={{ aspectRatio: `${WIDE} / ${TALL}` }} className="block overflow-visible" role="img" aria-label={!curve ? `Your score is ${score} out of ${MAX_SCORE}.` : typical ? `The scores of a typical day as a curve from 0 to ${MAX_SCORE}. Your score is ${score}.` : `The scores of today’s ${players} players as a curve from 0 to ${MAX_SCORE}. Your score is ${score}.`}>
        <defs>
          <linearGradient id={`${paint}-line`} gradientUnits="userSpaceOnUse" x1={SIDE} x2={WIDE - SIDE} y1="0" y2="0">
            {RATINGS.map((rating, i) => <stop key={rating.id} offset={i / (RATINGS.length - 1)} stopColor={rating.color} />)}
          </linearGradient>
          <linearGradient id={`${paint}-fade`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#fff" stopOpacity=".08" /></linearGradient>
          <mask id={`${paint}-mask`}><rect x="0" y="0" width={WIDE} height={TALL} fill={`url(#${paint}-fade)`} /></mask>
        </defs>
        {/* The scale: 0 to 500 */}
        <line x1={SIDE} x2={WIDE - SIDE} y1={BASE} y2={BASE} stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
        {[0, 100, 200, 300, 400, 500].map((tick) => (
          <g key={tick}>
            <line x1={across(tick)} x2={across(tick)} y1={BASE} y2={BASE + 7} stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
            <text x={across(tick)} y={BASE + 28} textAnchor="middle" fill="#fff" fillOpacity=".85" fontSize="16" fontWeight="700">{tick}</text>
          </g>
        ))}
        {curve ? <>
          <path className="sl-curve-fill" d={`${line}L${across(MAX_SCORE)} ${BASE}L${across(0)} ${BASE}Z`} fill={`url(#${paint}-line)`} mask={`url(#${paint}-mask)`} />
          <path className="sl-curve-line" d={line} pathLength={1} stroke={`url(#${paint}-line)`} />
        </> : null}
        {/* Where this player stands */}
        <g className={curve ? 'sl-curve-you' : undefined}>
          <line x1={you.x} x2={you.x} y1={BASE} y2={curve ? labelY + 8 : BASE - 26} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 7" />
          <text x={labelX} y={curve ? labelY : BASE - 36} textAnchor={anchor} fill="#fff" fontSize="17" fontWeight="800" letterSpacing="1.5">YOU</text>
        </g>
        <circle className={curve ? 'sl-curve-glow' : undefined} cx={you.x} cy={you.y} r="15" fill="#fff" opacity=".5" />
        <circle className={curve ? 'sl-curve-you' : undefined} cx={you.x} cy={you.y} r="7.5" fill="#fff" stroke="#2a1b6c" strokeWidth="2.5" />
      </svg>
      <figcaption className="mt-1 text-center text-sm text-white/80">
        {!curve ? '\u00a0' : typical ? `A typical day’s scores, from 0 to ${MAX_SCORE}. Today’s own curve takes over as more players finish: ${players} so far.` : `Total score, from 0 to ${MAX_SCORE}. The higher the curve, the more players ended there.`}
      </figcaption>
    </figure>
  );
}
