import {
  AmbientLight, BoxGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, FogExp2, Group, MathUtils, Mesh, MeshBasicMaterial,
  Path, PlaneGeometry, PointLight, Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from 'three';
import type { Mood } from '../../data/samples';
import { SOL_LANGUAGES } from '../../sol/shared/try';
import { loadSol, SOL_FLOOR, type SolModel } from '../sol/solModel';
import {
  brushTexture, createAir, createContact, createForest, createGlow, createPuffs, createSky, createStars, drawn, glowTexture, model, paint, prop, seeded, Spring, type Tree,
} from './camp/kit';
import { createStage } from './camp/stage';

// Sol's desk, behind the words of "Meet Sol". Each of the four buttons turns the big card over and gives Sol something else to do.
const SOL = new Vector3(-2.2, 0, 0.6);
/** The card always stands behind Sol, never in front. */
const CARD = new Vector3(1.2, 0, -0.55);
const [WIDE, TALL] = [4.7, 3.82];
/** The part of the desk that must always be in the picture, from left to right. When the words are below the desk, it is only Sol and the card. */
const BESIDE = [-4.7, 3.58];
const ALONE = [-3.4, 3.8];
const languages = Object.values(SOL_LANGUAGES);
const ink = '#2a1d2b';
const orange = '#f07b2a';

export interface Desk {
  /** Which of the four buttons is pressed. */
  act: (index: number) => void;
  dispose: () => void;
}

// ---- What is written on the card ----

const [PAGE_WIDE, PAGE_TALL] = [1024, 833];
/** The card is drawn finer than its own measures, so the words stay sharp. */
const FINE = 1.75;
const font = (size: number, name = 'Nunito', weight = 800) => `${weight} ${size}px ${name}, sans-serif`;
const pill = (c: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, width, height, Math.min(34, height / 2)); c.fill(); };
function page(c: CanvasRenderingContext2D, title: string) {
  c.clearRect(0, 0, PAGE_WIDE, PAGE_TALL);
  pill(c, 0, 0, PAGE_WIDE, PAGE_TALL, '#fff8ea');
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = orange;
  c.font = "400 64px 'Rammetto One', sans-serif";
  c.fillText(title, 64, 122);
}
function drawQuestion(c: CanvasRenderingContext2D) {
  page(c, 'Question 4');
  c.fillStyle = ink;
  c.font = font(96, 'Poppins', 700);
  c.fillText('3x + 5 = 20', 64, 258);
  c.font = font(50);
  ['What can you take off both sides?', 'Hint 2', 'Hint 3'].forEach((hint, i) => {
    const y = 312 + i * 160;
    pill(c, 64, y, 896, 138, i ? '#f3e8d8' : '#ffe1b8');
    c.fillStyle = i ? '#7d6a66' : ink;
    c.fillText(hint, 98, y + 87);
  });
}
function drawLanguage(c: CanvasRenderingContext2D, which: number) {
  page(c, 'Explain a Word');
  c.font = font(59);
  const [before, word, after] = ['She was ', 'curious', ' about the sky.'];
  const x = 64 + c.measureText(before).width;
  const wide = c.measureText(word).width;
  pill(c, x - 10, 192, wide + 20, 86, '#ffd98a');
  c.fillStyle = ink;
  c.fillText(before, 64, 256);
  c.fillText(word, x, 256);
  c.fillText(after, x + wide, 256);
  pill(c, 64, 356, 896, 320, orange);
  c.beginPath();
  c.moveTo(x + wide / 2 - 38, 362); c.lineTo(x + wide / 2, 304); c.lineTo(x + wide / 2 + 38, 362);
  c.fill();
  c.fillStyle = '#7d6a66';
  c.font = font(50);
  c.fillText(`${languages.length} languages`, 64, 768);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = font(150, 'Poppins', 700);
  c.fillText(languages[which % languages.length], 512, 524);
}
/** Sol marks one good line and one to work on. `t` goes from 0 to 1. */
function drawDraft(c: CanvasRenderingContext2D, t: number) {
  page(c, 'My Draft');
  const random = seeded(40);
  const [good, next] = [1, 4];
  const rows = Array.from({ length: 6 }, (_, i) => ({ y: 210 + i * 104, wide: i === 5 ? 420 : 760 + random() * 120 }));
  c.lineCap = c.lineJoin = 'round';
  rows.forEach(({ y, wide }, i) => {
    if (i === good && t > 0.25) pill(c, 48, y - 44, (wide + 40) * MathUtils.clamp((t - 0.25) / 0.2, 0, 1), 84, '#ffe08f');
    c.strokeStyle = '#8d7f86';
    c.lineWidth = 11;
    c.beginPath();
    for (let x = 64; x < 64 + wide;) {
      // One scribbled word after another.
      const end = Math.min(64 + wide, x + 50 + random() * 90);
      c.moveTo(x, y);
      for (let k = x; k < end; k += 9) c.lineTo(k, y + Math.sin(k * 0.45) * 11 * (0.5 + random() * 0.5));
      x = end + 26;
    }
    c.stroke();
  });
  const stamp = MathUtils.clamp((t - 0.42) / 0.08, 0, 1);
  if (stamp > 0) {
    const size = 72 * (2 - stamp);
    c.save();
    c.translate(925, rows[good].y - 2);
    c.rotate(0.2);
    c.fillStyle = '#f5a623';
    c.beginPath();
    for (let i = 0; i < 10; i++) c.lineTo(Math.sin((i * Math.PI) / 5) * size * (i % 2 ? 0.5 : 1), -Math.cos((i * Math.PI) / 5) * size * (i % 2 ? 0.5 : 1));
    c.closePath();
    c.fill();
    c.restore();
  }
  const round = MathUtils.clamp((t - 0.6) / 0.35, 0, 1);
  if (round > 0) {
    c.strokeStyle = orange;
    c.lineWidth = 14;
    c.beginPath();
    for (let a = 0; a <= round * 6.7; a += 0.08) c.lineTo(340 + Math.cos(a - 2) * (260 + a * 3), rows[next].y + Math.sin(a - 2) * (54 + a * 1.4));
    c.stroke();
  }
}
function drawAnswer(c: CanvasRenderingContext2D, ran: boolean) {
  page(c, 'The Answer');
  pill(c, 64, 174, 896, 494, '#ffe1b8');
  if (ran) {
    c.fillStyle = ink;
    c.font = font(64);
    c.fillText('Nice try!', 64, 764);
  }
  c.fillStyle = orange;
  c.font = "400 350px 'Rammetto One', sans-serif";
  // Centered by the shape of the letter itself. The font leaves uneven room around it.
  const box = c.measureText('?');
  c.fillText('?', 512 + (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, 421 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
}

/** Builds the desk inside `canvas`. `wordsFrom` says where the words start, in pixels from the left. Fails when the browser has no WebGL. */
export async function createDesk(canvas: HTMLCanvasElement, wordsFrom: () => number): Promise<Desk> {
  const [lampModel, clockModel, bookModel, pine, pineFar] = await Promise.all(
    ['desk-lamp', 'clock', 'book', 'pine', 'pine-far'].map(model));
  await Promise.all(["48px 'Rammetto One'", '800 48px Nunito', '700 48px Poppins'].map((name) => document.fonts.load(name).catch(() => [])));
  const stage = createStage(canvas);
  const { scene, camera, small, renderer } = stage;
  const air = createAir();
  air.rim.value.set('#ffd9a0');
  const random = seeded(306);
  const glow = glowTexture();
  const brush = brushTexture();
  scene.fog = new FogExp2('#3a2a5c', 0.016);

  // ---- Outside the window: the same forest at night ----
  const sky = createSky(air);
  const stars = createStars(air, small ? 500 : 900, random);
  scene.add(sky.mesh, stars.points);
  const trees: Tree[] = [{ x: -4.9, z: -9, size: 5 }, { x: 0.3, z: -8.5, size: 4.6 }, { x: -7.6, z: -12, size: 6 }, { x: 2.8, z: -13, size: 6 }];
  for (let i = 0; i < 46; i++) trees.push({ x: -26 + random() * 50, z: -17 - random() * 30, size: 4 + random() * 2.6 });
  const forest = createForest(air, pine, pineFar, trees, 4, random, (_x, z) => -4.1 + Math.max(0, -z - 14) * 0.03);
  scene.add(forest.group);
  const hill = new Mesh(new PlaneGeometry(120, 60).rotateX(-Math.PI / 2 + 0.03).translate(0, -3.4, -34), paint(air, { color: '#3f5a58', map: brush, rim: 0 }));
  scene.add(hill);
  const moonShape = new Shape().absarc(0, 0, 1.25, -1.9, 1.9).quadraticCurveTo(0.6, 0, Math.cos(-1.9) * 1.25, Math.sin(-1.9) * 1.25);
  const moon = new Mesh(new ShapeGeometry(moonShape, 24), new MeshBasicMaterial({ color: '#ffe9b8', toneMapped: false, fog: false }));
  moon.rotation.z = 0.35;
  const moonGlow = createGlow(glow, '#ffcf9a', 9, false);
  moonGlow.material.opacity = 0.4;
  scene.add(moon, moonGlow);

  // ---- The room ----
  const eye = { x: SOL.x, y: 2.42, wide: 2.12 };
  const wall = new Shape([[-30, -5], [40, -5], [40, 16], [-30, 16]].map(([x, y]) => new Vector2(x, y)));
  wall.holes.push(new Path().absarc(eye.x, eye.y, eye.wide, 0, Math.PI * 2));
  const plaster = new ShapeGeometry(wall, 64).translate(0, 0, -2.5);
  const wallPaint = new MeshBasicMaterial({ color: '#f27c2c', toneMapped: false, fog: false });
  const wood = paint(air, { map: brush, color: '#8a5434' });
  const frame = new Mesh(new TorusGeometry(eye.wide + 0.06, 0.2, 10, 64).scale(1, 1, 1.3), wood);
  frame.position.set(eye.x, eye.y, -2.45);
  const bars = [new BoxGeometry(eye.wide * 2, 0.13, 0.14), new BoxGeometry(0.13, eye.wide * 2, 0.14)].map((shape) => { const bar = new Mesh(shape, wood); bar.position.set(eye.x, eye.y, -2.5); return bar; });
  const top = new BoxGeometry(70, 0.42, 5.4, 1, 1, 1);
  const grain = top.getAttribute('uv');
  for (let i = 0; i < grain.count; i++) grain.setXY(i, grain.getX(i) * 5, grain.getY(i) * 1.6);
  const desk = new Mesh(top, paint(air, { map: brush, color: '#cf8d58', rim: 0 }));
  desk.position.set(5, -0.21, 0);
  const front = new Mesh(new BoxGeometry(70, 4, 0.2), paint(air, { map: brush, color: '#7a4a30', rim: 0 }));
  front.position.set(5, -2.4, 2.4);
  frame.castShadow = desk.receiveShadow = true;
  scene.add(new Mesh(plaster, wallPaint), frame, ...bars, desk, front);

  // ---- Light ----
  const soft = new AmbientLight('#ffe2cc', 1.75);
  const key = new DirectionalLight('#fff0d6', 2.1);
  key.position.set(-5, 9, 7);
  key.target.position.set(-1, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 9, top: 7, bottom: -6, near: 1, far: 26 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const lampLight = new PointLight('#ffc56b', 15, 9, 1.2);
  lampLight.position.set(-3.7, 1.7, -0.2);
  const lampHalo = createGlow(glow, '#ffc35c', 5, false);
  lampHalo.position.set(-3.9, 1.95, -0.5);
  lampHalo.material.opacity = 0.42;
  scene.add(soft, key, key.target, lampLight, lampHalo);

  // ---- Things on the desk ----
  const stand = (from: Awaited<ReturnType<typeof model>>, size: number, x: number, y: number, z: number, turn: number, options = {}) => {
    const group = new Group();
    group.position.set(x, y, z);
    group.rotation.y = turn;
    group.add(prop(from, paint(air, { map: from.map, rim: 0.25, ...options }), size));
    if (y < 0.1) group.add(createContact(glow, size * 0.5, size * 0.42, 0.45));
    scene.add(group);
  };
  stand(lampModel, 2.45, -4.1, 0, -1.3, 0.35);
  stand(bookModel, 1.45, -4, 0, 0.6, 0.3, { cover: '#5b7fa6' });
  stand(bookModel, 1.3, -3.98, 0.42, 0.58, -0.12, { cover: '#6d8f6b' });
  stand(clockModel, 0.95, -3.96, 0.8, 0.56, 0.3);

  // ---- The card ----
  const round = 0.24;
  const outline = new Shape();
  const [w, h] = [WIDE / 2 - round, TALL / 2 - round];
  outline.moveTo(-w, -h - round).lineTo(w, -h - round).absarc(w, -h, round, -Math.PI / 2, 0).lineTo(w + round, h).absarc(w, h, round, 0, Math.PI / 2).lineTo(-w, h + round).absarc(-w, h, round, Math.PI / 2, Math.PI).lineTo(-w - round, -h).absarc(-w, -h, round, Math.PI, Math.PI * 1.5);
  const slab = new Mesh(new ExtrudeGeometry(outline, { depth: 0.12, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.16), paint(air, { color: '#f0dcc0', rim: 0.2 }));
  slab.castShadow = true;
  const sheet = drawn(PAGE_WIDE * FINE, PAGE_TALL * FINE, () => {});
  sheet.colorSpace = SRGBColorSpace;
  sheet.anisotropy = 8;
  const pen = (sheet.image as HTMLCanvasElement).getContext('2d')!;
  pen.scale(FINE, FINE);
  const face = new Mesh(new PlaneGeometry(WIDE - 0.02, TALL - 0.02), new MeshBasicMaterial({ map: sheet, transparent: true, toneMapped: false, fog: false }));
  face.position.z = 0.012;
  const card = new Group();
  const foot = new Mesh(new BoxGeometry(2.4, 0.16, 0.6), wood);
  foot.position.y = -TALL / 2 - 0.05;
  foot.castShadow = true;
  card.add(slab, face, foot);
  const cardShade = createContact(glow, 2.5, 0.7, 0.4);
  scene.add(card, cardShade);
  const puffs = createPuffs(scene);
  /** Where the card runs to when someone just wants the answer: behind Sol, over Sol's head and back. It never goes under the words on the right. */
  const hideouts = [CARD, new Vector3(-0.1, 0, -1.7), new Vector3(-0.75, 1.15, -1.75), new Vector3(0.95, 0.9, -1.1)];
  const at = {
    act: 0, since: 0, turn: new Spring(0, 90, 13), flips: 0, shown: -1, drawn: '', runs: 0, next: 0,
    x: new Spring(CARD.x, 130, 15), y: new Spring(CARD.y, 130, 13), z: new Spring(CARD.z, 130, 15), hop: new Spring(0, 220, 11),
  };
  /** Writes the card again, but only when something on it changed. */
  const write = (clock: number) => {
    const time = Math.max(0, clock - at.since);
    const step = [0, Math.floor(time / 1.7), Math.min(80, Math.floor(time * 28)), Math.min(1, at.runs)][at.shown];
    const now = `${at.shown}:${step}`;
    if (now === at.drawn) return;
    at.drawn = now;
    if (at.shown === 0) drawQuestion(pen);
    else if (at.shown === 1) drawLanguage(pen, step);
    else if (at.shown === 2) drawDraft(pen, Math.min(1, time / 2.8));
    else drawAnswer(pen, at.runs > 0);
    sheet.needsUpdate = true;
  };

  // ---- Sol ----
  let sol: SolModel | null = null;
  let gone = false;
  let mood = '' as Mood | '';
  const pencil = new Group();
  pencil.add(
    new Mesh(new CylinderGeometry(0.06, 0.06, 0.72, 7).translate(0, 0.2, 0), paint(air, { color: '#f5a13a', rim: 0.2 })),
    new Mesh(new ConeGeometry(0.06, 0.16, 7).rotateX(Math.PI).translate(0, -0.24, 0), paint(air, { color: '#f7dcb0', rim: 0 })),
    new Mesh(new CylinderGeometry(0.062, 0.062, 0.12, 7).translate(0, 0.6, 0), paint(air, { color: '#e8798a', rim: 0 })),
  );
  pencil.scale.setScalar(0);
  void loadSol().then((one) => {
    if (gone) { one.dispose(); return; }
    sol = one;
    one.root.position.set(SOL.x, -SOL_FLOOR, SOL.z);
    one.root.traverse((item) => { if (item instanceof Mesh && item.name) item.castShadow = true; });
    one.glow(0.55, 0.42);
    one.hands[1].add(pencil);
    scene.add(one.root);
  }).catch(() => { /* The desk still works without Sol. */ });

  // ---- Camera ----
  const home = new Vector3();
  const aimAt = new Vector3();

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    puffs.update(step);
    // The card turns over when another button is pressed, and the new side is written while it faces away.
    const toGo = at.turn.to(at.flips * Math.PI, step) - at.flips * Math.PI;
    if (at.shown < 0 || (at.shown !== at.act && Math.abs(toGo) < Math.PI / 2)) { at.shown = at.act; at.since = clock; at.next = clock + 0.8; }
    if (at.act === 3 && at.shown === 3 && at.runs < hideouts.length && clock > at.next) {
      at.runs++;
      at.next = clock + 1.2;
      at.hop.speed = 5;
      puffs.puff(new Vector3(at.x.value, 0.15, at.z.value + 0.3), '#f3cfa2', { wide: 1.8, lift: 0.7, fall: 0.5, grain: 0.9 });
    }
    write(clock);
    const goal = at.act === 3 ? hideouts[at.runs % hideouts.length] : CARD;
    const hop = at.hop.to(0, step);
    card.position.set(at.x.to(goal.x, step), TALL / 2 + 0.13 + Math.max(0, at.y.to(goal.y, step)) + Math.max(0, hop) * 0.5, at.z.to(goal.z, step));
    // Both sides are the same card, so half a turn is enough.
    card.rotation.y = -0.16 + toGo - Math.round(toGo / Math.PI) * Math.PI;
    card.rotation.z = Math.sin(clock * 1.1) * 0.008 + hop * 0.05;
    cardShade.position.set(card.position.x, 0.02, card.position.z);
    cardShade.material.opacity = 0.4 * MathUtils.clamp(1 - (card.position.y - TALL / 2 - 0.17) * 0.7, 0, 1);

    if (sol) {
      const writing = at.act === 2 && clock - at.since < 3 && at.shown === 2;
      const beat = Math.sin(clock * 2.4);
      const feeling: Mood = at.act === 0 ? 'idea' : at.act === 1 ? 'sparkle' : at.act === 2 ? (writing ? 'normal' : 'love') : 'wink';
      if (feeling !== mood) { mood = feeling; sol.feel(feeling); }
      const holds = MathUtils.damp(pencil.scale.x, at.act === 2 ? 1 : 0, 10, step);
      pencil.scale.setScalar(Math.max(0.0001, holds));
      pencil.rotation.set(0.2, 0, -0.7);
      if (at.act === 0) { sol.arm(1, 1.35 + beat * 0.12, 0.35); sol.arm(0, 0.15); sol.tilt(-0.05, 0); }
      else if (at.act === 1) { sol.arm(1, 1.1 + Math.sin(clock * 3.6) * 0.3, 0.6); sol.arm(0, 1.1 - Math.sin(clock * 3.6) * 0.3, 0.6); sol.tilt(Math.sin(clock * 1.8) * 0.06, 0); }
      else if (at.act === 2) { sol.arm(1, writing ? 0.95 + Math.sin(clock * 15) * 0.13 : 1.5, writing ? 0.55 + Math.sin(clock * 11) * 0.12 : 0.2); sol.arm(0, writing ? 0.2 : 0.9, 0.3); sol.tilt(writing ? -0.09 : 0, 0.03); }
      // Hands on hips, and a slow "no".
      else { sol.arm(1, -0.35, 0.5); sol.arm(0, -0.35, 0.5); sol.tilt(Math.sin(clock * 2.2) * 0.07, -0.05); }
      const toCard = at.act === 3 ? 0.12 + (at.x.value - CARD.x) * 0.2 : writing ? 0.62 : 0.34;
      sol.root.rotation.y = MathUtils.damp(sol.root.rotation.y, toCard, 6, step);
      sol.look(writing ? 0.9 : 0.3, writing ? Math.sin(clock * 3) * 0.3 : 0);
      sol.update(clock, step);
    }

    camera.position.copy(home);
    camera.lookAt(aimAt);
  };

  await renderer.compileAsync(scene, camera).catch(() => { /* It compiles while drawing instead. */ });
  stage.start({
    draw,
    resize: (width, height, ratio) => {
      // The words start at `edge`, so this part of the desk fills the space before them.
      const edge = MathUtils.clamp(wordsFrom(), 200, width);
      // The top of the window always fits, with only a little wall above it. When the words are below the desk, Sol and the card stand in the middle.
      const [left, right] = edge >= width - 1 ? ALONE : BESIDE;
      const scale = Math.min(edge / (right - left), 132, height / 6.05);
      const far = 12;
      const middle = right === ALONE[1] ? (left + right) / 2 : right - edge / scale + width / scale / 2;
      const high = -1.05 + height / scale / 2;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(height / scale / 2 / far));
      aimAt.set(middle, high, 0);
      home.set(middle, high + 1.5, far);
      // The moon hangs in the top left of the window, wherever the camera stands.
      moon.position.set(eye.x - 0.85, eye.y + 1.12, -2.5).sub(home).multiplyScalar(4.6).add(home);
      moonGlow.position.copy(moon.position).z -= 0.5;
      stars.look.uniforms.ratio.value = puffs.ratio.value = ratio;
    },
  });

  return {
    act: (index) => {
      // Asking for the answer once more makes the card run again.
      if (index === at.act) { if (index === 3 && at.runs >= hideouts.length) at.runs = 0; return; }
      at.act = index;
      at.flips++;
      at.runs = 0;
      sol?.hop();
    },
    dispose: () => {
      gone = true;
      sol?.dispose();
      for (const texture of [glow, brush, sheet]) texture.dispose();
      stage.dispose();
    },
  };
}