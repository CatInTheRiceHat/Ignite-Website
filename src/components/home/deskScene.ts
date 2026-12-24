import {
  AmbientLight, BoxGeometry, CanvasTexture, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, FogExp2, Group, MathUtils, Mesh, MeshBasicMaterial,
  Path, PlaneGeometry, PointLight, Quaternion, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, type Object3D,
} from 'three';
import type { Mood } from '../../data/samples';
import { SOL_LANGUAGES } from '../../sol/shared/try';
import { loadSol, SOL_FLOOR, type SolModel } from '../sol/solModel';
import {
  brushTexture, createAir, createContact, createForest, createGlow, createPuffs, createSky, createStars, drawn, glowTexture, model, paint, prop, seeded, Spring, type Tree,
} from './camp/kit';
import { createStage } from './camp/stage';

// Sol's desk, behind the words of "Meet Sol". Each of the four buttons turns the big card over and gives Sol something else to do.
// Things to do here: tap the card, Sol, the lamp, the clock, the bunny and the pencils, and drag to look around.
const SOL = new Vector3(-2.2, 0, 0.1);
const CARD = new Vector3(0.62, 0, 0.35);
const [WIDE, TALL] = [2.5, 1.86];
/** The part of the desk that must always be in the picture, from left to right. */
const [LEFT, RIGHT] = [-4.7, 2.1];
const languages = Object.values(SOL_LANGUAGES);
const ink = '#2a1d2b';
const orange = '#e0651a';

export interface Desk {
  /** Which of the four buttons is pressed. */
  act: (index: number) => void;
  dispose: () => void;
}
interface Thing { spot: Vector3; reach: number; tap: () => void; object?: Object3D; size: number; perk: Spring }

// ---- What is written on the card ----

const font = (size: number, name = 'Nunito', weight = 800) => `${weight} ${size}px ${name}, sans-serif`;
function page(c: CanvasRenderingContext2D, title: string, foot: string) {
  c.clearRect(0, 0, 1024, 762);
  c.fillStyle = '#fff8ea';
  c.beginPath();
  c.roundRect(0, 0, 1024, 762, 60);
  c.fill();
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = orange;
  c.font = "400 58px 'Rammetto One', sans-serif";
  c.fillText(title, 64, 112);
  c.fillStyle = '#7d6a66';
  c.font = font(42);
  c.fillText(foot, 64, 712);
}
const pill = (c: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, width, height, Math.min(34, height / 2)); c.fill(); };

