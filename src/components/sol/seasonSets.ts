import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, FrontSide, Euler, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3, type Material, type Texture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createContact, createForest, createGrass, ground, model, paint, prop, type Air, type Paint, type Tree } from '../home/camp/kit';

// The four places Sol walks through on the Meet Sol page, after the season paintings in public/backgrounds: a forest in the fall, a frozen pond, a meadow with blossom and a beach.
// Everything is about as big as in the camp on the home page: Sol is 2.5 tall.
export type Season = 'fall' | 'winter' | 'spring' | 'summer';

/** Something Sol walks around, or that people can tap. */
export interface Spot { at: Vector3; reach: number; solid?: boolean; tap?: () => void }
export interface Place {
  group: Group;
  sky: { top: string; mid: string; low: string };
  sun: { color: string; power: number; from: [number, number, number] };
  soft: { sky: string; ground: string; power: number };
  rim: string;
  fog: number;
  spots: Spot[];
  /** True where Sol would stand in water. */
  water?: (x: number, z: number) => boolean;
  splash?: (at: Vector3, power: number) => void;
  /** Moves things to fit the picture. Sol can walk from -reach to reach. */
  fit: (reach: number, phone: boolean) => void;
  update: (clock: number, step: number) => void;
}
export interface Tools { air: Air; brush: Texture; glow: Texture; small: boolean; random: () => number }

const wiggle = (x: number, z: number) => 0.05 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
/** Flat where Sol walks, with hills behind and an open valley in the middle, so the words have clear sky. */
const hills = (x: number, z: number) => (ground(x, z) - wiggle(x, z)) * 0.62 * (z < 0 ? 1 - 0.86 * Math.exp(-((x / (11 - z * 0.3)) ** 2)) : 1);

// ---- Shapes ----

const tinted = (geometry: BufferGeometry, tone: (x: number, y: number, z: number, i: number) => Color) => {
  const spot = geometry.getAttribute('position');
  const colors = new Float32Array(spot.count * 3);
  for (let i = 0; i < spot.count; i++) tone(spot.getX(i), spot.getY(i), spot.getZ(i), i).toArray(colors, i * 3);
  return geometry.setAttribute('color', new BufferAttribute(colors, 3));
};
const plain = (geometry: BufferGeometry, color: string) => { const tone = new Color(color); return tinted(geometry, () => tone); };
const joined = (parts: BufferGeometry[]) => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!;

/** A soft uneven ball: a clump of leaves, a cloud, a heap of snow. */
function lump(radius: number, seed: number, detail = 18) {
  const ball = new SphereGeometry(1, detail, Math.round(detail * 0.7));
  const spot = ball.getAttribute('position');
  for (let i = 0; i < spot.count; i++) {
    const [x, y, z] = [spot.getX(i), spot.getY(i), spot.getZ(i)];
    const grow = radius * (1 + 0.09 * Math.sin(x * 4.1 + seed) * Math.cos(y * 3.7 + seed * 2) + 0.06 * Math.sin(z * 6.3 + seed * 3 + x * 2));
    spot.setXYZ(i, x * grow, y * grow, z * grow);
  }
  ball.computeVertexNormals();
  // Strokes about as big as everywhere else, not one long thread around the ball
  const uv = ball.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(radius * 1.6)), uv.getY(i) * radius * 0.45);
  return ball;
}

/** A leaf like a maple leaf: five points and a stem. It faces +z and is about 1 wide. */
export const mapleLeaf = () => {
  const points: [number, number][] = [[0.03, -0.62], [0.05, -0.32], [0.36, -0.38], [0.3, -0.18], [0.56, 0.02], [0.34, 0.08], [0.36, 0.34], [0.15, 0.22], [0, 0.6]];
  const shape = new Shape().moveTo(...points[0]);
  for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
  for (const [x, y] of points.slice(0, -1).reverse()) shape.lineTo(-x, y);
  const leaf = new ShapeGeometry(shape);
  const spot = leaf.getAttribute('position');
  for (let i = 0; i < spot.count; i++) spot.setZ(i, -0.28 * spot.getX(i) ** 2 - 0.12 * spot.getY(i) ** 2);
  leaf.computeVertexNormals();
  return leaf;
};
/** A rounded leaf or a petal, about 1 long. */
const petal = (wide = 0.34) => {
  const shape = new Shape().moveTo(0, -0.5).bezierCurveTo(wide * 1.3, -0.3, wide * 1.2, 0.45, 0, 0.5).bezierCurveTo(-wide * 1.2, 0.45, -wide * 1.3, -0.3, 0, -0.5);
  const leaf = new ShapeGeometry(shape, 5);
  const spot = leaf.getAttribute('position');
  for (let i = 0; i < spot.count; i++) spot.setZ(i, -0.5 * spot.getX(i) ** 2 + 0.12 * spot.getY(i));
  leaf.computeVertexNormals();
  return leaf;
};

/** The strokes darken what they cover, so light things get their light back here. */
const bright = <T extends Paint>(material: T, much: number) => { material.color.multiplyScalar(much); return material; };

/** The land of one season. `tone` colors each spot. */
function land({ air, brush, small }: Tools, height: (x: number, z: number) => number, glare: number, tone: (x: number, z: number, into: Color) => void) {
  const plane = new PlaneGeometry(150, 96, small ? 80 : 130, small ? 60 : 96).rotateX(-Math.PI / 2).translate(0, 0, -30);
  const spot = plane.getAttribute('position');
  const uv = plane.getAttribute('uv');
  const colors = new Float32Array(spot.count * 3);
  const mix = new Color();
  for (let i = 0; i < spot.count; i++) {
    const [x, z] = [spot.getX(i), spot.getZ(i)];
    spot.setY(i, height(x, z));
    uv.setXY(i, x * 0.11, z * 0.11);
    tone(x, z, mix);
    mix.toArray(colors, i * 3);
  }
  plane.setAttribute('color', new BufferAttribute(colors, 3));
  plane.computeVertexNormals();
  const mesh = new Mesh(plane, bright(paint(air, { map: brush, vertexColors: true, rim: 0 }), glare));
  mesh.receiveShadow = true;
  return mesh;
}

