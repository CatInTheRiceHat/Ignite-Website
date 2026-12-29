import {
  AmbientLight, BoxGeometry, BufferAttribute, Color, CylinderGeometry, DirectionalLight, FogExp2, Group, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry,
  PointLight, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Object3D,
} from 'three';
import type { Mood } from '../../data/samples';
import {
  brushTexture, createAir, createContact, createFlame, createForest, createGlow, createGrass, createLand, createSky, createSparks, createStars, glowTexture, ground, model, paint, prop,
  seeded, type Tree,
} from '../home/camp/kit';
import { breathe } from '../home/camp/pace';
import { createStage } from '../home/camp/stage';
import { loadSol, SOL_FLOOR, type SolModel } from '../sol/solModel';

// Campfire on the Resources page: a Forgeling, a Candleling and a Lanternling around one fire. The words they say are ordinary text over the picture.
export interface Circle {
  /** The first student walks up and the talking starts. */
  begin: () => void;
  dispose: () => void;
}
export interface CircleHooks {
  /** Someone starts to talk: 0 is the first student, 1 the mentor, 2 the second student. */
  says: (who: number) => void;
  /** Where the top of each head is, in pixels from the top left of `frame`. */
  heads: (spots: Vector2[]) => void;
}
interface Person { sol: SolModel; home: Vector3; at: Vector3; to: Vector3; size: number; yaw: number; phase: number; pace: number; mood: Mood; moodUntil: number; talkUntil: number; face: number }

const UP = new Vector3(0, 1, 0);
/** Hills with a wide valley between them, so the sky and its lanterns show behind the fire. */
const land = (x: number, z: number) => ground(x, z) * (z < 0 ? 1 - 0.85 * Math.exp(-((x / (9 - z * 0.2)) ** 2)) : 1);

