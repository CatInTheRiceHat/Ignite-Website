import {
  AmbientLight, BoxGeometry, BufferAttribute, Color, CylinderGeometry, DirectionalLight, FogExp2, Group, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry,
  PointLight, Quaternion, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Object3D,
} from 'three';
import type { Mood } from '../../data/samples';
import {
  brushTexture, createAir, createContact, createFlame, createForest, createGlow, createGrass, createLand, createPuffs, createSky, createSparks, createStars, glowTexture, ground, model, paint, prop,
  seeded, Spring, type Tree,
} from '../home/camp/kit';
import { createStage } from '../home/camp/stage';
import { loadSol, SOL_FLOOR, type SolModel } from '../sol/solModel';

// Campfire on the Resources page: a Forgeling, a Candleling and a Lanternling around one fire. The words they say are ordinary text over the picture.
// Things to do here: tap anyone, the fire, the board and the sky, and drag to look around.
export type CircleAct = 'match' | 'team' | 'mentor' | 'talk';
export interface Circle {
  /** The first student walks up and the talking starts. */
  begin: () => void;
  act: (what: CircleAct) => void;
  dispose: () => void;
}
export interface CircleHooks {
  /** Someone starts to talk: 0 is the first student, 1 the mentor, 2 the second student. With null, everyone is quiet. */
  says: (who: number | null) => void;
  /** Where the top of each head is, in pixels from the top left of the picture. */
  heads: (spots: Vector2[]) => void;
}
interface Thing { spot: Vector3; reach: number; tap: () => void; perk: Spring; object?: Object3D }
interface Person { sol: SolModel; home: Vector3; at: Vector3; to: Vector3; size: number; yaw: number; phase: number; pace: number; mood: Mood; moodUntil: number; talkUntil: number; face: number }

const UP = new Vector3(0, 1, 0);
/** Hills with a wide valley between them, so the sky and its lanterns show behind the fire. */
const land = (x: number, z: number) => ground(x, z) * (z < 0 ? 1 - 0.85 * Math.exp(-((x / (9 - z * 0.2)) ** 2)) : 1);