interface TreeLook { tall: number; bend: number; wide: number; crown: [number, number, number, number][]; tones: [string, string, string]; bark: string; leaf: BufferGeometry; leaves: number; big: number }
/** A tree with a round crown. Every leaf on it is one flat stroke that catches the light in its own way. */
function leafyTree({ air, brush, random }: Tools, look: TreeLook) {
  const tree = new Group();
  const top = new Group();
  const along = (y: number) => look.bend * Math.sin((y / look.tall) * 1.7);
  const trunk = new CylinderGeometry(look.wide * 0.5, look.wide, look.tall, 11, 9).translate(0, look.tall / 2, 0);
  const spot = trunk.getAttribute('position');
  for (let i = 0; i < spot.count; i++) {
    const y = spot.getY(i);
    // Roots that spread, and bark that is not perfectly round.
    const flare = (1 + 0.75 * Math.exp(-y * 1.9)) * (1 + 0.1 * Math.sin(Math.atan2(spot.getZ(i), spot.getX(i)) * 4 + y));
    spot.setXYZ(i, spot.getX(i) * flare + along(y), y, spot.getZ(i) * flare);
  }
  const limbs: BufferGeometry[] = [trunk];
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  for (const [x, y, z] of look.crown) {
    const from = new Vector3(along(look.tall * 0.72), look.tall * 0.72, 0);
    const way = new Vector3(x, y, z).sub(from);
    const long = way.length();
    limbs.push(new CylinderGeometry(look.wide * 0.16, look.wide * 0.38, long, 7, 1).translate(0, long / 2, 0).applyQuaternion(turn.setFromUnitVectors(up, way.normalize())).translate(from.x, from.y, from.z));
  }
  const wood = mergeGeometries(limbs)!;
  wood.computeVertexNormals();
  const stem = new Mesh(wood, paint(air, { map: brush, color: look.bark, rim: 0.35 }));
  stem.castShadow = stem.receiveShadow = true;
  const [dark, mid, light] = look.tones.map((tone) => new Color(tone));
  const mix = new Color();
  const clumps = mergeGeometries(look.crown.map(([x, y, z, r], i) => tinted(lump(r * 0.9, i * 1.7 + look.tall), (_x, h) => mix.copy(dark).lerp(mid, MathUtils.smoothstep(h / r, -0.9, 0.7))).translate(x, y, z)))!;
  const mass = new Mesh(clumps, paint(air, { map: brush, vertexColors: true, rim: 0.2 }));
  mass.castShadow = true;
  const material = paint(air, { leafy: true, rim: 0.25 });
  material.side = DoubleSide;
  const leaves = new InstancedMesh(look.leaf, material, look.leaves);
  const helper = new Matrix4();
  const [at, facing, size] = [new Vector3(), new Vector3(), new Vector3()];
  const roll = new Quaternion();
  const front = new Vector3(0, 0, 1);
  const weight = look.crown.reduce((sum, [, , , r]) => sum + r * r, 0);
  let made = 0;
  for (const [i, [x, y, z, r]] of look.crown.entries()) {
    const share = i === look.crown.length - 1 ? look.leaves - made : Math.round((look.leaves * r * r) / weight);
    for (let k = 0; k < share && made < look.leaves; k++) {
      for (let tries = 0; tries < 12; tries++) {
        facing.set(random() * 2 - 1, random() * 1.9 - 0.95, random() * 1.5 - 0.3).normalize();
        at.copy(facing).multiplyScalar(r * (0.97 + random() * 0.14)).add(size.set(x, y, z));
        if (!look.crown.some(([ox, oy, oz, or], other) => other !== i && at.distanceTo(size.set(ox, oy, oz)) < or * 0.86)) break;
      }
      const high = facing.y * 0.5 + 0.5;
      mix.copy(mid).lerp(high > 0.5 ? light : dark, Math.min(1, Math.abs(high - 0.5) * 1.5)).multiplyScalar(0.86 + random() * 0.28);
      facing.x += (random() - 0.5) * 0.7;
      facing.y += random() * 0.7;
      facing.z += 0.25;
      turn.setFromUnitVectors(front, facing.normalize()).multiply(roll.setFromAxisAngle(front, random() * 7));
      leaves.setMatrixAt(made, helper.compose(at, turn, size.setScalar(look.big * (0.7 + random() * 0.7))));
      leaves.setColorAt(made++, mix);
    }
  }
  leaves.count = made;
  leaves.frustumCulled = false;
  top.add(mass, leaves);
  tree.add(stem, top);
  const seed = random() * 9;
  return { tree, sway: (clock: number) => { top.rotation.z = Math.sin(clock * 0.8 + seed) * 0.008; top.position.x = Math.sin(clock * 0.8 + seed) * 0.05; } };
}

/** Far trees: one small tree many times, each in its own color. */
function farTrees({ air, brush, random }: Tools, count: number, tones: string[], where: () => [number, number] | null, height: (x: number, z: number) => number) {
  const shape = mergeGeometries([
    tinted(new CylinderGeometry(0.1, 0.17, 2.2, 6).translate(0, 1.1, 0), () => new Color('#6b4a3c')),
    ...([[0, 2.9, 0, 1.15], [-0.85, 2.35, 0.1, 0.85], [0.85, 2.45, 0.05, 0.9], [0.15, 3.7, 0, 0.8]] as const).map(([x, y, z, r], i) => {
      const [low, high, mix] = [new Color('#cdbfc6'), new Color('#ffffff'), new Color()];
      return tinted(lump(r, i * 2.3, 18), (_x, h) => mix.copy(low).lerp(high, MathUtils.smoothstep(h / r, -0.8, 0.8))).translate(x, y, z);
    }),
  ])!;
  const mesh = new InstancedMesh(shape, paint(air, { map: brush, vertexColors: true, rim: 0.15 }), count);
  const helper = new Matrix4();
  let made = 0;
  for (let tries = 0; made < count && tries < count * 40; tries++) {
    const spot = where();
    if (!spot) continue;
    const size = 1.5 + random() * 1.1;
    mesh.setMatrixAt(made, helper.compose(new Vector3(spot[0], height(...spot) - 0.2, spot[1]), new Quaternion().setFromEuler(new Euler(0, random() * 7, 0)), new Vector3(size, size * (0.9 + random() * 0.35), size)));
    mesh.setColorAt(made++, new Color(tones[Math.floor(random() * tones.length)]).multiplyScalar(0.85 + random() * 0.25));
  }
  mesh.count = made;
  mesh.frustumCulled = false;
  return mesh;
}

