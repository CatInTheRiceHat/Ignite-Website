// Builds Sol's avatar art for the Moodle plugin local_ignite_avatar.
//
//   node scripts/build-avatar-art.mjs
//
// Sources, all in moodle/local/ignite_avatar/art:
//   accessories.json    every accessory: its slot, name, colours and rules. Add an item here and give it a drawing.
//   <slot>/<id>.svg     its drawing, in the coordinates of public/mascots/Socials Logo.png (1920 wide, eyes at 800 and 1120, 1345).
//                       <g data-layer="back"> goes behind Sol and <g data-layer="front"> in front. Colours are var(--c1) and var(--c2).
//                       shade="v r" lays shared shading over a shape and drop="14" puts a soft shadow under it. <sol/> is Sol himself.
//   <slot>/<id>.png     or a painting instead of a drawing: the same square as the logo, so it lands on Sol where it was painted.
//                       <id>.zones.png marks which parts take a colour, red for --c1 and green for --c2. In the accessory's own
//                       colours the result is the painting itself.
//   defs.svg            the shared shading and Sol's outline.
// Results, in moodle/local/ignite_avatar/build:
//   art.js              the drawings as the editor shows them.
//   pictures/*.webp     the paintings for the editor: what stays as painted, and how strongly each colour shows.
//   maps/*.png          the same drawings split into fixed colours and the share of each chosen colour, so PHP can draw a saved
//                       picture in any colours without an SVG program on the server.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = resolve(project, 'moodle/local/ignite_avatar');
export const config = JSON.parse(readFileSync(resolve(plugin, 'art/accessories.json'), 'utf8'));
export const TEAMS = config.teams;
const { stage } = config;
/** Pixels across the stage in the maps. */
export const PIXELS = 900;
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

const raw = (input) => sharp(input).ensureAlpha().raw().toBuffer();
/** The parts of the paintings, as PNG by name. drawings() fills this. */
export const pictures = new Map();

/**
 * A painted accessory as a layer. Each pixel becomes as much of its chosen colour as fits in it, over a fixed colour that
 * makes up the rest, so any colour keeps the painting's light and shade and the default gives the painting back.
 */
async function painting(item, file) {
  const { width: side } = await sharp(file).metadata();
  const [data, zones] = [await raw(file), await raw(file.replace(/\.png$/, '.zones.png'))];
  const colours = [0, 1].map((k) => item.colors[k]?.default.match(/\w\w/g).map((part) => Math.min(.996, Math.max(.004, parseInt(part, 16) / 255))));
  // A soft shadow on Sol, just below the hat.
  const one = { raw: { width: side, height: side, channels: 1 } };
  const under = await sharp(await sharp(data, { raw: { width: side, height: side, channels: 4 } }).extractChannel(3).raw().toBuffer(), one).blur(side / 170).extractChannel(0).raw().toBuffer();
  const sol = await sharp(solFile(TEAMS[0])).resize(side, side).ensureAlpha().extractChannel(3).raw().toBuffer();
  const down = Math.round(side / 90), dark = SHADOW.match(/\w\w/g).map((part) => parseInt(part, 16) / 255);
  const base = Buffer.alloc(side * side * 4), shares = [Buffer.alloc(side * side), Buffer.alloc(side * side)];
  let [left, top, right, bottom] = [side, side, -1, -1];
  for (let i = 0; i < side * side; i++) {
    const a = data[i * 4 + 3] / 255;
    const shadow = item.at || i < down * side ? 0 : under[i - down * side] / 255 * sol[i] / 255 * .3 * (1 - a);
    const alpha = a + shadow;
    if (alpha < 1 / 255) continue;
    const [x, y] = [i % side, Math.floor(i / side)];
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    const pixel = [0, 1, 2].map((j) => data[i * 4 + j] / 255);
    const [first, second] = colours.map((colour, k) => colour ? a * zones[i * 4 + k] / 255 * Math.min(1, ...pixel.map((value, j) => Math.min(value / colour[j], (1 - value) / (1 - colour[j])))) : 0);
    // The colours lie over the fixed part, the second one on top.
    shares[1][i] = Math.round(second * 255);
    shares[0][i] = second < 1 ? Math.min(255, Math.round(first / (1 - second) * 255)) : 0;
    const [m1, m2] = [shares[0][i] / 255, shares[1][i] / 255];
    const free = (1 - m1) * (1 - m2);
    if (!free) continue;
    const solid = Math.min(1, Math.max(0, 1 - (1 - alpha) / free));
    if (!solid) continue;
    base[i * 4 + 3] = Math.round(solid * 255);
    for (let j = 0; j < 3; j++) {
      const rest = (pixel[j] * a + dark[j] * shadow - (colours[0]?.[j] ?? 0) * m1 * (1 - m2) - (colours[1]?.[j] ?? 0) * m2) / free / solid;
      base[i * 4 + j] = Math.round(Math.min(1, Math.max(0, rest)) * 255);
    }
  }
  const crop = { left, top, width: right - left + 1, height: bottom - top + 1 };
  const unit = 1920 / side, place = `x="${left * unit}" y="${top * unit}" width="${crop.width * unit}" height="${crop.height * unit}"`;
  const keep = async (name, from, channels) => pictures.set(`${item.id}-${name}`, await sharp(from, { raw: { width: side, height: side, channels } }).extract(crop).png().toBuffer());
  await keep('fixed', base, 4);
  let markup = `<image href="{{picture:${item.id}-fixed}}" ${place} preserveAspectRatio="none"/>`;
  for (const [k, name] of ['one', 'two'].entries()) {
    if (!colours[k]) continue;
    await keep(name, shares[k], 1);
    markup += `<mask id="${name}" maskUnits="userSpaceOnUse" ${place}><image href="{{picture:${item.id}-${name}}}" ${place} preserveAspectRatio="none"/></mask><rect ${place} fill="var(--c${k + 1})" mask="url(#${name})"/>`;
  }
  const [scale, dx, dy] = item.at ?? [];
  return { back: '', front: expand(item.id, item.at ? `<g transform="translate(${dx} ${dy}) scale(${scale})">${markup}</g>` : markup) };
}

