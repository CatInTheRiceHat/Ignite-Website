import {
  AmbientLight, BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, FogExp2, Group, MathUtils, Mesh, PointLight, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import type { Mood } from '../../data/samples';
import {
  brushTexture, createAir, createContact, createForest, createGlow, createGrass, createLand, createPuffs, createSky, createStars, ease, glowTexture, model, paint, prop, seeded, Spring, type Tree,
} from '../home/camp/kit';
import { createStage } from '../home/camp/stage';
import { loadSol, SOL_FLOOR } from './solModel';

// The night camp behind "What Would Sol Do?". The two answers hang on wooden signs, and Sol stands between them.
// Pick one: the wrong sign drops off its hook, Sol goes to the right one, and an ember lights the next of five lanterns.
// The words are normal page text. The signs and lanterns are placed behind them, wherever the page puts them.
// Things to do here: tap Sol or a lantern, and point at a sign to make Sol look.
const FAR = 15;
const EYE = 3.1;
const PAD = 0.16;

export interface SafetyParts { section: HTMLElement; lamps: HTMLElement; sol: HTMLElement; signs: [HTMLElement, HTMLElement] }
export interface SafetyScene {
  /** A new question: both signs come down on their ropes. `lit` lanterns are burning already. */
  ask: (lit: number) => void;
  /** Someone picked. `right` is the sign with the true answer, `mood` is how Sol feels about it. */
  tell: (right: 0 | 1, mood: Mood, lit: number) => void;
  /** All questions are done. */
  finish: () => void;
  /** Sol looks at this sign, or at the pointer. */
  notice: (sign: 0 | 1 | null) => void;
  dispose: () => void;
}

/** Where an element sits inside the section, without the turn the scene gives it. */
function box(element: HTMLElement, section: HTMLElement) {
  let [x, y] = [0, 0];
  for (let at: HTMLElement | null = element; at && at !== section; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
}

export async function createSafetyScene(canvas: HTMLCanvasElement, parts: SafetyParts): Promise<SafetyScene> {
  const [[pine, pineFar, lanternModel, bench, backpack, crates, cooler], sol] = await Promise.all([
    Promise.all(['pine', 'pine-far', 'lantern', 'bench', 'backpack', 'crates', 'cooler'].map(model)), loadSol(),
  ]);
  const stage = createStage(canvas);
  const { scene, camera, small, renderer } = stage;
  const air = createAir();
  const random = seeded(31);
  const glow = glowTexture();
  const brush = brushTexture();
  scene.fog = new FogExp2('#2b2356', 0.014);
  const sky = createSky(air);
  sky.colors.top.value.set('#14123c');
  sky.colors.mid.value.set('#2f2663');
  sky.colors.low.value.set('#7c4a86');
  const stars = createStars(air, small ? 400 : 900, random);
  scene.add(sky.mesh, stars.points, createLand(air, brush, small, 9));

  const trees: Tree[] = [
    { x: -9.4, z: -4.6, size: 7.6 }, { x: 9.6, z: -5, size: 7.8 }, { x: -12.6, z: -1.6, size: 8.8 }, { x: 12.8, z: -2, size: 9 }, { x: -6, z: -9.6, size: 6.4 }, { x: 6.4, z: -10.4, size: 6.6 },
    { x: -13.4, z: -8, size: 8.2 }, { x: 13.6, z: -8.6, size: 8.4 }, { x: -2.2, z: -15, size: 5.8 }, { x: 3, z: -16, size: 6 },
  ];
  const closeUp = trees.length;
  for (let tries = 0; trees.length < (small ? 140 : 320) && tries < 7000; tries++) {
    const [x, z] = [(random() - 0.5) * 150, -15 - random() * 90];
    if (Math.sin(x * 0.16) + Math.cos(z * 0.21 + x * 0.05) < random() * 1.5 - 0.35) continue;
    trees.push({ x, z, size: 4.6 + random() * 3.4 });
  }
  scene.add(createForest(air, pine, pineFar, trees, closeUp, random).group);
  scene.add(createGrass(air, small ? 160 : 380, (x, z) => { const away = Math.hypot(x * 0.72, z); return away > 5.6 && away < 15 && !(z > 3 && Math.abs(x) < 7); }, random));

  const skin = (from: typeof pine, options = {}) => paint(air, { map: from.map, ...options });
  const stand = (from: typeof pine, size: number | [number, number, number], x: number, z: number, turn: number, shade: [number, number]) => {
    const group = new Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.add(prop(from, skin(from), size), createContact(glow, ...shade));
    scene.add(group);
    return group;
  };
  const sides = [stand(bench, [2.9, 1.8, 1.8], 0, -1.5, 0.22, [1.9, 0.9]), stand(crates, 2.1, 0, -1.7, -0.35, [1.5, 1.2]), stand(backpack, 1.5, 0, -0.9, 0.45, [0.9, 0.7]), stand(cooler, 1.5, 0, -0.8, -0.3, [1, 0.7])];

  // ---- The two signs ----
  // A box shows only a small part of the painted texture, so its strokes stay wide.
  const plank = () => { const geometry = new BoxGeometry(1, 1, 1); const uv = geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.42, uv.getY(i) * 0.16 + 0.3); return geometry; };
  const wood = paint(air, { map: brush, color: '#84512f' });
  const signs = parts.signs.map((element, i) => {
    const hang = new Group();
    const face = paint(air, { map: brush, color: '#fff1d8', rim: 0.1 });
    const frame = new Mesh(plank(), wood);
    const plate = new Mesh(plank(), face);
    face.emissiveMap = brush;
    const ropes = [-1, 1].map(() => new Mesh(new CylinderGeometry(0.028, 0.028, 1, 6).translate(0, 0.5, 0), paint(air, { color: '#c9a06a' })));
    const posts = [-1, 1].map(() => new Mesh(new CylinderGeometry(0.11, 0.14, 1, 9).translate(0, 0.5, 0), wood));
    const beam = new Mesh(new CylinderGeometry(0.1, 0.1, 1, 9).rotateZ(Math.PI / 2), wood);
    for (const mesh of [frame, plate, ...posts, beam]) mesh.castShadow = mesh.receiveShadow = true;
    hang.add(frame, plate, ...ropes);
    const shades = [0, 1].map(() => createContact(glow, 0.42, 0.34));
    scene.add(hang, ...posts, beam, ...shades);
    // `drop`: how far above its place the sign is. `tip`: how far it has turned around the hook that still holds it.
    return { element, hang, face, frame, plate, ropes, posts, beam, shades, inner: i ? -1 : 1, drop: new Spring(9, 60, 9), tip: new Spring(0, 34, 4.2), up: true, wrong: false, lit: new Spring(0, 60, 11), pivot: new Vector3(), size: { width: 1, height: 1 } };
  });

  // ---- Five lanterns on a rope ----
  const wire = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(), new Vector3(1, 0, 0)]), 2, 0.03, 6), paint(air, { color: '#4b3140' }));
  scene.add(wire);
  const lamps = Array.from({ length: 5 }, () => {
    const material = skin(lanternModel, { glass: true });
    material.knobs.glow.value = 0;
    const swing = new Group();
    const mesh = prop(lanternModel, material, 1);
    mesh.position.y = -1;
    const hook = new Mesh(new TorusGeometry(0.07, 0.018, 6, 14), wood);
    const halo = createGlow(glow, '#ffb84f', 3.4, false);
    halo.position.set(0, -0.58, 0.1);
    swing.add(mesh, hook, halo);
    scene.add(swing);
    return { swing, material, halo, level: new Spring(0, 90, 9), sway: new Spring(0, 40, 2), on: false, size: 1 };
  });

  // ---- Light: a cool moon behind, warm light from Sol, and a little more from every lantern that burns ----
  const moon = new DirectionalLight('#9fb0ff', 1.25);
  moon.position.set(-6, 11, 7);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -11, right: 11, top: 9, bottom: -6, near: 1, far: 34 });
  moon.shadow.bias = -0.002;
  moon.shadow.normalBias = 0.04;
  moon.shadow.radius = 5;
  const soft = new AmbientLight('#8d84d2', 1.05);
  const warm = new PointLight('#ffb468', 30, 26, 1.2);
  const cheer = new DirectionalLight('#ffbe78', 0);
  cheer.position.set(1, 8, 9);
  scene.add(moon, soft, warm, cheer);

  // ---- Sol, on a stump ----
  const RISE = 0.42;
  const stump = new Group();
  const trunk = new Mesh(new CylinderGeometry(1.15, 1.34, RISE, 20).translate(0, RISE / 2, 0), wood);
  const cut = new Mesh(new CylinderGeometry(1.1, 1.15, 0.05, 20).translate(0, RISE, 0), paint(air, { map: brush, color: '#d9a56c' }));
  trunk.castShadow = trunk.receiveShadow = cut.receiveShadow = true;
  stump.add(trunk, cut, createContact(glow, 1.9, 1.7));
  scene.add(stump, sol.root);
  sol.glow(0.62, 0.62);
  sol.root.traverse((part) => { if (part instanceof Mesh && part.parent !== sol.root) part.castShadow = true; });
  const puffs = createPuffs(scene);
  const ember = createGlow(glow, '#ffc45e', 0.9);
  const core = new Mesh(new SphereGeometry(0.07, 12, 10), paint(air, { color: '#fff3c9', rim: 0 }));
  ember.add(core);
  scene.add(ember);

  const me = { mood: 'thinking' as Mood, x: 0, yaw: 0, spin: 0, hop: Infinity, size: 1, until: -1 };
  const state = { right: null as 0 | 1 | null, seen: null as 0 | 1 | null, done: false, burning: 0 };
  const flight = { from: new Vector3(), to: 0, at: Infinity };
  const pointer = { x: 0, y: 0 };
  const spot = new Vector3();
  const white = new Color('#ffffff');
  const view = { scale: 90, floor: 0, middle: 0, phone: false };
  let started = false;

  const feel = (mood: Mood) => { me.mood = mood; sol.feel(mood); };
  /** Lights the lanterns that should burn, without the ember. */
  const burn = (count: number) => { state.burning = count; lamps.forEach((lamp, i) => { lamp.on = i < count; }); };

  // ---- Placing everything behind the page ----
  const place = () => {
    const { section } = parts;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const phone = view.phone = width < 768;
    const here = box(parts.sol, section);
    const scale = view.scale = phone ? Math.min(74, here.height / 3.1) : MathUtils.clamp(here.height / 3.3, 62, 104);
    view.floor = here.y + here.height;
    view.middle = here.x + here.width / 2;
    const toX = (x: number) => (x - view.middle) / scale;
    const toY = (y: number) => (view.floor - y) / scale;
    // The camera looks straight ahead, so a flat sign keeps its exact size on the screen. The picture is shifted instead of tilted.
    camera.position.set(0, EYE, FAR);
    camera.rotation.set(0, 0, 0);
    camera.fov = MathUtils.radToDeg(2 * Math.atan(height / 2 / scale / FAR));
    camera.setViewOffset(width, height, width / 2 - view.middle, height / 2 - (view.floor - EYE * scale), width, height);

    signs.forEach((sign, i) => {
      const at = box(sign.element, section);
      const [w, h] = [at.width / scale, at.height / scale];
      Object.assign(sign.size, { width: w, height: h });
      const middle = toX(at.x + at.width / 2);
      const top = toY(at.y);
      // Each sign turns around its outer top corner, so it drops toward Sol.
      const corner = -sign.inner * (w / 2 - 0.25);
      sign.pivot.set(middle + corner, top + 0.12, 0);
      sign.element.style.transformOrigin = `${at.width / 2 + corner * scale}px ${-0.12 * scale}px`;
      sign.frame.scale.set(w + PAD * 2, h + PAD * 2, 0.16);
      sign.frame.position.set(-corner, -h / 2 - 0.12, -0.16);
      sign.plate.scale.set(w, h, 0.12);
      sign.plate.position.set(-corner, -h / 2 - 0.12, -0.06);
      const crown = top + (phone ? 0.2 : 0.5);
      sign.ropes.forEach((rope, k) => { rope.position.set(-corner + (k ? 1 : -1) * (w / 2 - 0.25), 0, -0.12); rope.scale.y = phone && i ? 0.5 : crown - top; });
      const legs = !phone;
      sign.posts.forEach((post, k) => { post.visible = legs; post.position.set(middle + (k ? 1 : -1) * (w / 2 + 0.42), 0, -0.3); post.scale.y = crown + 0.3; });
      sign.shades.forEach((shade, k) => { shade.visible = legs; shade.position.x = sign.posts[k].position.x; shade.position.z = -0.3; });
      sign.beam.visible = legs;
      sign.beam.position.set(middle, crown, -0.2);
      sign.beam.scale.x = w + 1.3;
    });

    // The rope runs from one side of the page to the other and sags where the lanterns hang.
    const row = box(parts.lamps, section);
    const size = (row.height / scale) * 0.92;
    const [left, right, high] = [toX(-40), toX(width + 40), toY(row.y)];
    const at = (x: number) => { const t = (x - (left + right) / 2) / ((right - left) / 2); return high + t * t * (phone ? 0.5 : 1); };
    wire.geometry.dispose();
    wire.geometry = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const x = MathUtils.lerp(left, right, i / 16); return new Vector3(x, at(x), 0); })), 48, 0.026, 6);
    lamps.forEach((lamp, i) => {
      const x = toX(row.x + (row.width * (i + 0.5)) / 5);
      lamp.size = size;
      lamp.swing.position.set(x, at(x), 0.02);
      lamp.swing.scale.setScalar(size);
    });

    const edge = [signs[0].pivot.x, signs[1].pivot.x];
    sides[0].position.x = edge[0] + 1.5;
    sides[2].position.x = edge[0] - 0.5;
    sides[1].position.x = edge[1] - 0.7;
    sides[3].position.x = edge[1] - 2.5;
    sides.forEach((side) => { side.visible = !phone; });
    me.size = phone ? 0.86 : 1;
    stump.scale.setScalar(me.size);
  };

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    puffs.update(step);
    const { right } = state;

    signs.forEach((sign, i) => {
      const seen = state.seen === i && right === null;
      const away = sign.drop.to(sign.up ? 11 : 0, step);
      const turn = sign.tip.to(sign.wrong ? sign.inner * (view.phone ? -0.05 : -0.17) : seen ? 0.012 * Math.sin(clock * 5) : 0, step);
      const warmth = Math.max(0, sign.lit.to(right === i ? 1 : 0, step));
      const dip = sign.wrong && !view.phone ? -0.1 : 0;
      sign.hang.position.set(sign.pivot.x, sign.pivot.y + away + dip, seen ? 0.05 : 0);
      sign.hang.rotation.z = turn;
      sign.hang.visible = away < 10;
      // The rope on the loose side hangs open.
      sign.ropes[sign.inner > 0 ? 1 : 0].visible = !sign.wrong;
      // A little light of its own keeps the paint cream in the blue night. The right answer glows.
      sign.face.emissive.set('#ffe3b0');
      sign.face.emissiveIntensity = sign.wrong ? 0.16 : 0.46 + warmth * 0.35 + (seen ? 0.12 : 0);
      sign.element.style.transform = `translateY(${((-away - dip) * view.scale).toFixed(1)}px) rotate(${(-turn).toFixed(4)}rad)`;
      sign.element.style.visibility = sign.hang.visible ? '' : 'hidden';
    });

    // The ember leaves Sol, climbs in an arc and lights its lantern.
    const t = (clock - flight.at) / 0.85;
    ember.visible = t >= 0 && t < 1;
    if (ember.visible) {
      const goal = lamps[flight.to].swing.position;
      const by = ease(t);
      ember.position.lerpVectors(flight.from, spot.copy(goal).setY(goal.y - lamps[flight.to].size * 0.6), by);
      ember.position.y += Math.sin(by * Math.PI) * 0.9;
      ember.position.z += Math.sin(by * Math.PI) * 0.8 + 0.3;
      ember.material.opacity = 0.95;
    }
    if (t >= 1 && flight.at !== Infinity) {
      flight.at = Infinity;
      const lamp = lamps[flight.to];
      burn(flight.to + 1);
      lamp.sway.speed += 2.6;
      puffs.puff(spot.copy(lamp.swing.position).setY(lamp.swing.position.y - lamp.size * 0.55), '#ffc45e', { wide: 0.8, lift: 1, fall: 1.4, grain: 0.7 });
    }
    lamps.forEach((lamp, i) => {
      const level = Math.max(0, lamp.level.to(lamp.on ? 1 : 0, step));
      const flicker = 0.94 + 0.06 * Math.sin(clock * 7.3 + i * 2);
      lamp.material.knobs.glow.value = level * flicker;
      lamp.material.color.set('#5f5c86').lerp(white, Math.min(1, level));
      lamp.halo.material.opacity = level * 0.5 * flicker;
      lamp.swing.rotation.z = lamp.sway.to(0, step) + Math.sin(clock * 1.1 + i * 1.3) * 0.035;
    });
    const joy = state.burning / 5;
    cheer.intensity = MathUtils.damp(cheer.intensity, joy * 0.75, 3, step);
    soft.intensity = MathUtils.damp(soft.intensity, 1.05 + joy * 0.35, 3, step);

    // Sol stands in the middle, and leans over to the sign with the real answer.
    const room = Math.max(0, Math.min(-signs[0].pivot.x, signs[1].pivot.x) - signs[0].size.width - 1.3);
    const goal = right === null ? 0 : (right ? 1 : -1) * MathUtils.clamp(room, 0.12, 0.3);
    me.x = MathUtils.damp(me.x, goal, 5, step);
    const toward = right === null ? (state.seen === null ? 0 : state.seen ? 1 : -1) : right ? 1 : -1;
    me.yaw = MathUtils.damp(me.yaw, toward * 0.3, 6, step);
    if (me.until > 0 && clock > me.until) { me.until = -1; feel(state.done ? 'excited' : 'thinking'); }
    if (state.done && clock > me.hop) { sol.hop(); me.hop = clock + 1.9; }
    if (right !== null && !state.done) { sol.arm(right, 1.25 + Math.sin(clock * 5) * 0.07, 0.15); sol.arm(right ? 0 : 1, 0.12, 0.2); }
    else if (state.done) { sol.arm(0, 1.35 + Math.sin(clock * 9) * 0.25); sol.arm(1, 1.35 - Math.sin(clock * 9) * 0.25); }
    else { sol.arm(0, 0.12, 0.2); sol.arm(1, 0.12, 0.2); }
    sol.tilt(-toward * (right === null ? 0.03 : 0.07) + Math.sin(clock * 0.9) * 0.015, 0);
    sol.look(toward ? toward * 0.9 : pointer.x * 0.8, toward ? -0.4 : pointer.y);
    sol.root.scale.setScalar(me.size);
    sol.root.position.set(me.x, (RISE + 0.025 - SOL_FLOOR) * me.size, 0.1);
    sol.root.rotation.y = me.yaw;
    sol.update(clock, step);
    stump.position.set(0, 0, 0.1);
    warm.position.set(me.x, 2.1, 2.6);
    warm.intensity = 27 + 2 * Math.sin(clock * 8.7) + 1.5 * Math.sin(clock * 13.1);
  };

  // ---- Pointer ----
  const found = (event: { clientX: number; clientY: number }) => {
    const ray = stage.aim(event);
    if (ray.distanceToPoint(spot.set(me.x, 1.5 * me.size, 0.1)) < 1.15 * me.size) return 'sol' as const;
    const lamp = lamps.findIndex(({ swing, size }) => ray.distanceToPoint(spot.copy(swing.position).setY(swing.position.y - size * 0.5)) < size * 0.5);
    return lamp < 0 ? null : lamp;
  };
  const move = (event: PointerEvent) => {
    const area = canvas.getBoundingClientRect();
    if (event.clientY < area.top - 200 || event.clientY > area.bottom + 200) return;
    pointer.x = MathUtils.clamp(((event.clientX - area.left - view.middle) / area.width) * 2.4, -1, 1);
    pointer.y = MathUtils.clamp((event.clientY - area.top - view.floor + 130) / 320, -1, 1);
    if (event.pointerType === 'mouse' && event.target === canvas) canvas.style.cursor = found(event) === null ? '' : 'pointer';
  };
  const tap = (event: MouseEvent) => {
    const hit = found(event);
    if (hit === 'sol') { sol.hop(); feel('laughing'); me.until = stage.clock() + 1.6; }
    else if (hit !== null) lamps[hit].sway.speed += 3.4;
  };
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('click', tap);
  const measure = new ResizeObserver(() => { if (started) { place(); camera.updateProjectionMatrix(); } });
  [parts.section, parts.sol, parts.lamps, ...parts.signs].forEach((element) => measure.observe(element));

  place();
  await renderer.compileAsync(scene, camera).catch(() => { /* It compiles while drawing instead. */ });
  stage.start({ draw, resize: (_width, _height, ratio) => { place(); stars.look.uniforms.ratio.value = puffs.ratio.value = ratio; } });
  started = true;

  return {
    ask: (lit) => {
      if (flight.at !== Infinity) flight.at = Infinity;
      burn(lit);
      Object.assign(state, { right: null, seen: null, done: false });
      signs.forEach((sign, i) => { sign.up = sign.wrong = false; sign.drop.value = 7 + i * 1.6; sign.drop.speed = 0; sign.tip.value = sign.inner * 0.05; });
      me.until = -1;
      feel('thinking');
      place();
    },
    tell: (right, mood, lit) => {
      state.right = right;
      signs[right ? 0 : 1].wrong = true;
      signs[right ? 0 : 1].tip.speed += signs[right ? 0 : 1].inner * (view.phone ? -0.4 : -1.4);
      sol.hop();
      feel(mood);
      me.until = -1;
      Object.assign(flight, { to: lit - 1, at: stage.clock() + 0.45 });
      flight.from.set(me.x, 2.6 * me.size, 0.3);
    },
    finish: () => {
      Object.assign(state, { right: null, seen: null, done: true });
      signs.forEach((sign) => { sign.up = true; });
      burn(5);
      feel('excited');
      me.hop = stage.clock() + 0.2;
      lamps.forEach((lamp, i) => { lamp.sway.speed += 2 + i * 0.3; });
    },
    notice: (sign) => { state.seen = sign; },
    dispose: () => {
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('click', tap);
      measure.disconnect();
      for (const { element } of signs) element.style.transform = element.style.transformOrigin = element.style.visibility = '';
      sol.dispose();
      for (const texture of [glow, brush]) texture.dispose();
      stage.dispose();
    },
  };
}