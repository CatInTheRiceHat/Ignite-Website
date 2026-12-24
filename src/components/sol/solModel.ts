import {
  CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape,
  SphereGeometry, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3, type BufferGeometry, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mood } from '../../data/samples';

// Sol in 3D. The shape and colors were built from the logo, so the front view matches the drawings.
// One unit is half of Sol's width. Sol stands about 2.5 units tall and faces +z.
const NAVY = '#161b42';
const side = new Vector3(0, 0, 1);

export interface SolModel {
  root: Group;
  /** Changes the eyes, with a small pop. */
  feel: (mood: Mood) => void;
  hop: () => void;
  wave: () => void;
  /** Where the eyes look, from -1 to 1 on each axis. */
  look: (x: number, y: number) => void;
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
  gradient.addColorStop(0, 'rgba(18,14,34,1)');
  gradient.addColorStop(1, 'rgba(18,14,34,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export async function loadSol(): Promise<SolModel> {
  const [{ scene }, skin] = await Promise.all([new GLTFLoader().loadAsync('/sol/sol.glb'), new TextureLoader().loadAsync('/sol/skin.webp')]);
  skin.colorSpace = SRGBColorSpace;
  skin.flipY = false;
  skin.anisotropy = 8;

  const time = { value: 0 };
  const flame = new MeshStandardMaterial({ map: skin, emissiveMap: skin, emissive: new Color('#fff'), emissiveIntensity: 0.3, roughness: 0.6 });
  // The tips sway like a real flame. The face stays still. Positions in the file are divided by 2.4.
  flame.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = `uniform float time;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float tip = max(0., position.y - .46);
      transformed.x += (sin(time * 2.3 - position.y * 7.) * .22 + sin(time * 3.9 - position.y * 11.) * .07) * tip * tip * .8;
      transformed.z += cos(time * 1.9 - position.y * 6.) * .2 * tip * tip * .8;`);
  };
  const skinOnly = new MeshStandardMaterial({ map: skin, emissiveMap: skin, emissive: new Color('#fff'), emissiveIntensity: 0.3, roughness: 0.6 });
  const navy = new MeshStandardMaterial({ color: NAVY, emissive: new Color(NAVY), emissiveIntensity: 0.5, roughness: 0.3 });
  const white = new MeshBasicMaterial({ color: '#fffdf6' });
  const pink = new MeshStandardMaterial({ color: '#ff5d7e', emissive: new Color('#ff3b64'), emissiveIntensity: 0.4, roughness: 0.4 });
  const gold = new MeshStandardMaterial({ color: '#ffd23e', emissive: new Color('#ffb300'), emissiveIntensity: 0.45, roughness: 0.35 });

  const root = new Group();
  const body = new Group();
  root.add(body);
  const shadow = new Mesh(new CircleGeometry(1.15, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false }));
  shadow.position.y = -0.17;
  root.add(shadow);
  const parts = Object.fromEntries(['body', 'footL', 'footR', 'armL', 'armR', 'eyeL', 'eyeR'].map((name) => [name, scene.getObjectByName(name) as Mesh]));
  for (const name of ['body', 'footL', 'footR', 'armL', 'armR']) {
    const part = parts[name];
    part.material = name === 'body' ? flame : skinOnly;
    body.add(part);
  }
  const arms = ['armL', 'armR'].map((name, i) => ({ part: parts[name], rest: parts[name].quaternion.clone(), way: i ? 1 : -1 }));

  // Eyes: every feeling is a small set of shapes that sit on the face.
  const arc: [number, number][] = [[-0.1, -0.03], [-0.055, 0.035], [0, 0.055], [0.055, 0.035], [0.1, -0.03]];
  const eyes = ['eyeL', 'eyeR'].map((name, i) => {
    const file = parts[name];
    const socket = new Group();
    socket.position.copy(file.position);
    socket.quaternion.copy(file.quaternion);
    const face = new Group();
    socket.add(face);
    body.add(socket);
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
    draw('smile', [stroke(arc), navy, 0.02]);
    draw('closed', [stroke(arc.map(([x, y]) => [x, -y])), navy, 0.02]);
    draw('squeeze', [stroke([[-0.09 * inward, 0.085], [0.0, 0.043], [0.09 * inward, 0]]), navy, 0.025], [stroke([[-0.09 * inward, -0.085], [0, -0.043], [0.09 * inward, 0]]), navy, 0.025]);
    draw('round', [oval(0.115, 0.115, 0.03), navy, 0], [oval(0.08, 0.08, 0.03), white, 0.012]);
    draw('heart', [heart(0.115, 0.13), pink, 0.03]);
    draw('sparkle', [oval(0.1, 0.16, 0.036), navy, 0], [star(0.058, 0.05).translate(-0.022, 0.062, 0), white, 0.036], [oval(0.02, 0.02, 0.01).translate(0.034, -0.07, 0), white, 0.032]);
    file.removeFromParent();
    return { socket, face, looks, home: file.position.clone() };
  });

  // Hearts and stars that float around Sol for the big feelings.
  const spots = [[-1.12, 1.75], [-0.72, 2.3], [0.78, 2.35], [1.15, 1.8], [-1.3, 1.15], [1.3, 1.2]];
  const extras = { heart: new Group(), star: new Group() };
  for (const [kind, group] of Object.entries(extras)) {
    const geometry = kind === 'heart' ? heart(0.11, 0.35) : star(0.15, 0.22);
    spots.forEach(([x, y], i) => {
      const mesh = new Mesh(geometry, kind === 'heart' ? pink : gold);
      mesh.position.set(x, y, 0.25);
      mesh.userData = { y, size: i % 2 ? 0.75 : 1.1 };
      group.add(mesh);
    });
    group.scale.setScalar(0);
    root.add(group);
  }

  const eyeFor: Partial<Record<Mood, [string, string]>> = {
    laughing: ['squeeze', 'squeeze'], excited: ['smile', 'smile'], happy: ['smile', 'smile'], wink: ['open', 'smile'], love: ['heart', 'heart'],
    surprised: ['round', 'round'], idea: ['round', 'round'], awe: ['sparkle', 'sparkle'], sparkle: ['sparkle', 'sparkle'], sad: ['closed', 'closed'], shy: ['closed', 'closed'],
  };
  const gaze = { x: 0, y: 0, toX: 0, toY: 0 };
  const turn = new Quaternion();
  let now = 0;
  let mood: Mood = 'normal';
  let changed = -10;
  let hopped = -10;
  let waved = -10;
  let blink = 2.5;

  return {
    root,
    feel: (next) => {
      mood = next;
      changed = now;
      const keys = eyeFor[next] ?? ['open', 'open'];
      eyes.forEach(({ looks }, i) => { for (const key of Object.keys(looks)) looks[key].visible = key === keys[i]; });
    },
    hop: () => { hopped = now; },
    wave: () => { waved = now; },
    look: (x, y) => { gaze.toX = x; gaze.toY = y; },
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
      let up = 0;
      let squash = 0;
      if (t >= 0 && t < 1) {
        if (t < 0.16) squash = Math.sin((t / 0.16) * Math.PI) * 0.16;
        else if (t < 0.68) { const air = (t - 0.16) / 0.52; up = 4 * air * (1 - air); squash = -0.1 * Math.cos(air * Math.PI) ** 2; }
        else { const land = (t - 0.68) / 0.32; squash = Math.sin(land * Math.PI * 2.5) * 0.15 * (1 - land); }
      }
      body.position.y = up * 0.42;
      shadow.scale.setScalar(1 - up * 0.35);
      shadow.material.opacity = 0.7 * (1 - up * 0.5);
      const tall = 1 - squash + breath;
      body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));

      const hello = MathUtils.clamp(Math.min((clock - waved) / 0.25, (2 - (clock - waved)) / 0.3), 0, 1);
      arms.forEach(({ part, rest, way }) => {
        const lift = up * 1.15 + (way > 0 ? hello * (1.35 + Math.sin(clock * 13) * 0.32) : 0) + Math.sin(clock * 2.1 + way) * 0.05;
        part.quaternion.copy(rest).premultiply(turn.setFromAxisAngle(side, way * lift));
      });

      gaze.x = MathUtils.damp(gaze.x, gaze.toX, 9, step);
      gaze.y = MathUtils.damp(gaze.y, gaze.toY, 9, step);
      if (clock > blink + 0.16) blink = clock + 2 + Math.random() * 3.5;
      const shut = clock > blink ? Math.sin(((clock - blink) / 0.16) * Math.PI) : 0;
      const pop = 1 + Math.sin(MathUtils.clamp((clock - changed) / 0.3, 0, 1) * Math.PI) * 0.25;
      eyes.forEach(({ socket, face, looks, home }) => {
        socket.position.set(home.x + gaze.x * 0.045, home.y - gaze.y * 0.03, home.z);
        const canBlink = looks.open.visible || looks.sparkle.visible;
        face.scale.set(pop, pop * (canBlink ? 1 - shut * 0.92 : 1), 1);
      });

      for (const [kind, group] of Object.entries(extras)) {
        const on = kind === 'heart' ? mood === 'love' : mood === 'awe' || mood === 'sparkle';
        group.scale.setScalar(MathUtils.damp(group.scale.x, on ? 1 : 0, 9, step));
        group.visible = group.scale.x > 0.01;
        group.children.forEach((item, i) => {
          item.position.y = item.userData.y + Math.sin(clock * 2 + i * 1.7) * 0.07;
          item.rotation.y = Math.sin(clock * 1.6 + i) * 0.6;
          item.scale.setScalar(item.userData.size * (1 + Math.sin(clock * 3 + i * 2.1) * 0.12));
        });
      }
    },
    dispose: () => {
      root.traverse((item) => { if (item instanceof Mesh) item.geometry.dispose(); });
      for (const material of [flame, skinOnly, navy, white, pink, gold, shadow.material]) material.dispose();
      skin.dispose();
      shadow.material.map?.dispose();
    },
  };
}
