import {
  AmbientLight, BoxGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, FogExp2, Group, MathUtils, Mesh, MeshBasicMaterial,
  Path, PlaneGeometry, PointLight, Shape, ShapeGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import type { Mood } from '../../data/samples';
import { loadSol, SOL_FLOOR, type SolModel } from '../sol/solModel';
import {
  brushTexture, createAir, createContact, createForest, createGlow, createSky, createStars, glowTexture, model, paint, prop, seeded, type Tree,
} from './camp/kit';
import { createStage } from './camp/stage';

// Sol's desk, behind the words of "Meet Sol". Each of the four buttons gives Sol something else to do. The board beside Sol is
// ordinary page content (MeetSol.tsx), so its words stay flat and sharp.
const SOL = new Vector3(-2.2, 0, 0.1);
/** The part of the desk that must always be in the picture, from left to right. The board covers the right end of it. */
const [LEFT, RIGHT] = [-4.7, 3.4];

export interface Desk {
  /** Which of the four buttons is pressed. */
  act: (index: number) => void;
  dispose: () => void;
}

/** Builds the desk inside `canvas`. `wordsFrom` says where the words start, in pixels from the left. Fails when the browser has no WebGL. */
export async function createDesk(canvas: HTMLCanvasElement, wordsFrom: () => number): Promise<Desk> {
  const [lampModel, clockModel, bookModel, pine, pineFar] = await Promise.all(
    ['desk-lamp', 'clock', 'book', 'pine', 'pine-far'].map(model));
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

  const at = { act: 0, since: 0 };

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
    if (sol) {
      const writing = at.act === 2 && clock - at.since < 3;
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
      const toCard = at.act === 3 ? 0.12 : writing ? 0.62 : 0.34;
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
      // The words start at `edge`, so the desk between LEFT and RIGHT fills the space before them.
      const edge = MathUtils.clamp(wordsFrom(), 200, width);
      // The top of the window always fits, with only a little wall above it. When the words are below the desk, Sol stands in the middle.
      const alone = edge >= width - 1;
      const scale = Math.min(edge / (alone ? 5.3 : RIGHT - LEFT), 132, height / 6.05);
      const far = 12;
      const middle = alone ? SOL.x - 0.1 : RIGHT - edge / scale + width / scale / 2;
      const high = -1.05 + height / scale / 2;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(height / scale / 2 / far));
      aimAt.set(middle, high, 0);
      home.set(middle, high + 1.5, far);
      // The moon hangs in the top left of the window, wherever the camera stands.
      moon.position.set(eye.x - 0.85, eye.y + 1.12, -2.5).sub(home).multiplyScalar(4.6).add(home);
      moonGlow.position.copy(moon.position).z -= 0.5;
      stars.look.uniforms.ratio.value = ratio;
    },
  });

  return {
    act: (index) => { if (index === at.act) return; at.act = index; at.since = stage.clock(); sol?.hop(); },
    dispose: () => {
      gone = true;
      sol?.dispose();
      glow.dispose();
      brush.dispose();
      stage.dispose();
    },
  };
}