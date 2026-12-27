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
//                       colours the result is the painting itself. "at" in accessories.json moves or turns it, as an SVG transform.
//   defs.svg            the shared shading and Sol's outline.
//   ../pix/sol-original.png  Sol as in the logo. "palettes" in accessories.json has each team's colours for his outer flame,
//                       his middle flame and his face, and "eyes" their shared eye colour.
// Results, in moodle/local/ignite_avatar/build:
//   ../pix/sol-<team>.png  Sol in a team's colours.
//   art.js              the drawings as the editor shows them.
//   ../pix/sol-plain.png  the plain Sol for someone who has no picture.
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
/** Every Sol there is: his original self and one in each team's colours. */
export const SOLS = ['original', ...TEAMS];
const { stage } = config;
/** Pixels across the stage in the maps. */
export const PIXELS = 900;
const SHADOW = '#2a1038';
/** How much of the original's light and shade a Sol in team colours keeps. */
const SHADE = .7;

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

/** Even out the grain of a dark painting, which a light colour would show, but keep its folds and edges. */
function calm(all, side, reach = 16) {
  const out = new Float32Array(all.length);
  for (let i = 0; i < all.length; i++) {
    if (!all[i]) continue;
    let sum = 0, weight = 0;
    for (let y = -reach; y <= reach; y += 2) for (let x = -reach; x <= reach; x += 2) {
      const other = all[i + y * side + x];
      if (!other) continue;
      const near = Math.exp(-(x * x + y * y) / 90 - ((other - all[i]) / .2) ** 2);
      sum += other * near; weight += near;
    }
    out[i] = sum / weight;
  }
  return out;
}

/**
 * A painted accessory as a layer. Each pixel becomes as much of its chosen colour as fits in it, over a fixed colour that
 * makes up the rest, so any colour keeps the painting's light and shade and the default gives the painting back.
 */
