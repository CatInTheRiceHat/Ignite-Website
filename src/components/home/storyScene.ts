import {
  AmbientLight, CanvasTexture, CircleGeometry, Color, Euler, FrontSide, Group, MathUtils, Mesh, MeshLambertMaterial, PlaneGeometry, PointLight, Quaternion, Sphere, SpotLight, Sprite, SpriteMaterial, SRGBColorSpace,
  Vector3,
} from 'three';
import { whyFacts } from '../../data/why';
import type { Mood } from '../../data/samples';
import { loadSol, type SolModel } from '../sol/solModel';
import { createAir, createGlow, drawn, ease, glowTexture, model, paint, prop, seeded, Spring, type Paint } from './camp/kit';
import { createStage } from './camp/stage';
import { at, busyBooks, schoolBooks, through } from './storyTimeline';

// The story next to the words: Sol and a stack of books under one spotlight, with nothing else around them. Scrolling moves the story along.
// Everything follows on springs, so books land with weight. Tap a book or Sol, or drag to look around.
/** The page's own dark navy (--text-charcoal), so the scene has no edges. */
const NAVY = '#1a1a2e';
/** Each kind of book has one main color, in darker and lighter shades: school is red, ours are orange and the busy high school ones are blue. */
const COVERS = {
  school: ['#c8323a', '#9c2233', '#dc4a4c', '#b02a35'],
  ours: ['#f07b2a', '#fba63f', '#e8692a', '#f79433'],
  busy: ['#2c6bd0', '#5ba3f0', '#1f479c', '#7dbbf7', '#2a59b4'],
};
/** Where our books wait in the dark, outside the light. */
const DARK = new Vector3(6.8, 2.6, -2.4);
const THICK = 0.6;
const APART = 0.72;
/** Where a book is held up in front of the stack, and how far out it has to be before it can turn without hitting the others. */
const FRONT = new Vector3(0.15, 2.47, 4.1);
const CLEAR = 3.8;
const SIZE = 0.8;
const TALL = 1.92;
const SIDE = new Vector3(-2.75, 0.13, 1.7);
const { clamp, lerp } = MathUtils;

/** The spotlight at each point of the story, and the little light that reaches everything. Everything between two rows is mixed. */
const plain = { key: '#ffeeda', strength: 4.2, soft: '#8f95d8', softness: 1.3 };
const cold = { key: '#9fdcff', strength: 3, soft: '#6a9fd8', softness: 1.2 };
const warm = { key: '#ffdcb0', strength: 4.6, soft: '#a58fc8', softness: 1.4 };
const storm = { key: '#b4c0e4', strength: 2.4, soft: '#7480b4', softness: 1 };
const glad = { key: '#ffdfa6', strength: 5.2, soft: '#c0a0c4', softness: 1.6 };
const light: [number, typeof plain][] = [
  [0, plain], [at('ai', 0), plain], [at('ai', 0.2), cold], [at('ai', 0.72), cold], [at('left', 0.35), warm], [at('pair3', 1), warm], [at('lasting', 0.3), cold], [at('lasting', 0.62), cold], [at('lasting', 0.95), warm], [at('when', 0.5), plain],
  [at('late', 0.2), storm], [at('early', 0.06), storm], [at('early', 0.5), warm], [at('early', 0.98), glad], [1, glad],
];
/** How far back the camera stands, how high it looks, and how far above that point it stands. The last shot looks up at Sol. */
const shots: [number, number, number, number][] = [
  [0, 0.94, 1.77, 0.5], [at('school', 0.6), 0.94, 1.77, 0.5], [at('gaps', 0.7), 1.14, 2.67, 0.1], [at('ai', 0.75), 1.14, 2.67, 0.1], [at('left', 0.5), 0.92, 1.77, 0.5], [at('pair3', 1), 0.92, 1.77, 0.5], [at('lasting', 0.25), 1, 1.92, 0.4], [at('lasting', 1), 1, 1.92, 0.4],
  [at('when', 0.7), 0.8, 1.47, 0.4], [at('late', 0.15), 0.86, 1.67, 0.4], [at('late', 0.7), 1, 2.17, 0.4], [at('tired', 1), 1.02, 2.22, 0.4], [at('early', 0.25), 0.98, 2.02, 0.2], [at('early', 0.85), 1.34, 3.22, -1.7], [1, 1.32, 3.22, -1.8],
];
const between = <T extends readonly [number, ...unknown[]]>(rows: T[], p: number): [T, T, number] => {
  const next = Math.max(1, rows.findIndex((row) => row[0] >= p));
  const [a, b] = [rows[next - 1], rows[next]];
  return [a, b, ease((p - a[0]) / Math.max(1e-6, b[0] - a[0]))];
};

