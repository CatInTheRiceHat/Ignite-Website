// The accessories for Sol's profile picture: the list, the drawings and how each one sits on him.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error The build script is plain JavaScript.
import { compose, config, drawings, pageFile, solFile, teamSols } from '../../scripts/build-avatar-art.mjs';

type Item = { id: string; slot: string; name: string; frame?: string; head?: string; at?: string; restricted?: string;
  colors: { key: string; default: string; swatches: string }[] };
const plugin = resolve(import.meta.dirname, '../../moodle/local/ignite_avatar');
const maps = JSON.parse(readFileSync(resolve(plugin, 'build/maps.json'), 'utf8'));
const size: number = maps.pixels;
const items: Item[] = config.items;
const hats = items.filter((item) => item.slot === 'headwear');
const scale = config.stage[2] / size;
/** Accessories that are a painting have a PNG instead of an SVG. */
const painting = (item: Item) => resolve(plugin, 'art', item.slot, `${item.id}.png`);
const paintings = items.filter((item) => existsSync(painting(item)));
/** Where a pixel of a map lies in the logo's own coordinates. */
const place = (index: number) => [config.stage[0] + (index % size + .5) * scale, config.stage[1] + (Math.floor(index / size) + .5) * scale];

let art: Record<string, { back: string; front: string }>;
beforeAll(async () => { art = await drawings(); }, 120_000);

describe('the list of accessories', () => {
  it('has 19 hats, each with a drawing and a name of its own', () => {
    expect([items.length, hats.length]).toEqual([19, 19]);
    expect(new Set(items.map((item) => item.id)).size).toBe(19);
    expect(new Set(items.map((item) => item.name)).size).toBe(19);
    for (const item of items) expect(existsSync(resolve(plugin, 'art', item.slot, `${item.id}.svg`)), item.id).toBe(!paintings.includes(item));
  });

  it('is open to everyone', () => {
    expect(items.filter((item) => item.restricted)).toEqual([]);
  });

  it('gives every color a valid default and a set of swatches, and uses each color in the drawing', () => {
    for (const item of items) {
      const used = new Set([...`${art[item.id].back}${art[item.id].front}`.matchAll(/var\(--(c[12])\)/g)].map((match) => match[1]));
      expect([...used].sort(), item.id).toEqual(item.colors.map((color) => color.key).sort());
      for (const color of item.colors) {
        expect(color.default, item.id).toMatch(/^#[0-9a-f]{6}$/);
        expect(config.swatches[color.swatches].length, item.id).toBeGreaterThan(5);
      }
    }
  });

  it('is what the built files were made from', () => {
    expect(readFileSync(resolve(plugin, 'build/art.js'), 'utf8') === pageFile(art), 'run node scripts/build-avatar-art.mjs').toBe(true);
  });
});

describe("Sol in the teams' colors", () => {
  it('has the shape of the original and the official colors of each team', async () => {
    const pixels = (input: string | Buffer) => sharp(input).ensureAlpha().raw().toBuffer();
    const original = await pixels(solFile('original'));
    const made: Record<string, Buffer> = await teamSols();
    expect(Object.keys(made).sort()).toEqual(['candlelings', 'forgelings', 'lanternlings']);
    for (const [team, file] of Object.entries(made)) {
      const data = await pixels(file);
      expect(data.equals(await pixels(solFile(team))), 'run node scripts/build-avatar-art.mjs').toBe(true);
      const wanted: number[][] = [...config.palettes[team], config.eyes].map((hex: string) => hex.match(/\w\w/g)!.map((part) => parseInt(part, 16)));
      let solid = 0, near = 0, moved = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] !== original[i + 3]) moved++;
        if (data[i + 3] !== 255) continue;
        solid++;
        if (wanted.some((color) => Math.hypot(...color.map((value, j) => value - data[i + j])) < 45)) near++;
      }
      expect(moved, team).toBe(0);
      expect(near / solid, team).toBeGreaterThan(.95);
    }
  }, 120_000);
});

describe('the painted hats', () => {
  it('look like the painting itself in their own colors, where it was painted', async () => {
    expect(paintings.length).toBe(19);
    // One that was moved or turned no longer lies on its painting.
    const still = paintings.filter((item) => !item.at);
    expect(still.length).toBe(13);
    for (const item of still) {
      const shown = await sharp(Buffer.from(compose(art, { headwear: item.id, frame: [0, 0, 1920], pixels: 1024 }))).removeAlpha().raw().toBuffer();
      const wanted = await sharp(painting(item)).ensureAlpha().raw().toBuffer();
      let sum = 0, count = 0;
      for (let i = 0; i < 1024 * 1024; i++) if (wanted[i * 4 + 3] === 255) for (let j = 0; j < 3; j++) { sum += Math.abs(shown[i * 3 + j] - wanted[i * 4 + j]); count++; }
      expect(sum / count, item.id).toBeLessThan(1);
    }
  }, 120_000);

  it('leave the tips of his flame at the sides, except under the wizard hat', async () => {
    const heads = Object.fromEntries(hats.map((hat) => [hat.id, hat.head ?? '']));
    expect(Object.entries(heads).filter(([, head]) => head !== 'trimmed')).toEqual([['crown', 'level'], ['flower-crown', ''], ['sprout', ''], ['wizard-hat', 'sloped'], ['top-hat', 'tucked'], ['hijab', '']]);
    const head = await sharp(resolve(plugin, 'build/maps/sol-candlelings-sloped.png')).ensureAlpha().extractChannel(3).raw().toBuffer();
    // Going out from the middle, the top of his head only ever falls away. A tip would make it rise again.
    const top = (x: number) => { for (let y = 0; y < size; y++) if (head[y * size + x] > 128) return y; return size; };
    const middle = Math.round((965 - config.stage[0]) / scale);
    for (const way of [-1, 1]) for (let x = middle, last = 0; top(x) < size; x += way) { expect(top(x), `${x}`).toBeGreaterThanOrEqual(last - 1); last = Math.max(last, top(x)); }
  });
});

