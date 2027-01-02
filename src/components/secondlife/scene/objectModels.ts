import {
  AmbientLight, Box3, BoxGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Group, LatheGeometry, MathUtils, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, type BufferGeometry, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// A small model for every everyday object of Second Life (src/secondlife/shared/objects.ts), under the same id. Each has a
// finished model in a file (public/second life/objects). Each also has a model put together here from a few plain shapes in flat
// colors, which needs no file: it is shown when the file cannot be fetched.

type Spot = [number, number, number];
type Shape = 'box' | 'ball' | 'rod' | 'ring' | 'cup' | 'pipe' | 'dome';
/** One piece: its shape, its color, its measures, where its middle is, and how it is turned, in degrees around x, y and z. */
type Piece = [shape: Shape, color: string, size: number[], at?: Spot, turn?: Spot];

const lathe = (outline: [number, number][]) => new LatheGeometry(outline.map(([x, y]) => new Vector2(Math.max(0, x), y)), 28);
const shapes: Record<Shape, (size: number[]) => BufferGeometry> = {
  /** Wide, high, deep. */
  box: ([wide, high, deep]) => new BoxGeometry(wide, high, deep),
  /** A ball, or an egg with three measures. */
  ball: ([x, y = x, z = x]) => new SphereGeometry(1, 22, 14).scale(x, y, z),
  /** Stands upright: how thick at the bottom, how long, how thick at the top. */
  rod: ([thick, long, top = thick]) => new CylinderGeometry(top, thick, long, 22),
  /** Stands upright and faces forward: how wide, how thick, and how much of the circle in degrees. */
  ring: ([wide, thick, arc = 360]) => new TorusGeometry(wide, thick, 10, 40, MathUtils.degToRad(arc)),
  /** Open at the top: how wide at the top, how tall, how wide at the bottom, how thick the wall. */
  cup: ([wide, tall, bottom = wide, wall = 0.03]) => lathe([[0, 0], [bottom, 0], [wide, tall], [wide - wall, tall], [bottom - wall, wall], [0, wall]]).translate(0, -tall / 2, 0),
  /** Open at both ends: how wide at the bottom, how long, how thick the wall, how wide at the top. */
  pipe: ([wide, long, wall = 0.02, top = wide]) => lathe([[wide - wall, 0], [wide, 0], [top, long], [top - wall, long], [wide - wall, 0]]).translate(0, -long / 2, 0),
  /** Half a ball, flat side down. */
  dome: ([wide, tall = wide]) => new SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(wide, tall, wide),
};

const red = '#e8594f', orange = '#f07b2a', yellow = '#f6c84c', green = '#5fae6b', teal = '#3fa7a0', blue = '#4f86d9', navy = '#2c3e7a', purple = '#8a64c9', pink = '#f08fb0';
const white = '#f7f3ea', cream = '#f3e3c3', grey = '#a9adb8', dark = '#4a4f5e', black = '#2b2d36', wood = '#b9834f', pale = '#dfb684', brown = '#7d4c31', silver = '#c9ced8', gold = '#e2b64a', glass = '#bfe3ea', clay = '#c9683f', card = '#b98b5e';

/** The same pieces at several places. */
const each = <Item>(items: readonly Item[], make: (item: Item, index: number) => Piece | Piece[]) => items.flatMap((item, i) => { const made = make(item, i); return (typeof made[0] === 'string' ? [made] : made) as Piece[]; });
/** Places in a circle, as [x, z, degrees]. */
const around = (count: number, far: number) => Array.from({ length: count }, (_, i) => { const turn = (i / count) * Math.PI * 2; return [Math.sin(turn) * far, Math.cos(turn) * far, MathUtils.radToDeg(turn)] as const; });
const grid = (xs: number[], zs: number[]) => xs.flatMap((x) => zs.map((z) => [x, z] as const));

const MODELS: Record<string, Piece[]> = {
  sock: [['rod', red, [0.16, 0.58], [-0.08, 0.06, 0]], ['ball', red, [0.3, 0.17, 0.165], [0.13, -0.3, 0]], ['rod', white, [0.175, 0.14], [-0.08, 0.38, 0]], ['ball', white, [0.13, 0.135, 0.15], [0.36, -0.3, 0]], ['ball', white, [0.13, 0.13, 0.15], [-0.12, -0.27, 0]]],
  paperclip: [
    ['rod', silver, [0.026, 0.6], [-0.15, 0, 0]], ['ring', silver, [0.15, 0.026, 180], [0, 0.3, 0]], ['rod', silver, [0.026, 0.5], [0.15, 0.05, 0]], ['ring', silver, [0.11, 0.026, 180], [0.04, -0.2, 0], [0, 0, 180]],
    ['rod', silver, [0.026, 0.38], [-0.07, -0.01, 0]], ['ring', silver, [0.07, 0.026, 180], [0, 0.18, 0]], ['rod', silver, [0.026, 0.24], [0.07, 0.06, 0]],
  ],
  mug: [['cup', blue, [0.28, 0.52, 0.26, 0.035]], ['ring', blue, [0.15, 0.045, 180], [0.27, 0, 0], [0, 0, -90]], ['rod', '#6b4a3a', [0.24, 0.02], [0, 0.17, 0]]],
  spoon: [['rod', silver, [0.024, 0.62, 0.032], [0, -0.16, 0]], ['ball', silver, [0.15, 0.2, 0.045], [0, 0.32, 0]]],
  'rubber-band': [['ring', '#d98a4f', [0.36, 0.028]], ['ring', '#c9793f', [0.3, 0.026], [0.05, -0.03, 0.05], [8, 14, 30]]],
  shoebox: [['box', pale, [0.82, 0.34, 0.5], [0, -0.04, 0]], ['box', navy, [0.88, 0.11, 0.56], [0, 0.17, 0]], ['box', white, [0.3, 0.13, 0.012], [0.18, -0.06, 0.252]]],
  bottle: [['rod', glass, [0.2, 0.56], [0, -0.1, 0]], ['rod', glass, [0.2, 0.18, 0.08], [0, 0.27, 0]], ['rod', glass, [0.08, 0.1], [0, 0.41, 0]], ['rod', blue, [0.095, 0.08], [0, 0.49, 0]], ['rod', blue, [0.204, 0.2], [0, -0.08, 0]]],
  umbrella: [['rod', red, [0.56, 0.26, 0.02], [0, 0.26, 0]], ['rod', dark, [0.018, 0.92], [0, -0.08, 0]], ['rod', dark, [0.014, 0.12], [0, 0.44, 0]], ['ring', wood, [0.07, 0.024, 180], [0.07, -0.54, 0], [0, 0, 180]], ...each(around(8, 0.5), ([x, z]) => ['ball', '#c9463d', [0.035], [x, 0.14, z]])],
  pencil: [['rod', yellow, [0.06, 0.78]], ['rod', pale, [0.06, 0.14, 0.014], [0, 0.46, 0]], ['rod', black, [0.02, 0.05, 0.004], [0, 0.545, 0]], ['rod', silver, [0.064, 0.08], [0, -0.43, 0]], ['rod', pink, [0.058, 0.09], [0, -0.51, 0]]],
  clothespin: [['box', pale, [0.085, 0.72, 0.13], [-0.066, 0, 0], [0, 0, 5]], ['box', pale, [0.085, 0.72, 0.13], [0.066, 0, 0], [0, 0, -5]], ['rod', silver, [0.075, 0.17], [0, 0.04, 0], [90, 0, 0]], ['ring', silver, [0.1, 0.014], [0, 0.04, 0], [0, 90, 0]]],
  toothbrush: [['box', teal, [0.085, 0.86, 0.05], [0, -0.12, 0]], ['box', teal, [0.1, 0.24, 0.05], [0, 0.42, 0]], ['box', white, [0.09, 0.2, 0.09], [0, 0.42, 0.065]], ['box', '#7fd0ca', [0.09, 0.06, 0.092], [0, 0.42, 0.065]]],
  hanger: [['ring', silver, [0.09, 0.018, 250], [0, 0.4, 0], [0, 0, -60]], ['rod', silver, [0.018, 0.14], [0, 0.25, 0]], ['rod', wood, [0.03, 0.57], [-0.25, 0.06, 0], [0, 0, -63.4]], ['rod', wood, [0.03, 0.57], [0.25, 0.06, 0], [0, 0, 63.4]], ['rod', wood, [0.025, 1.02], [0, -0.065, 0], [0, 0, 90]]],
  'egg-carton': [['box', '#b8b1a2', [0.92, 0.14, 0.5], [0, -0.08, 0]], ...each(grid([-0.3, 0, 0.3], [-0.12, 0.12]), ([x, z], i) => [['dome', '#a8a192', [0.13, 0.08], [x, -0.01, z]], ...(i % 4 === 1 ? [] : [['ball', cream, [0.1, 0.13, 0.1], [x, 0.1, z]] as Piece])])],
  newspaper: [['box', '#e8e4da', [0.7, 0.05, 0.9]], ['box', '#dcd7cb', [0.7, 0.05, 0.88], [0, 0.05, 0]], ['box', dark, [0.52, 0.006, 0.09], [0, 0.078, -0.32]], ['box', grey, [0.24, 0.006, 0.24], [-0.16, 0.078, 0.2]], ...each([-0.18, -0.1, -0.02], (z) => ['box', grey, [0.56, 0.006, 0.03], [0, 0.078, z]]), ...each([0.1, 0.18, 0.26], (z) => ['box', grey, [0.24, 0.006, 0.03], [0.17, 0.078, z]])],
  'tin-can': [['rod', silver, [0.26, 0.6]], ['rod', red, [0.265, 0.4]], ['rod', '#dfe3ea', [0.275, 0.03], [0, 0.3, 0]], ['rod', '#dfe3ea', [0.275, 0.03], [0, -0.3, 0]], ['rod', white, [0.267, 0.12]]],
  shoelace: [['ring', white, [0.2, 0.026, 180], [-0.2, 0, 0]], ['ring', white, [0.2, 0.026, 180], [0.2, 0, 0], [0, 0, 180]], ['rod', white, [0.026, 0.3], [-0.4, -0.15, 0]], ['rod', white, [0.026, 0.3], [0.4, 0.15, 0]], ['rod', dark, [0.031, 0.1], [-0.4, -0.34, 0]], ['rod', dark, [0.031, 0.1], [0.4, 0.34, 0]]],
  key: [['ring', gold, [0.16, 0.05], [0, 0.32, 0]], ['box', gold, [0.08, 0.56, 0.04], [0, -0.1, 0]], ['box', gold, [0.1, 0.07, 0.04], [0.08, -0.2, 0]], ['box', gold, [0.07, 0.06, 0.04], [0.07, -0.33, 0]]],
  button: [['rod', blue, [0.36, 0.08]], ['ring', '#3d6fc0', [0.33, 0.04], [0, 0.04, 0], [90, 0, 0]], ...each(grid([-0.1, 0.1], [-0.1, 0.1]), ([x, z]) => ['rod', navy, [0.045, 0.09], [x, 0.004, z]])],
  fork: [['rod', silver, [0.022, 0.56, 0.03], [0, -0.22, 0]], ['box', silver, [0.18, 0.1, 0.03], [0, 0.1, 0]], ...each([-0.075, -0.025, 0.025, 0.075], (x) => ['box', silver, [0.03, 0.3, 0.025], [x, 0.29, 0]])],
  tube: [['pipe', card, [0.18, 0.86, 0.022]], ['ring', '#a37a50', [0.18, 0.006], [0, 0.2, 0], [90, 0, 20]], ['ring', '#a37a50', [0.18, 0.006], [0, -0.2, 0], [90, 0, 20]]],
  bucket: [['cup', '#7fa6c9', [0.36, 0.56, 0.27, 0.03]], ['ring', silver, [0.365, 0.022], [0, 0.28, 0], [90, 0, 0]], ['ring', dark, [0.37, 0.016, 180], [0, 0.27, 0]], ['rod', wood, [0.03, 0.16], [0, 0.64, 0], [0, 0, 90]]],
  brick: [['box', clay, [0.8, 0.26, 0.38]], ...each([-0.24, 0, 0.24], (x) => ['rod', '#8f4529', [0.06, 0.262], [x, 0.001, 0]])],
  'tennis-ball': [['ball', '#cfe04a', [0.36]], ['ring', white, [0.255, 0.016], [0.255, 0, 0], [0, 90, 0]], ['ring', white, [0.255, 0.016], [-0.255, 0, 0], [0, 90, 0]]],
  chopsticks: [['rod', pale, [0.012, 1, 0.026], [-0.05, 0, 0], [0, 0, 4]], ['rod', pale, [0.012, 1, 0.026], [0.06, 0, 0.03], [0, 0, -5]], ['rod', red, [0.027, 0.16, 0.029], [-0.08, 0.42, 0], [0, 0, 4]], ['rod', red, [0.027, 0.16, 0.029], [0.097, 0.42, 0.03], [0, 0, -5]]],
  jar: [['rod', glass, [0.28, 0.58], [0, -0.06, 0]], ['rod', glass, [0.23, 0.06], [0, 0.26, 0]], ['rod', gold, [0.25, 0.09], [0, 0.33, 0]], ['rod', white, [0.284, 0.2], [0, -0.08, 0]]],
  'ice-tray': [['box', '#8fc1e6', [0.96, 0.14, 0.42], [0, -0.04, 0]], ...each(grid([-0.36, -0.12, 0.12, 0.36], [-0.1, 0.1]), ([x, z]) => ['box', '#eef8fc', [0.17, 0.1, 0.14], [x, 0.03, z]])],
  pillow: [['ball', white, [0.5, 0.17, 0.34]], ...each(grid([-0.4, 0.4], [-0.25, 0.25]), ([x, z]) => ['ball', white, [0.11, 0.07, 0.11], [x, 0, z]]), ['box', '#9DBFF2', [0.06, 0.345, 0.69], [0.2, 0, 0], [90, 0, 0]], ['box', '#9DBFF2', [0.06, 0.345, 0.69], [-0.2, 0, 0], [90, 0, 0]]],
  belt: [['pipe', brown, [0.3, 0.14, 0.03]], ['pipe', '#6a3f27', [0.23, 0.14, 0.03]], ['pipe', brown, [0.16, 0.14, 0.03]], ['box', gold, [0.05, 0.2, 0.2], [0.33, 0, 0]], ['box', brown, [0.03, 0.12, 0.3], [0.3, 0, 0.2]]],
  candle: [['rod', cream, [0.16, 0.6]], ['rod', black, [0.012, 0.08], [0, 0.34, 0]], ['ball', orange, [0.06, 0.11, 0.06], [0, 0.46, 0]], ['ball', yellow, [0.032, 0.06, 0.04], [0, 0.44, 0.025]], ['rod', gold, [0.27, 0.04], [0, -0.32, 0]], ['ball', cream, [0.05, 0.1, 0.04], [0.14, 0.18, 0.06]]],
  comb: [['box', teal, [0.92, 0.14, 0.05], [0, 0.18, 0]], ...each(Array.from({ length: 13 }, (_, i) => -0.42 + i * 0.07), (x) => ['box', teal, [0.034, 0.34, 0.04], [x, -0.05, 0]])],
  straw: [['rod', white, [0.03, 0.72], [0, -0.14, 0]], ['rod', white, [0.03, 0.26], [0.088, 0.3, 0], [0, 0, -45]], ...each([-0.4, -0.25, -0.1, 0.05], (y) => ['rod', red, [0.032, 0.06], [0, y, 0]]), ['rod', red, [0.032, 0.06], [0.1, 0.312, 0], [0, 0, -45]]],
  pan: [['cup', dark, [0.4, 0.1, 0.34, 0.03]], ['box', black, [0.5, 0.05, 0.09], [0.62, 0.03, 0]], ['rod', '#5b6070', [0.33, 0.01], [0, -0.02, 0]]],
  ladder: [['box', wood, [0.06, 1, 0.06], [-0.2, 0, 0]], ['box', wood, [0.06, 1, 0.06], [0.2, 0, 0]], ...each([-0.36, -0.18, 0, 0.18, 0.36], (y) => ['rod', pale, [0.026, 0.4], [0, y, 0], [0, 0, 90]])],
  book: [['box', '#8a3f3f', [0.56, 0.74, 0.02], [0, 0, 0.065]], ['box', '#8a3f3f', [0.56, 0.74, 0.02], [0, 0, -0.065]], ['box', '#8a3f3f', [0.03, 0.74, 0.15], [-0.275, 0, 0]], ['box', cream, [0.5, 0.68, 0.11], [0.015, 0, 0]], ['box', gold, [0.3, 0.1, 0.008], [0, 0.18, 0.078]], ['box', gold, [0.2, 0.03, 0.008], [0, 0.04, 0.078]]],
  balloon: [['ball', red, [0.32, 0.38, 0.32], [0, 0.18, 0]], ['rod', red, [0.05, 0.06, 0.02], [0, -0.22, 0]], ['rod', white, [0.007, 0.42], [0, -0.46, 0]], ['ball', '#f39a92', [0.07, 0.1, 0.02], [-0.12, 0.32, 0.26], [0, -20, 20]]],
  scarf: [['pipe', red, [0.27, 0.2, 0.07]], ['box', red, [0.16, 0.52, 0.05], [-0.1, -0.32, 0.23], [0, 0, 8]], ['box', red, [0.16, 0.42, 0.05], [0.1, -0.27, 0.25], [0, 0, -8]], ['box', white, [0.165, 0.05, 0.055], [-0.125, -0.5, 0.23], [0, 0, 8]], ['box', white, [0.165, 0.05, 0.055], [0.12, -0.41, 0.25], [0, 0, -8]], ['ring', white, [0.236, 0.012], [0, 0.04, 0], [90, 0, 0]]],
  'bottle-cap': [['rod', red, [0.3, 0.12]], ['rod', '#f06a60', [0.27, 0.02], [0, 0.064, 0]], ...each(around(18, 0.3), ([x, z, turn]) => ['box', '#c9463d', [0.05, 0.11, 0.03], [x, -0.005, z], [0, turn, 0]])],
  ruler: [['box', yellow, [1, 0.17, 0.025]], ...each(Array.from({ length: 11 }, (_, i) => i), (i) => ['box', dark, [0.008, i % 5 ? 0.045 : 0.08, 0.006], [-0.45 + i * 0.09, 0.085 - (i % 5 ? 0.0225 : 0.04), 0.013]])],
  sponge: [['box', yellow, [0.6, 0.22, 0.38], [0, -0.04, 0]], ['box', green, [0.6, 0.08, 0.38], [0, 0.11, 0]], ...each([[-0.18, -0.08], [0.05, -0.02], [0.2, -0.1], [-0.04, -0.11], [0.12, 0.03]] as const, ([x, y]) => ['ball', '#d9a92e', [0.03, 0.03, 0.012], [x, y, 0.19]])],
  disc: [['rod', silver, [0.42, 0.012]], ['rod', '#CEB9F3', [0.37, 0.014]], ['rod', '#9DBFF2', [0.31, 0.016]], ['rod', '#F8DB8A', [0.25, 0.018]], ['rod', '#FFBC87', [0.19, 0.02]], ['rod', white, [0.12, 0.022]], ['rod', dark, [0.045, 0.024]]],
  towel: [['box', teal, [0.7, 0.1, 0.45], [0, -0.1, 0]], ['box', '#58bdb6', [0.7, 0.1, 0.45]], ['box', teal, [0.7, 0.1, 0.45], [0, 0.1, 0]], ...each([-0.1, 0, 0.1], (y) => ['rod', y ? teal : '#58bdb6', [0.05, 0.7], [0, y, 0.225], [0, 0, 90]]), ['box', white, [0.06, 0.302, 0.46], [0.2, 0, 0.001]]],
  'flower-pot': [['cup', clay, [0.32, 0.42, 0.22, 0.03]], ['pipe', clay, [0.35, 0.1, 0.04], [0, 0.2, 0]], ['rod', '#5a3a2a', [0.29, 0.02], [0, 0.17, 0]], ['rod', green, [0.016, 0.22], [0, 0.29, 0]], ['ball', green, [0.1, 0.03, 0.05], [0.08, 0.41, 0], [0, 0, 28]], ['ball', green, [0.1, 0.03, 0.05], [-0.08, 0.38, 0], [0, 0, -28]]],
  tire: [['ring', '#2f3038', [0.32, 0.135]], ['ring', '#454652', [0.19, 0.02]], ...each(around(14, 0.445), ([x, z, turn]) => ['box', '#3b3c46', [0.05, 0.03, 0.2], [x, z, 0], [0, 0, -turn]])],
  chair: [['box', wood, [0.5, 0.06, 0.5]], ...each(grid([-0.21, 0.21], [-0.21, 0.21]), ([x, z]) => ['box', wood, [0.06, 0.46, 0.06], [x, -0.26, z]]), ['box', wood, [0.06, 0.56, 0.06], [-0.21, 0.31, -0.21]], ['box', wood, [0.06, 0.56, 0.06], [0.21, 0.31, -0.21]], ['box', pale, [0.42, 0.1, 0.04], [0, 0.48, -0.21]], ['box', pale, [0.42, 0.1, 0.04], [0, 0.29, -0.21]]],
  cap: [['dome', blue, [0.34, 0.3]], ['ball', navy, [0.27, 0.025, 0.3], [0, 0.015, 0.3]], ['ball', navy, [0.045], [0, 0.3, 0]], ['rod', navy, [0.342, 0.03], [0, 0.012, 0]]],
  mitten: [['ball', red, [0.24, 0.32, 0.13], [0, 0.1, 0]], ['ball', red, [0.09, 0.16, 0.09], [-0.25, 0.02, 0], [0, 0, 32]], ['rod', white, [0.2, 0.18], [0, -0.28, 0]], ['ring', white, [0.2, 0.025], [0, -0.19, 0], [90, 0, 0]]],
  'rolling-pin': [['rod', pale, [0.13, 0.62], [0, 0, 0], [0, 0, 90]], ['rod', wood, [0.05, 0.2], [-0.41, 0, 0], [0, 0, 90]], ['rod', wood, [0.05, 0.2], [0.41, 0, 0], [0, 0, 90]], ['ball', wood, [0.06], [-0.52, 0, 0]], ['ball', wood, [0.06], [0.52, 0, 0]]],
  funnel: [['pipe', orange, [0.06, 0.4, 0.022, 0.4], [0, 0.14, 0]], ['pipe', orange, [0.04, 0.36, 0.016, 0.06], [0, -0.24, 0]], ['ring', '#d46a20', [0.4, 0.02], [0, 0.34, 0], [90, 0, 0]], ['box', orange, [0.12, 0.02, 0.1], [0.45, 0.34, 0]]],
  'cutting-board': [['box', pale, [0.62, 0.05, 0.9]], ['box', pale, [0.17, 0.05, 0.2], [0, 0, -0.54]], ['rod', '#8a6238', [0.038, 0.054], [0, 0, -0.57]], ...each([-0.18, 0, 0.18], (x) => ['box', '#cfa670', [0.012, 0.052, 0.86], [x, 0, 0]])],
  envelope: [['box', white, [0.9, 0.58, 0.03]], ['box', '#d9cfba', [0.535, 0.012, 0.006], [-0.225, 0.145, 0.017], [0, 0, -32.8]], ['box', '#d9cfba', [0.535, 0.012, 0.006], [0.225, 0.145, 0.017], [0, 0, 32.8]], ['rod', red, [0.06, 0.012], [0, 0, 0.02], [90, 0, 0]]],
  tape: [['pipe', '#e9dfc4', [0.32, 0.17, 0.13]], ['pipe', card, [0.19, 0.175, 0.02]], ['box', '#e9dfc4', [0.24, 0.17, 0.006], [0.42, 0, 0.14], [0, 35, 0]]],
  marble: [['ball', '#5a9be0', [0.3]], ['ring', white, [0.2, 0.026, 250], [0, 0, 0.215], [0, 0, 20]], ['ring', orange, [0.11, 0.026, 250], [0, 0, 0.272], [0, 0, 200]], ['ball', white, [0.05, 0.05, 0.02], [-0.12, 0.15, 0.25], [-28, -22, 0]]],
  dice: [
    ['box', white, [0.5, 0.5, 0.5]],
    ...each([[-0.13, -0.13], [0.13, 0.13], [-0.13, 0.13], [0.13, -0.13], [0, 0]] as const, ([x, y]) => ['ball', black, [0.046, 0.046, 0.016], [x, y, 0.25]]),
    ...each([-0.13, 0, 0.13], (x) => ['ball', black, [0.046, 0.016, 0.046], [x, 0.25, x]]),
    ...each([-0.11, 0.11], (y) => ['ball', black, [0.016, 0.046, 0.046], [0.25, y, y]]),
  ],
  basket: [['cup', white, [0.4, 0.56, 0.3, 0.03]], ['pipe', blue, [0.42, 0.07, 0.05], [0, 0.25, 0]], ...each(around(12, 0.352), ([x, z, turn]) => ['box', '#9fb4d9', [0.07, 0.3, 0.02], [x, -0.02, z], [0, turn, 0]]), ['ball', red, [0.2, 0.12, 0.2], [-0.08, 0.26, 0]], ['ball', yellow, [0.16, 0.1, 0.16], [0.14, 0.27, 0.06]]],
  clipboard: [['box', '#9c6b43', [0.6, 0.86, 0.03]], ['box', white, [0.5, 0.68, 0.012], [0, -0.05, 0.02]], ['box', silver, [0.26, 0.1, 0.05], [0, 0.39, 0.03]], ...each([0.16, 0.06, -0.04, -0.14, -0.24], (y, i) => ['box', grey, [i === 4 ? 0.22 : 0.38, 0.016, 0.004], [i === 4 ? -0.08 : 0, y, 0.028]])],
  spatula: [['rod', black, [0.036, 0.5], [0, -0.3, 0]], ['box', silver, [0.04, 0.22, 0.02], [0, 0.04, 0]], ['box', silver, [0.27, 0.32, 0.016], [0, 0.3, 0]], ...each([-0.07, 0, 0.07], (x) => ['box', dark, [0.028, 0.2, 0.02], [x, 0.31, 0]])],
  'watering-can': [['rod', green, [0.3, 0.46]], ['rod', green, [0.05, 0.56, 0.036], [0.42, 0.08, 0], [0, 0, -50]], ['rod', green, [0.05, 0.07, 0.1], [0.655, 0.275, 0], [0, 0, -50]], ['ring', green, [0.2, 0.03, 180], [-0.3, 0.04, 0], [0, 0, 90]], ['ring', green, [0.2, 0.026, 180], [0, 0.225, 0]], ['rod', '#4f9a5b', [0.305, 0.05], [0, 0.2, 0]]],
  skateboard: [['box', red, [0.9, 0.04, 0.28]], ['rod', red, [0.14, 0.04], [-0.45, 0, 0]], ['rod', red, [0.14, 0.04], [0.45, 0, 0]], ['box', black, [0.7, 0.006, 0.282], [0, 0.021, 0]], ...each([-0.32, 0.32], (x) => [['box', silver, [0.06, 0.06, 0.26], [x, -0.05, 0]], ['rod', cream, [0.065, 0.05], [x, -0.08, 0.15], [90, 0, 0]], ['rod', cream, [0.065, 0.05], [x, -0.08, -0.15], [90, 0, 0]]])],
  'hula-hoop': [['ring', pink, [0.45, 0.03]], ...each([0, 60, 120, 180, 240, 300], (turn) => ['ring', white, [0.45, 0.032, 24], [0, 0, 0], [0, 0, turn]])],
  blanket: [['box', purple, [0.8, 0.12, 0.55], [0, -0.06, 0]], ['box', '#a283d9', [0.8, 0.12, 0.55], [0, 0.06, 0]], ['rod', purple, [0.12, 0.8], [0, 0, 0.275], [0, 0, 90]], ...each([-0.25, 0.25], (x) => ['box', cream, [0.06, 0.242, 0.67], [x, 0, 0.06]])],
};

/** How a model leans, in degrees, so that a flat or a long one shows well. */
const LEAN: Record<string, Spot> = {
  spoon: [0, 0, -38], fork: [0, 0, -38], pencil: [0, 0, -42], toothbrush: [0, 0, -38], chopsticks: [0, 0, -42], spatula: [0, 0, -38], key: [0, 0, 32], straw: [0, 0, -12], ruler: [0, 0, 24], 'rolling-pin': [0, 0, 24],
  'rubber-band': [-35, 0, 0], button: [62, 0, 0], newspaper: [52, 0, 0], disc: [68, 0, 0], pan: [34, 0, 0], 'cutting-board': [56, 0, 0], tape: [72, 0, 0], belt: [64, 0, 0], tube: [18, 0, 52], 'bottle-cap': [24, 0, 0],
  'ice-tray': [30, 0, 0], 'egg-carton': [26, 0, 0], skateboard: [18, 0, 0], 'hula-hoop': [-24, 0, 0], comb: [0, 0, 18], scarf: [14, 0, 0], brick: [14, 0, 0], shoebox: [12, 0, 0], blanket: [16, 0, 0], towel: [16, 0, 0], sponge: [14, 0, 0],
};

const HERE: Spot = [0, 0, 0];
const rad = (spot: Spot = HERE) => spot.map(MathUtils.degToRad) as Spot;
export const hasModel = (id: string) => id in MODELS;

/**
 * The finished models in files, one for every object, and how each leans, in degrees, to show well. Most are Tripo models. The ones
 * whose exact shape matters (a die, a paperclip, a clothespin, a skateboard) were built by hand. All are made small for the web:
 * about 6,000 triangles and small pictures, around 100 KB each.
 */
const FILES: Record<string, Spot> = {
  sock: [0, 0, 0], paperclip: [0, 0, -24], mug: [8, 0, 0], spoon: [0, 0, -32], 'rubber-band': [-24, 0, 0], shoebox: [10, 0, 0], bottle: [0, 0, -10], umbrella: [0, 0, -14], pencil: [0, 0, -30], clothespin: [0, 0, -18],
  toothbrush: [0, 0, -30], hanger: [0, 0, 0], 'egg-carton': [16, 0, 0], newspaper: [0, 0, -8], 'tin-can': [8, 0, 0], shoelace: [0, 0, 0], key: [0, 0, 28], button: [0, 0, 0], fork: [0, 0, -32], tube: [18, 0, 48],
  bucket: [8, 0, 0], brick: [6, 0, 0], 'tennis-ball': [0, 0, 0], chopsticks: [0, 0, -32], jar: [6, 0, 0], 'ice-tray': [28, 0, 0], pillow: [0, 0, 0], belt: [10, 0, 0], candle: [0, 0, 0], comb: [0, 0, 12],
  straw: [0, 0, -8], pan: [22, 0, 0], ladder: [0, 0, -12], book: [0, 0, -8], balloon: [0, 0, 0], scarf: [0, 0, 0], 'bottle-cap': [32, 0, 0], ruler: [0, 0, -32], sponge: [14, 0, 0], disc: [0, 0, 0],
  towel: [0, 0, 0], 'flower-pot': [6, 0, 0], tire: [0, 0, 0], chair: [4, 0, 0], cap: [6, 0, 0], mitten: [0, 0, 0], 'rolling-pin': [0, 0, 24], funnel: [0, 0, 0], 'cutting-board': [0, 0, -14], envelope: [0, 0, -8],
  tape: [0, 0, 0], marble: [0, 0, 0], dice: [8, 0, 0], basket: [8, 0, 0], clipboard: [0, 0, -8], spatula: [0, 0, -32], 'watering-can': [0, 0, 0], skateboard: [10, 0, 14], 'hula-hoop': [-16, 0, 0], blanket: [10, 0, 0],
};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const fetched = new Map<string, Promise<Object3D | null>>();
/** The finished model of an object, fetched once. Null when it cannot be had. */
function file(id: string) {
  let model = fetched.get(id);
  if (!model) fetched.set(id, model = loader.loadAsync(`/second%20life/objects/${id}.glb`).then(({ scene }) => scene, () => null));
  return model;
}
/** Fetches the finished models of these objects ahead of time, so that each is there when its round begins. */
export function fetchObjects(ids: readonly string[]) {
  for (const id of ids) if (id in FILES) void file(id);
}

/** Puts a model's middle at the middle, makes it about 2 units across and leans it. */
function placed(inner: Object3D, lean?: Spot) {
  const box = new Box3().setFromObject(inner);
  inner.position.sub(box.getCenter(new Vector3()));
  const fit = new Group();
  fit.add(inner);
  fit.scale.setScalar(2 / (box.getSize(new Vector3()).length() || 1));
  const model = new Group();
  model.rotation.set(...rad(lean));
  model.add(fit);
  return model;
}

/** One object out of plain shapes. */
function shaped(id: string) {
  const looks = new Map<string, MeshStandardMaterial>();
  const inner = new Group();
  for (const [shape, color, size, at = HERE, turn] of MODELS[id] ?? []) {
    let look = looks.get(color);
    if (!look) looks.set(color, look = new MeshStandardMaterial({ color, roughness: 1, metalness: 0, side: DoubleSide }));
    const mesh = new Mesh(shapes[shape](size), look);
    mesh.position.set(...at);
    mesh.rotation.set(...rad(turn));
    inner.add(mesh);
  }
  const dispose = () => { inner.traverse((item) => { if (item instanceof Mesh) item.geometry.dispose(); }); looks.forEach((look) => look.dispose()); };
  return { model: placed(inner, LEAN[id]), dispose };
}

/**
 * Builds one object, about 2 units across, with its middle at the middle. `spin` is empty until `ready`: an object with a file
 * has to fetch it first. A fetched model is kept for the next time, so only the plain shapes are thrown away with `dispose`.
 */
function build(id: string) {
  const spin = new Group();
  let gone = false;
  let undo = () => {};
  const plain = () => { const made = shaped(id); spin.add(made.model); undo = made.dispose; };
  let ready = Promise.resolve();
  if (id in FILES) {
    ready = file(id).then((model) => {
      if (gone) return;
      if (model) spin.add(placed(model.clone(), FILES[id]));
      else plain();
    });
  } else plain();
  return { spin, ready, dispose: () => { gone = true; undo(); } };
}

function setUp(renderer: WebGLRenderer) {
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 1.25, 4.3);
  camera.lookAt(0, 0, 0);
  const key = new DirectionalLight('#fff4e2', 2.3);
  key.position.set(2.5, 4, 3.5);
  const fill = new DirectionalLight('#b9a4ff', 0.9);
  fill.position.set(-3, 1, -2);
  scene.add(new AmbientLight('#efe6ff', 1.25), key, fill);
  return { scene, camera };
}

