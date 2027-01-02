import { CanvasTexture, MathUtils, Sprite, SpriteMaterial, SRGBColorSpace, type Object3D, type Vector3 } from 'three';
import { seeded } from '../../home/camp/kit';

// The comic book hit of a log landing in the fire: a jagged burst behind Sol and the fire, lines shooting out of it, and a word in
// front. It pops up the moment the log is in and is gone before the fire starts to climb, so it never covers a score. It is always
// red and yellow, because the other colors of the game say what an answer earned.

/** The word of each throw that hits hard, by its place in THROWS: the Slam Dunk and the Baseball Pitch. The others land without a burst. */
export const WORDS: Readonly<Record<number, string>> = { 1: 'SLAM!', 2: 'KABLAM!' };

const INK = '#1d1038';
/** How long the whole thing is on screen, in seconds, and the parts of it that are the pop at the start and the snap shut at the end. */
const LASTS = 0.95;
const [POP, SHUT] = [0.16, 0.13];

function picture(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext('2d')!;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const redraw = () => { pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, width, height); draw(pen); map.needsUpdate = true; };
  redraw();
  // The colors are those of a printed page: no light, fog or glow changes them.
  const look = new SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const sprite = new Sprite(look);
  sprite.visible = false;
  return { sprite, look, redraw };
}

/** How far the middle of `places` is from 0, 0, as the eye sees it: halfway between the edges. */
const middleOf = (places: [number, number][]) => [0, 1].map((side) => {
  const along = places.map((place) => place[side]);
  return (Math.min(...along) + Math.max(...along)) / 2;
});

/** A star with long and short points, no two the same, around 0, 0. `size` is how far the longest point reaches. */
function star(pen: CanvasRenderingContext2D, size: number, inner: number, seed: number) {
  const random = seeded(seed);
  const points = 15;
  const places: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = ((i + (random() - 0.5) * 0.5) / (points * 2)) * Math.PI * 2;
    const far = size * (i % 2 ? inner * (0.92 + random() * 0.16) : i % 4 ? 0.8 + random() * 0.08 : 0.92 + random() * 0.08);
    places.push([Math.cos(angle) * far, Math.sin(angle) * far]);
  }
  const [x, y] = middleOf(places);
  pen.beginPath();
  for (const place of places) pen.lineTo(place[0] - x, place[1] - y);
  pen.closePath();
}

const drawBurst = (pen: CanvasRenderingContext2D) => {
  pen.translate(384, 384);
  pen.lineJoin = 'miter';
  pen.miterLimit = 5;
  star(pen, 350, 0.66, 11);
  pen.lineWidth = 30; pen.strokeStyle = '#ffffff'; pen.stroke();
  pen.lineWidth = 15; pen.strokeStyle = INK; pen.stroke();
  pen.fillStyle = '#f0442c'; pen.fill();
  star(pen, 272, 0.68, 23);
  pen.lineWidth = 8; pen.stroke();
  pen.fillStyle = '#ffc62e'; pen.fill();
  // The dots of a printed comic, smaller toward the middle.
  pen.save();
  pen.clip();
  pen.fillStyle = '#f5862a';
  for (let row = -17; row <= 17; row++) for (let column = -17; column <= 17; column++) {
    const [x, y] = [(column + (row % 2 ? 0.5 : 0)) * 19, row * 16.5];
    const size = MathUtils.smoothstep(Math.hypot(x, y), 90, 265) * 9;
    if (size > 0.8) { pen.beginPath(); pen.arc(x, y, size, 0, Math.PI * 2); pen.fill(); }
  }
  pen.restore();
};

/** Thin wedges that point away from the hit. */
const drawLines = (pen: CanvasRenderingContext2D) => {
  const random = seeded(5);
  pen.translate(384, 384);
  for (let i = 0; i < 34; i++) {
    const angle = ((i + random() * 0.7) / 34) * Math.PI * 2;
    const [from, to, wide] = [255 + random() * 50, 320 + random() * 60, 0.012 + random() * 0.016];
    pen.beginPath();
    pen.moveTo(Math.cos(angle - wide) * to, Math.sin(angle - wide) * to);
    pen.lineTo(Math.cos(angle + wide) * to, Math.sin(angle + wide) * to);
    pen.lineTo(Math.cos(angle) * from, Math.sin(angle) * from);
    pen.fillStyle = i % 3 ? '#ffffff' : '#ffd45c';
    pen.fill();
  }
};