/** Every drawing, by id: {back, front}. */
export async function drawings() {
  return Object.fromEntries(await Promise.all(config.items.map(async (item) => {
    const painted = resolve(plugin, 'art', item.slot, `${item.id}.png`);
    if (existsSync(painted)) return [item.id, await painting(item, painted)];
    const svg = inner(readFileSync(resolve(plugin, 'art', item.slot, `${item.id}.svg`), 'utf8'));
    const layers = { back: '', front: '' };
    // The layers are the drawing's outermost groups, so each one runs to the next layer or the end.
    const parts = svg.split(/<g data-layer="(back|front)">/).slice(1);
    for (let i = 0; i < parts.length; i += 2) layers[parts[i]] = expand(item.id, parts[i + 1].replace(/<\/g>\s*$/, ''));
    return [item.id, layers];
  })));
}

export const paint = (markup, colours, sol = '') => markup.replace(/var\(--(c[12])\)/g, (_, key) => colours[key] ?? '#000').replaceAll('{{sol}}', sol)
  .replace(/{{picture:([\w-]+)}}/g, (_, name) => `data:image/png;base64,${pictures.get(name).toString('base64')}`);
export const defaults = (item) => Object.fromEntries((item?.colors ?? []).map((colour) => [colour.key, colour.default]));
export const wrap = (content, [x, y, size] = stage, pixels = PIXELS) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x} ${y} ${size} ${size}" width="${pixels}" height="${pixels}"><defs>${defs}</defs>${content}</svg>`;
export const solFile = (team) => resolve(plugin, 'pix', `sol-${team}.png`);
const encoded = new Map();
export const solData = (team) => {
  if (!encoded.has(team)) encoded.set(team, `data:image/png;base64,${readFileSync(solFile(team)).toString('base64')}`);
  return encoded.get(team);
};
/** Sol himself. Under a hat that the middle of his flame would stick out of, it is cut short. */
export const solMarkup = (href, short) => `<image href="${href}" width="1920" height="1920"${short ? ' clip-path="url(#ia-short)"' : ''}/>`;
/** A whole avatar as one SVG. */
export function compose(art, { team = 'candlelings', headwear, eyewear, colours = {}, frame, background = true, pixels = PIXELS }) {
  const item = (id) => config.items.find((entry) => entry.id === id);
  const layer = (id, name) => id ? paint(art[id][name], { ...defaults(item(id)), ...colours[id] }, solData(team)) : '';
  const view = frame ?? config.frames[item(headwear)?.frame ?? 'bare'];
  const [x, y, size] = view;
  return wrap(`${background ? `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${config.background}"/>` : ''}${layer(headwear, 'back')}${solMarkup(solData(team), item(headwear)?.short)}${layer(eyewear, 'back')}${layer(eyewear, 'front')}${layer(headwear, 'front')}`, view, pixels);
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
  .map(([name, markup]) => [name, markup.replace(/ (fill|stroke)="(var\(--c[12]\))"/g, ' style="$1:$2"').replace(/{{picture:([\w-]+)}}/g, '{{pictures}}/$1.webp')]))]));

/** What a page loads to show the drawings. */
export const pageFile = (art) => `// Built by scripts/build-avatar-art.mjs from the drawings in art/. Do not edit.\nwindow.IgniteAvatarArt = ${JSON.stringify({ defs, art: forBrowser(art) })};\n`;

async function build() {
  const art = await drawings();
  const out = resolve(plugin, 'build');
  rmSync(out, { recursive: true, force: true });
  for (const folder of ['maps', 'pictures']) mkdirSync(resolve(out, folder), { recursive: true });
  for (const [name, file] of pictures) await sharp(file).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(resolve(out, 'pictures', `${name}.webp`));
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
  for (const team of TEAMS) for (const short of [false, true]) {
    const plain = await sharp(Buffer.from(wrap(solMarkup(solData(team), short)))).png({ compressionLevel: 9 }).toBuffer();
    writeFileSync(resolve(out, 'maps', `sol-${team}${short ? '-short' : ''}.png`), plain);
    seal.update(plain);
  }
  writeFileSync(resolve(out, 'maps.json'), `${JSON.stringify({ pixels: PIXELS, art: seal.digest('hex'), layers: index })}\n`);
  writeFileSync(resolve(out, 'art.js'), pageFile(art));
  const known = new Set(config.items.map((item) => `${item.slot}/${item.id}`));
  for (const slot of config.slots) for (const file of readdirSync(resolve(plugin, 'art', slot.id))) {
    if (/\.(svg|png)$/.test(file) && !known.has(`${slot.id}/${file.replace(/(\.zones)?\.\w+$/, '')}`)) console.warn(`Not in accessories.json: ${slot.id}/${file}`);
  }
  console.log(`${config.items.length} accessories, ${Object.keys(index).length} layers.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();