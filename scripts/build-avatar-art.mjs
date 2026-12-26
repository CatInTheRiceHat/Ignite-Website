// Builds Sol's avatar art for the Moodle plugin local_ignite_avatar.
//
//   node scripts/build-avatar-art.mjs
//
// Sources, all in moodle/local/ignite_avatar/art:
//   accessories.json    every accessory: its slot, name, colours and rules. Add an item here and give it a drawing.
//   <slot>/<id>.svg     its drawing, in the coordinates of public/mascots/Socials Logo.png (1920 wide, eyes at 800 and 1120, 1345).
//                       <g data-layer="back"> goes behind Sol and <g data-layer="front"> in front. Colours are var(--c1) and var(--c2).
//                       shade="v r" lays shared shading over a shape and drop="14" puts a soft shadow under it. <sol/> is Sol himself.
//   defs.svg            the shared shading and Sol's outline.
// Results, in moodle/local/ignite_avatar/build:
//   art.js              the drawings as the editor shows them.
//   maps/*.png          the same drawings split into fixed colours and the share of each chosen colour, so PHP can draw a saved
//                       picture in any colours without an SVG program on the server.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = resolve(project, 'moodle/local/ignite_avatar');
export const TEAMS = ['candlelings', 'forgelings', 'lanternlings'];
export const config = JSON.parse(readFileSync(resolve(plugin, 'art/accessories.json'), 'utf8'));
const { stage } = config;
/** Pixels across the stage in the maps. */
export const PIXELS = 768;
const SHADOW = '#2a1038';

const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').trim();
export const defs = inner(readFileSync(resolve(plugin, 'art/defs.svg'), 'utf8'));

/** Turn the short forms in a drawing into plain SVG, and give its own ids a name no other drawing uses. */
function expand(id, markup) {
  return markup
    .replace(/<sol\b([^>]*)\/>/g, (_, rest) => {
      const at = Object.fromEntries([...rest.matchAll(/(\w+)="([^"]*)"/g)].map((match) => [match[1], Number(match[2])]));
      return `<image data-sol="" href="{{sol}}" width="1920" height="1920" transform="translate(${at.cx} ${at.bottom}) scale(${at.scale}) translate(-959 -1755)"/>`;
    })
    .replace(/<(path|circle|ellipse|rect)\b([^>]*?)\/>/g, (whole, tag, rest) => {
      const shade = rest.match(/\sshade="([^"]*)"/)?.[1].split(/\s+/) ?? [];
      const drop = rest.match(/\sdrop="([^"]*)"/)?.[1];
      if (!shade.length && !drop) return whole;
      const plain = rest.replace(/\s(shade|drop)="[^"]*"/g, '');
      const stroked = /\sstroke="/.test(plain) && /\sfill="none"/.test(plain);
      const paint = (value, extra = '') => `<${tag}${(stroked ? plain.replace(/\sstroke="[^"]*"/, ` stroke="${value}"`)
        : plain.replace(/\sstroke(-\w+)?="[^"]*"/g, '').replace(/\sfill="[^"]*"/, ` fill="${value}"`)).replace(/\s(fill-|stroke-)?opacity="[^"]*"/g, '')}${extra}/>`;
      const under = drop ? `<g transform="translate(0 ${drop})" opacity=".2">${paint(SHADOW)}</g>` : '';
      return `${under}<${tag}${plain}/>${shade.map((name) => paint(`url(#ia-${name})`)).join('')}`;
    })
    .replace(/\sid="([^"]+)"/g, (_, name) => ` id="ia-${id}-${name}"`)
    .replace(/url\(#(?!ia-)([^)]+)\)/g, (_, name) => `url(#ia-${id}-${name})`)
    .replace(/href="#(?!ia-)([^"]+)"/g, (_, name) => `href="#ia-${id}-${name}"`);
}

/** Every drawing, by id: {back, front}. */
export function drawings() {
  return Object.fromEntries(config.items.map((item) => {
    const svg = inner(readFileSync(resolve(plugin, 'art', item.slot, `${item.id}.svg`), 'utf8'));
    const layers = { back: '', front: '' };
    // The layers are the drawing's outermost groups, so each one runs to the next layer or the end.
    const parts = svg.split(/<g data-layer="(back|front)">/).slice(1);
    for (let i = 0; i < parts.length; i += 2) layers[parts[i]] = expand(item.id, parts[i + 1].replace(/<\/g>\s*$/, ''));
    return [item.id, layers];
  }));
}