/** When each of the eight books slides under Sol, as a share of the last climb. */
const lands = [0.3, 0.37, 0.44, 0.51, 0.6, 0.67, 0.74, 0.81];
/** When each heavy book lands on Sol. The last one comes while the words are about the injured athlete. */
const drops = [at('late', 0.16), at('late', 0.29), at('late', 0.42), at('late', 0.55), at('tired', 0.45)];
/** How tall Sol still is under none, one, two, three, four and five books. */
const squashes = [1, 0.7, 0.57, 0.48, 0.41, 0.35];

// ---- Things drawn on the books ----

const ink = '#2a1d2b';
function rough(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, round: number, seed: number) {
  const random = seeded(seed);
  const off = () => (random() - 0.5) * 9;
  const start = y + off() * 0.5;
  context.beginPath();
  context.moveTo(x + round, start);
  context.quadraticCurveTo(x + width / 2, y + off(), x + width - round, y + off());
  context.quadraticCurveTo(x + width, y, x + width + off() * 0.5, y + round);
  context.quadraticCurveTo(x + width + off() * 0.5, y + height / 2, x + width, y + height - round);
  context.quadraticCurveTo(x + width, y + height, x + width - round, y + height + off() * 0.6);
  context.quadraticCurveTo(x + width / 2, y + height + off(), x + round, y + height);
  context.quadraticCurveTo(x, y + height, x + off() * 0.5, y + height - round);
  context.quadraticCurveTo(x + off() * 0.5, y + height / 2, x, y + round);
  context.quadraticCurveTo(x, y, x + round, start);
  context.closePath();
}
/** A paper label for the spine. */
const labelTexture = (text: string, paper: string, seed: number) => drawn(1024, 208, (context) => {
  rough(context, 14, 14, 996, 180, 34, seed);
  context.fillStyle = paper;
  context.fill();
  context.lineWidth = 5;
  context.strokeStyle = 'rgba(80, 50, 40, .3)';
  rough(context, 32, 32, 960, 144, 22, seed + 5);
  context.stroke();
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  let size = 118;
  do { context.font = `${size}px 'Rammetto One', Poppins, sans-serif`; size -= 4; } while (context.measureText(text).width > 890);
  context.fillText(text, 512, 112);
});

const emblems: Record<string, (context: CanvasRenderingContext2D) => void> = {
  money: (c) => {
    // Three stacks of coins that grow.
    [[120, 2], [250, 4], [380, 6]].forEach(([x, count]) => {
      for (let i = 0; i < count; i++) {
        const y = 420 - i * 42;
        c.fillStyle = '#d98f2b'; c.beginPath(); c.ellipse(x, y + 16, 58, 22, 0, 0, 7); c.fill(); c.fillRect(x - 58, y, 116, 16);
        c.fillStyle = '#ffd98a'; c.beginPath(); c.ellipse(x, y, 58, 22, 0, 0, 7); c.fill();
      }
    });
  },
  people: (c) => {
    // Two speech bubbles that overlap.
    c.fillStyle = '#ffd98a'; c.beginPath(); c.roundRect(60, 120, 270, 180, 60); c.fill(); c.beginPath(); c.moveTo(120, 280); c.lineTo(96, 366); c.lineTo(200, 290); c.fill();
    c.fillStyle = '#fff3dc'; c.beginPath(); c.roundRect(180, 235, 270, 180, 60); c.fill(); c.beginPath(); c.moveTo(390, 395); c.lineTo(420, 480); c.lineTo(310, 405); c.fill();
    c.fillStyle = ink; for (const x of [255, 315, 375]) { c.beginPath(); c.arc(x, 325, 17, 0, 7); c.fill(); }
  },
  next: (c) => {
    // A signpost that points both ways.
    c.fillStyle = '#d98f2b'; c.beginPath(); c.roundRect(234, 90, 44, 400, 16); c.fill();
    c.fillStyle = '#fff3dc'; c.beginPath(); c.moveTo(150, 130); c.lineTo(400, 130); c.lineTo(462, 183); c.lineTo(400, 236); c.lineTo(150, 236); c.closePath(); c.fill();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.moveTo(362, 268); c.lineTo(112, 268); c.lineTo(50, 321); c.lineTo(112, 374); c.lineTo(362, 374); c.closePath(); c.fill();
  },
  work: (c) => {
    // A packed briefcase.
    c.strokeStyle = '#d98f2b'; c.lineWidth = 30; c.beginPath(); c.roundRect(186, 130, 140, 110, 30); c.stroke();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.roundRect(56, 196, 400, 254, 44); c.fill();
    c.fillStyle = '#fff3dc'; c.beginPath(); c.roundRect(56, 196, 400, 118, 44); c.fill();
    c.fillStyle = ink; c.beginPath(); c.roundRect(220, 286, 72, 62, 14); c.fill();
  },
};
const coverTexture = (id: string, text: string) => drawn(512, 736, (context) => {
  context.lineWidth = 12;
  context.strokeStyle = '#ffe3ae';
  rough(context, 14, 14, 484, 708, 46, 31);
  context.stroke();
  emblems[id]?.(context);
  context.fillStyle = '#fff8ea';
  context.textAlign = 'center';
  const lines = text.split(' ');
  context.font = `${lines.length > 1 ? 76 : 88}px 'Rammetto One', Poppins, sans-serif`;
  lines.forEach((line, i) => context.fillText(line, 256, (lines.length > 1 ? 582 : 624) + i * 86));
});