const hints = ['What can you take off both sides?', 'Try taking away 5.', 'Now, 3 times what makes 15?'];
function drawQuestion(c: CanvasRenderingContext2D, shown: number) {
  page(c, 'Question 4', shown < hints.length ? 'Tap for one more hint' : 'Your turn!');
  c.fillStyle = ink;
  c.font = font(84, 'Poppins', 700);
  c.fillText('3x + 5 = 20', 64, 236);
  hints.forEach((hint, i) => {
    const y = 286 + i * 124;
    pill(c, 64, y, 896, 102, i < shown ? '#ffe1b8' : '#f3e8d8');
    c.fillStyle = i < shown ? ink : '#b9a89b';
    c.font = font(50);
    c.fillText(i < shown ? hint : `Hint ${i + 1}`, 100, y + 66);
  });
}
function drawLanguage(c: CanvasRenderingContext2D, which: number) {
  page(c, 'Explain a Word', `${languages.length} languages. Tap to try the next one.`);
  c.font = font(56);
  const [before, word, after] = ['She was ', 'curious', ' about the sky.'];
  const x = 64 + c.measureText(before).width;
  const wide = c.measureText(word).width;
  pill(c, x - 10, 186, wide + 20, 78, '#ffd98a');
  c.fillStyle = ink;
  c.fillText(before, 64, 244);
  c.fillText(word, x, 244);
  c.fillText(after, x + wide, 244);
  pill(c, 64, 334, 896, 268, orange);
  c.beginPath();
  c.moveTo(x + wide / 2 - 34, 340); c.lineTo(x + wide / 2, 290); c.lineTo(x + wide / 2 + 34, 340);
  c.fill();
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = font(132, 'Poppins', 700);
  c.fillText(languages[which % languages.length], 512, 474);
}
function drawDraft(c: CanvasRenderingContext2D, t: number, take: number) {
  page(c, 'My Draft', 'Tap to check it again');
  const random = seeded(40 + take);
  const good = take % 2 ? 3 : 1;
  const next = take % 2 ? 1 : 4;
  const rows = Array.from({ length: 6 }, (_, i) => ({ y: 186 + i * 78, wide: i === 5 ? 420 : 760 + random() * 120 }));
  c.lineCap = c.lineJoin = 'round';
  rows.forEach(({ y, wide }, i) => {
    if (i === good && t > 0.25) pill(c, 48, y - 38, (wide + 40) * MathUtils.clamp((t - 0.25) / 0.2, 0, 1), 70, '#ffe08f');
    c.strokeStyle = '#8d7f86';
    c.lineWidth = 9;
    c.beginPath();
    for (let x = 64; x < 64 + wide;) {
      // One scribbled word after another.
      const end = Math.min(64 + wide, x + 50 + random() * 90);
      c.moveTo(x, y);
      for (let k = x; k < end; k += 9) c.lineTo(k, y + Math.sin(k * 0.45) * 9 * (0.5 + random() * 0.5));
      x = end + 26;
    }
    c.stroke();
  });
  const stamp = MathUtils.clamp((t - 0.42) / 0.08, 0, 1);
  if (stamp > 0) {
    const size = 62 * (2 - stamp);
    c.save();
    c.translate(930, rows[good].y - 2);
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
    c.lineWidth = 12;
    c.beginPath();
    for (let a = 0; a <= round * 6.7; a += 0.08) c.lineTo(330 + Math.cos(a - 2) * (250 + a * 3), rows[next].y + Math.sin(a - 2) * (48 + a * 1.4));
    c.stroke();
  }
}
function drawAnswer(c: CanvasRenderingContext2D, tries: number) {
  page(c, 'The Answer', tries < 3 ? 'Go on, tap it' : 'Nice try!');
  pill(c, 64, 168, 896, 470, '#ffe1b8');
  c.fillStyle = orange;
  c.font = "400 330px 'Rammetto One', sans-serif";
  // Centered by the shape of the letter itself. The font leaves uneven room around it.
  const box = c.measureText('?');
  c.fillText('?', 512 + (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, 403 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
}

/** Builds the desk inside `canvas`. `wordsFrom` says where the words start, in pixels from the left. Fails when the browser has no WebGL. */
export async function createDesk(canvas: HTMLCanvasElement, wordsFrom: () => number): Promise<Desk> {
  const [lampModel, clockModel, pencilModel, bunnyModel, bookModel, pine, pineFar] = await Promise.all(
    ['desk-lamp', 'clock', 'pencils', 'bunny', 'book', 'pine', 'pine-far'].map(model));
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

  // Little lights over the window
  const wire = new CatmullRomCurve3([[-7, 5.2], [-5.4, 4.35], [-3.6, 4.95], [-2.2, 4.62], [-0.6, 4.95], [1, 4.3], [2.4, 5.2]].map(([x, y]) => new Vector3(x, y, -2.2)));
  const bulbs: { bulb: Mesh<SphereGeometry, MeshBasicMaterial>; shine: ReturnType<typeof createGlow>; wait: number }[] = [];
  scene.add(new Mesh(new TubeGeometry(wire, 60, 0.022, 5), new MeshBasicMaterial({ color: '#5a3a34' })));
  for (let i = 1; i < 14; i++) {
    const bulb = new Mesh(new SphereGeometry(0.085, 12, 10).scale(1, 1.3, 1), new MeshBasicMaterial({ color: '#ffe9a8' }));
    bulb.position.copy(wire.getPointAt(i / 14)).y -= 0.12;
    const shine = createGlow(glow, '#ffdf8a', 0.9, false);
    shine.position.copy(bulb.position).z += 0.1;
    scene.add(bulb, shine);
    bulbs.push({ bulb, shine, wait: i });
  }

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
  const lampLight = new PointLight('#ffc56b', 0, 9, 1.2);
  lampLight.position.set(-3.7, 1.7, -0.2);
  const lampHalo = createGlow(glow, '#ffc35c', 5, false);
  lampHalo.position.set(-3.9, 1.95, -0.5);
  scene.add(soft, key, key.target, lampLight, lampHalo);

  // ---- Things on the desk ----
  const things: Thing[] = [];
  const puffs = createPuffs(scene);
  const stand = (from: Awaited<ReturnType<typeof model>>, size: number, x: number, y: number, z: number, turn: number, tap: (thing: Thing) => void, options = {}) => {
    const group = new Group();
    group.position.set(x, y, z);
    group.rotation.y = turn;
    const mesh = prop(from, paint(air, { map: from.map, rim: 0.25, ...options }), size);
    group.add(mesh);
    if (y < 0.1) group.add(createContact(glow, size * 0.5, size * 0.42, 0.45));
    scene.add(group);
    const thing: Thing = { spot: new Vector3(x, y + size * 0.45, z), reach: size * 0.5, tap: () => tap(thing), object: mesh, size, perk: new Spring(0, 260, 11) };
    things.push(thing);
    return thing;
  };
  const lamp = { on: 1, level: new Spring(0, 160, 14) };
  const ring = { until: -1 };
  const squish = (mood: Mood) => (thing: Thing) => { thing.perk.speed -= 9; react(mood); };
  stand(lampModel, 2.45, -4.1, 0, -1.3, 0.35, () => { lamp.on = lamp.on ? 0 : 1; react(lamp.on ? 'happy' : 'surprised'); });
  stand(bookModel, 1.45, -4, 0, 0.6, 0.3, squish('normal'), { cover: '#5b7fa6' });
  stand(bookModel, 1.3, -3.98, 0.42, 0.58, -0.12, squish('normal'), { cover: '#6d8f6b' });
  const clockThing = stand(clockModel, 0.95, -3.96, 0.8, 0.56, 0.3, () => { ring.until = stage.clock() + 1.4; react('surprised'); });
  stand(pencilModel, 0.92, -0.72, 0, 1.25, 0.2, (thing) => { thing.perk.speed += 9; react('happy'); });
  const bunny = stand(bunnyModel, 1.5, 8, 0, 0.2, -0.45, squish('love'));

  // ---- The card ----
  const round = 0.16;
  const outline = new Shape();
  const [w, h] = [WIDE / 2 - round, TALL / 2 - round];
  outline.moveTo(-w, -h - round).lineTo(w, -h - round).absarc(w, -h, round, -Math.PI / 2, 0).lineTo(w + round, h).absarc(w, h, round, 0, Math.PI / 2).lineTo(-w, h + round).absarc(-w, h, round, Math.PI / 2, Math.PI).lineTo(-w - round, -h).absarc(-w, -h, round, Math.PI, Math.PI * 1.5);
  const slab = new Mesh(new ExtrudeGeometry(outline, { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.13), paint(air, { color: '#f0dcc0', rim: 0.2 }));
  slab.castShadow = true;
  const sheet = drawn(1024, 762, () => {});
  sheet.colorSpace = SRGBColorSpace;
  sheet.anisotropy = 8;
  const pen = (sheet.image as HTMLCanvasElement).getContext('2d')!;
  const face = new Mesh(new PlaneGeometry(WIDE - 0.02, TALL - 0.02), new MeshBasicMaterial({ map: sheet, transparent: true, toneMapped: false, fog: false }));
  face.position.z = 0.012;
  const card = new Group();
  const foot = new Mesh(new BoxGeometry(1.5, 0.16, 0.5), wood);
  foot.position.y = -TALL / 2 - 0.05;
  foot.castShadow = true;
  card.add(slab, face, foot);
  const cardShade = createContact(glow, 1.5, 0.6, 0.4);
  scene.add(card, cardShade);
  /** Where the card can run to when someone wants the answer. */
  const hideouts = [CARD, new Vector3(0.95, 0, -1.35), new Vector3(-0.2, 1.5, -1.5), new Vector3(1.05, 0.9, -0.7)];
  const at = { act: 0, turn: new Spring(0, 90, 13), flips: 0, shown: -1, since: 0, taps: 0, x: new Spring(CARD.x, 130, 15), y: new Spring(CARD.y, 130, 13), z: new Spring(CARD.z, 130, 15), hop: new Spring(0, 220, 11), dodged: -1, drawn: '' };
  const cardSpot = new Vector3();

  // ---- Sol ----
  let sol: SolModel | null = null;
  let gone = false;
  let mood = '' as Mood | '';
  const react = (next: Mood) => { reacting.mood = next; reacting.until = stage.clock() + 1.8; };
  const reacting = { mood: 'normal' as Mood, until: -1 };
  const moods: Mood[] = ['laughing', 'excited', 'love', 'surprised', 'wink'];
  let poke = 0;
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
  things.push({ spot: SOL.clone().setY(1.15), reach: 1.1, tap: () => { sol?.hop(); react(moods[poke++ % moods.length]); }, size: 1, perk: new Spring(0, 200, 12) });
  const dodge = () => {
    if (stage.clock() - at.dodged < 0.45) return;
    at.dodged = stage.clock();
    at.taps++;
    at.hop.speed = 5;
    puffs.puff(new Vector3(at.x.value, 0.15, at.z.value + 0.3), '#f3cfa2', { wide: 1.2, lift: 0.7, fall: 0.5, grain: 0.9 });
    react(at.taps % 3 === 0 ? 'laughing' : 'wink');
  };
  const cardThing: Thing = { spot: cardSpot, reach: 1.25, size: 1, perk: new Spring(0, 240, 12), tap: () => {
    if (at.act === 3) { dodge(); return; }
    at.taps++;
    at.since = stage.clock();
    at.hop.speed = 2.6;
    sol?.hop();
  } };
  things.push(cardThing);

  /** Writes the card again, but only when something on it changed. */
  const write = (clock: number) => {
    const time = Math.max(0, clock - at.since);
    const stepOf = [at.taps % 4, at.taps + Math.floor(time / 1.7), at.taps * 100 + Math.min(80, Math.floor(time * 28)), Math.min(3, at.taps)][at.shown];
    const now = `${at.shown}:${stepOf}`;
    if (now === at.drawn) return;
    at.drawn = now;
    if (at.shown === 0) drawQuestion(pen, (stepOf + 1) % 4);
    else if (at.shown === 1) drawLanguage(pen, stepOf);
    else if (at.shown === 2) drawDraft(pen, Math.min(1, time / 2.8), at.taps);
    else drawAnswer(pen, at.taps);
    sheet.needsUpdate = true;
  };

  // ---- Camera ----
  const home = new Vector3();
  const aimAt = new Vector3();
  const pointer = new Vector2();
  const lean = new Vector2();
  const look = { held: null as { id: number; x: number; from: number; moved: number } | null, yaw: new Spring(0, 26, 9), to: 0 };
  let over: Thing | null = null;
  const spare = new Vector3();
  const spin = new Quaternion();

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    puffs.update(step);
    const level = Math.max(0, lamp.level.to(lamp.on, step));
    lampLight.intensity = level * 15;
    lampHalo.material.opacity = level * 0.42;
    soft.intensity = 1.35 + level * 0.4;
    bulbs.forEach(({ bulb, shine, wait }) => {
      const bright = 0.75 + 0.25 * Math.sin(clock * 1.7 + wait * 2.1);
      shine.material.opacity = 0.32 * bright;
      bulb.material.color.setRGB(1, 0.86 * bright + 0.1, 0.5 * bright);
    });

    // The card turns over when another button is pressed, and the new side is written while it faces away.
    const toGo = at.turn.to(at.flips * Math.PI, step) - at.flips * Math.PI;
    if (at.shown < 0 || (at.shown !== at.act && Math.abs(toGo) < Math.PI / 2)) { at.shown = at.act; at.since = clock; }
    write(clock);
    const goal = at.act === 3 ? hideouts[at.taps % hideouts.length] : CARD;
    const hop = at.hop.to(0, step);
    card.position.set(at.x.to(goal.x, step), TALL / 2 + 0.13 + Math.max(0, at.y.to(goal.y, step)) + Math.max(0, hop) * 0.5, at.z.to(goal.z, step));
    // Both sides are the same card, so half a turn is enough.
    card.rotation.y = -0.16 + toGo - Math.round(toGo / Math.PI) * Math.PI;
    card.rotation.z = Math.sin(clock * 1.1) * 0.012 + hop * 0.05;
    const swell = 1 + cardThing.perk.to(over === cardThing ? 1 : 0, step) * 0.025;
    card.scale.setScalar(swell * (card.userData.size ?? 1));
    card.position.y += ((card.userData.size ?? 1) - 1) * (TALL / 2 + 0.1);
    cardSpot.copy(card.position);
    cardShade.position.set(card.position.x, 0.02, card.position.z);
    cardShade.material.opacity = 0.4 * MathUtils.clamp(1 - (card.position.y - 1.1) * 0.7, 0, 1);

    for (const thing of things) {
      if (!thing.object) continue;
      const perk = thing.perk.to(over === thing ? 0.35 : 0, step);
      const tall = MathUtils.clamp(1 + perk * 0.09, 0.6, 1.4);
      const wide = thing.size / Math.sqrt(tall);
      thing.object.scale.set(wide, thing.size * tall, wide);
    }
    const ringing = clock < ring.until ? Math.sin(clock * 70) * 0.12 : 0;
    if (clockThing.object) clockThing.object.rotation.z = ringing;

    if (sol) {
      const busy = clock < reacting.until;
      const writing = at.act === 2 && clock - at.since < 3 && at.shown === 2;
      const beat = Math.sin(clock * 2.4);
      const own: Mood = at.act === 0 ? 'idea' : at.act === 1 ? 'sparkle' : at.act === 2 ? (writing ? 'normal' : 'love') : 'wink';
      const feeling = busy ? reacting.mood : own;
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
      sol.root.rotation.y = MathUtils.damp(sol.root.rotation.y, toCard + pointer.x * 0.16, 6, step);
      sol.look(writing ? 0.9 : MathUtils.clamp(pointer.x * 1.4 + 0.3, -1, 1), writing ? Math.sin(clock * 3) * 0.3 : pointer.y);
      sol.update(clock, step);
    }

    lean.lerp(pointer, 1 - Math.exp(-step * 3));
    const yaw = look.yaw.to(look.held ? look.to : 0, step) + lean.x * 0.03;
    spare.copy(home).sub(aimAt).applyQuaternion(spin.setFromAxisAngle(new Vector3(0, 1, 0), yaw));
    camera.position.copy(aimAt).add(spare);
    camera.position.y -= lean.y * 0.22;
    camera.lookAt(aimAt);
  };

  // ---- Touch ----
  const pick = (event: PointerEvent) => {
    const ray = stage.aim(event);
    let best: Thing | null = null;
    let closest = Infinity;
    for (const thing of things) {
      if (ray.distanceSqToPoint(thing.spot) > thing.reach ** 2) continue;
      const far = thing.spot.distanceTo(ray.origin);
      if (far < closest) { closest = far; best = thing; }
    }
    return best;
  };
  const move = (event: PointerEvent) => {
    if (look.held?.id === event.pointerId) {
      look.held.moved = Math.max(look.held.moved, Math.abs(event.clientX - look.held.x));
      look.to = MathUtils.clamp(look.held.from - ((event.clientX - look.held.x) / canvas.clientWidth) * 1.1, -0.3, 0.3);
      return;
    }
    if (event.pointerType !== 'mouse') return;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    over = event.target === canvas ? pick(event) : null;
    canvas.style.cursor = over ? 'pointer' : '';
    // The answer runs away before the mouse gets there.
    if (over === cardThing && at.act === 3 && at.shown === 3) dodge();
  };
  const down = (event: PointerEvent) => { if (event.button) return; look.held = { id: event.pointerId, x: event.clientX, from: look.yaw.value, moved: 0 }; look.to = look.yaw.value; };
  const up = (event: PointerEvent) => {
    if (look.held?.id !== event.pointerId) return;
    const tapped = look.held.moved < 8 && event.type === 'pointerup';
    look.held = null;
    if (!tapped || event.target !== canvas) return;
    pick(event)?.tap();
  };
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  await renderer.compileAsync(scene, camera).catch(() => { /* It compiles while drawing instead. */ });
  stage.start({
    draw,
    resize: (width, height, ratio) => {
      // The words start at `edge`, so the desk between LEFT and RIGHT fills the space before them.
      const edge = MathUtils.clamp(wordsFrom(), 200, width);
      // A phone shows less of the desk, so everything on it is bigger.
      const phone = edge >= width - 1;
      const scale = Math.min(edge / (RIGHT - LEFT - (phone ? 0.4 : 0)), 132, height / 5.1);
      const far = 12;
      const middle = RIGHT + (phone ? 0.24 : 0) - edge / scale + width / scale / 2;
      const high = -1.05 + height / scale / 2;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(height / scale / 2 / far));
      aimAt.set(middle, high, 0);
      home.set(middle, high + 1.5, far);
      // The moon hangs in the top left of the window, wherever the camera stands.
      moon.position.set(eye.x - 0.85, eye.y + 1.12, -2.5).sub(home).multiplyScalar(4.6).add(home);
      moonGlow.position.copy(moon.position).z -= 0.5;
      card.userData.size = phone ? 1.16 : 1;
      stars.look.uniforms.ratio.value = puffs.ratio.value = ratio;
      const right = middle + width / scale / 2;
      bunny.object!.parent!.position.x = bunny.spot.x = right - 1;
      bunny.object!.parent!.visible = width - edge > 700;
    },
  });

  return {
    act: (index) => { if (index === at.act) return; at.act = index; at.flips++; at.taps = 0; at.since = stage.clock(); reacting.until = -1; sol?.hop(); },
    dispose: () => {
      gone = true;
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      sol?.dispose();
      for (const texture of [glow, brush, sheet] as CanvasTexture[]) texture.dispose();
      stage.dispose();
    },
  };
}