import {
  CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ExtrudeGeometry, Group, MathUtils, Matrix3, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape,
  SphereGeometry, SRGBColorSpace, Texture, TextureLoader, TubeGeometry, Vector3, type BufferGeometry, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mood } from '../../data/samples';
import { sceneBytes, sceneFile } from '../home/camp/kit';
import { breathe, inSteps } from '../home/camp/pace';
import { createMarks, type Mark } from './solMarks';

// Sol in 3D. The body, legs, arms and colors come from the approved Blender model that the videos use.
// One unit is half of Sol's width. Sol stands about 2.5 units tall and faces +z.
const NAVY = '#161b42';
const side = new Vector3(0, 0, 1);
const up = new Vector3(0, 1, 0);
const TURN = Math.PI * 2;
/** How far the eyes move when Sol looks to the side, up or down. */
const LOOK = { x: 0.045, y: 0.03 };
/** Where the soles of the feet are. */
export const SOL_FLOOR = -0.153;

/** Where one foot is in a step: how far forward, and how high. */
function footfall(phase: number): [number, number] {
  const u = phase - Math.floor(phase);
  if (u < 0.5) return [1 - 4 * u, 0];
  const v = (u - 0.5) * 2;
  return [2 * MathUtils.smoothstep(v, 0, 1) - 1, Math.sin(v * Math.PI) ** 0.8];
}

export interface SolModel {
  root: Group;
  /** Changes the face. Sol dips first, then bounces up with the new face on. */
  feel: (mood: Mood) => void;
  hop: () => void;
  wave: () => void;
  /** Where the eyes look, from -1 to 1 on each axis. */
  look: (x: number, y: number) => void;
  /** Raises an arm, and swings it forward, in radians. Both arms hang down on their own at 0. */
  arm: (which: 0 | 1, raised: number, forward?: number) => void;
  /** Tips the body sideways and forward, in radians. The feet stay where they are. */
  tilt: (sideways: number, forward: number) => void;
  /** Walks: `phase` counts pairs of steps, and `amount` goes from standing still (0) to a full waddle (1). */
  stride: (phase: number, amount: number) => void;
  /** The tips of the arms, to hold things. */
  hands: [Group, Group];
  /** Moves with the body. */
  body: Group;
  /** The signs next to Sol's head, such as the stars. Every update shows them again when the feeling has one. */
  marks: Group;
  /** How much Sol glows, and how much light Sol takes from the scene. */
  glow: (own: number, taken: number) => void;
  update: (clock: number, step: number) => void;
  dispose: () => void;
}

const stroke = (points: [number, number][], thick = 0.026) => {
  const curve = new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)));
  const ends = [points[0], points[points.length - 1]].map(([x, y]) => new SphereGeometry(thick, 10, 8).translate(x, y, 0));
  return mergeGeometries([new TubeGeometry(curve, 20, thick, 10), ...ends])!;
};
const oval = (rx: number, ry: number, rz: number) => new SphereGeometry(1, 28, 18).scale(rx, ry, rz);

function heart(size: number, depth: number) {
  const shape = new Shape().moveTo(0, -0.95).bezierCurveTo(-0.35, -0.6, -1, -0.15, -1, 0.35).bezierCurveTo(-1, 0.95, -0.25, 1.05, 0, 0.5)
    .bezierCurveTo(0.25, 1.05, 1, 0.95, 1, 0.35).bezierCurveTo(1, -0.15, 0.35, -0.6, 0, -0.95);
  return new ExtrudeGeometry(shape, { depth: 0.1, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 5, curveSegments: 14 }).center().scale(size, size, depth);
}

function star(size: number, depth: number) {
  const shape = new Shape().moveTo(0, 1.25);
  for (const [x, y] of [[0.8, 0], [0, -1.25], [-0.8, 0], [0, 1.25]]) shape.quadraticCurveTo(0.06 * Math.sign(x || shape.currentPoint.x), 0.06 * Math.sign(y || shape.currentPoint.y), x, y);
  return new ExtrudeGeometry(shape, { depth: 0.1, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 3, curveSegments: 10 }).center().scale(size, size, depth);
}

/** A soft dark spot for the ground under Sol. */
function softDot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