describe('every hat', () => {
  /** How much of each pixel something covers. The right half of a layer's map holds that in blue. */
  const cover = async (name: string) => {
    const whole = new Uint8Array(size * size);
    if (!maps.layers[name]) return whole;
    const [left, top, width, height] = maps.layers[name];
    const { data, info } = await sharp(resolve(plugin, 'build/maps', `${name}.png`)).raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) whole[(y + top) * size + x + left] = data[(y * width * 2 + width + x) * info.channels + 2];
    return whole;
  };

  it('leaves Sol a little tucked into the bottom of the circle', () => {
    for (const [name, [x, y, side]] of Object.entries<number[]>(config.frames)) {
      expect(x + side / 2, name).toBe(960);
      // His lowest point is at 1755. The dark edge of his flame is about 90 deep there, so it stays visible.
      const tucked = 1755 - (y + side);
      expect(tucked, name).toBeGreaterThan(10);
      expect(tucked, name).toBeLessThan(40);
    }
  });

  it('is clear of the circle and of both eyes', async () => {
    for (const hat of hats) {
      const [x0, y0, side] = config.frames[hat.frame ?? 'bare'];
      const worn = await cover(`${hat.id}-front`);
      let outside = 0, overEyes = 0;
      for (let i = 0; i < worn.length; i++) {
        if (worn[i] < 25) continue;
        const [x, y] = place(i);
        // A hat that only just fits looks cut off, so it stops short of the edge. Earflaps hang past it, beside Sol.
        if (y < 1100 && Math.hypot(x - x0 - side / 2, y - y0 - side / 2) > side / 2 - 30) outside++;
        if ([800, 1120].some((eye) => ((x - eye) / 58) ** 2 + ((y - 1345) / 98) ** 2 < 1)) overEyes++;
      }
      expect(outside, `${hat.id}: outside the circle`).toBe(0);
      expect(overEyes, `${hat.id}: over an eye`).toBe(0);
    }
  }, 60_000);

  it('leaves no loose bit of his flame beside it: what shows of Sol is one piece', async () => {
    // The flower crown is a thin band across his flame, so he shows above it and between its petals.
    for (const hat of hats.filter((item) => item.id !== 'flower-crown')) {
      const worn = await cover(`${hat.id}-front`);
      const sol = await sharp(resolve(plugin, 'build/maps', `sol-candlelings${hat.head ? `-${hat.head}` : ''}.png`)).ensureAlpha().extractChannel(3).raw().toBuffer();
      const shows = (i: number) => sol[i] * (255 - worn[i]) / 255 > 40;
      const seen = new Uint8Array(size * size);
      let pieces = 0;
      for (let start = 0; start < seen.length; start++) {
        if (seen[start] || !shows(start)) continue;
        const next = [start];
        seen[start] = 1;
        let area = 0;
        while (next.length) {
          const i = next.pop()!;
          area++;
          for (const other of [i - 1, i + 1, i - size, i + size]) if (other >= 0 && other < seen.length && !seen[other] && shows(other)) { seen[other] = 1; next.push(other); }
        }
        // Single pixels at the edge of fur do not count.
        if (area > 20) pieces++;
      }
      expect(pieces, hat.id).toBe(1);
    }
  }, 60_000);

  it('leaves no slit between Sol and a brim that curls round behind him', async () => {
    for (const hat of hats.filter((item) => ['wizard-hat', 'baker-boy-hat', 'top-hat'].includes(item.id))) {
      const worn = await cover(`${hat.id}-front`);
      const sol = await sharp(resolve(plugin, 'build/maps', `sol-candlelings-${hat.head}.png`)).ensureAlpha().extractChannel(3).raw().toBuffer();
      let slit = 0;
      for (let i = 9; i < worn.length - 9; i++) {
        if ((255 - worn[i]) * (255 - sol[i]) < 65025 / 4) continue;
        const near = (from: ArrayLike<number>, way: number) => { for (let k = 1; k <= 9; k++) if (from[i + k * way] > 200) return true; return false; };
        if ((near(worn, -1) && near(sol, 1)) || (near(sol, -1) && near(worn, 1))) slit++;
      }
      // The corner where the two edges meet may hold a few pixels.
      expect(slit, hat.id).toBeLessThan(20);
    }
  }, 60_000);
});