/** Builds the circle inside `canvas`. The camp stands where `frame` is, and the sky and the ground go on to the edges of the canvas. Fails when the browser has no WebGL. */
export async function createCircle(canvas: HTMLCanvasElement, frame: HTMLElement, hooks: CircleHooks): Promise<Circle> {
  const [[pine, pineFar, fireplace, bench, tentModel, lanternModel, crates, pot], people, poster] = await Promise.all([
    Promise.all(['pine', 'pine-far', 'campfire', 'bench', 'tent', 'lantern', 'crates', 'pot'].map(model)),
    Promise.all([loadSol('forge'), loadSol(), loadSol('lantern'), ...(window.innerWidth < 768 ? [] : [loadSol('lantern'), loadSol('forge')])]),
    new TextureLoader().loadAsync('/matches/Hoodie1.webp'),
  ]);
  const stage = createStage(canvas);
  const { scene, camera, small } = stage;
  await breathe();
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
  await breathe();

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
  await breathe();
  scene.add(createGrass(air, small ? 180 : 420, (x, z) => { const away = Math.hypot(x * 0.7, z); return away > 6.4 && away < 15 && !(z > 3 && Math.abs(x) < 8); }, random));

  await breathe();

  // ---- The clearing ----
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

  await breathe();

  // The board where new Matches go up
  poster.colorSpace = SRGBColorSpace;
  const board = new Group();
  const panel = new Mesh(new BoxGeometry(3, 1.95, 0.14).translate(0, 2.05, 0), paint(air, { map: brush, color: '#9a6540' }));
  const legs = [-1.25, 1.25].map((x) => new Mesh(new CylinderGeometry(0.1, 0.13, 3.1, 8).translate(x, 1.5, -0.06), wood));
  const roof = [-1, 1].map((side) => { const plank = new Mesh(new BoxGeometry(1.85, 0.13, 0.5), wood); plank.position.set(side * 0.82, 3.3, 0.05); plank.rotation.z = -side * 0.34; return plank; });
  const print = new Mesh(new PlaneGeometry(2.5, 1.4), new MeshBasicMaterial({ map: poster, color: '#b3a29f' }));
  print.position.set(0, 2.06, 0.085);
  print.rotation.z = 0.025;
  const mount = new Mesh(new PlaneGeometry(2.68, 1.58), new MeshBasicMaterial({ color: '#d8c6ae' }));
  mount.position.set(0, 2.06, 0.08);
  mount.rotation.z = 0.025;
  const pins = [-1.18, 1.18].map((x) => { const pin = new Mesh(new CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#f07b2a' })); pin.position.set(x, 2.76 + x * 0.025, 0.12); return pin; });
  board.add(panel, ...legs, ...roof, mount, print, ...pins, createContact(glow, 1.8, 0.7));
  board.traverse((item) => { if (item instanceof Mesh && item.material !== print.material) item.castShadow = true; });
  scene.add(board);

  // Paper lanterns that drift up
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
    return { group, seed: random() * 40, x: (random() - 0.5) * (far ? 60 : 22), z: far ? -16 - random() * 34 : -5 - random() * 4, start: random(), speed: 0.016 + random() * 0.014, high: far ? 26 : 14 };
  });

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

  // First the student walks up to the fire, then they talk one after the other.
  let begun = false;
  let arrived = false;
  /** How fast the student walks up. Faster on a wide screen, so nobody waits long for the first words. */
  let stroll = 2.7;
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

  // ---- Camera ----
  const home = new Vector3();
  const aimAt = new Vector3();
  const spare = new Vector3();
  /** The canvas, and where the frame starts in it. */
  const size = { width: 1, height: 1, left: 0, top: 0 };

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    for (let i = plan.length - 1; i >= 0; i--) if (clock >= plan[i].at) plan.splice(i, 1)[0].run();
    const flicker = 0.92 + 0.05 * Math.sin(clock * 9.1) + 0.05 * Math.sin(clock * 14.7 + 1) + 0.03 * Math.sin(clock * 23.3);
    fire.intensity = 58 * flicker;
    fire.position.y = 2.1 + Math.sin(clock * 11.9) * 0.05;
    halo.material.opacity = 0.3 * flicker;
    lampHalo.material.opacity = 0.34 + 0.05 * Math.sin(clock * 3);
    fire.shadow.needsUpdate = true;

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
      const going = Math.min(far, step * (i > 2 ? 3.2 : i ? 2.7 : stroll));
      const walking = far > 0.03;
      if (walking) { person.at.x += (spare.x / far) * going; person.at.z += (spare.z / far) * going; }
      person.at.y = MathUtils.damp(person.at.y, person.to.y, 12, step);
      person.phase += going / (0.76 * person.size);
      person.pace = MathUtils.damp(person.pace, walking ? 1 : 0, 9, step);
      sol.stride(person.phase, person.pace);
      if (clock > person.moodUntil && person.mood !== 'normal') { person.mood = 'normal'; sol.feel('normal'); }
      if (i === 0 && begun && !arrived && !walking) arrive();

      // Look where they walk, at whoever talks, or at you.
      const front = Math.atan2(camera.position.x - person.at.x, camera.position.z - person.at.z);
      const speaker = crowd.findIndex((one) => clock < one.talkUntil);
      let face = front * 0.75 + person.face;
      if (walking) face = Math.atan2(spare.x, spare.z);
      else if (speaker >= 0 && speaker !== i && i < 3) face = MathUtils.clamp((crowd[speaker].at.x - person.at.x) * 0.16, -0.75, 0.75);
      if (i > 2) face = Math.atan2(spare.x, spare.z);
      const turn = Math.atan2(Math.sin(face - person.yaw), Math.cos(face - person.yaw));
      // In the first picture everyone already faces the right way, as in the loading picture.
      person.yaw += turn * (step ? 1 - Math.exp(-step * 8) : 1);
      sol.root.rotation.y = person.yaw;
      sol.root.position.copy(person.at).y -= SOL_FLOOR * person.size;

      const talking = clock < person.talkUntil;
      const beat = Math.sin(clock * 6.2 + i);
      if (i > 2) { sol.arm(0, 1.5 + Math.sin(clock * 9) * 0.3); sol.arm(1, 1.5 - Math.sin(clock * 9) * 0.3); }
      else if (talking) { sol.arm(1, 0.85 + beat * 0.35, 0.5); sol.arm(0, 0.65 - beat * 0.3, 0.4); }
      else { sol.arm(0, 0.12, 0.2); sol.arm(1, 0.12, 0.2); }
      sol.tilt(talking ? Math.sin(clock * 3.1) * 0.05 : Math.sin(clock * 0.9 + i * 2) * 0.02, talking ? 0.04 : 0);
      sol.look(0, 0);
      sol.update(clock + i * 1.7, step);
    });

    // The camera sways a little around what it looks at.
    camera.position.copy(home).sub(aimAt).applyAxisAngle(UP, Math.sin(clock * 0.16) * 0.01).add(aimAt);
    camera.lookAt(aimAt);
    camera.updateMatrixWorld();
    for (const kite of kites) {
      const t = (((clock * kite.speed + kite.start) % 1) + 1) % 1;
      kite.group.position.set(kite.x + Math.sin(clock * 0.2 + kite.seed) * 1.2, 2.6 + t * kite.high, kite.z);
      // The title stands above the frame, in the middle. A lantern below it shrinks away before it gets there, so it never shines behind the white words.
      spare.copy(kite.group.position).project(camera);
      const aside = MathUtils.smoothstep(Math.abs(spare.x) * 0.5 * size.width, 480, 560);
      const under = MathUtils.smoothstep((0.5 - spare.y * 0.5) * size.height - size.top, 50, 130);
      kite.group.scale.setScalar(MathUtils.smoothstep(t, 0, 0.12) * (1 - MathUtils.smoothstep(t, 0.9, 1)) * Math.max(aside, under) * (kite.z < -15 ? 1.7 : 1) + 0.001);
      kite.group.rotation.z = Math.sin(clock * 0.8 + kite.seed) * 0.07;
    }
    heads.forEach((head, i) => {
      spare.copy(crowd[i].at).y += 2.42 * crowd[i].size;
      spare.project(camera);
      head.set((spare.x * 0.5 + 0.5) * size.width - size.left, (0.5 - spare.y * 0.5) * size.height - size.top);
    });
    hooks.heads(heads);
  };

  let placed = false;
  await stage.ready();
  stage.start({
    draw,
    resize: (across, down, ratio) => {
      const [whole, part] = [canvas.getBoundingClientRect(), frame.getBoundingClientRect()];
      const { width, height: tall } = part;
      Object.assign(size, { width: across, height: down, left: part.left - whole.left, top: part.top - whole.top });
      const phone = width < 720;
      const wide = phone ? 8.4 : Math.max(14.2, (width / tall) * 7.1);
      const far = 14;
      const high = (wide * tall) / width;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(high / 2 / far));
      // The frame is what the camera is aimed at. The canvas shows more on every side of it.
      camera.setViewOffset(width, tall, -size.left, -size.top, across, down);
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
      kettle.position.set(phone ? 0.85 : 0.3, 0, phone ? 2.4 : 2);
      log.position.set(phone ? 7 : 7.2, 0, 0.4);
      lamp.position.set(phone ? -3.6 : -6.5, 0, phone ? 0 : 1.2);
      board.position.set(phone ? 3.1 : 3.35, 0, phone ? -3.6 : -3.4);
      board.rotation.y = -0.16;
      tent.position.x = phone ? -4.8 : -8.2;
      crate.visible = !phone;
      crowd.slice(0, 3).forEach((person, i) => {
        person.to.copy(person.home);
        if (placed || i) person.at.copy(person.home);
        else person.at.set(-wide * (0.5 + size.left / width) - 1.6, 0, 1.6);
      });
      if (!placed) stroll = Math.max(2.7, crowd[0].at.distanceTo(crowd[0].home) / 2.5);
      placed = true;
      stars.look.uniforms.ratio.value = sparks.look.uniforms.ratio.value = ratio;
    },
  });

  return {
    begin: () => { begun = true; },
    dispose: () => {
      people.forEach((sol) => sol.dispose());
      for (const texture of [glow, brush, poster]) texture.dispose();
      stage.dispose();
    },
  };
}