export const paint = (markup, colours, sol = '') => markup.replace(/var\(--(c[12])\)/g, (_, key) => colours[key] ?? '#000').replaceAll('{{sol}}', sol);
export const defaults = (item) => Object.fromEntries((item?.colors ?? []).map((colour) => [colour.key, colour.default]));
export const wrap = (content, [x, y, size] = stage, pixels = PIXELS) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x} ${y} ${size} ${size}" width="${pixels}" height="${pixels}"><defs>${defs}</defs>${content}</svg>`;
export const solFile = (team) => resolve(plugin, 'pix', `sol-${team}.png`);
const encoded = new Map();
export const solData = (team) => {
  if (!encoded.has(team)) encoded.set(team, `data:image/png;base64,${readFileSync(solFile(team)).toString('base64')}`);
  return encoded.get(team);
};
/** A whole avatar as one SVG. */
export function compose(art, { team = 'candlelings', headwear, eyewear, colours = {}, frame, background = true, pixels = PIXELS }) {
  const item = (id) => config.items.find((entry) => entry.id === id);
  const layer = (id, name) => id ? paint(art[id][name], { ...defaults(item(id)), ...colours[id] }, solData(team)) : '';
  const view = frame ?? config.frames[item(headwear)?.frame ?? 'bare'];
  const [x, y, size] = view;
  return wrap(`${background ? `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${config.teams[team].background}"/>` : ''}${layer(headwear, 'back')}<image href="${solData(team)}" width="1920" height="1920"/>${layer(eyewear, 'back')}${layer(eyewear, 'front')}${layer(headwear, 'front')}`, view, pixels);
}

async function raster(content) {
  const { data } = await sharp(Buffer.from(wrap(content))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Premultiplied, because laying one colour over another is a plain weighted sum in that form.
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    out[i] = data[i] * a; out[i + 1] = data[i + 1] * a; out[i + 2] = data[i + 2] * a; out[i + 3] = data[i + 3];
  }
  return out;
}

/**
 * Split a layer into maps. Drawing it with black for both colours gives its fixed part; what white adds for one colour is
 * that colour's share of each pixel. The picture in any colours is then: fixed + c1 * share1 + c2 * share2, over what lies below.
 */
async function split(markup, sol) {
  const black = await raster(paint(markup, { c1: '#000000', c2: '#000000' }, sol));
  const one = await raster(paint(markup, { c1: '#ffffff', c2: '#000000' }, sol));
  const two = await raster(paint(markup, { c1: '#000000', c2: '#ffffff' }, sol));
  let [left, top, right, bottom] = [PIXELS, PIXELS, -1, -1];
  for (let i = 0; i < black.length; i += 4) {
    if (black[i + 3] < 1) continue;
    const x = (i / 4) % PIXELS, y = Math.floor(i / 4 / PIXELS);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const width = right - left + 1, height = bottom - top + 1;
  const fixed = Buffer.alloc(width * height * 3), share = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = ((y + top) * PIXELS + x + left) * 4, to = (y * width + x) * 3;
    for (let j = 0; j < 3; j++) fixed[to + j] = Math.round(black[from + j]);
    share[to] = Math.max(0, Math.round(one[from] - black[from]));
    share[to + 1] = Math.max(0, Math.round(two[from] - black[from]));
    share[to + 2] = Math.round(black[from + 3]);
  }
  // Tiled together: the fixed colours on the left and the shares on the right, so a layer is one file.
  const both = Buffer.alloc(width * 2 * height * 3);
  for (let y = 0; y < height; y++) {
    fixed.copy(both, y * width * 6, y * width * 3, (y + 1) * width * 3);
    share.copy(both, y * width * 6 + width * 3, y * width * 3, (y + 1) * width * 3);
  }
  return { box: [left, top, width, height],
    file: await sharp(both, { raw: { width: width * 2, height, channels: 3 } }).png({ compressionLevel: 9 }).toBuffer() };
}

/** In a page the chosen colours are CSS variables, set as styles so that every browser reads them. */
const forBrowser = (art) => Object.fromEntries(Object.entries(art).map(([id, layers]) => [id, Object.fromEntries(Object.entries(layers)
  .map(([name, markup]) => [name, markup.replace(/ (fill|stroke)="(var\(--c[12]\))"/g, ' style="$1:$2"')]))]));

/** What a page loads to show the drawings. */
export const pageFile = (art) => `// Built by scripts/build-avatar-art.mjs from the drawings in art/. Do not edit.\nwindow.IgniteAvatarArt = ${JSON.stringify({ defs, art: forBrowser(art) })};\n`;

async function build() {
  const art = drawings();
  const out = resolve(plugin, 'build');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(resolve(out, 'maps'), { recursive: true });
  const index = {};
  const seal = createHash('sha1');
  for (const item of config.items) for (const name of ['back', 'front']) {
    const markup = art[item.id][name];
    if (!markup) continue;
    const teamed = markup.includes('{{sol}}');
    for (const team of teamed ? TEAMS : ['']) {
      const { box, file } = await split(markup, team ? solData(team) : '');
      const key = [item.id, name, team].filter(Boolean).join('-');
      writeFileSync(resolve(out, 'maps', `${key}.png`), file);
      seal.update(file);
      index[key] = box;
    }
  }
  // Sol by himself, at the size of the maps.
  for (const team of TEAMS) {
    const plain = await sharp(Buffer.from(wrap(`<image href="${solData(team)}" width="1920" height="1920"/>`))).png({ compressionLevel: 9 }).toBuffer();
    writeFileSync(resolve(out, 'maps', `sol-${team}.png`), plain);
    seal.update(plain);
  }
  writeFileSync(resolve(out, 'maps.json'), `${JSON.stringify({ pixels: PIXELS, art: seal.digest('hex'), layers: index })}\n`);
  writeFileSync(resolve(out, 'art.js'), pageFile(art));
  const known = new Set(config.items.map((item) => `${item.slot}/${item.id}.svg`));
  for (const slot of config.slots) for (const file of readdirSync(resolve(plugin, 'art', slot.id))) {
    if (file.endsWith('.svg') && !known.has(`${slot.id}/${file}`)) console.warn(`Not in accessories.json: ${slot.id}/${file}`);
  }
  console.log(`${config.items.length} accessories, ${Object.keys(index).length} layers.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();