// Every Sol is made from the same file, so it is opened once. All of them share its shapes, their colors and the measured face.
const kept = new Map<string, Promise<unknown>>();
const once = <T>(name: string, get: () => Promise<T>) => {
  const known = kept.get(name) as Promise<T> | undefined;
  if (known) return known;
  const got = get();
  kept.set(name, got);
  got.catch(() => kept.delete(name));
  return got;
};
const openSol = () => once('sol', async () => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await sceneBytes('/sol/sol.glb'), '')).scene);
/** The colors of Sol. The browser unpacks the picture on the side, so the page does not wait for it. */
const openSkin = (path: string) => once(path, async () => {
  const bytes = await sceneBytes(path);
  const skin = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { colorSpaceConversion: 'none' }).then((picture) => new Texture(picture), () => new TextureLoader().loadAsync(sceneFile(path)));
  skin.colorSpace = SRGBColorSpace;
  skin.flipY = false;
  skin.anisotropy = 8;
  skin.needsUpdate = true;
  return skin;
});
const shapes = new Map<string, BufferGeometry>();
const shape = (name: string, make: () => BufferGeometry) => { const known = shapes.get(name) ?? make(); shapes.set(name, known); return known; };

/** Where the skin of `body` is at each spot, seen from the front, and which way it faces there. */
function skinAt(body: Mesh, spots: [number, number][]) {
  const place = new Matrix4().compose(body.position, body.quaternion, body.scale);
  const lean = new Matrix3().getNormalMatrix(place);
  const [spot, normal, index] = [body.geometry.getAttribute('position'), body.geometry.getAttribute('normal'), body.geometry.getIndex()!];
  const flat = new Float32Array(spot.count * 3);
  const at = new Vector3();
  for (let i = 0; i < spot.count; i++) at.fromBufferAttribute(spot, i).applyMatrix4(place).toArray(flat, i * 3);
  const hits = spots.map(() => ({ z: -Infinity, corners: [0, 0, 0], parts: [0, 0, 0] }));
  const [left, right, low, high] = [Math.min(...spots.map(([x]) => x)), Math.max(...spots.map(([x]) => x)), Math.min(...spots.map(([, y]) => y)), Math.max(...spots.map(([, y]) => y))];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const [a, b, c] = corners.map((corner) => corner * 3);
    const [ax, ay, bx, by, cx, cy] = [flat[a], flat[a + 1], flat[b], flat[b + 1], flat[c], flat[c + 1]];
    if (Math.max(ax, bx, cx) < left || Math.min(ax, bx, cx) > right || Math.max(ay, by, cy) < low || Math.min(ay, by, cy) > high) continue;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    // Turned away from the front
    if (area <= 0) continue;
    spots.forEach(([x, y], k) => {
      const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area;
      const v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area;
      const w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) return;
      const z = u * flat[a + 2] + v * flat[b + 2] + w * flat[c + 2];
      if (z > hits[k].z) hits[k] = { z, corners, parts: [u, v, w] };
    });
  }
  return hits.map(({ z, corners, parts }) => {
    if (z === -Infinity) return null;
    const facing = new Vector3();
    corners.forEach((corner, i) => facing.addScaledVector(at.fromBufferAttribute(normal, corner), parts[i]));
    return { z, normal: facing.applyMatrix3(lean).normalize() };
  });
}
let faceSlides: { x: number; y: number; z: number }[][][] | null = null;

