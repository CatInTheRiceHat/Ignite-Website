import {
  BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, SphereGeometry, TubeGeometry,
  Vector2, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smooth } from '../home/camp/kit';
import { breathe } from '../home/camp/pace';

// The signs that float next to Sol, like the light bulb for an idea. Their shapes, places and movement come from the
// approved Blender model behind public/assets/Expressions.png, so they match that sheet. All are solid, with a dark edge.
export type Mark = 'stars' | 'burst' | 'bulb' | 'dots' | 'question';

const TURN = Math.PI * 2;
// The sheet measures in meters and draws every mark 1.4 times bigger. Sol is 2.469 units per meter here.
const M = 2.469 * 1.4;
const EDGE = 0.019;
type Part = [solid: BufferGeometry, edge: BufferGeometry | null, material: Material];

// Every Sol has the same signs, so each shape is made only once.
const kept = new Map<string, [BufferGeometry, BufferGeometry]>();
const once = (name: string, make: () => [BufferGeometry, BufferGeometry]) => { const shape = kept.get(name) ?? make(); kept.set(name, shape); return shape; };

/** Where something sits around Sol: 1 across is Sol's side, 1 up is the tip of the flame. */
const spot = (across: number, up: number) => new Vector3(across, up * 2.325, 0.45);

/** A flat shape blown up into a pillow. The second one is a little bigger all around, for the edge. */
function pillow(shape: Shape, thick: number, round: number): [BufferGeometry, BufferGeometry] {
  const make = (grow: number) => new ExtrudeGeometry(shape, { depth: thick * 0.3, bevelSize: round, bevelOffset: grow - round, bevelThickness: thick * 0.35 + grow, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -thick * 0.15);
  return [make(0), make(EDGE)];
}

/** A round line through some points. */
function rope(points: [number, number][], thick: number): [BufferGeometry, BufferGeometry] {
  const path = points.map(([x, y]) => new Vector3(x * M, y * M, 0));
  const make = (radius: number) => mergeGeometries([new TubeGeometry(new CatmullRomCurve3(path), points.length * 4, radius, 10), ...[path[0], path[path.length - 1]].map((at) => new SphereGeometry(radius, 12, 9).translate(at.x, at.y, 0))])!;
  return [make(thick * M), make(thick * M + EDGE)];
}
const ball = (radius: number, x = 0, y = 0): [BufferGeometry, BufferGeometry] => {
  const make = (grow: number) => new SphereGeometry(radius * M + grow, 24, 16).scale(1, 1, 0.6).translate(x * M, y * M, 0);
  return [make(0), make(EDGE)];
};

/** A star with four soft points, blown up like a little balloon, with a flat dark plate behind it as the edge. */
function star(radius: number): [BufferGeometry, BufferGeometry] {
  const r = radius * M;
  const tips = [[0, r], [-0.8 * r, 0], [0, -r], [0.8 * r, 0]];
  let line = tips.flatMap(([x, y], i) => { const [nextX, nextY] = tips[(i + 1) % 4]; return [new Vector2(x, y), new Vector2((x + nextX) * 0.2, (y + nextY) * 0.2)]; });
  // Cutting every corner a few times makes it round.
  for (let k = 0; k < 4; k++) line = line.flatMap((at, i) => { const next = line[(i + 1) % line.length]; return [at.clone().lerp(next, 0.25), at.clone().lerp(next, 0.75)]; });
  const grow = r / Math.max(...line.map((at) => at.y));
  line.forEach((at) => at.multiplyScalar(grow));
  const wider = line.map((at, i) => {
    const along = line[(i + 1) % line.length].clone().sub(line[(i + line.length - 1) % line.length]).normalize();
    return new Vector2(at.x + along.y * EDGE, at.y - along.x * EDGE);
  });
  const rings = 8;
  const spots: number[] = [];
  const faces: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const angle = (ring / rings) * Math.PI * 0.5;
    for (const at of line) spots.push(at.x * Math.cos(angle), at.y * Math.cos(angle), Math.sin(angle) * r * 0.34);
  }
  for (let ring = 0; ring < rings; ring++) for (let i = 0; i < line.length; i++) {
    const [here, side] = [ring * line.length + i, ring * line.length + ((i + 1) % line.length)];
    faces.push(here, side, side + line.length, here, side + line.length, here + line.length);
  }
  const solid = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(spots), 3)).setIndex(faces);
  smooth(solid);
  // The edge material only draws back sides, so the plate is turned around.
  return [solid, new ShapeGeometry(new Shape(wider)).rotateY(Math.PI).translate(0, 0, -0.01)];
}

/** One dash of a burst: thin near Sol, thick and round at the far end. */
function dash(angle: number, from: number, to: number) {
  const [near, far] = [0.0055 * M, 0.0185 * M];
  const shape = new Shape().absarc(to * M, 0, far, -Math.PI / 2, Math.PI / 2, false).absarc(from * M, 0, near, Math.PI / 2, Math.PI * 1.5, false);
  const [solid, edge] = pillow(shape, 0.09, 0.016);
  return [solid.rotateZ(angle), edge.rotateZ(angle)] as [BufferGeometry, BufferGeometry];
}

