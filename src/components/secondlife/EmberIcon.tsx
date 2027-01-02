import { useId, useMemo } from 'react';
import { colorOf, type Level } from '../../secondlife/shared/ratings';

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
export default function EmberIcon({ level, size = 44 }: { level: Level; size?: number }) {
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