/** Each letter is bigger than the last and a little askew, and the mark at the end is the biggest. */
const ASKEW = [-0.1, 0.03, -0.05, 0.04];
const lettersOf = (word: string) => [...word].map((letter, i, all): [string, number, number] => letter === '!' ? [letter, 190, 0.13] : [letter, 128 + (32 * i) / (all.length - 2), ASKEW[i % ASKEW.length]]);
/** The lean of the whole word, which the sprite adds. */
const TILT = 0.1;
const drawWord = (pen: CanvasRenderingContext2D, text: string) => {
  const letters = lettersOf(text);
  pen.lineJoin = 'round';
  pen.textBaseline = 'alphabetic';
  const font = (size: number) => { pen.font = `${size}px "Rammetto One", sans-serif`; };
  const widths = letters.map(([letter, size]) => { font(size); return pen.measureText(letter).width * 0.97; });
  const whole = widths.reduce((sum, width) => sum + width, 0);
  const fits = Math.min(1, 690 / whole);
  let along = -(whole * fits) / 2;
  const spots = widths.map((width, i) => { along += width * fits; return [along - (width * fits) / 2, -i * 7] as [number, number]; });
  // The corners of every letter, turned the way they are seen, say where the middle of the word is. It goes in the middle of the
  // picture, which is the middle of the burst, and 8 higher, because most of the letters' weight is low.
  const corners = letters.flatMap(([letter, size, turn], i) => {
    font(size);
    pen.textAlign = 'center';
    const box = pen.measureText(letter);
    return [-box.actualBoundingBoxLeft, box.actualBoundingBoxRight].flatMap((x) => [-box.actualBoundingBoxAscent, box.actualBoundingBoxDescent].map((y): [number, number] => {
      const [flatX, flatY] = [spots[i][0] + (x * Math.cos(turn) - y * Math.sin(turn)) * fits, spots[i][1] + (x * Math.sin(turn) + y * Math.cos(turn)) * fits];
      return [flatX * Math.cos(TILT) + flatY * Math.sin(TILT), flatY * Math.cos(TILT) - flatX * Math.sin(TILT)];
    }));
  });
  const [seenX, seenY] = middleOf(corners);
  const [midX, midY] = [seenX * Math.cos(TILT) - seenY * Math.sin(TILT), seenX * Math.sin(TILT) + seenY * Math.cos(TILT)];
  const each = (paint: (letter: string) => void) => {
    letters.forEach(([letter, size, turn], i) => {
      pen.save();
      pen.translate(384 - midX + spots[i][0], 184 - midY + spots[i][1]);
      pen.rotate(turn);
      pen.scale(fits, fits);
      font(size);
      pen.textAlign = 'center';
      paint(letter);
      pen.restore();
    });
  };
  // Every letter's ink goes down before any letter's color, so that no outline runs over its neighbor.
  each((letter) => { pen.lineWidth = 34; pen.strokeStyle = pen.fillStyle = INK; for (let drop = 0; drop <= 14; drop += 2) pen.strokeText(letter, drop * 0.6, drop); });
  each((letter) => { pen.lineWidth = 15; pen.strokeStyle = '#ffffff'; pen.strokeText(letter, 0, 0); });
  each((letter) => { pen.fillStyle = '#f0442c'; pen.fillText(letter, 0, 0); });
};

export function createSlam(scene: Object3D) {
  const lines = picture(768, 768, drawLines);
  const burst = picture(768, 768, drawBurst);
  let said = '';
  const word = picture(768, 384, (pen) => drawWord(pen, said));
  // The word is never hidden by Sol or the fire. The burst is behind both.
  word.look.depthTest = false;
  word.sprite.renderOrder = 30;
  const parts = [lines, burst, word];
  for (const { sprite } of parts) scene.add(sprite);
  void document.fonts?.load('100px "Rammetto One"', Object.values(WORDS).join('')).then(word.redraw).catch(() => { /* It keeps the plain letters. */ });

  let t = LASTS;
  let wide = 1;
  const show = (on: boolean) => { for (const { sprite } of parts) sprite.visible = on; };
  return {
    /** Writes the word of a throw, by its place in THROWS, while the throw begins. */
    say: (kind: number) => { said = WORDS[kind] ?? ''; word.redraw(); },
    /** The hit, for a throw that has a word. `size` is how wide the burst is. */
    hit: (size: number) => {
      if (!said) return;
      t = 0;
      wide = size;
      show(true);
    },
    hide: () => { t = LASTS; show(false); },
    /** `at` is the middle of it all. It moves with the camera. */
    update: (step: number, at: Vector3) => {
      if (t >= LASTS) return;
      t += step;
      if (t >= LASTS) { show(false); return; }
      for (const { sprite } of parts) sprite.position.copy(at);
      // It pops out too far and settles, and at the end it swells once and snaps shut.
      const pop = t < POP ? MathUtils.lerp(0.35, 1.18, 1 - (1 - t / POP) ** 2) : 1 + 0.18 * Math.exp(-(t - POP) * 16);
      const left = (LASTS - t) / SHUT;
      const shut = left < 1 ? Math.max(0.001, left * (1 + 0.5 * (1 - left))) : 1;
      // Drawn again twelve times a second, like a cartoon on paper, it never sits quite still.
      const frame = Math.floor(t * 12);
      const shiver = (frame % 2 ? 1 : -1) * 0.025;
      burst.sprite.scale.setScalar(wide * pop * shut);
      burst.look.rotation = shiver * 1.4;
      const late = t < 0.05 ? 0.001 : 1;
      const size = wide * 1.02 * pop * shut * late;
      word.sprite.scale.set(size, size / 2, 1);
      word.look.rotation = TILT + shiver;
      const fly = Math.min(1, t / 0.34);
      lines.sprite.scale.setScalar(wide * (0.9 + 0.75 * (1 - (1 - fly) ** 3)));
      lines.sprite.visible = fly < 1;
      lines.look.rotation = frame * 0.09;
    },
  };
}