async function painting(item, file) {
  // Worked on in the painting's own pixels, 1024 to the logo's 1920, with room at the top and sides for one that was moved.
  const unit = 1920 / 1024, [x0, y0, width, height] = [-32, -160, 1088, 1184];
  const placed = async (markup) => raw(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x0 * unit} ${y0 * unit} ${width * unit} ${height * unit}" width="${width}" height="${height}"><defs>${defs}</defs>${markup}</svg>`));
  const load = async (name) => item.at ? placed(`<g transform="${item.at}"><image href="data:image/png;base64,${readFileSync(name).toString('base64')}" width="1920" height="1920"/></g>`)
    : raw(await sharp(name).ensureAlpha().extend({ left: -x0, right: width + x0 - 1024, top: -y0, bottom: 0, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer());
  const [data, zones] = [await load(file), await load(file.replace(/\.png$/, '.zones.png'))];
  const pixels = width * height;
  const colours = [0, 1].map((k) => item.colors[k]?.default.match(/\w\w/g).map((part) => Math.min(.996, Math.max(.004, parseInt(part, 16) / 255))));
  // A soft shadow on Sol, just below the hat.
  const under = await sharp(await sharp(data, { raw: { width, height, channels: 4 } }).extractChannel(3).raw().toBuffer(), { raw: { width, height, channels: 1 } }).blur(6).extractChannel(0).raw().toBuffer();
  const sol = await placed(solMarkup(solData('original'), item.head));
  const down = 11, dark = SHADOW.match(/\w\w/g).map((part) => parseInt(part, 16) / 255);
  // How much of each colour fits in each pixel: what is left for the fixed part may be no less than black and no more than white.
  const fit = colours.map((colour, k) => {
    const all = new Float32Array(pixels);
    if (!colour) return all;
    const light = ([r, g, b]) => r * .3 + g * .59 + b * .11;
    const dark = Math.max(...colour) < .4;
    for (let i = 0; i < all.length; i++) if (data[i * 4 + 3] && zones[i * 4 + k]) {
      const pixel = [0, 1, 2].map((j) => data[i * 4 + j] / 255);
      all[i] = Math.min(1, ...(dark ? [light(pixel) / light(colour)] : pixel.map((value, j) => value / colour[j])),
        // A near-white colour has no room above it, and the difference cannot be seen.
        ...pixel.map((value, j) => colour[j] > .85 ? 1 : (1 - value) / (1 - colour[j])));
    }
    return dark ? calm(all, width) : all;
  });
  const base = Buffer.alloc(pixels * 4), shares = [Buffer.alloc(pixels), Buffer.alloc(pixels)];
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let i = 0; i < pixels; i++) {
    const a = data[i * 4 + 3] / 255;
    const shadow = i < down * width ? 0 : under[i - down * width] / 255 * sol[i * 4 + 3] / 255 * .3 * (1 - a);
    const alpha = a + shadow;
    if (alpha < 1 / 255) continue;
    const [x, y] = [i % width, Math.floor(i / width)];
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    const pixel = [0, 1, 2].map((j) => data[i * 4 + j] / 255);
    const [first, second] = [0, 1].map((k) => a * zones[i * 4 + k] / 255 * fit[k][i]);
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
  const place = `x="${(left + x0) * unit}" y="${(top + y0) * unit}" width="${crop.width * unit}" height="${crop.height * unit}"`;
  const keep = async (name, from, channels) => pictures.set(`${item.id}-${name}`, await sharp(from, { raw: { width, height, channels } }).extract(crop).png().toBuffer());
  await keep('fixed', base, 4);
  let markup = `<image href="{{picture:${item.id}-fixed}}" ${place} preserveAspectRatio="none"/>`;
  for (const [k, name] of ['one', 'two'].entries()) {
    if (!colours[k]) continue;
    await keep(name, shares[k], 1);
    markup += `<mask id="${name}" maskUnits="userSpaceOnUse" ${place}><image href="{{picture:${item.id}-${name}}}" ${place} preserveAspectRatio="none"/></mask><rect ${place} fill="var(--c${k + 1})" mask="url(#${name})"/>`;
  }
  return { back: '', front: expand(item.id, markup) };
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
/** Sol himself. "head" in accessories.json says how much of his flame shows under a hat: one of the outlines in defs.svg. */
export const solMarkup = (href, head) => `<image href="${href}" width="1920" height="1920"${head ? ` clip-path="url(#ia-${head})"` : ''}/>`;
/** A whole avatar as one SVG. */
export function compose(art, { team = 'original', headwear, eyewear, colours = {}, frame, background = true, pixels = PIXELS }) {
  const item = (id) => config.items.find((entry) => entry.id === id);
  const layer = (id, name) => id ? paint(art[id][name], { ...defaults(item(id)), ...colours[id] }, solData(team)) : '';
  const view = frame ?? config.frames[item(headwear)?.frame ?? 'bare'];
  const [x, y, size] = view;
  return wrap(`${background ? `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${config.backgrounds[team] ?? config.background}"/>` : ''}${layer(headwear, 'back')}${solMarkup(solData(team), item(headwear)?.head)}${layer(eyewear, 'back')}${layer(eyewear, 'front')}${layer(headwear, 'front')}`, view, pixels);
}

const linear = (value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
const screen = (value) => Math.round(255 * Math.min(1, Math.max(0, value <= .0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - .055)));
/** To and from OKLab, where a step in lightness looks the same in every colour. */
const toLab = (rgb) => {
  const [r, g, b] = rgb.map((value) => linear(value / 255));
  const [l, m, s] = [.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b, .0883024619 * r + .2817188376 * g + .6299787005 * b].map(Math.cbrt);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const fromLab = ([L, a, b]) => {
  const [l, m, s] = [L + .3963377774 * a + .2158037573 * b, L - .1055613458 * a - .0638541728 * b, L - .0894841775 * a - 1.291485548 * b].map((value) => value ** 3);
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(screen);
};

/**
 * Sol in the teams' colours. His shape is not touched: each part of the original gets the team's colour for it, and keeps
 * its own light and shade around that colour.
 */
export async function teamSols() {
  const { data, info: { width: side } } = await sharp(solFile('original')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // The parts are smooth inside and have sharp edges, so each one is what can be reached from a point in it without a jump.
  const part = new Uint8Array(side * side);
  const reach = (x, y, name) => {
    const open = [Math.round(y * side / 1920) * side + Math.round(x * side / 1920)];
    part[open[0]] = name;
    while (open.length) {
      const at = open.pop();
      for (const next of [at - 1, at + 1, at - side, at + side]) {
        if (part[next] || data[next * 4 + 3] < 255) continue;
        if ([0, 1, 2].some((j) => Math.abs(data[next * 4 + j] - data[at * 4 + j]) > 5)) continue;
        part[next] = name;
        open.push(next);
      }
    }
  };
  const [OUTER, MIDDLE, FACE, EYE] = [1, 2, 3, 4];
  for (const [x, y, name] of [[960, 1200, FACE], [800, 1345, EYE], [1120, 1345, EYE], [560, 1300, MIDDLE], [960, 1725, OUTER]]) reach(x, y, name);
  const colour = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const total = [0, 0, 0, 0, 0], count = [0, 0, 0, 0, 0];
  for (let i = 0; i < part.length; i++) if (part[i]) { total[part[i]] += toLab(colour(i))[0]; count[part[i]]++; }
  // Of all of Sol, his flames take up the most: two parts that ran together would show here.
  const whole = part.reduce((sum, name, i) => sum + (data[i * 4 + 3] === 255), 0);
  if ([[OUTER, .4, .5], [MIDDLE, .2, .32], [FACE, .2, .3], [EYE, .01, .04]].some(([name, least, most]) => count[name] < least * whole || count[name] > most * whole)) {
    throw new Error(`The parts of Sol were not told apart: ${count.slice(1)} of ${whole} pixels`);
  }
  const middle = total.map((sum, name) => sum / count[name]);
  // On an edge a pixel is a mix of the parts on both sides: the nearest point of each, and how far it is from one to the other.
  const edge = (i) => {
    const near = new Map();
    for (let far = 1; far <= 8 && near.size < 2; far++) for (let y = -far; y <= far; y++) for (let x = -far; x <= far; x += Math.abs(y) === far ? 1 : 2 * far) {
      const other = i + y * side + x;
      if (part[other] && !near.has(part[other])) near.set(part[other], other);
    }
    const [one, two] = [...near.values()];
    if (two === undefined) return [one, one, 0];
    const [from, to, own] = [colour(one), colour(two), colour(i)];
    const way = to.map((value, j) => value - from[j]);
    const share = way.reduce((sum, value, j) => sum + value * (own[j] - from[j]), 0) / way.reduce((sum, value) => sum + value * value, 1);
    return [one, two, Math.min(1, Math.max(0, share))];
  };
  const edges = new Map();
  for (let i = 0; i < part.length; i++) if (data[i * 4 + 3] && !part[i]) edges.set(i, edge(i));
  return Object.fromEntries(await Promise.all(TEAMS.map(async (team) => {
    const wanted = [null, ...config.palettes[team], config.eyes].map((hex) => hex && toLab(hex.match(/\w\w/g).map((value) => parseInt(value, 16))));
    const out = Buffer.from(data);
    const dye = (i) => {
      const [L, a, b] = wanted[part[i]], shade = (toLab(colour(i))[0] - middle[part[i]]) * SHADE;
      // Darker places are a little stronger in colour, as in the original.
      const strength = 1 - Math.min(0, shade) * 4;
      return fromLab([L + shade, a * strength, b * strength]);
    };
    for (let i = 0; i < part.length; i++) if (part[i]) out.set(dye(i), i * 4);
    for (const [i, [one, two, share]] of edges) {
      if (one === undefined) continue;
      const [from, to] = [dye(one), dye(two)];
      out.set(from.map((value, j) => Math.round(value + (to[j] - value) * share)), i * 4);
    }
    return [team, await sharp(out, { raw: { width: side, height: side, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()];
  })));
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
  .map(([name, markup]) => [name, markup.replace(/ (fill|stroke)="(var\(--c[12]\))"/g, ' style="$1:$2"')
    .replace(/{{picture:([\w-]+)}}/g, (_, name) => `{{pictures}}/${name}.webp?v=${createHash('sha1').update(pictures.get(name)).digest('hex').slice(0, 8)}`)]))]));

/** What a page loads to show the drawings. */
export const pageFile = (art) => `// Built by scripts/build-avatar-art.mjs from the drawings in art/. Do not edit.\nwindow.IgniteAvatarArt = ${JSON.stringify({ defs, art: forBrowser(art) })};\n`;

async function build() {
  for (const [team, file] of Object.entries(await teamSols())) writeFileSync(solFile(team), file);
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
    for (const team of teamed ? SOLS : ['']) {
      const { box, file } = await split(markup, team ? solData(team) : '');
      const key = [item.id, name, team].filter(Boolean).join('-');
      writeFileSync(resolve(out, 'maps', `${key}.png`), file);
      seal.update(file);
      index[key] = box;
    }
  }
  // Sol by himself, at the size of the maps.
  for (const team of SOLS) for (const head of ['', ...new Set(config.items.map((item) => item.head).filter(Boolean))]) {
    const plain = await sharp(Buffer.from(wrap(solMarkup(solData(team), head)))).png({ compressionLevel: 9 }).toBuffer();
    writeFileSync(resolve(out, 'maps', `sol-${team}${head && `-${head}`}.png`), plain);
    seal.update(plain);
  }
  // Sol for someone who has no picture.
  await sharp(Buffer.from(compose(art, { pixels: 256 }))).removeAlpha().png({ compressionLevel: 9 }).toFile(resolve(plugin, 'pix/sol-plain.png'));
  writeFileSync(resolve(out, 'maps.json'), `${JSON.stringify({ pixels: PIXELS, art: seal.digest('hex'), layers: index })}\n`);
  writeFileSync(resolve(out, 'art.js'), pageFile(art));
  const known = new Set(config.items.map((item) => `${item.slot}/${item.id}`));
  for (const slot of config.slots) for (const file of readdirSync(resolve(plugin, 'art', slot.id))) {
    if (/\.(svg|png)$/.test(file) && !known.has(`${slot.id}/${file.replace(/(\.zones)?\.\w+$/, '')}`)) console.warn(`Not in accessories.json: ${slot.id}/${file}`);
  }
  console.log(`${config.items.length} accessories, ${Object.keys(index).length} layers.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();