/** Leaves, petals or snow in the air. A burst throws some of them up. With `high: 0` nothing falls from the sky: a bit shows up in a burst, and is gone when it lands. */
export class Flutter {
  mesh: InstancedMesh;
  private bits: { at: Vector3; speed: Vector3; turn: Euler; spin: Vector3; rest: number; size: number; seed: number }[];
  private helper = new Matrix4();
  private spare = { turn: new Quaternion(), size: new Vector3() };
  private next = 0;
  private look: { fall: number; sway: number; size: number; lies: number; high: number };
  private random: () => number;
  constructor(geometry: BufferGeometry, material: Material, count: number, tones: string[], random: () => number, look: { fall: number; sway: number; size: number; lies: number; high: number }) {
    this.look = look;
    this.random = random;
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, (_, i) => {
      this.mesh.setColorAt(i, new Color(tones[Math.floor(random() * tones.length)]));
      const bit = { at: new Vector3(), speed: new Vector3(), turn: new Euler(), spin: new Vector3(), rest: 0, size: look.size * (0.7 + random() * 0.6), seed: random() * 40 };
      this.renew(bit);
      bit.at.y = random() * look.high;
      if (!look.high) bit.rest = Infinity;
      return bit;
    });
  }
  private renew(bit: (typeof this.bits)[number]) {
    const { random } = this;
    bit.at.set((random() - 0.5) * 24, this.look.high * (0.9 + random() * 0.3), 6 - random() * 13);
    bit.speed.set(0, -this.look.fall, 0);
    bit.turn.set(random() * 6, random() * 6, random() * 6);
    bit.spin.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(4);
    bit.rest = 0;
  }
  /** `from` is how far from the middle they start. */
  burst(at: Vector3, count: number, wide: number, high: number, from = 0.5) {
    for (let i = 0; i < count; i++) {
      const bit = this.bits[this.next++ % this.bits.length];
      const angle = this.random() * Math.PI * 2;
      const out = 0.4 + this.random() * 0.6;
      bit.at.copy(at).add(this.spare.size.set(Math.cos(angle) * from * out, this.random() * 0.4, Math.sin(angle) * from * 0.8 * out));
      bit.speed.set(Math.cos(angle) * wide * out, high * (0.5 + this.random() * 0.7), Math.sin(angle) * wide * 0.7 * out);
      bit.spin.set(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).multiplyScalar(14);
      bit.rest = 0;
    }
  }
  update(clock: number, step: number) {
    const { fall, sway, lies, high } = this.look;
    this.bits.forEach((bit, i) => {
      if (bit.rest === Infinity) {
        this.mesh.setMatrixAt(i, this.helper.makeScale(0, 0, 0));
        return;
      }
      if (bit.rest > 0) {
        bit.rest -= step;
        if (bit.rest <= 0) this.renew(bit);
      } else {
        const drag = 1 - Math.exp(-step * 2.4);
        bit.speed.x += (Math.sin(clock * 1.3 + bit.seed) * sway - bit.speed.x) * drag;
        bit.speed.z += (Math.cos(clock * 1.1 + bit.seed) * sway * 0.5 - bit.speed.z) * drag;
        bit.speed.y += (-fall * (1 + 0.4 * Math.sin(clock * 2.1 + bit.seed)) - bit.speed.y) * drag;
        bit.at.addScaledVector(bit.speed, step);
        bit.turn.x += bit.spin.x * step;
        bit.turn.y += bit.spin.y * step;
        bit.turn.z += bit.spin.z * step;
        if (bit.at.y < 0.06) {
          if (!high) bit.rest = Infinity;
          else if (!lies) this.renew(bit);
          else { bit.at.y = 0.05 + (i % 7) * 0.004; bit.turn.set(-Math.PI / 2 + Math.sin(bit.seed) * 0.25, Math.cos(bit.seed) * 0.2, bit.seed); bit.rest = lies * (0.6 + this.random() * 0.8); }
        }
      }
      // They shrink away at the end of lying there, instead of blinking out.
      const size = bit.rest === Infinity ? 0 : bit.size * (bit.rest > 0 ? Math.min(1, bit.rest / 0.5) : 1);
      this.mesh.setMatrixAt(i, this.helper.compose(bit.at, this.spare.turn.setFromEuler(bit.turn), this.spare.size.setScalar(size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Drops of water that fly up around something and are gone when they land. */
function spray(random: () => number) {
  const drops = new Flutter(new SphereGeometry(1, 8, 6), new MeshBasicMaterial({ color: '#c4ecff' }), 60, ['#ffffff', '#a8defa'], random, { fall: 5.5, sway: 0, size: 0.07, lies: 0, high: 0 });
  return {
    mesh: drops.mesh,
    splash: (at: Vector3, power: number) => { const big = power > 0.5; drops.burst(at.clone().setY(0.12), Math.round(24 * power), big ? 1.1 : 0.7, big ? 5 * power : 2.6, big ? 1.15 : 0.25); },
    update: (clock: number, step: number) => drops.update(clock, step),
  };
}

/** Puts snow on everything that faces up. */
function snowy<T extends Material>(material: T, much = 0.35): T {
  const [before, key] = [material.onBeforeCompile.bind(material), material.customProgramCacheKey.bind(material)];
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
      float snow = smoothstep(${much.toFixed(2)}, ${(much + 0.22).toFixed(2)}, dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .91, 1.), snow);
      #include <lights_physical_fragment>`);
  };
  material.customProgramCacheKey = () => `${key()}snow${much}`;
  return material;
}

const flatLook = () => new MeshBasicMaterial({ side: DoubleSide });
const leafLook = (air: Air) => { const material = paint(air, { leafy: true, rim: 0.15 }); material.side = DoubleSide; return material; };
const solid = (mesh: Mesh) => { mesh.castShadow = mesh.receiveShadow = true; return mesh; };
const clouds = ({ air, brush }: Tools, places: [number, number, number, number][]) => {
  const puff = (seed: number) => [[0, 0, 0, 2.6], [-2.9, -0.5, 0, 1.9], [2.8, -0.4, 0.2, 2.1], [-5, -1, 0, 1.2], [5, -1, 0, 1.3], [1, 1.1, -0.4, 1.8]].map(([x, y, z, r], i) => lump(r, seed + i * 1.3, 16).scale(1.15, 0.72, 0.7).translate(x, y, z));
  const [low, high, mix] = [new Color('#c9d9f0'), new Color('#ffffff'), new Color()];
  const mesh = new Mesh(tinted(mergeGeometries(places.flatMap(([x, y, z, size], i) => puff(i * 4.1).map((part) => part.scale(size, size, size).translate(x, y, z))))!, () => mix.copy(low).lerp(high, 0.75)), bright(paint(air, { map: brush, vertexColors: true, rim: 0 }), 1.35));
  (mesh.material as Paint).fog = false;
  (mesh.material as Paint).emissive.set('#dfe9ff');
  (mesh.material as Paint).emissiveIntensity = 0.45;
  return mesh;
};

// ---- Fall: a park with big trees and a heap of leaves ----

export async function createFall(tools: Tools) {
  const { air, brush, glow, small, random } = tools;
  const bench = await model('bench');
  const group = new Group();
  const [path, worn, grass, moss, litter] = ['#c9925c', '#a86f45', '#8a8a45', '#6d7a3c', '#d07a35'].map((tone) => new Color(tone));
  group.add(land(tools, hills, 1.2, (x, z, into) => {
    const away = Math.abs(z - 0.9 - Math.sin(x * 0.22) * 0.9);
    into.copy(path).lerp(worn, MathUtils.smoothstep(away, 1.2, 2.6)).lerp(moss, MathUtils.smoothstep(away, 2.4, 3.8)).lerp(grass, MathUtils.smoothstep(away, 5, 12));
    into.lerp(litter, 0.5 * MathUtils.smoothstep(Math.sin(x * 1.1 + z * 0.7) + Math.cos(z * 1.7 - x * 0.6), 0.5, 1.5));
  }));
  const leaf = mapleLeaf();
  const tones: [string, string, string][] = [['#8c2f1c', '#d9532a', '#f58a3a'], ['#a24a16', '#e8872a', '#ffc04d'], ['#9b5a12', '#e0a02c', '#ffd766']];
  const crown = (s: number): [number, number, number, number][] => [[0, 6.4 * s, 0, 2 * s], [-1.9 * s, 5.4 * s, 0.4, 1.6 * s], [1.9 * s, 5.6 * s, 0.3, 1.7 * s], [0.4 * s, 5 * s, 1.2 * s, 1.4 * s], [-0.6 * s, 7.7 * s, -0.2, 1.4 * s]];
  const trees = ([[-9.2, -3.2, 1.05, 0], [9.4, -3.6, 1.12, 1], [-8.4, -8.8, 0.95, 2], [8.6, -9.2, 1, 0], [-14.2, -6, 1.25, 1], [14.4, -6.4, 1.25, 2]] as const).slice(0, small ? 4 : 6).map(([x, z, s, tone], i) => {
    const made = leafyTree(tools, { tall: 4.9 * s, bend: i % 2 ? -0.35 : 0.35, wide: 0.46 * s, crown: crown(s), tones: tones[tone], bark: '#7a4d38', leaf, leaves: small ? 520 : 1250, big: 0.56 });
    made.tree.position.set(x, hills(x, z) - 0.05, z);
    made.tree.rotation.y = i * 1.3;
    group.add(made.tree);
    return made;
  });
  group.add(farTrees(tools, small ? 60 : 130, ['#e07b39', '#d9a441', '#c4522d', '#b8a04a', '#e39a52'], () => { const [x, z] = [(random() - 0.5) * 96, -24 - random() * 38]; return Math.abs(x) < 4 - z * 0.16 ? null : [x, z]; }, hills));
  const tufts = createGrass(air, small ? 90 : 220, (x, z) => Math.abs(z - 0.9) > 3.6 && z < 5 && Math.abs(x) < 13 && z > -9, random);
  (tufts.material as Paint).color.set('#ffd08a');
  group.add(tufts);

  // Leaves that already fell
  const lying = new InstancedMesh(leaf, leafLook(air), small ? 160 : 360);
  const helper = new Matrix4();
  const fallen = ['#e8892e', '#d4552a', '#f0b13c', '#b5432a', '#e0a03a'].map((tone) => new Color(tone));
  for (let i = 0; i < lying.count; i++) {
    const [x, z] = [(random() - 0.5) * 24, 6 - random() * 13];
    lying.setMatrixAt(i, helper.compose(new Vector3(x, hills(x, z) + 0.045 + random() * 0.02, z), new Quaternion().setFromEuler(new Euler(-Math.PI / 2 + (random() - 0.5) * 0.4, (random() - 0.5) * 0.4, random() * 7)), new Vector3().setScalar(0.24 + random() * 0.18)));
    lying.setColorAt(i, fallen[i % fallen.length]);
  }
  lying.receiveShadow = true;
  lying.frustumCulled = false;
  group.add(lying);

  // The heap
  const heap = new Group();
  const high = (d: number) => 1.45 * Math.cos(Math.min(1, d) * Math.PI * 0.5) ** 1.3;
  const hill = new RingGeometry(0.01, 1, 40, 9).rotateX(-Math.PI / 2);
  const spot = hill.getAttribute('position');
  for (let i = 0; i < spot.count; i++) {
    const [x, z] = [spot.getX(i), spot.getZ(i)];
    spot.setXYZ(i, x * 2.35, high(Math.hypot(x, z)) * (1 + 0.08 * Math.sin(x * 9) * Math.cos(z * 8)) - 0.02, z * 1.75);
  }
  hill.computeVertexNormals();
  heap.add(solid(new Mesh(hill, paint(air, { map: brush, color: '#c4622a', rim: 0.1 }))));
  const cover = new InstancedMesh(leaf, leafLook(air), small ? 260 : 520);
  const front = new Vector3(0, 0, 1);
  for (let i = 0; i < cover.count; i++) {
    const [angle, d] = [random() * Math.PI * 2, Math.sqrt(random()) * 1.03];
    const at = new Vector3(Math.cos(angle) * d * 2.35, high(d) + 0.03 + random() * 0.05, Math.sin(angle) * d * 1.75);
    const out = new Vector3(Math.cos(angle) * d * 1.3 + (random() - 0.5) * 0.9, 1, Math.sin(angle) * d * 1.3 + (random() - 0.2) * 0.9).normalize();
    cover.setMatrixAt(i, helper.compose(at, new Quaternion().setFromUnitVectors(front, out).multiply(new Quaternion().setFromAxisAngle(front, random() * 7)), new Vector3().setScalar(0.4 + random() * 0.26)));
    cover.setColorAt(i, fallen[Math.floor(random() * fallen.length)].clone().multiplyScalar(0.85 + random() * 0.3));
  }
  cover.frustumCulled = false;
  heap.add(cover, createContact(glow, 3, 2.3, 0.4));
  group.add(heap);
  const seat = new Group();
  seat.add(prop(bench, paint(air, { map: bench.map }), [3.4, 2, 2]), createContact(glow, 2.2, 1));
  group.add(seat);

  const air2 = new Flutter(leaf, flatLook(), small ? 60 : 110, ['#ee8a2c', '#d9552a', '#f7b83c', '#c8452a'], random, { fall: 0.95, sway: 0.8, size: 0.3, lies: 4, high: 9 });
  group.add(air2.mesh);
  const heapSpot: Spot = { at: heap.position, reach: 2.15, solid: true };
  let shake = 0;
  const rustle = (power = 1) => { shake = power; air2.burst(heap.position.clone().setY(1.3), Math.round((small ? 26 : 48) * power), 3.4, 6.2); };
  heapSpot.tap = () => rustle(0.6);
  const place: Place = {
    group, sky: { top: '#1d5c86', mid: '#3d86a5', low: '#ffdca6' }, sun: { color: '#ffdf9e', power: 3, from: [6, 11, 10] }, soft: { sky: '#cfe6f2', ground: '#c98a50', power: 1.7 }, rim: '#ffd9a0', fog: 0.017,
    spots: [heapSpot],
    fit: (reach, phone) => {
      heap.position.set(reach * (phone ? 0.5 : 0.52), 0, phone ? -1.1 : -0.5);
      heap.scale.setScalar(phone ? 0.86 : 1);
      seat.position.set(-reach * 0.94, 0, -2.9);
      seat.rotation.y = 0.3;
      seat.visible = !phone;
    },
    update: (clock, step) => {
      air2.update(clock, step);
      shake *= Math.exp(-step * 5);
      const size = heap.userData.size ?? heap.scale.x;
      heap.userData.size = size;
      heap.scale.y = size * (1 - Math.sin(clock * 24) * 0.09 * shake);
      trees.forEach((tree) => tree.sway(clock));
    },
  };
  return { ...place, heap: heap.position, rustle };
}

// ---- Winter: a frozen pond and a snowman ----

export async function createWinter(tools: Tools) {
  const { air, brush, glow, small, random } = tools;
  const [pine, pineFar] = await Promise.all([model('pine'), model('pine-far')]);
  const group = new Group();
  const [snow, shade, drift] = ['#f3f6ff', '#c7d4f2', '#dfe7fb'].map((tone) => new Color(tone));
  group.add(land(tools, hills, 1.5, (x, z, into) => { into.copy(snow).lerp(drift, 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.4)).lerp(shade, 0.55 * MathUtils.smoothstep(Math.sin(x * 0.35 - z * 0.6) + Math.cos(z * 0.5 + x * 0.2), 0.5, 1.7)); }));
  const list: Tree[] = [[-9.4, -3.4, 7.4], [9.8, -3.8, 7.8], [-6.7, -8.6, 6.4], [7, -9.2, 6.6], [-13.4, -5.6, 9], [13.6, -6.2, 9], [-11.4, 0.6, 5.4], [11.6, 0.4, 5.2]].map(([x, z, size]) => ({ x, z, size }));
  const near = list.length;
  for (let tries = 0; list.length < (small ? 90 : 190) && tries < 5000; tries++) {
    const [x, z] = [(random() - 0.5) * 110, -14 - random() * 52];
    if (Math.abs(x) >= 4 - z * 0.15) list.push({ x, z, size: 4.2 + random() * 3 });
  }
  const forest = createForest(air, pine, pineFar, list, near, random, hills);
  forest.group.traverse((item) => { if (item instanceof Mesh) { snowy(item.material as Material, 0.24); item.castShadow = item === forest.front.mesh; } });
  group.add(forest.group);

  // The pond, with a bank of snow around it
  const pond = new Group();
  const [wide, deep] = [3.1, 1.9];
  const ice = new CircleGeometry(1, 56).rotateX(-Math.PI / 2);
  const uv = ice.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9, uv.getY(i) * 0.5);
  const sheet = new Mesh(ice, new MeshStandardMaterial({ map: brush, color: '#9fdcf2', roughness: 0.25, emissive: '#4f9fc4', emissiveIntensity: 0.16 }));
  sheet.scale.set(wide, 1, deep);
  sheet.position.y = 0.035;
  sheet.receiveShadow = true;
  pond.add(sheet);
  const lines = new Mesh(mergeGeometries([[0.42, 0.3, 2.5], [0.62, 2.2, 2.3], [0.78, 4, 1.7], [0.3, 4.4, 2]].map(([r, from, long]) => new RingGeometry(r - 0.008, r + 0.008, 40, 1, from, long).rotateX(-Math.PI / 2)))!, new MeshBasicMaterial({ color: '#f4fcff', transparent: true, opacity: 0.8 }));
  lines.scale.set(wide, 1, deep);
  lines.position.y = 0.05;
  pond.add(lines);
  const white = bright(paint(air, { map: brush, color: '#f6f8ff', rim: 0.25 }), 1.55);
  const bank = solid(new Mesh(mergeGeometries(Array.from({ length: 30 }, (_, i) => {
    const angle = (i / 30) * Math.PI * 2 + random() * 0.1;
    // Low in front, so nothing hides Sol's feet.
    const r = (0.34 + random() * 0.24) * (Math.sin(angle) > 0.2 ? 0.72 : 1.15);
    return lump(r, i, 12).scale(1.5, 0.52, 1).translate(Math.cos(angle) * (wide + 0.22), 0.02, Math.sin(angle) * (deep + 0.2));
  }))!, white));
  pond.add(bank);
  group.add(pond);

  // The snowman wears the same kind of hat as Sol.
  const man = new Group();
  const [navy, wood] = [paint(air, { color: '#1b2150', rim: 0.2 }), paint(air, { map: brush, color: '#6f4a37' })];
  const body = new Group();
  body.add(solid(new Mesh(lump(0.86, 2, 24).scale(1, 0.92, 1).translate(0, 0.72, 0), white)), solid(new Mesh(lump(0.62, 5, 22).translate(0, 1.82, 0), white)));
  for (const x of [-0.2, 0.2]) body.add(new Mesh(new SphereGeometry(1, 14, 10).scale(0.075, 0.12, 0.05).translate(x, 1.9, 0.6), navy));
  const nose = new Mesh(new ConeGeometry(0.085, 0.42, 10).rotateX(Math.PI / 2).translate(0, 1.74, 0.8), paint(air, { color: '#f07b2a' }));
  body.add(nose);
  for (const y of [0.55, 0.86, 1.14]) body.add(new Mesh(new SphereGeometry(0.06, 10, 8).translate(0, y, 0.86 - Math.abs(y - 0.8) * 0.14), navy));
  for (const side of [-1, 1]) {
    const arm = solid(new Mesh(mergeGeometries([new CylinderGeometry(0.03, 0.05, 0.95, 6).translate(0, 0.47, 0), new CylinderGeometry(0.02, 0.03, 0.3, 5).translate(0, 0.15, 0).rotateZ(0.7).translate(0, 0.62, 0), new CylinderGeometry(0.02, 0.03, 0.26, 5).translate(0, 0.13, 0).rotateZ(-0.7).translate(0, 0.7, 0)])!, wood));
    arm.position.set(side * 0.66, 1.1, 0.1);
    arm.rotation.z = -side * 1.05;
    body.add(arm);
  }
  const scarf = new Mesh(mergeGeometries([new TorusGeometry(0.5, 0.13, 10, 26).rotateX(Math.PI / 2).translate(0, 1.36, 0), new CylinderGeometry(0.12, 0.15, 0.62, 8).scale(1, 1, 0.5).rotateZ(0.12).translate(0.3, 1.02, 0.6)])!, paint(air, { map: brush, color: '#3f7f8f' }));
  body.add(solid(scarf));
  const cap = beanie(tools, '#6f9f86', '#f6efdf');
  cap.scale.setScalar(0.78);
  cap.position.set(0, 2.2, 0);
  cap.rotation.z = 0.16;
  body.add(cap);
  man.add(body, createContact(glow, 1.4, 1.2, 0.35));
  group.add(man);

  // Footprints: a dark hollow with a soft edge of pushed-up snow. The oldest ones fill up again.
  const hollow = mergeGeometries([
    plain(new CircleGeometry(1, 20).scale(0.2, 0.25, 1), '#f4f7ff'), plain(new CircleGeometry(1, 20).scale(0.155, 0.205, 1).translate(0, -0.012, 0.004), '#9db0e0'),
  ].map((part) => part.rotateX(-Math.PI / 2)))!;
  const prints = new InstancedMesh(hollow, paint(air, { vertexColors: true, rim: 0 }), small ? 60 : 110);
  Object.assign(prints.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  prints.receiveShadow = true;
  prints.frustumCulled = false;
  const steps = Array.from({ length: prints.count }, () => ({ at: new Vector3(), turn: 0, left: 0 }));
  let nextStep = 0;
  const helper = new Matrix4();
  /** Sol's foot comes down here. Nothing stays on the ice. */
  const print = (x: number, z: number, turn: number) => {
    if (((x - pond.position.x) / (wide * pond.scale.x + 0.75)) ** 2 + ((z - pond.position.z) / (deep * pond.scale.z + 0.6)) ** 2 < 1) return;
    const mark = steps[nextStep++ % steps.length];
    mark.at.set(x, hills(x, z) + 0.02 + (nextStep % 5) * 0.001, z);
    Object.assign(mark, { turn, left: 26 });
  };
  group.add(prints);

  const flakes = new Flutter(new SphereGeometry(1, 7, 5), new MeshBasicMaterial({ color: '#ffffff' }), small ? 110 : 240, ['#ffffff', '#eaf2ff'], random, { fall: 1.05, sway: 0.5, size: 0.045, lies: 0, high: 10 });
  group.add(flakes.mesh);
  let wobble = 0;
  const shake = () => { wobble = 1; flakes.burst(man.position.clone().setY(1.9), small ? 16 : 30, 2, 3.4); };
  const place: Place = {
    group, sky: { top: '#24407f', mid: '#4f72b4', low: '#f6d3d6' }, sun: { color: '#fff0e0', power: 2.6, from: [7, 10, 9] }, soft: { sky: '#cfdcff', ground: '#b9c6ec', power: 1.75 }, rim: '#dbe8ff', fog: 0.016,
    spots: [{ at: man.position, reach: 1.25, solid: true, tap: shake }],
    fit: (reach, phone) => {
      pond.position.set(phone ? -0.1 : -reach * 0.06, 0, phone ? 0.2 : 0.1);
      pond.scale.set(phone ? 0.84 : 1, 1, phone ? 0.9 : 1);
      man.position.set(reach * (phone ? 0.72 : 0.86), 0, phone ? -2.6 : -1.4);
      man.rotation.y = -0.35;
    },
    update: (clock, step) => {
      flakes.update(clock, step);
      steps.forEach((mark, i) => {
        mark.left = Math.max(0, mark.left - step);
        prints.setMatrixAt(i, helper.makeRotationY(mark.turn).scale(new Vector3().setScalar(Math.min(1, mark.left / 4))).setPosition(mark.at));
      });
      prints.instanceMatrix.needsUpdate = true;
      wobble *= Math.exp(-step * 2.6);
      body.rotation.z = Math.sin(clock * 15) * 0.13 * wobble;
    },
  };
  return { ...place, pond, wide, deep, man: man.position, shake, print, puff: (at: Vector3) => flakes.burst(at, 14, 2, 2.2) };
}

/** A knitted hat like the ones in the Winter painting. It sits on y = 0, and is tall enough for the tip of Sol's flame when it sways. */
export function beanie({ air, brush }: Tools, color: string, trim: string) {
  const hat = new Group();
  const dome = new SphereGeometry(0.8, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.08, 0.95);
  const spot = dome.getAttribute('position');
  // Ribs, like in knitting.
  for (let i = 0; i < spot.count; i++) { const rib = 1 + 0.028 * Math.sin(Math.atan2(spot.getZ(i), spot.getX(i)) * 18); spot.setX(i, spot.getX(i) * rib); spot.setZ(i, spot.getZ(i) * rib); }
  dome.computeVertexNormals();
  const band = new TorusGeometry(0.8, 0.13, 10, 44).rotateX(Math.PI / 2).scale(1, 1.25, 0.95).translate(0, 0.03, 0);
  hat.add(solid(new Mesh(dome, paint(air, { map: brush, color }))), solid(new Mesh(band, paint(air, { map: brush, color: trim }))), solid(new Mesh(lump(0.22, 3, 14).translate(0, 0.96, 0), paint(air, { map: brush, color: trim }))));
  return hat;
}

/** A straw hat like the one in the Summer painting. It sits on y = 0, and is tall enough for the tip of Sol's flame when it sways. */
export function strawHat({ air, brush }: Tools) {
  const hat = new Group();
  const straw = bright(paint(air, { map: brush, color: '#f3cf86' }), 1.25);
  straw.side = DoubleSide;
  // Some light comes through the straw.
  straw.emissive.set('#d99a45');
  straw.emissiveIntensity = 0.28;
  // Flat where it meets the band, so no gap shows, and wavy at the edge
  const brim = new RingGeometry(0.55, 1.28, 48, 7).rotateX(-Math.PI / 2);
  const spot = brim.getAttribute('position');
  for (let i = 0; i < spot.count; i++) { const far = Math.hypot(spot.getX(i), spot.getZ(i)); spot.setY(i, -0.16 * (far - 0.55) ** 2 + 0.06 * MathUtils.smoothstep(far, 0.72, 1.28) * Math.sin(Math.atan2(spot.getZ(i), spot.getX(i)) * 3)); }
  brim.computeVertexNormals();
  hat.add(solid(new Mesh(brim, straw)), solid(new Mesh(new SphereGeometry(0.68, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1), straw)), new Mesh(new CylinderGeometry(0.675, 0.7, 0.22, 48, 1, true).translate(0, 0.075, 0), paint(air, { map: brush, color: '#e8622c' })));
  return hat;
}

// ---- Spring: a meadow, blossom and a puddle ----

const daisy = (petals: string, middle: string, count = 7) => joined([
  plain(new CylinderGeometry(0.02, 0.03, 0.42, 5).translate(0, 0.21, 0), '#5d9a45'),
  ...Array.from({ length: count }, (_, i) => plain(petal(0.24).scale(0.24, 0.24, 0.24).translate(0, 0.14, 0.02).rotateZ((i / count) * Math.PI * 2).rotateX(-0.75).translate(0, 0.44, 0), petals)).map((part) => { part.deleteAttribute('uv'); return part; }),
  plain(new SphereGeometry(0.065, 8, 6).scale(1, 1, 0.7).rotateX(-0.75).translate(0, 0.46, 0.03), middle),
].map((part) => { part.deleteAttribute('uv'); return part; }));

export function createSpring(tools: Tools) {
  const { air, brush, small, random } = tools;
  const group = new Group();
  const [lawn, sunny, deep, path] = ['#7dbb54', '#a5d667', '#4f9250', '#d9b684'].map((tone) => new Color(tone));
  group.add(land(tools, hills, 1.2, (x, z, into) => {
    const away = Math.abs(z - 1.3 - Math.sin(x * 0.3 + 1) * 0.7);
    into.copy(lawn).lerp(sunny, 0.5 + 0.5 * Math.sin(x * 0.5 + z * 0.7)).lerp(deep, 0.6 * MathUtils.smoothstep(Math.sin(x * 0.21 - z * 0.3), 0.1, 1)).lerp(path, 0.85 * (1 - MathUtils.smoothstep(away, 0.7, 1.7)));
  }));
  const leaf = petal(0.42);
  const crown = (s: number): [number, number, number, number][] => [[0.2, 5.6 * s, 0, 1.75 * s], [-1.9 * s, 4.9 * s, 0.5, 1.45 * s], [2 * s, 5 * s, 0.4, 1.5 * s], [-0.5 * s, 4.5 * s, 1.3 * s, 1.15 * s], [-0.9 * s, 6.5 * s, -0.2, 1.2 * s]];
  const trees = ([[-8.8, -2.6, 1.12], [9.3, -3.6, 1.15], [-8.6, -9, 0.95], [9, -9.6, 1], [14.4, -5.8, 1.2], [-14.2, -5.4, 1.2]] as const).slice(0, small ? 4 : 6).map(([x, z, s], i) => {
    const made = leafyTree(tools, { tall: 4.2 * s, bend: i % 2 ? -0.6 : 0.6, wide: 0.4 * s, crown: crown(s), tones: i % 3 === 1 ? ['#d97fa0', '#f7b9cb', '#fff0f0'] : ['#cf6f97', '#f29fbd', '#ffdfe6'], bark: '#7b5246', leaf, leaves: small ? 560 : 1350, big: 0.46 });
    made.tree.position.set(x, hills(x, z) - 0.05, z);
    made.tree.rotation.y = i * 1.1;
    group.add(made.tree);
    return made;
  });
  group.add(farTrees(tools, small ? 34 : 70, ['#f3a9c2', '#7fb85e', '#93c86a', '#f7c5d3', '#69a659'], () => { const [x, z] = [(random() - 0.5) * 100, -24 - random() * 36]; return Math.abs(x) < 4 - z * 0.16 ? null : [x, z]; }, hills));
  group.add(clouds(tools, [[-30, 14, -62, 1.5], [34, 12.5, -62, 1.7]]));
  const tufts = createGrass(air, small ? 170 : 420, (x, z) => Math.abs(z - 1.3 - Math.sin(x * 0.3 + 1) * 0.7) > 1.7 && z < 6.5 && z > -9 && Math.abs(x) < 14, random);
  (tufts.material as Paint).color.set('#c9f08a');
  group.add(tufts);
  const helper = new Matrix4();
  for (const [petals, middle] of [['#fffdf5', '#f7c02f'], ['#f7a8c4', '#fff0b8'], ['#ffd84d', '#e8872a'], ['#b9a5ee', '#ffe28a']]) {
    const material = paint(air, { vertexColors: true, leafy: true, rim: 0 });
    material.side = DoubleSide;
    const bed = new InstancedMesh(daisy(petals, middle), material, small ? 34 : 74);
    for (let i = 0; i < bed.count; i++) {
      let [x, z] = [0, 0];
      do { [x, z] = [(random() - 0.5) * 24, 6 - random() * 12]; } while (Math.abs(z - 1.3 - Math.sin(x * 0.3 + 1) * 0.7) < 1.9);
      const size = 0.8 + random() * 0.6;
      bed.setMatrixAt(i, helper.compose(new Vector3(x, hills(x, z) - 0.02, z), new Quaternion().setFromEuler(new Euler((random() - 0.5) * 0.3, (random() - 0.5) * 1.4, (random() - 0.5) * 0.3)), new Vector3(size, size, size)));
    }
    bed.frustumCulled = false;
    group.add(bed);
  }

  // The puddle
  const puddle = new Group();
  const water = new CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const spot = water.getAttribute('position');
  for (let i = 1; i < spot.count; i++) { const angle = Math.atan2(spot.getZ(i), spot.getX(i)); const r = 1 + 0.07 * Math.sin(angle * 3 + 1) + 0.04 * Math.sin(angle * 5); spot.setX(i, spot.getX(i) * r); spot.setZ(i, spot.getZ(i) * r); }
  const mud = new Mesh(water.clone().scale(1.98, 1, 1.24), paint(air, { map: brush, color: '#a98357', rim: 0 }));
  mud.position.y = 0.03;
  mud.receiveShadow = true;
  const top = new Mesh(water.scale(1.8, 1, 1.08), new MeshStandardMaterial({ map: brush, color: '#8fd0ee', roughness: 0.18, emissive: '#4fa6d4', emissiveIntensity: 0.22 }));
  top.position.y = 0.045;
  top.receiveShadow = true;
  puddle.add(mud, top);
  const rings = Array.from({ length: 3 }, () => { const ring = new Mesh(new RingGeometry(0.9, 1, 44).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); ring.position.y = 0.06; puddle.add(ring); return { ring, age: 9 }; });
  let nextRing = 0;
  group.add(puddle);

  // The butterfly
  const fly = new Group();
  const wingLook = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const wings = [-1, 1].map((side) => {
    const wing = new Mesh(joined([plain(petal(0.5).scale(0.42, 0.5, 0.4).rotateZ(-side * 0.95).translate(side * 0.21, 0.15, 0), '#ff8fb3'), plain(petal(0.5).scale(0.3, 0.36, 0.3).rotateZ(-side * 2.1).translate(side * 0.16, -0.1, 0), '#ffc3d6')]), wingLook);
    fly.add(wing);
    return wing;
  });
  fly.add(new Mesh(new SphereGeometry(1, 10, 8).scale(0.024, 0.16, 0.024), new MeshBasicMaterial({ color: '#6b3f63' })));
  group.add(fly);
  const flight = { to: new Vector3(), still: false };

  const petals = new Flutter(petal(0.44), flatLook(), small ? 50 : 90, ['#ffc9d8', '#ffe3ea', '#f9a9c2'], random, { fall: 0.62, sway: 0.7, size: 0.2, lies: 3, high: 9 });
  const drops = spray(random);
  group.add(petals.mesh, drops.mesh);
  const splash = (at: Vector3, power: number) => {
    if (power > 0.5) rings[nextRing++ % rings.length].age = 0;
    drops.splash(at, power);
  };
  const place: Place = {
    group, sky: { top: '#2377b8', mid: '#3e93cb', low: '#dff3ef' }, sun: { color: '#fff3cf', power: 2.7, from: [5, 12, 10] }, soft: { sky: '#e2f3ff', ground: '#e3b9b4', power: 1.9 }, rim: '#fff6d8', fog: 0.014,
    spots: [{ at: puddle.position, reach: 1.5, tap: () => splash(puddle.position, 0.8) }], splash,
    water: (x, z) => ((x - puddle.position.x) / (1.75 * puddle.scale.x)) ** 2 + ((z - puddle.position.z) / (1.05 * puddle.scale.x)) ** 2 < 1,
    fit: (reach, phone) => {
      puddle.position.set(reach * (phone ? 0.42 : 0.42), 0, phone ? 0.5 : 0.7);
      puddle.scale.setScalar(phone ? 0.8 : 1);
      fly.scale.setScalar(phone ? 0.9 : 1);
    },
    update: (clock, step) => {
      petals.update(clock, step);
      drops.update(clock, step);
      for (const ripple of rings) {
        ripple.age += step;
        const t = ripple.age / 1.1;
        ripple.ring.scale.set(0.3 + t * 1.5, 1, 0.2 + t * 0.85);
        ripple.ring.material.opacity = Math.max(0, 1 - t) * 0.85;
      }
      trees.forEach((tree) => tree.sway(clock));
      const flap = flight.still ? 0.75 + Math.sin(clock * 2.6) * 0.45 : Math.sin(clock * 19) * 1.05;
      wings[0].rotation.y = flap;
      wings[1].rotation.y = -flap;
      fly.position.lerp(flight.to, 1 - Math.exp(-step * (flight.still ? 9 : 2.6)));
      if (!flight.still) fly.position.y += Math.sin(clock * 6.5) * 0.012;
      fly.rotation.set(0.25, Math.sin(clock * 0.9) * 0.5, Math.sin(clock * 1.7) * 0.2);
    },
  };
  return { ...place, puddle: puddle.position, flight };
}

// ---- Summer: a beach ----

const shore = (z: number) => (z < -2.6 ? (z + 2.6) * 0.13 : 0);
const sand = (x: number, z: number) => shore(z) + 3.4 * MathUtils.smoothstep(x + z * 0.35, 8, 17) * MathUtils.smoothstep(-z, -6, 5);

export function createSummer(tools: Tools) {
  const { air, brush, glow, small, random } = tools;
  const group = new Group();
  const [dry, warm, wetSand] = ['#f6dda4', '#ecc583', '#cfa268'].map((tone) => new Color(tone));
  group.add(land(tools, sand, 1.32, (x, z, into) => { into.copy(dry).lerp(warm, 0.5 + 0.5 * Math.sin(x * 0.6 + z * 1.1 + Math.sin(x * 0.3) * 2)).lerp(wetSand, MathUtils.smoothstep(-z, 2.7, 3.9) * (1 - MathUtils.smoothstep(sand(x, z), 0.1, 0.8))); }));

  // The sea climbs up the sand when a wave comes in.
  const level = { value: -0.3 };
  const horizon = { value: new Color('#c9eff0') };
  const sea = new Mesh(new PlaneGeometry(320, 190, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -97.4), new ShaderMaterial({
    uniforms: { time: air.time, level, horizon },
    vertexShader: 'varying vec3 vSpot; void main(){ vec4 at = modelMatrix * vec4(position, 1.); vSpot = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `varying vec3 vSpot; uniform float time; uniform float level; uniform vec3 horizon;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float depth = level - min(0., (vSpot.z + 2.6) * .13);
        float far = -vSpot.z;
        // Long flat strokes, wider far away.
        vec2 p = vec2(vSpot.x * .22, (vSpot.z + time * .5) * 1.1) / (1. + far * .035);
        float strokes = noise(p * vec2(1., 1.4)) * .6 + noise(p * vec2(2.6, 3.4) + 7.) * .4;
        vec3 color = mix(vec3(.42, .86, .84), vec3(.07, .55, .75), smoothstep(.05, 1.6, depth));
        color = mix(color, vec3(.03, .38, .66), smoothstep(12., 60., far));
        color += (floor(strokes * 5.) / 5. - .45) * .22;
        float crest = smoothstep(.74, .8, noise(vec2(vSpot.x * .3 + time * .1, vSpot.z * .9 + time * .55)));
        color = mix(color, vec3(.93, 1., 1.), crest * .75 * smoothstep(60., 14., far));
        // Foam where the water ends, and one line of it a little behind.
        float edge = depth + (noise(vec2(vSpot.x * 1.3, time * .3)) - .5) * .09;
        float foam = 1. - smoothstep(.05, .075, edge);
        foam = max(foam, smoothstep(.17, .19, edge) * (1. - smoothstep(.21, .235, edge)) * .8);
        color = mix(color, vec3(1.), foam);
        color = mix(color, horizon, smoothstep(70., 185., far) * .85);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  sea.position.y = level.value;
  group.add(sea, clouds(tools, [[-38, 12, -90, 1.9], [30, 10.5, -92, 1.6], [64, 14, -92, 2]]));

  const tufts = createGrass(air, small ? 50 : 130, (x, z) => x > 8.2 && x < 13 && z < 3 && z > -6, random);
  (tufts.material as Paint).color.set('#e6f08c');
  const roots = new Matrix4();
  const spot = new Vector3();
  for (let i = 0; i < tufts.count; i++) { tufts.getMatrixAt(i, roots); spot.setFromMatrixPosition(roots); roots.setPosition(spot.x, sand(spot.x, spot.z) - 0.04, spot.z); tufts.setMatrixAt(i, roots); }
  group.add(tufts);

  const striped = (colors: string[], count: number) => (x: number, z: number) => new Color(colors[Math.min(count - 1, Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * count)) % colors.length]);
  /** Colors whole faces, so stripes have clean edges. */
  const faces = (geometry: BufferGeometry, tone: (x: number, z: number, y: number) => Color) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const at = flat.getAttribute('position');
    const colors = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i += 3) {
      const mid = [0, 1, 2].reduce((sum, k) => [sum[0] + at.getX(i + k) / 3, sum[1] + at.getY(i + k) / 3, sum[2] + at.getZ(i + k) / 3], [0, 0, 0]);
      for (let k = 0; k < 3; k++) tone(mid[0], mid[2], mid[1]).toArray(colors, (i + k) * 3);
    }
    return flat.setAttribute('color', new BufferAttribute(colors, 3));
  };
  // Parasol and towel
  const parasol = new Group();
  const cloth = bright(paint(air, { map: brush, vertexColors: true, rim: 0.2 }), 1.3);
  cloth.side = DoubleSide;
  const shade = new Mesh(faces(new SphereGeometry(2.5, 40, 8, 0, Math.PI * 2, 0, Math.PI * 0.36), striped(['#2f8f8a', '#fff3dc'], 10)).scale(1, 0.72, 1).translate(0, -1.72, 0), cloth);
  const canopy = new Group();
  canopy.position.y = 3.95;
  canopy.add(solid(shade), new Mesh(new SphereGeometry(0.09, 10, 8).translate(0, 0.12, 0), paint(air, { color: '#e8622c' })));
  parasol.add(solid(new Mesh(new CylinderGeometry(0.055, 0.07, 4.1, 9).translate(0, 1.95, 0), paint(air, { map: brush, color: '#b98350' }))), canopy);
  parasol.rotation.z = 0.16;
  const towel = new Mesh(faces(new PlaneGeometry(1.7, 2.9, 4, 18).rotateX(-Math.PI / 2), (_x, z) => new Color(Math.floor((z + 1.45) / 0.323) % 2 ? '#fff6e6' : '#f07b2a')), bright(paint(air, { map: brush, vertexColors: true, rim: 0 }), 1.3));
  const weave = towel.geometry.getAttribute('position');
  for (let i = 0; i < weave.count; i++) weave.setY(i, 0.025 + 0.01 * Math.sin(weave.getZ(i) * 4));
  towel.receiveShadow = true;
  group.add(parasol, towel);

  // Sandcastle
  const castle = new Group();
  const packed = bright(paint(air, { map: brush, color: '#e9bd74', rim: 0.2 }), 1.25);
  const tower = (x: number, z: number, r: number, h: number) => [
    new CylinderGeometry(r * 0.88, r, h, 18).translate(x, h / 2, z), new CylinderGeometry(r * 1.06, r * 0.9, h * 0.14, 18).translate(x, h, z),
    ...Array.from({ length: 6 }, (_, i) => new CylinderGeometry(r * 0.17, r * 0.17, h * 0.16, 4).translate(x + Math.cos((i / 6) * 6.283) * r * 0.82, h * 1.12, z + Math.sin((i / 6) * 6.283) * r * 0.82)),
  ];
  castle.add(solid(new Mesh(mergeGeometries([...tower(0, 0, 0.52, 1.25), ...tower(-0.74, 0.2, 0.38, 0.82), ...tower(0.74, 0.22, 0.38, 0.86), lump(1.25, 4, 20).scale(1.05, 0.18, 0.7).translate(0, 0.02, 0.1)])!, packed)));
  castle.add(new Mesh(new CircleGeometry(0.17, 14, 0, Math.PI).scale(1, 1.4, 1).translate(0, 0.16, 0.54), paint(air, { color: '#a87338' })));
  const pole = new Mesh(new CylinderGeometry(0.018, 0.018, 0.66, 6).translate(0, 1.72, 0), paint(air, { color: '#8a5a38' }));
  const flag = new Mesh(new PlaneGeometry(0.36, 0.23, 5, 1).translate(0.18, 1.92, 0), paint(air, { color: '#f07b2a' }));
  (flag.material as Paint).side = DoubleSide;
  castle.add(pole, flag, createContact(glow, 1.5, 1, 0.3));
  group.add(castle);
  const bucket = new Group();
  const pail = paint(air, { map: brush, color: '#e2452f' });
  pail.side = DoubleSide;
  bucket.add(solid(new Mesh(new CylinderGeometry(0.33, 0.25, 0.52, 18, 1, true).translate(0, 0.27, 0), pail)), new Mesh(new TorusGeometry(0.31, 0.018, 6, 20, Math.PI).rotateX(0.9).translate(0, 0.52, 0), paint(air, { color: '#fff3dc' })), createContact(glow, 0.5, 0.45, 0.3));
  group.add(bucket);
  const shells = Array.from({ length: 9 }, (_, i) => {
    const shell = solid(new Mesh(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.16, 0.07, 0.13), paint(air, { color: ['#f7b7a3', '#d9c2ee', '#fff0dc'][i % 3] })));
    shell.position.set((random() - 0.5) * 17, 0.02, 2.4 + random() * 3);
    shell.rotation.y = random() * 7;
    group.add(shell);
    return shell;
  });

  // The beach ball
  const BALL = 0.52;
  const ball = new Group();
  const round = solid(new Mesh(faces(new SphereGeometry(BALL, 36, 20), (x, z, y) => (Math.abs(y) > BALL * 0.94 ? new Color('#fff8ea') : striped(['#e8452f', '#fff8ea', '#2f7fd0', '#fff8ea', '#ffc93c', '#fff8ea'], 6)(x, z))), bright(paint(air, { map: brush, vertexColors: true, rim: 0.3 }), 1.35)));
  // The side toward the sun makes the shadow, so no light leaks in where the ball touches the sand.
  (round.material as Material).shadowSide = FrontSide;
  ball.add(round);
  const under = createContact(glow, 0.8, 0.68, 0.6);
  group.add(ball, under);
  const drops = spray(random);
  group.add(drops.mesh);
  const roll = { home: new Vector3(), speed: new Vector3(), held: false };
  const bounce = (x = (random() - 0.5) * 1.4, y = 5.4) => { roll.held = false; roll.speed.set(x, y, 0); };
  let surge = 0;
  let coming = 0;
  const place: Place = {
    group, sky: { top: '#0d69ae', mid: '#2389c8', low: '#c9eff0' }, sun: { color: '#fff0c4', power: 3, from: [6, 12, 8] }, soft: { sky: '#d6f0ff', ground: '#f3cf90', power: 1.6 }, rim: '#fff3cc', fog: 0.006,
    spots: [{ at: ball.position, reach: 0.8, solid: true, tap: () => bounce() }, { at: castle.position, reach: 1.35, solid: true }, { at: parasol.position, reach: 0.5, solid: true }],
    splash: drops.splash, water: (_x, z) => z < -2.4 && level.value > shore(z),
    fit: (reach, phone) => {
      parasol.position.set(-reach * (phone ? 1.05 : 0.98), 0, phone ? -2.6 : -1.9);
      parasol.scale.setScalar(phone ? 0.86 : 1);
      towel.position.set(-reach * (phone ? 0.62 : 0.74), 0, phone ? -1.2 : -0.2);
      towel.rotation.y = 0.5;
      towel.visible = !phone;
      castle.position.set(reach * (phone ? 0.72 : 0.8), 0, phone ? -1.9 : -0.9);
      castle.scale.setScalar(phone ? 0.84 : 1.05);
      bucket.position.set(reach * (phone ? 1.05 : 1.12), 0, phone ? 1 : 0.5);
      roll.home.set(reach * (phone ? 0.3 : 0.16), BALL, phone ? 1.7 : 0.9);
      ball.position.copy(roll.home);
      roll.speed.set(0, 0, 0);
      shells.forEach((shell, i) => { shell.visible = !phone || i % 2 === 0; });
    },
    update: (clock, step) => {
      coming = MathUtils.damp(coming, surge, surge > coming ? 1.9 : 0.9, step);
      if (coming > surge - 0.02) surge = 0;
      level.value = -0.3 + 0.035 * Math.sin(clock * 0.7) + coming;
      sea.position.y = level.value;
      drops.update(clock, step);
      const cloth = flag.geometry.getAttribute('position');
      for (let i = 0; i < cloth.count; i++) cloth.setZ(i, Math.sin(clock * 5 - cloth.getX(i) * 12) * 0.05 * cloth.getX(i) * 4);
      cloth.needsUpdate = true;
      canopy.rotation.z = Math.sin(clock * 0.9) * 0.012;
      if (!roll.held) {
        roll.speed.y -= 11 * step;
        ball.position.addScaledVector(roll.speed, step);
        if (ball.position.y < BALL) { ball.position.y = BALL; roll.speed.y = Math.abs(roll.speed.y) > 1 ? Math.abs(roll.speed.y) * 0.62 : 0; roll.speed.x *= 0.82; roll.speed.z *= 0.82; }
        // On the ground it slowly rolls back to its place.
        if (roll.speed.y === 0) { roll.speed.x = MathUtils.damp(roll.speed.x, (roll.home.x - ball.position.x) * 0.7, 2, step); roll.speed.z = MathUtils.damp(roll.speed.z, (roll.home.z - ball.position.z) * 0.7, 2, step); }
      }
      round.rotation.z -= roll.speed.x * step * 1.5;
      round.rotation.x += roll.speed.z * step * 1.5 + step * 0.05;
      under.position.set(ball.position.x, 0.04, ball.position.z);
      const lift = 1 / (1 + (ball.position.y - BALL) * 0.6);
      under.scale.set(0.72 * lift, 1, 0.6 * lift);
    },
  };
  return { ...place, ball: ball.position, roll, bounce, castle: castle.position, towel, wave: () => { surge = 0.36; } };
}

export type Fall = Awaited<ReturnType<typeof createFall>>;
export type Winter = Awaited<ReturnType<typeof createWinter>>;
export type Spring = ReturnType<typeof createSpring>;
export type Summer = ReturnType<typeof createSummer>;