export interface ObjectView {
  show: (id: string) => void;
  /** Stops drawing while the object is out of sight, and starts again. */
  rest: (on: boolean) => void;
  dispose: () => void;
}
/**
 * Shows one object in a small canvas of its own. It turns slowly by itself, and stands still for people who turned motion off.
 * Fails when the browser cannot draw 3D. The game then shows the object's name alone.
 */
export function createObjectView(canvas: HTMLCanvasElement, still: boolean): ObjectView {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const { scene, camera } = setUp(renderer);
  let current: ReturnType<typeof build> | null = null;
  let frame = 0;
  let last = 0;
  let shownAt = 0;
  let onScreen = true;
  let resting = false;
  const size = { width: 0, height: 0 };
  const draw = (now: number) => {
    frame = 0;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (width && height && (width !== size.width || height !== size.height)) {
      Object.assign(size, { width, height });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    // 30 pictures a second are plenty for something this small.
    if (now - last > 30 && current && size.width) {
      last = now;
      const age = (now - shownAt) / 1000;
      // It pops in, then keeps turning.
      const grown = still ? 1 : 1 - Math.exp(-age * 9) * Math.cos(age * 11);
      current.spin.scale.setScalar(Math.max(0.01, grown));
      current.spin.rotation.y = still ? -0.5 : -0.5 + age * 0.55;
      current.spin.position.y = still ? 0 : Math.sin(age * 1.7) * 0.05;
      renderer.render(scene, camera);
    }
    if (!still) ask();
  };
  const ask = () => { if (!frame && onScreen && !resting && !document.hidden) frame = requestAnimationFrame(draw); };
  const watch = new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting; ask(); });
  const measure = new ResizeObserver(() => ask());
  watch.observe(canvas);
  measure.observe(canvas);
  document.addEventListener('visibilitychange', ask);
  return {
    show: (id) => {
      if (current) { scene.remove(current.spin); current.dispose(); }
      const made = current = build(id);
      scene.add(made.spin);
      // It pops in once it is there to be seen.
      void made.ready.then(() => {
        if (current !== made) return;
        shownAt = performance.now();
        last = 0;
        ask();
      });
    },
    rest: (on) => { resting = on; ask(); },
    dispose: () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      measure.disconnect();
      document.removeEventListener('visibilitychange', ask);
      current?.dispose();
      renderer.dispose();
    },
  };
}

/** A picture of every model, for the page where they are checked. */
export async function objectPictures(ids: readonly string[], size = 160) {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false);
  const { scene, camera } = setUp(renderer);
  const pictures: string[] = [];
  for (const id of ids) {
    const made = build(id);
    await made.ready;
    made.spin.rotation.y = -0.5;
    scene.add(made.spin);
    renderer.render(scene, camera);
    pictures.push(canvas.toDataURL('image/png'));
    scene.remove(made.spin);
    made.dispose();
  }
  renderer.dispose();
  return pictures;
}