/** Sol, or one of the Campfire teams: Forgelings are red and Lanternlings are gold. Candlelings look like Sol. */
export async function loadSol(team?: 'forge' | 'lantern'): Promise<SolModel> {
  const [scene, skin] = await Promise.all([openSol(), openSkin(`/sol/skin${team ? `-${team}` : ''}.webp`)]);
  await breathe();

  const time = { value: 0 };
  const gloom = { value: 0 };
  const blush = { value: 0 };
  // No shiny spots anywhere on Sol.
  const matte = (shader: { fragmentShader: string }) => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight -= totalSpecular;\n#include <opaque_fragment>'); };
  const flame = new MeshStandardMaterial({ map: skin, emissiveMap: skin, emissive: new Color('#fff'), emissiveIntensity: 0.3, roughness: 1 });
  // The tips sway like a real flame. The face stays still. Positions in the file are divided by 2.4.
  flame.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time, gloom, blush });
    shader.vertexShader = `uniform float time; varying vec3 vSpot;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSpot = position;
      float tip = max(0., position.y - .46);
      transformed.x += (sin(time * 2.3 - position.y * 7.) * .22 + sin(time * 3.9 - position.y * 11.) * .07) * tip * tip * .8;
      transformed.z += cos(time * 1.9 - position.y * 6.) * .2 * tip * tip * .8;`);
    // The worried shade runs down from the tip, with thin lines above one eye. The blush sits under the eyes.
    shader.fragmentShader = `uniform float gloom; uniform float blush; varying vec3 vSpot;
      const vec2 hang[7] = vec2[7](vec2(.4067, .0692), vec2(.4215, .1039), vec2(.4153, .0853), vec2(.424, .1008), vec2(.4178, .0779), vec2(.4265, .0989), vec2(.4166, .0643));
${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      float down = clamp((.968 - vSpot.y) / .866, 0., 1.);
      float dusk = gloom * .96 * (1. - down * down * (1.9 - .88 * down));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0029, .0094, .2176), dusk);
      float flush = 0.; float line = 0.;
      if (vSpot.z > 0.) {
        float cheek = length((vec2(abs(vSpot.x), vSpot.y) - vec2(.1404, .1646)) / vec2(.0334, .0148)) - 1.;
        flush = blush * clamp(.5 - cheek / max(fwidth(cheek), .25), 0., 1.);
        float which = clamp(floor((vSpot.x + .1688) / .02102 + .5), 0., 6.);
        vec2 one = hang[int(which)];
        vec2 off = vec2(abs(vSpot.x + .1688 - which * .02102) - .0037, abs(vSpot.y - one.x + one.y * .5) - one.y * .5);
        float beside = max(off.x, off.y);
        line = gloom * clamp(.5 - beside / max(fwidth(vSpot.x), 1e-5), 0., 1.);
      }
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.935, .268, .237), flush), vec3(.0112, .0132, .148), line);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * vec3(.012, .02, .32), dusk);
      totalEmissiveRadiance = mix(mix(totalEmissiveRadiance, emissive * vec3(.935, .268, .237), flush), emissive * vec3(.0112, .0132, .148), line);`);
    matte(shader);
  };
  const skinOnly = new MeshStandardMaterial({ map: skin, emissiveMap: skin, emissive: new Color('#fff'), emissiveIntensity: 0.3, roughness: 1 });
  const navy = new MeshStandardMaterial({ color: NAVY, emissive: new Color(NAVY), emissiveIntensity: 0.5, roughness: 1 });
  const white = new MeshBasicMaterial({ color: '#fffdf6' });
  const pink = new MeshStandardMaterial({ color: '#ff5d7e', emissive: new Color('#ff3b64'), emissiveIntensity: 0.4, roughness: 1 });
  for (const material of [skinOnly, navy, pink]) material.onBeforeCompile = matte;

  const root = new Group();
  // The whole of Sol hops and squashes. The torso can also rock and lean over the feet.
  const body = new Group();
  const torso = new Group();
  root.add(body);
  body.add(torso);
  // A little above the ground: at the same height the two would flicker through each other.
  const shadow = new Mesh(new CircleGeometry(1.15, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  shadow.position.y = SOL_FLOOR + 0.02;
  root.add(shadow);
  const parts = Object.fromEntries(['body', 'footL', 'footR', 'armL', 'armR', 'eyeL', 'eyeR'].map((name) => [name, scene.getObjectByName(name)!.clone() as Mesh]));
  for (const name of ['body', 'footL', 'footR', 'armL', 'armR']) {
    const part = parts[name];
    part.material = name === 'body' ? flame : skinOnly;
    (name.startsWith('foot') ? body : torso).add(part);
  }
  const feet = ['footL', 'footR'].map((name) => ({ part: parts[name], home: parts[name].position.clone() }));
  const arms = ['armL', 'armR'].map((name, i) => {
    const way = i ? 1 : -1;
    const hand = new Group();
    // The file is 2.4 times smaller than Sol, so what a hand holds is made bigger again here.
    hand.position.set(way * 0.27, -0.17, 0).divideScalar(2.4);
    hand.scale.setScalar(1 / 2.4);
    parts[name].add(hand);
    return { part: parts[name], hand, way, raised: 0, forward: 0, toRaised: 0, toForward: 0 };
  });

  // Eyes: every feeling is a small set of shapes that sit on the face.
  const arc: [number, number][] = [[-0.1, -0.03], [-0.055, 0.035], [0, 0.055], [0.055, 0.035], [0.1, -0.03]];
  const eyes = await inSteps(['eyeL', 'eyeR'], (name, i) => {
    const file = parts[name];
    const socket = new Group();
    socket.position.copy(file.position);
    socket.quaternion.copy(file.quaternion);
    const face = new Group();
    socket.add(face);
    torso.add(socket);
    const inward = i ? -1 : 1;
    const looks: Record<string, Object3D> = {};
    const draw = (key: string, ...parts: [BufferGeometry, MeshBasicMaterial | MeshStandardMaterial, number][]) => {
      const look = new Group();
      parts.forEach(([geometry, material, z]) => { const mesh = new Mesh(geometry, material); mesh.position.z = z; look.add(mesh); });
      look.visible = key === 'open';
      looks[key] = look;
      face.add(look);
    };
    draw('open', [file.geometry, navy, 0]);
    draw('smile', [shape('smile', () => stroke(arc)), navy, 0.02]);
    draw('closed', [shape('closed', () => stroke(arc.map(([x, y]) => [x, -y]))), navy, 0.02]);
    draw('squeeze', ...[1, -1].map((half): [BufferGeometry, MeshStandardMaterial, number] => [shape(`squeeze ${inward} ${half}`, () => stroke([[-0.09 * inward, 0.085 * half], [0, 0.043 * half], [0.09 * inward, 0]])), navy, 0.025]));
    draw('round', [shape('round', () => oval(0.13, 0.13, 0.03)), navy, 0], [shape('pupil', () => oval(0.081, 0.081, 0.03)), white, 0.012]);
    // Determined: the round eyes, cut in half and tipped down toward the middle.
    draw('stern', ...([[0.13, 0.12, navy, 0], [0.081, -0.14, white, 0.026]] as const).map(([radius, cut, material, z]): [BufferGeometry, MeshBasicMaterial | MeshStandardMaterial, number] => {
      const start = Math.asin(cut);
      const half = () => new ExtrudeGeometry(new Shape().absarc(0, 0, 0.13 * (radius / 0.13), start, Math.PI - start, true).closePath(), { depth: 0.012, bevelSize: 0.008, bevelOffset: -0.008, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 20 });
      return [shape(`stern ${inward} ${radius}`, () => half().rotateZ(-0.42 * inward).translate(0, 0.039, 0)), material, z];
    }));
    draw('heart', [shape('heart', () => heart(0.115, 0.13)), pink, 0.03]);
    draw('sparkle', [shape('sparkle', () => oval(0.1, 0.16, 0.036)), navy, 0], [shape('star', () => star(0.058, 0.05).translate(-0.022, 0.062, 0)), white, 0.036], [shape('dot', () => oval(0.02, 0.02, 0.01).translate(0.034, -0.07, 0)), white, 0.032]);
    file.removeFromParent();
    return { socket, face, looks, home: file.position.clone(), rest: file.quaternion.clone() };
  });

  // The face is round. For nine places each eye can look, find where the skin is and how it leans, so the eyes slide over it and never sink in.
  const slides = faceSlides ??= eyes.map(({ home }) => {
    const found = skinAt(parts.body, [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x): [number, number] => [home.x + x * LOOK.x, home.y - y * LOOK.y])));
    const rest = found[4];
    return [-1, 0, 1].map((y) => [-1, 0, 1].map((x) => {
      const spot = found[(y + 1) * 3 + x + 1];
      const tip = rest && spot ? new Quaternion().setFromUnitVectors(rest.normal, spot.normal) : new Quaternion();
      return { z: rest && spot ? spot.z - rest.z : 0, x: tip.x, y: tip.y };
    }));
  });
  /** Blends the four nearest of the nine places. */
  const slide = (eye: number, key: 'x' | 'y' | 'z') => {
    const [x, y] = [MathUtils.clamp(gaze.x, -1, 1) + 1, MathUtils.clamp(gaze.y, -1, 1) + 1];
    const [i, j] = [Math.min(1, Math.floor(x)), Math.min(1, Math.floor(y))];
    const row = (at: number) => MathUtils.lerp(slides[eye][at][i][key], slides[eye][at][i + 1][key], x - i);
    return MathUtils.lerp(row(j), row(j + 1), y - j);
  };

  await breathe();
  const marks = await createMarks();
  torso.add(marks.group);

  // What each feeling looks like. It follows public/assets/Expressions.png: two eyes, and maybe a sign, a blush or the worried shade.
  const faces: Record<Mood, { eyes: [string, string]; mark?: Mark; blush?: true; gloom?: true }> = {
    normal: { eyes: ['open', 'open'] }, surprised: { eyes: ['round', 'round'] }, sparkle: { eyes: ['sparkle', 'sparkle'] },
    worried: { eyes: ['open', 'open'], gloom: true }, determined: { eyes: ['stern', 'stern'] }, sad: { eyes: ['closed', 'closed'] },
    happy: { eyes: ['smile', 'smile'] }, excited: { eyes: ['smile', 'smile'], mark: 'burst' }, laughing: { eyes: ['squeeze', 'squeeze'], mark: 'burst' },
    awe: { eyes: ['sparkle', 'sparkle'], mark: 'stars' }, love: { eyes: ['heart', 'heart'], blush: true }, wink: { eyes: ['open', 'smile'] },
    shy: { eyes: ['open', 'open'], blush: true }, idea: { eyes: ['round', 'round'], mark: 'bulb' }, thinking: { eyes: ['open', 'open'], mark: 'dots' },
    confused: { eyes: ['open', 'open'], mark: 'question' },
  };
  const gaze = { x: 0, y: 0, toX: 0, toY: 0 };
  const turn = new Quaternion();
  const lean = { x: 0, z: 0, toX: 0, toZ: 0 };
  const walk = { phase: 0, amount: 0 };
  let now = 0;
  let mood: Mood = 'normal';
  let next: Mood = 'normal';
  let swap = -10;
  let hopped = -10;
  let waved = -10;
  let blink = 2.5;
  const wear = (feeling: Mood) => {
    mood = feeling;
    const face = faces[feeling];
    eyes.forEach(({ looks }, i) => { for (const key of Object.keys(looks)) looks[key].visible = key === face.eyes[i]; });
    marks.show(face.mark);
  };

  return {
    root,
    feel: (feeling) => {
      if (feeling === next) return;
      next = feeling;
      swap = now + 0.12;
    },
    hop: () => { hopped = now; },
    wave: () => { waved = now; },
    look: (x, y) => { gaze.toX = x; gaze.toY = y; },
    arm: (which, raised, forward = 0) => { arms[which].toRaised = raised; arms[which].toForward = forward; },
    tilt: (sideways, forward) => { lean.toZ = sideways; lean.toX = forward; },
    stride: (phase, amount) => { walk.phase = phase; walk.amount = amount; },
    hands: [arms[0].hand, arms[1].hand],
    body,
    marks: marks.group,
    glow: (own, taken) => {
      for (const material of [flame, skinOnly]) { material.emissiveIntensity = own; material.color.setScalar(taken); }
      eyes.forEach(({ looks }) => { (looks.round.children[1] as Mesh<BufferGeometry, MeshBasicMaterial>).material.color.set('#fffdf6').multiplyScalar(Math.min(1, own + taken)); });
    },
    update: (clock, step) => {
      now = clock;
      time.value = clock;
      const breath = Math.sin(clock * 2.1) * 0.012;

      // A hop: crouch, stretch on the way up, squash on landing.
      const t = (clock - hopped) / 0.95;
      let height = 0;
      let squash = 0;
      if (t >= 0 && t < 1) {
        if (t < 0.16) squash = Math.sin((t / 0.16) * Math.PI) * 0.16;
        else if (t < 0.68) { const air = (t - 0.16) / 0.52; height = 4 * air * (1 - air); squash = -0.1 * Math.cos(air * Math.PI) ** 2; }
        else { const land = (t - 0.68) / 0.32; squash = Math.sin(land * Math.PI * 2.5) * 0.15 * (1 - land); }
      }
      // A new feeling: dip, change the face at the bottom, then spring back up. During a hop, only a little.
      const since = clock - swap;
      if (since >= 0 && mood !== next) wear(next);
      if (since > -0.12 && since < 1) squash += 0.17 * (t >= 0 && t < 1 ? 0.3 : 1) * (since < 0 ? MathUtils.smoothstep(since, -0.12, 0) : Math.exp(-9 * since) * Math.cos(TURN * 3.2 * since));
      // A walk: rock over the foot that is down, and rise a little on every step.
      const { phase, amount } = walk;
      const over = Math.cos(TURN * (phase - 0.25));
      const beat = Math.cos(2 * TURN * (phase - 0.25));
      const lead = Math.cos(TURN * phase);
      squash -= 0.03 * beat * amount;
      feet.forEach(({ part, home }, i) => {
        const [along, lift] = footfall(phase + i * 0.5);
        part.position.set(home.x, home.y + lift * 0.13 * amount, home.z + along * 0.19 * amount);
        part.rotation.x = -along * 0.28 * amount;
      });
      lean.x = MathUtils.damp(lean.x, lean.toX, 8, step);
      lean.z = MathUtils.damp(lean.z, lean.toZ, 8, step);
      torso.position.y = 0.07 * (0.5 + 0.5 * beat) * amount;
      torso.rotation.set(lean.x + 0.035 * amount, 0.105 * lead * amount, lean.z - 0.087 * over * amount);

      body.position.y = height * 0.42;
      shadow.scale.setScalar(1 - height * 0.35);
      shadow.material.opacity = 0.5 * (1 - height * 0.5);
      const tall = 1 - squash + breath;
      body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));

      const hello = MathUtils.clamp(Math.min((clock - waved) / 0.25, (2 - (clock - waved)) / 0.3), 0, 1);
      arms.forEach((arm) => {
        const { part, way } = arm;
        arm.raised = MathUtils.damp(arm.raised, arm.toRaised, 11, step);
        arm.forward = MathUtils.damp(arm.forward, arm.toForward, 11, step);
        const wave = way > 0 ? hello : 0;
        // A hop throws the arms up too, but an arm never folds back past the shoulder.
        const lift = Math.min(1.7, height * 1.15 * (1 - wave) + arm.raised * (1 - wave) + wave * (1.3 + Math.sin(clock * 13) * 0.36) + Math.sin(clock * 2.1 + way) * 0.05);
        part.quaternion.setFromAxisAngle(up, -way * (arm.forward * (1 - wave) - way * 0.42 * lead * amount));
        part.quaternion.multiply(turn.setFromAxisAngle(side, way * lift));
      });

      gaze.x = MathUtils.damp(gaze.x, gaze.toX, 9, step);
      gaze.y = MathUtils.damp(gaze.y, gaze.toY, 9, step);
      if (clock > blink + 0.16) blink = clock + 2 + Math.random() * 3.5;
      const shut = clock > blink ? Math.sin(((clock - blink) / 0.16) * Math.PI) : 0;
      const pop = 1 + (since >= 0 ? 0.28 * Math.exp(-10 * since) * Math.cos(TURN * 2.4 * since) : 0);
      eyes.forEach(({ socket, face, looks, home, rest }, i) => {
        socket.position.set(home.x + gaze.x * LOOK.x, home.y - gaze.y * LOOK.y, home.z + slide(i, 'z'));
        socket.quaternion.set(slide(i, 'x'), slide(i, 'y'), 0, 1).normalize().multiply(rest);
        const canBlink = looks.open.visible || looks.sparkle.visible;
        face.scale.set(pop, pop * (canBlink ? 1 - shut * 0.92 : 1), 1);
      });

      gloom.value = MathUtils.damp(gloom.value, faces[mood].gloom ? 1 : 0, 9, step);
      blush.value = MathUtils.damp(blush.value, faces[mood].blush ? 1 : 0, 9, step);
      marks.update(clock, step);
    },
    dispose: () => {
      root.traverse((item) => { if (item instanceof Mesh) item.geometry.dispose(); });
      marks.dispose();
      for (const material of [flame, skinOnly, navy, white, pink, shadow.material]) material.dispose();
      skin.dispose();
      shadow.material.map?.dispose();
    },
  };
}