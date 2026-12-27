// The accessories for Sol's profile picture: the list, the drawings and how all 459 pairs sit together.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error The build script is plain JavaScript.
import { config, drawings, pageFile } from '../../scripts/build-avatar-art.mjs';

type Item = { id: string; slot: string; name: string; frame?: string; restricted?: string;
  colors: { key: string; default: string; swatches: string }[] };
const plugin = resolve(import.meta.dirname, '../../moodle/local/ignite_avatar');
const maps = JSON.parse(readFileSync(resolve(plugin, 'build/maps.json'), 'utf8'));
const size: number = maps.pixels;
const items: Item[] = config.items;
const hats = items.filter((item) => item.slot === 'headwear');
const eyewear = items.filter((item) => item.slot === 'eyewear');
const scale = config.stage[2] / size;
/** Where a pixel of a map lies in the logo's own coordinates. */
const place = (index: number) => [config.stage[0] + (index % size + .5) * scale, config.stage[1] + (Math.floor(index / size) + .5) * scale];

describe('the list of accessories', () => {
  it('has 27 hats and 17 pieces of eyewear, each with a drawing and a name of its own', () => {
    expect([hats.length, eyewear.length]).toEqual([27, 17]);
    expect(new Set(items.map((item) => item.id)).size).toBe(44);
    expect(new Set(items.map((item) => item.name)).size).toBe(44);
    for (const item of items) expect(existsSync(resolve(plugin, 'art', item.slot, `${item.id}.svg`)), item.id).toBe(true);
  });

  it('keeps only Tiny Sol for the co-founders', () => {
    expect(items.filter((item) => item.restricted).map((item) => [item.id, item.restricted])).toEqual([['tiny-sol', 'cofounder']]);
  });

  it('gives every color a valid default and a set of swatches, and uses each color in the drawing', () => {
    const art = drawings();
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
    expect(readFileSync(resolve(plugin, 'build/art.js'), 'utf8') === pageFile(drawings()), 'run node scripts/build-avatar-art.mjs').toBe(true);
  });
});

describe('all 459 pairs', () => {
  const covered = new Map<string, Uint8Array>();
  beforeAll(async () => {
    for (const item of items) {
      const whole = new Uint8Array(size * size);
      for (const name of [`${item.id}-back`, `${item.id}-front`, `${item.id}-front-candlelings`]) {
        if (!maps.layers[name]) continue;
        const [left, top, width, height] = maps.layers[name];
        const { data, info } = await sharp(resolve(plugin, 'build/maps', `${name}.png`)).raw().toBuffer({ resolveWithObject: true });
        // The right half of a map holds how much each pixel is covered, in blue.
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const at = (y + top) * size + x + left;
          whole[at] = Math.max(whole[at], data[(y * width * 2 + width + x) * info.channels + 2]);
        }
      }
      covered.set(item.id, whole);
    }
  }, 60_000);

  it('tuck Sol a little into the bottom of the circle', () => {
    for (const [name, [x, y, side]] of Object.entries<number[]>(config.frames)) {
      expect(x + side / 2, name).toBe(960);
      // His lowest point is at 1755, or 1782 in a hijab. The dark edge of his flame is about 90 deep there, so it stays visible.
      const tucked = 1755 - (y + side);
      expect(tucked, name).toBeGreaterThan(name === 'wrapped' ? -50 : 10);
      expect(tucked, name).toBeLessThan(40);
    }
  });

  it('keep a hat clear of the circle, leave both eyes free and keep eyewear centered on them', () => {
    let pairs = 0;
    for (const hat of hats) for (const glasses of eyewear) {
      pairs++;
      const pair = `${hat.id} with ${glasses.id}`;
      const [x0, y0, side] = config.frames[hat.frame ?? 'bare'];
      const [head, face] = [covered.get(hat.id)!, covered.get(glasses.id)!];
      let outside = 0, overEyes = 0, hidden = 0, worn = 0, left = Infinity, right = -Infinity;
      for (let i = 0; i < head.length; i++) {
        if (head[i] < 25 && face[i] < 25) continue;
        const [x, y] = place(i);
        const reach = Math.hypot(x - x0 - side / 2, y - y0 - side / 2);
        // A hat that only just fits looks cut off, so it stops short of the edge. A hijab goes round Sol and is tucked in below with him.
        const tucked = hat.frame === 'wrapped' && y > 1500 && face[i] < 25;
        if (!tucked && reach > side / 2 - (head[i] >= 25 && y < 1300 ? 30 : 0)) outside++;
        if (head[i] >= 25 && [800, 1120].some((eye) => ((x - eye) / 58) ** 2 + ((y - 1345) / 98) ** 2 < 1)) overEyes++;
        if (face[i] < 25) continue;
        worn++;
        if (head[i] >= 60) hidden++;
        left = Math.min(left, x); right = Math.max(right, x);
      }
      expect(outside, `${pair}: outside the circle`).toBe(0);
      expect(overEyes, `${pair}: hat over an eye`).toBe(0);
      // A hijab, earflaps and headphones cover the ends of a strap. Nothing hides the eyewear itself.
      expect(hidden / worn, `${pair}: eyewear hidden`).toBeLessThan(.3);
      // A monocle is for one eye, and the strap of an eye patch runs across.
      if (!['monocle', 'eye-patch'].includes(glasses.id)) expect(Math.abs((left + right) / 2 - 960), `${pair}: off center`).toBeLessThan(6);
    }
    expect(pairs).toBe(459);
  }, 60_000);
});