export async function createMarks() {
  const lit = (color: string, own = 0.7) => new MeshStandardMaterial({ color, emissive: new Color(color), emissiveIntensity: own, roughness: 1 });
  const [yellow, navy, grey, white] = [lit('#ffd124'), lit('#262a4a', 0.35), lit('#7a7d94', 0.25), lit('#fffaf0')];
  const edge = new MeshBasicMaterial({ color: '#262a4a', side: BackSide });
  // The dark signs get a light edge instead, or nobody would see them at night.
  const pale = new MeshBasicMaterial({ color: '#fff3dc', side: BackSide });
  const group = new Group();
  const marks: { kind: Mark; item: Group; home: Vector3; order: number }[] = [];
  const add = (kind: Mark, home: Vector3, parts: Part[]) => {
    const item = new Group();
    for (const [solid, rim, material] of parts) { item.add(new Mesh(solid, material)); if (rim) item.add(new Mesh(rim, material === navy ? pale : edge)); }
    item.position.copy(home);
    group.add(item);
    marks.push({ kind, item, home, order: marks.filter((mark) => mark.kind === kind).length });
  };

  for (const [x, y, radius] of [[-1.14, 1, 0.11], [1.19, 0.9, 0.085], [-1.3, 0.52, 0.068], [1.3, 0.45, 0.098], [-0.6, 1.21, 0.058], [0.7, 1.22, 0.072]]) { add('stars', spot(x, y), [[...once(`star ${radius}`, () => star(radius)), yellow]]); await breathe(); }
  for (const way of [-1, 1]) {
    add('burst', spot(0.62 * way, 0.8), ([[110, 0.03, 0.115], [135, 0.036, 0.165], [160, 0.03, 0.115]] as const)
      .map(([angle, from, to]) => [...once(`dash ${way} ${angle}`, () => dash(MathUtils.degToRad(way < 0 ? angle : 180 - angle), from, to)), yellow]));
    await breathe();
  }
  const base = new Shape().moveTo(-0.024 * M, -0.09 * M).lineTo(0.024 * M, -0.09 * M).lineTo(0.043 * M, -0.03 * M).lineTo(-0.043 * M, -0.03 * M).closePath();
  add('bulb', spot(0.74, 0.97), [
    [...once('base', () => pillow(base, 0.16, 0.012)), grey],
    [...once('bulb', () => ball(0.062, 0, 0.022)), yellow],
    [new SphereGeometry(1, 16, 12).scale(0.014 * M, 0.022 * M, 0.02).translate(-0.024 * M, 0.04 * M, 0.115), null, white],
    ...([[[0, 0.112], [0, 0.15]], [[-0.074, 0.082], [-0.102, 0.108]], [[0.074, 0.082], [0.102, 0.108]]] as [number, number][][]).map((line, i): Part => [...once(`ray ${i}`, () => rope(line, 0.01)), yellow]),
  ]);
  await breathe();
  for (const i of [0, 1, 2]) add('dots', spot(0.7 + 0.27 * i, 1.1 + 0.045 * i), [[...once(`dot ${i}`, () => ball(0.017 + 0.004 * i)), navy]]);
  const hook = Array.from({ length: 13 }, (_, i): [number, number] => { const angle = MathUtils.degToRad(165 - (235 * i) / 12); return [0.045 * Math.cos(angle), 0.06 + 0.045 * Math.sin(angle)]; });
  add('question', spot(0.98, 1.13), [[...once('hook', () => rope([...hook, [0.002, -0.022]], 0.015)), navy], [...once('point', () => ball(0.021, 0, -0.07)), navy]]);

  // The signs always face the person looking, also when Sol turns away. The camera is known once something was drawn.
  const toward = new Quaternion();
  const turned = new Quaternion();
  group.traverse((part) => { if (part instanceof Mesh) part.onBeforeRender = (_renderer, _scene, camera) => { camera.getWorldQuaternion(toward); }; });

  let shown: Mark | undefined;
  let size = 0;
  return {
    group,
    show: (kind?: Mark) => { if (kind !== shown) { shown = kind; size = 0; } },
    update: (clock: number, step: number) => {
      size = MathUtils.damp(size, shown ? 1 : 0, 11, step);
      group.visible = Boolean(shown);
      if (!shown) return;
      if (group.parent) group.quaternion.copy(group.parent.getWorldQuaternion(turned).invert().multiply(toward));
      for (const { kind, item, home, order } of marks) {
        item.visible = kind === shown;
        if (!item.visible) continue;
        let grow = 1;
        if (kind === 'stars') grow = 0.8 + 0.26 * Math.abs(Math.sin(TURN * (0.55 * clock + 0.19 * order)));
        if (kind === 'burst') grow = 0.93 + 0.15 * Math.sin(TURN * (1.1 * clock + 0.5 * order));
        if (kind === 'bulb') grow = 1 + 0.08 * Math.sin(TURN * 1.2 * clock);
        if (kind === 'dots') grow = MathUtils.smoothstep(((0.7 * clock) % 1) * 4, order + 0.5, order + 0.8);
        if (kind === 'question') item.rotation.z = 0.22 * Math.sin(TURN * 0.8 * clock);
        item.position.set(home.x, home.y, home.z);
        item.scale.setScalar(Math.max(0.001, grow * size));
      }
    },
    dispose: () => {
      group.traverse((part) => { if (part instanceof Mesh) part.geometry.dispose(); });
      for (const material of [yellow, navy, grey, white, edge, pale]) material.dispose();
    },
  };
}