interface Book {
  kind: 'school' | 'ours' | 'busy';
  index: number;
  body: Group;
  tag: Mesh;
  skins: Paint[];
  x: Spring; y: Spring; z: Spring; spin: Spring; tip: Spring; up: number;
  turn: Quaternion;
  shown: boolean;
  spot: Sphere;
}

export interface Story {
  /** 0 to 1: how far the story has been scrolled. */
  play: (progress: number) => void;
  dispose: () => void;
}

/** Builds the story inside `canvas`. Fails when the browser has no WebGL. */
export async function createStory(canvas: HTMLCanvasElement): Promise<Story> {
  const [bookModel] = await Promise.all([
    model('book'),
    // The titles are drawn with the site's own font, so it has to be here first.
    document.fonts.load("48px 'Rammetto One'").catch(() => []),
  ]);
  const stage = createStage(canvas);
  const { scene, camera, small, renderer } = stage;
  const air = createAir();
  const random = seeded(211);
  const glow = glowTexture();
  const textures: CanvasTexture[] = [glow];
  const keep = (texture: CanvasTexture) => { texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; textures.push(texture); return texture; };

  scene.background = new Color(NAVY);
  // Only the spotlight and the AI light show on the floor. Everywhere else it is exactly as dark as the background, so it has no edge.
  const boards = new MeshLambertMaterial({ color: '#4a5590', emissive: NAVY, toneMapped: false });
  boards.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse = vec3(0.);'); };
  const floor = new Mesh(new CircleGeometry(60, 48).rotateX(-Math.PI / 2), boards);
  floor.receiveShadow = true;
  const soft = new AmbientLight(plain.soft, plain.softness);
  const key = new SpotLight(plain.key, plain.strength, 0, 0.2, 0.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.camera.near = 6;
  key.shadow.camera.far = 32;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 4;
  scene.add(floor, soft, key, key.target);

  // ---- Books ----
  const paper = new PlaneGeometry(1.98, 0.402);
  const front = new PlaneGeometry(1.5, 2.156);
  /** Printed parts carry some light of their own, so they stay readable at night. */
  const lift = (skin: Paint, amount: number) => { skin.emissiveMap = skin.map; skin.emissive.set('#ffe9c8'); skin.emissiveIntensity = amount; };
  const makeBook = (kind: Book['kind'], index: number, text: string, cover: string, page: string, id?: string): Book => {
    const fades = kind === 'school';
    const skin = paint(air, { map: bookModel.map, cover, fades, rim: 0.45 });
    // The top of the book throws the shadow. The bottom lies on the floor, too close to it to darken the floor.
    skin.shadowSide = FrontSide;
    const mesh = prop(bookModel, skin, [2.7, THICK / 0.31, 2.85]);
    mesh.position.y = -THICK / 2;
    const label = paint(air, { map: keep(labelTexture(text, page, 100 + index * 7 + kind.length)), rim: 0, fades });
    label.alphaTest = 0.5;
    lift(label, 0.3);
    const tag = new Mesh(paper, label);
    tag.position.x = -1.1;
    tag.rotation.set(0, -Math.PI / 2, 0);
    tag.receiveShadow = true;
    const body = new Group();
    body.add(mesh, tag);
    const skins = [skin, label];
    if (id) {
      const art = paint(air, { map: keep(coverTexture(id, text)), rim: 0 });
      art.transparent = true;
      lift(art, 0.42);
      const face = new Mesh(front, art);
      face.position.set(0.06, THICK / 2 + 0.012, 0);
      face.rotation.x = -Math.PI / 2;
      face.receiveShadow = true;
      body.add(face);
    }
    body.visible = false;
    scene.add(body);
    return { kind, index, body, tag, skins, x: new Spring(0, 90, 12), y: new Spring(12, 120, 13), z: new Spring(0, 90, 12), spin: new Spring(0, 70, 7), tip: new Spring(0, 90, 6), up: 0, turn: new Quaternion(), shown: false, spot: new Sphere(new Vector3(), 1.15) };
  };
  const school = schoolBooks.map((text, i) => makeBook('school', i, text, COVERS.school[i], '#e6dcc6'));
  const ours = whyFacts.map((fact, i) => makeBook('ours', i, fact.book, COVERS.ours[i], '#fff3dc', fact.id));
  const busy = busyBooks.map((text, i) => makeBook('busy', i, text, COVERS.busy[i], '#cfcad6'));
  ours.forEach((book) => book.skins[0].emissive.set('#f07b2a'));
  const books = [...school, ...ours, ...busy];
  const leanings = books.map(() => (random() - 0.5) * 0.17);
  const shifts = books.map(() => (random() - 0.5) * 0.16);

  // ---- The AI light ----
  const orb = new Group();
  const orbCore = new Sprite(new SpriteMaterial({ map: keep(drawn(256, 256, (context) => {
    const shine = context.createRadialGradient(128, 128, 30, 128, 128, 126);
    shine.addColorStop(0, '#ffffff'); shine.addColorStop(0.6, '#e2fbff'); shine.addColorStop(0.72, 'rgba(150,232,255,.75)'); shine.addColorStop(1, 'rgba(110,210,255,0)');
    context.fillStyle = shine;
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = '#14304a';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = "76px 'Rammetto One', Poppins, sans-serif";
    context.fillText('AI', 128, 134);
  })), transparent: true, depthWrite: false }));
  orbCore.scale.setScalar(1.7);
  orbCore.renderOrder = 7;
  const orbHalo = createGlow(glow, '#7fdcff', 6.5, false);
  const orbLight = new PointLight('#8fe3ff', 0, 14, 1.2);
  orb.add(orbCore, orbHalo, orbLight);
  scene.add(orb);
  /** The way the light comes in, circles down around the books and leaves. */
  const path = (u: number, out: Vector3) => {
    const wide = 2.5 + Math.max(0, 0.12 - u) * 50 + Math.max(0, u - 0.94) * 90;
    const angle = 2.4 - u * Math.PI * 5;
    return out.set(Math.cos(angle) * wide, lerp(7.8, 0.6, clamp((u - 0.04) / 0.9, 0, 1)) + Math.max(0, u - 0.94) * 60, Math.sin(angle) * wide);
  };

  // ---- Sol ----
  let sol: SolModel | null = null;
  let gone = false;
  const solPlace = { x: new Spring(SIDE.x, 150, 17), y: new Spring(SIDE.y, 260, 22), z: new Spring(SIDE.z, 150, 17), tall: new Spring(1, 210, 11), turn: 0 };
  const solSpot = new Sphere(SIDE.clone().setY(1), 0.95);
  let poked = -10;
  let feeling = '';
  void loadSol().then((one) => {
    if (gone) { one.dispose(); return; }
    sol = one;
    feeling = '';
    one.root.traverse((item) => { if (item instanceof Mesh && item.name) item.castShadow = true; });
    scene.add(one.root);
  }).catch(() => { /* The books still tell the story. */ });
  const feelAt = (p: number): Mood => {
    if (p < at('gaps', 0.1)) return 'normal';
    if (p < at('fact0', 0.3)) return 'surprised';
    if (p < at('ai', 0.05)) return through(p, 'fact3', 0.3, 0.4) >= 1 ? 'happy' : 'awe';
    if (p < at('ai', 0.85)) return 'surprised';
    if (p < at('left', 0.9)) return 'excited';
    if (p < at('pair0', 0.98)) return 'awe';
    if (p < at('pair1', 0.98)) return 'love';
    if (p < at('pair2', 0.98)) return 'awe';
    if (p < at('pair3', 0.98)) return 'happy';
    if (p < at('lasting', 0.12)) return 'normal';
    if (p < at('lasting', 0.7)) return 'surprised';
    if (p < at('when')) return 'excited';
    if (p < drops[0]) return 'normal';
    if (p < drops[2]) return 'surprised';
    if (p > at('tired', 0.05) && p < at('tired', 0.4)) return 'worried';
    if (p < at('early', 0.08)) return 'laughing';
    if (p < at('early', 0.3)) return 'surprised';
    if (p < at('early', 0.8)) return 'happy';
    return 'excited';
  };

  // ---- Where everything belongs at a point in the story ----
  const flat = new Quaternion();
  const aimAt = new Quaternion();
  const lying = new Euler();
  const spare = new Vector3();
  const goal = new Vector3();
  const fromDark = (u: number, x: number, y: number, z: number, out: Vector3) => {
    // Out of the dark, over the top and down into its place in the light.
    const t = ease(u);
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return out.set(a * DARK.x + b * 4.2 + c * x, a * DARK.y + b * (y + 4.4) + c * y, a * DARK.z + b * 2.6 + c * z);
  };
  let born: number | null = null;
  let progress = 0;
  let before = 0;
  const jolt = new Spring(0, 320, 12);
  let squeezed = -1;

  const place = (book: Book, p: number, clock: number, step: number) => {
    const { kind, index: i, body } = book;
    const order = kind === 'school' ? i : kind === 'ours' ? 4 + i : 8 + i;
    let shown = true;
    let size = 1;
    let whirl = 0;
    let pulls = 0;
    let burnt = 0;
    goal.set(shifts[order], 0, shifts[(order + 5) % shifts.length]);
    const spread = ease(clamp((p - at('school', 0.6)) / (at('gaps', 0.6) - at('school', 0.6)), 0, 1));
    const settle = ease(clamp((p - at('ai', 0.78)) / (at('left', 0.3) - at('ai', 0.78)), 0, 1));
    const bob = Math.sin(clock * 1.3 + order * 1.7) * 0.05;
    if (kind === 'school') {
      goal.y = lerp(THICK * (i + 0.5), APART * (2 * i + 0.5), spread) + (i ? bob * spread : 0);
      const go = 0.17 + (3 - i) * 0.145;
      burnt = through(p, 'ai', go, go + 0.17);
      goal.x += (i % 2 ? 1 : -1) * burnt * 1.1;
      goal.y += burnt * 0.7;
      shown = born !== null && clock - born > 0.25 + i * 0.24 && burnt < 1;
      if (born === null || clock - born <= 0.25 + i * 0.24) { book.y.value = 11; book.y.speed = 0; }
    } else if (kind === 'ours') {
      const comes = through(p, `fact${i}` as 'fact0', 0, 0.42);
      const leaves = through(p, 'when', 0.02 + (3 - i) * 0.05, 0.26 + (3 - i) * 0.05);
      const returns = through(p, 'early', lands[i] - 0.13, lands[i]);
      const show = p < at('when') ? comes : p < at('late') ? 1 - leaves : returns;
      shown = show > 0;
      const y = p < at('when', 0.5) ? lerp(APART * (2 * i + 1.5) + bob, THICK * (i + 0.5), settle) : THICK * (i + 0.5);
      if (p < at('late')) fromDark(show, goal.x, y, goal.z, goal); else goal.set(lerp(9, goal.x, ease(returns)), y, goal.z);
      size = p < at('late') ? clamp(show * 3.2, 0.05, 1) : 1;
      whirl = p < at('late') ? (1 - ease(show)) * 5.4 : (1 - ease(returns)) * -1.2;
      const pair = `pair${i}` as 'pair0';
      pulls = p < at('when') ? through(p, pair, 0, 0.3) * (1 - through(p, pair, 0.8, 1)) : 0;
      // One at a time: the book before this one has to be back first.
      if (ours.some((other) => other !== book && (other.up > 0 || other.z.value > 0.6))) pulls = 0;
    } else {
      const falls = clamp((p - drops[i]) / (at('late', 0.1) - at('late')) + 1, 0, 1);
      const lifts = through(p, 'early', 0.01 + (4 - i) * 0.025, 0.12 + (4 - i) * 0.025);
      // Everything comes back at the end, except the book that was one too many.
      const returns = i < 4 ? through(p, 'early', lands[4 + i] - 0.1, lands[4 + i]) : 0;
      shown = p < at('early', 0.4) ? falls > 0 && lifts < 1 : returns > 0;
      const onSol = TALL * Math.max(0.2, solPlace.tall.value) + THICK * (i + 0.5) - 0.08;
      if (p < at('early', 0.4)) goal.y = onSol + (1 - falls * falls) * 9 + ease(lifts) * 11; else goal.set(lerp(9, goal.x, ease(returns)), THICK * (4 + i + 0.5), goal.z);
      if (p < at('early', 0.4)) goal.x += lifts * (i % 2 ? 2 : -2);
      whirl = p < at('early', 0.4) ? lifts * (i % 2 ? 2 : -2) + (i % 2 ? 0.2 : -0.16) : (1 - ease(returns)) * 1.2;
    }

    // A book that just showed up starts from its place instead of flying in from an old one.
    if (shown && !book.shown && !(kind === 'school' && p < at('school', 0.9))) { book.x.value = goal.x; book.y.value = goal.y; book.z.value = goal.z; }
    book.shown = body.visible = shown;
    if (!shown) return;
    // A book slides straight out of the stack, and only then rises and turns to you. It goes back the same way, so it never cuts through the others.
    const rise = book.z.value > CLEAR ? clamp((pulls - 0.45) / 0.55, 0, 1) : 0;
    book.up += clamp(rise - book.up, -step * 2.8, step * 2.8);
    const facing = ease(book.up);
    if (kind === 'ours' && p < at('when')) goal.z = book.up > 0 ? FRONT.z : lerp(goal.z, FRONT.z, ease(clamp(pulls / 0.5, 0, 1)));
    const tight = kind === 'ours' && p < at('when');
    // A falling book is exactly where the scroll puts it, so it lands at the moment Sol gets squashed.
    if (kind === 'busy' && p < at('early')) { book.y.value = goal.y; book.y.speed = 0; }
    body.position.set(book.x.to(goal.x, step), book.y.to(goal.y, step), book.z.to(goal.z, step));
    if (kind === 'school' && p < at('gaps') && body.position.y < THICK * (i + 0.5) - 0.02) { book.y.value = body.position.y = THICK * (i + 0.5) - 0.02; if (book.y.speed < -2) jolt.speed += 1.5; book.y.speed *= -0.32; }
    if (facing > 0) { body.position.x = lerp(body.position.x, FRONT.x, facing); body.position.y = lerp(body.position.y, FRONT.y + Math.sin(clock * 1.4) * 0.07, facing); }
    const twist = book.spin.to(0, step);
    // In a closed stack there is no room to tip over.
    const tip = book.tip.to(0, step) * lerp(1, 0.12, Math.max(1 - spread, settle));
    lying.set(tip * 0.16, Math.PI / 2 - 0.42 + leanings[order] + whirl + twist * 0.3 + (spread * (1 - settle) * (kind === 'busy' ? 0 : 1)) * Math.sin(clock * 0.7 + order) * 0.05, tip * 0.1 + (1 - settle) * spread * bob * 0.5);
    flat.setFromEuler(lying);
    book.turn.slerp(flat, 1 - Math.exp(-step * (tight ? 14 : 16)));
    body.quaternion.copy(book.turn);
    if (facing > 0) {
      lying.set(Math.PI / 2 - 0.1 + Math.sin(clock * 1.1) * 0.03, 0, -0.18 + Math.sin(clock * 0.8) * 0.05 + twist * 0.4);
      body.quaternion.slerp(aimAt.setFromEuler(lying), facing);
    }
    body.scale.setScalar(size);
    book.skins.forEach((skin) => { skin.knobs.gone.value = burnt; });
    // Seen from the front, the spine label is only a thin line.
    book.tag.visible = facing < 0.8;
    book.spot.center.copy(body.position);
  };

  const crossed = (p: number, mark: number) => before < mark && p >= mark && p - before < 0.06;
  const events = (p: number) => {
    ours.forEach((book, i) => {
      if (crossed(p, at(`fact${i}` as 'fact0', 0.36))) {
        // It pushes the books above and below it.
        school.forEach((other) => { other.y.speed += (other.index > i ? 1 : -1) * 1.5; other.spin.speed += (random() - 0.5) * 5; });
        book.spin.speed += 4;
        sol?.hop();
      }
    });
    if (crossed(p, at('left', 0.2))) { jolt.speed += 2.1; sol?.hop(); }
    drops.forEach((mark) => { if (crossed(p, mark)) { jolt.speed += 3.3; solPlace.tall.speed -= 3 * solPlace.tall.value; squeezed = stage.clock() + 0.75; } });
    lands.forEach((mark) => { if (crossed(p, at('early', mark))) jolt.speed += 1; });
    if (crossed(p, at('early', 0.9))) { sol?.hop(); sol?.wave(); }
  };

  // ---- Every frame ----
  const colors = { a: new Color(), b: new Color() };
  const mix = (out: Color, a: string, b: string, t: number) => out.copy(colors.a.set(a)).lerp(colors.b.set(b), t);
  const look = { held: null as { id: number; x: number; from: number; moved: number } | null, yaw: new Spring(0, 30, 9), to: 0 };
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let back = 13.4;

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    if (born === null) born = clock;
    const p = progress;
    events(p);
    before = p;

    const [a, b, t] = between(light, p);
    mix(soft.color, a[1].soft, b[1].soft, t);
    mix(key.color, a[1].key, b[1].key, t);
    soft.intensity = lerp(a[1].softness, b[1].softness, t);
    key.intensity = lerp(a[1].strength, b[1].strength, t);

    // Sol: beside the books, then where they stood, then on top of everything.
    const joins = through(p, 'when', 0.36, 0.62);
    const climb = p < at('early', 0.1) ? 0 : (p - at('early')) / (at('early', 1) - at('early'));
    let height = 0;
    let bounce = Math.sin(joins * Math.PI) * 2.1;
    for (const land of lands) {
      const hop = clamp((climb - (land - 0.055)) / 0.062, 0, 1);
      height += ease(hop) * THICK;
      bounce += Math.sin(hop * Math.PI) * 0.85;
    }
    // The spotlight keeps both of them in the middle.
    key.target.position.set(lerp(-1.05, 0, ease(joins)), 0, lerp(0.8, 0.1, ease(joins)));
    key.position.set(key.target.position.x - 4, 21, key.target.position.z + 8);
    const weight = p < at('early', 0.06) ? drops.filter((mark) => p >= mark - 0.0008).length : 0;
    const tall = Math.max(0.2, solPlace.tall.to(squashes[weight], step));
    const x = solPlace.x.to(lerp(SIDE.x, 0, ease(joins)), step);
    const y = solPlace.y.to(SIDE.y + height + bounce, step);
    const z = solPlace.z.to(lerp(SIDE.z, 0.1, ease(joins)), step);
    solSpot.center.set(x, y + 0.95 * tall, z);
    if (sol) {
      // Each book squeezes the eyes shut for a moment.
      const mood = clock < squeezed ? 'laughing' : feelAt(p);
      if (clock - poked > 2.2 && mood !== feeling) { feeling = mood; sol.feel(mood); }
      sol.root.position.set(x, y, z);
      const wide = SIZE / Math.sqrt(Math.max(0.26, tall));
      sol.root.scale.set(wide, SIZE * tall, wide);
      const watching = 1 - ease(joins);
      const towardCamera = Math.atan2(camera.position.x - x, camera.position.z - z);
      sol.root.rotation.y = MathUtils.damp(sol.root.rotation.y, towardCamera + watching * 0.5 + pointer.x * 0.22, 6, step);
      if (orb.visible) sol.look(clamp((orb.position.x - x) * 0.25, -1, 1), clamp((y + 1.2 - orb.position.y) * 0.25, -1, 1));
      else sol.look(watching > 0.5 ? 0.7 : pointer.x, watching > 0.5 ? -0.5 + Math.sin(clock * 0.8) * 0.3 : weight ? -0.9 : pointer.y);
      sol.glow(0.36, 0.42);
      // The arms get pushed out under the books.
      sol.arm(0, weight * 0.16);
      sol.arm(1, weight * 0.16);
      sol.update(clock, step);
      // The signs next to Sol's head would stick out of the books.
      if (p >= drops[0] && p < at('early', 0.3)) sol.marks.visible = false;
    }
    for (const book of books) place(book, p, clock, step);
    // While the cold light passes the second time, our books glow back at it.
    const answer = ease(through(p, 'lasting', 0.12, 0.35)) * (1 - ease(through(p, 'lasting', 0.75, 0.95)));
    ours.forEach((book) => { book.skins[0].emissiveIntensity = answer * (0.34 + 0.06 * Math.sin(clock * 2.4 + book.index)); });

    // The AI light
    // It passes twice: first it burns the school books away, then it leaves ours where they are.
    const again = p > at('left', 0.5);
    const sweep = again ? through(p, 'lasting', 0.06, 0.8) : through(p, 'ai', 0.02, 0.86);
    const shine = Math.min(1, sweep * 14) * Math.min(1, (1 - sweep) * 14);
    orb.visible = shine > 0;
    if (orb.visible) {
      path(sweep, orb.position);
      orb.position.y += Math.sin(clock * 2.6) * 0.08;
      orbHalo.material.opacity = 0.75 * shine;
      orbCore.material.opacity = shine;
      orbLight.intensity = 34 * shine;
    }

    // Camera
    const [c, d, s] = between(shots, p);
    const far = back * lerp(c[1], d[1], s);
    const height2 = lerp(c[2], d[2], s);
    eased.x = MathUtils.damp(eased.x, pointer.x, 3, step);
    eased.y = MathUtils.damp(eased.y, pointer.y, 3, step);
    const yaw = look.yaw.to(look.held ? look.to : 0, step) + eased.x * 0.07 + lerp(-0.16, 0.2, p) + Math.sin(clock * 0.2) * 0.015;
    const shake = jolt.to(0, step);
    camera.position.set(Math.sin(yaw) * far, height2 + lerp(c[3], d[3], s) - eased.y * 0.4 + shake * 0.05, Math.cos(yaw) * far);
    camera.lookAt(0, height2 - shake * 0.03, 0);
  };

  // ---- Touch ----
  const pick = (event: PointerEvent): Book | 'sol' | null => {
    const ray = stage.aim(event);
    if (ray.intersectsSphere(solSpot)) return 'sol';
    let best: Book | null = null;
    let closest = Infinity;
    for (const book of books) {
      if (!book.shown) continue;
      // Books are flat, so measure up and down more strictly than sideways.
      ray.closestPointToPoint(book.spot.center, spare).sub(book.spot.center);
      const off = Math.hypot(spare.x / 1.5, spare.y / 0.36, spare.z / 1.5);
      if (off < 1 && off < closest) { closest = off; best = book; }
    }
    return best;
  };
  const move = (event: PointerEvent) => {
    if (look.held?.id === event.pointerId) {
      look.held.moved = Math.max(look.held.moved, Math.abs(event.clientX - look.held.x));
      look.to = clamp(look.held.from - ((event.clientX - look.held.x) / canvas.clientWidth) * 2.4, -0.7, 0.7);
      return;
    }
    if (event.pointerType !== 'mouse') return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    if (event.target === canvas) canvas.style.cursor = pick(event) ? 'pointer' : '';
  };
  const down = (event: PointerEvent) => { if (!event.button) { look.held = { id: event.pointerId, x: event.clientX, from: look.yaw.value, moved: 0 }; look.to = look.yaw.value; } };
  const up = (event: PointerEvent) => {
    if (look.held?.id !== event.pointerId) return;
    const tapped = look.held.moved < 8 && event.type === 'pointerup';
    look.held = null;
    if (!tapped || event.target !== canvas) return;
    const found = pick(event);
    if (found === 'sol') { sol?.hop(); sol?.feel('laughing'); feeling = ''; poked = stage.clock(); solPlace.tall.speed -= 2.4; }
    else if (found) {
      // The book jumps and the ones on top of it feel it.
      found.y.speed += 5.5;
      found.spin.speed += random() > 0.5 ? 11 : -11;
      found.tip.speed += 7;
      books.forEach((book) => { if (book.shown && book !== found && book.body.position.y > found.body.position.y) { book.y.speed += 4; book.tip.speed += (random() - 0.5) * 8; } });
    }
  };
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  camera.position.set(0, 3.2, 13);
  camera.lookAt(0, 1.8, 0);
  books.forEach((book) => { book.body.visible = true; });
  await renderer.compileAsync(scene, camera).catch(() => { /* It compiles while drawing instead. */ });
  stage.start({
    draw,
    resize: (width, height) => {
      // The words sit on the left of a wide screen and at the bottom of a tall one. The books go where they are not.
      const tall = width < 768;
      const short = height < 720;
      const top = short ? 137 : 190;
      const room = Math.max(120, height - (short ? 344 : 360) - top);
      camera.fov = 36;
      back = tall ? clamp(Math.max((10.4 * height) / room, 13.4 / camera.aspect), 21, 46) : clamp(13.4 * (1.5 / camera.aspect), 13.4, 20);
      camera.setViewOffset(width, height, tall ? 0 : -width * clamp(0.235 + (1280 - width) * 0.0002, 0.235, 0.3), tall ? height / 2 - top - room * 0.4 : -height * 0.075, width, height);
    },
  });

  return {
    play: (next) => { progress = next; },
    dispose: () => {
      gone = true;
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      sol?.dispose();
      textures.forEach((texture) => texture.dispose());
      stage.dispose();
    },
  };
}