/** Builds the circle inside `canvas`. Fails when the browser has no WebGL. */
export async function createCircle(canvas: HTMLCanvasElement, hooks: CircleHooks): Promise<Circle> {
  const [[pine, pineFar, fireplace, bench, tentModel, lanternModel, crates, pot], people, poster] = await Promise.all([
    Promise.all(['pine', 'pine-far', 'campfire', 'bench', 'tent', 'lantern', 'crates', 'pot'].map(model)),
    Promise.all([loadSol('forge'), loadSol(), loadSol('lantern'), ...(window.innerWidth < 768 ? [] : [loadSol('lantern'), loadSol('forge')])]),
    new TextureLoader().loadAsync('/matches/Hoodie1.webp'),
  ]);
  const stage = createStage(canvas);
  const { scene, camera, small, renderer } = stage;
  const air = createAir();
  const random = seeded(77);
  const glow = glowTexture();
  const brush = brushTexture();
  scene.fog = new FogExp2('#3b2a5e', 0.013);
  const sky = createSky(air);
  sky.colors.top.value.set('#1a1a4e');
  sky.colors.mid.value.set('#4a3478');
  sky.colors.low.value.set('#b9607a');
  const stars = createStars(air, small ? 400 : 900, random);
  scene.add(sky.mesh, stars.points, createLand(air, brush, small, 9.5, land));

  const trees: Tree[] = [
    { x: -12.6, z: -4, size: 7.6 }, { x: -9.6, z: -8, size: 6.6 }, { x: -15.4, z: -8.4, size: 8.4 }, { x: 12.4, z: -4.6, size: 7.8 }, { x: 9.4, z: -8.6, size: 6.8 }, { x: 15.6, z: -7, size: 8.6 },
    { x: -7.4, z: -15, size: 5.6 }, { x: 8.2, z: -15.5, size: 5.8 }, { x: -17.6, z: 0.4, size: 9 }, { x: 17, z: 0, size: 9 },
  ];
  const closeUp = trees.length;
  for (let tries = 0; trees.length < (small ? 130 : 300) && tries < 6000; tries++) {
    const [x, z] = [(random() - 0.5) * 150, -15 - random() * 88];
    if (Math.abs(x) < 5 - z * 0.17) continue;
    if (Math.sin(x * 0.16) + Math.cos(z * 0.21 + x * 0.05) < random() * 1.5 - 0.35) continue;
    trees.push({ x, z, size: 4.4 + random() * 3.4 });
  }
  scene.add(createForest(air, pine, pineFar, trees, closeUp, random, land).group);
  scene.add(createGrass(air, small ? 180 : 420, (x, z) => { const away = Math.hypot(x * 0.7, z); return away > 6.4 && away < 15 && !(z > 3 && Math.abs(x) < 8); }, random));

  // ---- The clearing ----
  const things: Thing[] = [];
  const touch = (spot: Vector3, reach: number, tap: () => void, object?: Object3D) => { const thing: Thing = { spot, reach, tap, object, perk: new Spring(0, 240, 12) }; things.push(thing); return thing; };
  const stand = (object: Object3D, x: number, z: number, turn: number, shade: [number, number]) => {
    const group = new Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.add(object, createContact(glow, ...shade));
    scene.add(group);
    return group;
  };
  const skin = (from: typeof pine, options = {}) => paint(air, { map: from.map, ...options });
  const wood = paint(air, { map: brush, color: '#7d4c31' });
  const hearth = new Group();
  // The stones stand on a thin disc. It goes under the ground, or its edge shows as a broken dark line.
  const stones = prop(fireplace, skin(fireplace, { rim: 0.2 }), 2.5);
  stones.position.y = -0.11;
  hearth.add(stones, createContact(glow, 1.9, 1.9));
  const flame = createFlame(air, 2.35);
  flame.group.position.set(0, 0.38, 0.05);
  flame.lit.value = 1;
  const halo = createGlow(glow, '#f07b2a', 9.5);
  halo.position.set(0, 1.4, 0);
  const sparks = createSparks(air, small ? 30 : 60, 6);
  sparks.look.uniforms.lit.value = 1;
  const fire = new PointLight('#ffab5c', 60, 60, 1.25);
  fire.position.set(0, 2.1, 0.5);
  fire.castShadow = true;
  fire.shadow.mapSize.setScalar(small ? 512 : 1024);
  fire.shadow.camera.near = 0.3;
  fire.shadow.camera.far = 24;
  fire.shadow.bias = -0.004;
  fire.shadow.normalBias = 0.05;
  fire.shadow.radius = 5;
  fire.shadow.autoUpdate = false;
  hearth.add(flame.group, halo, sparks.points, fire);
  scene.add(hearth);
  const fireSpot = new Vector3();
  const flare = { value: 0 };
  touch(fireSpot, 1.15, () => { flare.value = 1; puffs.puff(fireSpot.clone().setY(1.5), '#ffb04a', { wide: 1.6, lift: 4, fall: 1.6, grain: 0.75 }); crowd.slice(0, 3).forEach((person) => { person.sol.hop(); feel(person, 'awe', 1.8); }); });
  const tent = stand(prop(tentModel, skin(tentModel), 4.4), -8.2, -4.6, 0.7, [2.6, 3]);
  const crate = stand(prop(crates, skin(crates), 2.3), 8.6, -2.4, -0.4, [1.6, 1.3]);
  const kettle = stand(prop(pot, skin(pot), 1.2), 0, 0, 0.4, [0.8, 0.8]);
  const log = stand(prop(bench, skin(bench), [3.4, 2, 2]), 0, 0, 0.12, [2.2, 1]);
  const lampSkin = skin(lanternModel, { glass: true });
  const lamp = stand(prop(lanternModel, lampSkin, 1.2), 0, 0, 0.5, [0.5, 0.5]);
  const lampHalo = createGlow(glow, '#ffb84f', 3, false);
  lampHalo.position.y = 0.5;
  lamp.add(lampHalo);

  // The mentor stands on a stump, a little higher than everyone else.
  const RISE = 0.62;
  const stump = new Group();
  const trunk = new Mesh(new CylinderGeometry(1.05, 1.24, RISE, 18).translate(0, RISE / 2, 0), wood);
  const cut = new Mesh(new CylinderGeometry(1, 1.05, 0.05, 18).translate(0, RISE, 0), paint(air, { map: brush, color: '#d9a56c' }));
  trunk.castShadow = trunk.receiveShadow = cut.receiveShadow = true;
  stump.add(trunk, cut, createContact(glow, 1.8, 1.6));
  scene.add(stump);

  // The board where new Matches go up
  poster.colorSpace = SRGBColorSpace;
  const board = new Group();
  const panel = new Mesh(new BoxGeometry(3, 1.95, 0.14).translate(0, 2.05, 0), paint(air, { map: brush, color: '#9a6540' }));
  const legs = [-1.25, 1.25].map((x) => new Mesh(new CylinderGeometry(0.1, 0.13, 3.1, 8).translate(x, 1.5, -0.06), wood));
  const roof = [-1, 1].map((side) => { const plank = new Mesh(new BoxGeometry(1.85, 0.13, 0.5), wood); plank.position.set(side * 0.82, 3.3, 0.05); plank.rotation.z = -side * 0.34; return plank; });
  const print = new Mesh(new PlaneGeometry(2.5, 1.4), new MeshBasicMaterial({ map: poster, color: '#c9b6b0' }));
  print.position.set(0, 2.06, 0.085);
  print.rotation.z = 0.025;
  const mount = new Mesh(new PlaneGeometry(2.68, 1.58), new MeshBasicMaterial({ color: '#d8c6ae' }));
  mount.position.set(0, 2.06, 0.08);
  mount.rotation.z = 0.025;
  const pins = [-1.18, 1.18].map((x) => { const pin = new Mesh(new CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#f07b2a' })); pin.position.set(x, 2.76 + x * 0.025, 0.12); return pin; });
  const boardGlow = createGlow(glow, '#ffd48a', 6, false);
  boardGlow.position.set(0, 2.1, 0.5);
  board.add(panel, ...legs, ...roof, mount, print, ...pins, boardGlow, createContact(glow, 1.8, 0.7));
  board.traverse((item) => { if (item instanceof Mesh && item.material !== print.material) item.castShadow = true; });
  scene.add(board);
  const boardSpot = new Vector3();
  const boardThing = touch(boardSpot, 1.45, () => play('match'), board);
  const shown = new Spring(0, 60, 11);

  // Paper lanterns that drift up
  const puffs = createPuffs(scene);
  const paperShape = new LatheGeometry([[0.02, 0], [0.27, 0], [0.33, 0.12], [0.46, 0.5], [0.5, 0.78], [0.42, 1], [0.24, 1.1], [0, 1.13]].map(([x, y]) => new Vector2(x, y)), 18);
  const height = paperShape.getAttribute('position');
  const tones = new Float32Array(height.count * 3);
  for (let i = 0; i < height.count; i++) new Color('#fff0b0').lerp(new Color('#f0853a'), MathUtils.smoothstep(height.getY(i), 0.05, 1.05)).toArray(tones, i * 3);
  paperShape.setAttribute('color', new BufferAttribute(tones, 3));
  const paperLook = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const kites = Array.from({ length: small ? 8 : 14 }, (_, i) => {
    const group = new Group();
    const shine = createGlow(glow, '#ffb45c', 3.4, false);
    shine.position.y = 0.4;
    shine.material.opacity = 0.42;
    group.add(new Mesh(paperShape, paperLook), shine);
    scene.add(group);
    const far = i < 4 ? 0 : 1;
    return { group, seed: random() * 40, x: (random() - 0.5) * (far ? 60 : 22), z: far ? -16 - random() * 34 : -5 - random() * 4, start: random(), speed: 0.016 + random() * 0.014, high: far ? 26 : 14, own: 0, from: null as Vector3 | null };
  });
  let nextKite = 0;
  const release = (from: Vector3) => { const kite = kites[nextKite++ % Math.min(4, kites.length)]; kite.from = from.clone(); kite.own = stage.clock(); };

  scene.add(new AmbientLight('#8f82d2', 1.35));
  const moonlight = new DirectionalLight('#b7aeff', 1.25);
  moonlight.position.set(14, 20, 14);
  scene.add(moonlight);

  // ---- Everyone ----
  const sizes = [0.98, 1.14, 0.98, 0.5, 0.46];
  const crowd: Person[] = people.map((sol, i) => {
    sol.root.scale.setScalar(sizes[i]);
    sol.root.traverse((item) => { if (item instanceof Mesh && item.name) item.castShadow = true; });
    sol.glow(0.42, 0.36);
    scene.add(sol.root);
    return { sol, home: new Vector3(), at: new Vector3(), to: new Vector3(), size: sizes[i], yaw: 0, phase: i * 0.3, pace: 0, mood: 'normal', moodUntil: -1, talkUntil: -1, face: 0 };
  });
  const feel = (person: Person, mood: Mood, seconds: number) => { if (person.mood !== mood) person.sol.feel(mood); person.mood = mood; person.moodUntil = stage.clock() + seconds; };
  const talk = (who: number) => {
    const person = crowd[who];
    person.talkUntil = stage.clock() + 2.6;
    person.sol.hop();
    feel(person, (['worried', 'happy', 'excited'] as Mood[])[who], 2.8);
    hooks.says(who);
  };
  const heads = [0, 1, 2].map(() => new Vector2());
  const spots = [0, 1, 2].map((who) => { const spot = new Vector3(); touch(spot, 1.05, () => talk(who)); return spot; });

  // First the student walks up to the fire, then they talk one after the other.
  let begun = false;
  let arrived = false;
  const plan: { at: number; run: () => void }[] = [];
  const later = (seconds: number, run: () => void) => plan.push({ at: stage.clock() + seconds, run });
  const arrive = () => {
    arrived = true;
    crowd[1].sol.wave();
    crowd[2].sol.wave();
    feel(crowd[1], 'happy', 1.6);
    feel(crowd[2], 'excited', 1.6);
    later(1, () => talk(0));
    later(3.8, () => talk(1));
    later(6.8, () => talk(2));
  };
  const act = { now: '' as CircleAct | '', until: -1 };
  const meet = [new Vector3(), new Vector3()];
  const play = (what: CircleAct) => {
    if (act.now === 'team' && stage.clock() < act.until) return;
    plan.length = 0;
    act.now = what;
    if (what === 'match') {
      act.until = stage.clock() + 4;
      boardThing.perk.speed += 8;
      crowd.slice(0, 3).forEach((person, i) => later(0.15 + i * 0.18, () => { person.sol.hop(); feel(person, 'awe', 3); }));
    } else if (what === 'team') {
      act.until = stage.clock() + 5.2;
      hooks.says(null);
      crowd[0].to.copy(meet[0]);
      crowd[2].to.copy(meet[1]);
    } else if (what === 'mentor') {
      act.until = stage.clock() + 3;
      crowd[1].sol.wave();
      talk(1);
    } else {
      act.until = stage.clock() + 4.5;
      crowd.slice(0, 3).forEach((person, i) => { person.talkUntil = act.until - i * 0.3; later(i * 0.35, () => { person.sol.hop(); feel(person, (['laughing', 'happy', 'love'] as Mood[])[i], 3.6); release(person.at.clone().setY(person.at.y + 2.4 * person.size)); }); });
    }
  };
  let clapped = -10;

  // ---- Camera ----
  const home = new Vector3();
  const aimAt = new Vector3();
  const pointer = new Vector2();
  const lean = new Vector2();
  const look = { held: null as { id: number; x: number; from: number; moved: number } | null, yaw: new Spring(0, 26, 9), to: 0 };
  let over: Thing | null = null;
  const spare = new Vector3();
  const spin = new Quaternion();
  const size = { width: 1, height: 1 };

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    puffs.update(step);
    for (let i = plan.length - 1; i >= 0; i--) if (clock >= plan[i].at) plan.splice(i, 1)[0].run();
    flare.value *= Math.exp(-step * 1.7);
    const flicker = 0.92 + 0.05 * Math.sin(clock * 9.1) + 0.05 * Math.sin(clock * 14.7 + 1) + 0.03 * Math.sin(clock * 23.3);
    fire.intensity = 58 * flicker + flare.value * 55;
    fire.position.y = 2.1 + Math.sin(clock * 11.9) * 0.05;
    halo.material.opacity = 0.3 * flicker + flare.value * 0.25;
    flame.group.scale.setScalar(1 + flare.value * 0.4);
    lampHalo.material.opacity = 0.34 + 0.05 * Math.sin(clock * 3);
    fire.shadow.needsUpdate = true;

    const acting = clock < act.until ? act.now : '';
    const lit = shown.to(acting === 'match' ? 1 : 0, step);
    boardGlow.material.opacity = Math.max(0, lit) * 0.4;
    print.material.color.setScalar(1).lerp(spareColor.set('#a8938f'), 1 - Math.max(0, lit) * 0.9);
    const sway = boardThing.perk.to(over === boardThing ? 0.4 : 0, step);
    board.scale.set(1 + sway * 0.02, 1 + sway * 0.03, 1);

    if (acting !== 'team') { crowd[0].to.copy(crowd[0].home); crowd[2].to.copy(crowd[2].home); }
    const together = acting === 'team' && crowd[0].at.distanceTo(meet[0]) < 0.12 && crowd[2].at.distanceTo(meet[1]) < 0.12;
    if (together && clock - clapped > 5) {
      clapped = clock;
      act.until = clock + 2;
      later(4.2, () => talk(2));
      [crowd[0], crowd[2]].forEach((person) => { person.sol.hop(); feel(person, 'excited', 2.4); });
      crowd[1].sol.hop();
      feel(crowd[1], 'laughing', 2.4);
      later(0.3, () => puffs.puff(meet[0].clone().lerp(meet[1], 0.5).setY(1.9), '#ffd23e', { wide: 1.5, lift: 1.8, fall: 2, grain: 1 }));
    }
    const clapping = clock - clapped < 1.7;

    crowd.forEach((person, i) => {
      const { sol } = person;
      if (i > 2) {
        // Two little ones chase each other around the back of the camp.
        const round = clock * 0.5 + (i - 3) * 0.75;
        person.to.set(-1.8 + Math.cos(round) * 4.6, 0, -6 + Math.sin(round) * 1.5);
        person.to.y = land(person.to.x, person.to.z);
        if (person.at.lengthSq() === 0) person.at.copy(person.to);
      }
      spare.copy(person.to).sub(person.at);
      if (i === 0 && !begun) spare.set(0, 0, 0);
      const far = Math.hypot(spare.x, spare.z);
      const going = Math.min(far, step * (i > 2 ? 3.2 : 2.7));
      const walking = far > 0.03;
      if (walking) { person.at.x += (spare.x / far) * going; person.at.z += (spare.z / far) * going; }
      person.at.y = MathUtils.damp(person.at.y, person.to.y, 12, step);
      person.phase += going / (0.76 * person.size);
      person.pace = MathUtils.damp(person.pace, walking ? 1 : 0, 9, step);
      sol.stride(person.phase, person.pace);
      if (clock > person.moodUntil && person.mood !== 'normal') { person.mood = 'normal'; sol.feel('normal'); }
      if (i === 0 && begun && !arrived && !walking) arrive();

      // Look where they walk, at the board, at whoever talks, or at you.
      const watching = acting === 'match' ? boardSpot : null;
      const front = Math.atan2(camera.position.x - person.at.x, camera.position.z - person.at.z);
      const speaker = crowd.findIndex((one) => clock < one.talkUntil);
      let face = front * 0.75 + person.face;
      if (walking) face = Math.atan2(spare.x, spare.z);
      else if (watching) face = MathUtils.clamp(Math.atan2(watching.x - person.at.x, watching.z - person.at.z), i === 1 ? -0.7 : -1.25, i === 1 ? 0.7 : 1.25);
      else if (acting === 'team' && i !== 1 && i < 3) face = i ? -0.95 : 0.95;
      else if (speaker >= 0 && speaker !== i && i < 3) face = MathUtils.clamp((crowd[speaker].at.x - person.at.x) * 0.16, -0.75, 0.75);
      if (i > 2) face = Math.atan2(spare.x, spare.z);
      const turn = Math.atan2(Math.sin(face - person.yaw), Math.cos(face - person.yaw));
      person.yaw += turn * (1 - Math.exp(-step * 8));
      sol.root.rotation.y = person.yaw;
      sol.root.position.copy(person.at).y -= SOL_FLOOR * person.size;

      const talking = clock < person.talkUntil;
      const beat = Math.sin(clock * 6.2 + i);
      if (clapping && i !== 1 && i < 3) { sol.arm(i ? 0 : 1, 1.75 + Math.sin(clock * 16) * 0.12, 0.7); sol.arm(i ? 1 : 0, 0.9); }
      else if (i > 2) { sol.arm(0, 1.5 + Math.sin(clock * 9) * 0.3); sol.arm(1, 1.5 - Math.sin(clock * 9) * 0.3); }
      else if (talking) { sol.arm(1, 0.85 + beat * 0.35, 0.5); sol.arm(0, 0.65 - beat * 0.3, 0.4); }
      else if (acting === 'match') { sol.arm(1, 1.2, 0.2); sol.arm(0, 1.2, 0.2); }
      else { sol.arm(0, 0.12, 0.2); sol.arm(1, 0.12, 0.2); }
      sol.tilt(talking ? Math.sin(clock * 3.1) * 0.05 : Math.sin(clock * 0.9 + i * 2) * 0.02, talking ? 0.04 : 0);
      sol.look(pointer.x * 0.8, pointer.y);
      sol.update(clock + i * 1.7, step);
      if (i < 3) spots[i].copy(person.at).y += 1.15 * person.size;
    });

    for (const kite of kites) {
      if (kite.from) {
        const t = (clock - kite.own) / 9;
        kite.group.position.set(kite.from.x + Math.sin(t * 5 + kite.seed) * 0.6, kite.from.y + t * 13, kite.from.z - t * 5);
        kite.group.scale.setScalar(Math.min(1, t * 9 + 0.15));
        if (t > 1) { kite.from = null; kite.start = -clock * kite.speed; }
      } else {
        const t = (((clock * kite.speed + kite.start) % 1) + 1) % 1;
        kite.group.position.set(kite.x + Math.sin(clock * 0.2 + kite.seed) * 1.2, 2.6 + t * kite.high, kite.z);
        kite.group.scale.setScalar(MathUtils.smoothstep(t, 0, 0.12) * (1 - MathUtils.smoothstep(t, 0.9, 1)) * (kite.z < -15 ? 1.7 : 1) + 0.001);
      }
      kite.group.rotation.z = Math.sin(clock * 0.8 + kite.seed) * 0.07;
    }

    lean.lerp(pointer, 1 - Math.exp(-step * 3));
    const yaw = look.yaw.to(look.held ? look.to : 0, step) + lean.x * 0.035 + Math.sin(clock * 0.16) * 0.01;
    spare.copy(home).sub(aimAt).applyQuaternion(spin.setFromAxisAngle(UP, yaw));
    camera.position.copy(aimAt).add(spare);
    camera.position.y -= lean.y * 0.25;
    camera.lookAt(aimAt);
    camera.updateMatrixWorld();
    heads.forEach((head, i) => {
      spare.copy(crowd[i].at).y += 2.42 * crowd[i].size;
      spare.project(camera);
      head.set((spare.x * 0.5 + 0.5) * size.width, (0.5 - spare.y * 0.5) * size.height);
    });
    hooks.heads(heads);
  };
  const spareColor = new Color();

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
      look.to = MathUtils.clamp(look.held.from - ((event.clientX - look.held.x) / canvas.clientWidth) * 1.3, -0.4, 0.4);
      return;
    }
    if (event.pointerType !== 'mouse') return;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    over = event.target === canvas ? pick(event) : null;
    canvas.style.cursor = over ? 'pointer' : '';
  };
  const down = (event: PointerEvent) => { if (event.button) return; look.held = { id: event.pointerId, x: event.clientX, from: look.yaw.value, moved: 0 }; look.to = look.yaw.value; };
  const up = (event: PointerEvent) => {
    if (look.held?.id !== event.pointerId) return;
    const tapped = look.held.moved < 8 && event.type === 'pointerup';
    look.held = null;
    if (!tapped || event.target !== canvas) return;
    const found = pick(event);
    if (found) { found.tap(); return; }
    // A tap on the sky lets a lantern go there.
    const ray = stage.aim(event);
    if (ray.direction.y > -0.02) release(ray.at(16, new Vector3()));
  };
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  let placed = false;
  await renderer.compileAsync(scene, camera).catch(() => { /* It compiles while drawing instead. */ });
  stage.start({
    draw,
    resize: (width, tall, ratio) => {
      Object.assign(size, { width, height: tall });
      const phone = width < 720;
      const wide = phone ? 8.4 : Math.max(14.2, (width / tall) * 7.1);
      const far = 14;
      const high = (wide * tall) / width;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(high / 2 / far));
      // The ground stays near the bottom, and everything above it is room for the words.
      aimAt.set(0, high * (phone ? 0.36 : 0.32), 0);
      home.set(0, aimAt.y + 1.6, far);
      const reach = phone ? 0.6 : 1;
      crowd[0].home.set(-4.9 * reach, 0, phone ? 1.4 : 0.7);
      crowd[1].home.set(phone ? 0.95 : 1, RISE, phone ? -1.9 : -1.2);
      crowd[2].home.set(4.85 * reach, 0, phone ? 1.2 : 0.7);
      crowd[0].face = 0.3;
      crowd[2].face = -0.3;
      stump.position.set(crowd[1].home.x, 0, crowd[1].home.z);
      hearth.position.set(phone ? -0.75 : -1.75, 0, phone ? 0.9 : 0.6);
      fireSpot.copy(hearth.position).setY(1.1);
      kettle.position.set(phone ? 0.85 : 0.3, 0, phone ? 2.4 : 2);
      log.position.set(phone ? 7 : 7.2, 0, 0.4);
      lamp.position.set(phone ? -3.6 : -6.5, 0, phone ? 0 : 1.2);
      board.position.set(phone ? 3.1 : 3.35, 0, phone ? -3.6 : -3.4);
      board.rotation.y = -0.16;
      boardSpot.copy(board.position).setY(2.1);
      tent.position.x = phone ? -4.8 : -8.2;
      crate.visible = !phone;
      meet[0].set(-1.16 + (phone ? 0 : 0.2), 0, 2.7);
      meet[1].set(1.16 + (phone ? 0 : 0.2), 0, 2.7);
      crowd.slice(0, 3).forEach((person, i) => {
        person.to.copy(person.home);
        if (placed || i) person.at.copy(person.home);
        else person.at.set(-wide / 2 - 1.6, 0, 1.6);
      });
      placed = true;
      stars.look.uniforms.ratio.value = sparks.look.uniforms.ratio.value = puffs.ratio.value = ratio;
    },
  });

  return {
    begin: () => { begun = true; },
    act: play,
    dispose: () => {
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      people.forEach((sol) => sol.dispose());
      for (const texture of [glow, brush, poster]) texture.dispose();
      stage.dispose();
    },
  };
}