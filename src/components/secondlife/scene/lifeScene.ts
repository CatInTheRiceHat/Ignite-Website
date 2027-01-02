import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, FogExp2, Group, MathUtils, Mesh, MeshBasicMaterial,
  Object3D, PointLight, Points, PointsMaterial, Quaternion, Vector3,
} from 'three';
import { MAX_SCORE, pointsFor, type Level } from '../../../secondlife/shared/ratings';
import { loadSol } from '../../sol/solModel';
import {
  brushTexture, createAir, createContact, createForest, createGlow, createGrass, createLand, createSky, createStars, glowTexture, ground, model, paint, prop, seeded, type Air, type Tree,
} from '../../home/camp/kit';
import { breathe } from '../../home/camp/pace';
import { createStage } from '../../home/camp/stage';
import { createFire } from './fire';
import { arc, createPuppet, createThrows, GRAVITY, restPose, type Act } from './throws';

// The camp of Second Life: the campfire in the middle, a pile of firewood on the left where Sol throws from, pines and far mountains
// under a purple evening sky. The models, the materials and the way of drawing are the home page's (../../home/camp).
// While the player thinks, Sol is away fetching wood. After every answer Sol walks in from the left with a log in both hands.
// Nothing here reacts to a mouse or a finger. The page tells the scene what happened, and the scene tells the page what to play.

/** The sounds the scene asks for. `amount` says how strong, or for the fire which rating it has reached. */
export type Cue = 'grab' | 'whoosh' | 'knock' | 'thump' | 'jump' | 'step' | 'impact' | 'stage' | 'fizzle' | 'erupt';
export interface LifeHooks {
  cue: (name: Cue, amount: number) => void;
  /** The log is in the fire. The fire now waits to hear what the answer earned. */
  landed: () => void;
  /** The fire has stopped climbing. Now the page may say what the answer earned. */
  revealed: (level: Level) => void;
}
export interface Life {
  /** Sol walks in with a log and throws it on the fire. `kind` is the place of the throw in THROWS. */
  throwLog: (kind: number) => void;
  /** What the answer earned. The fire starts to climb once the log is in it. With no log on its way, it climbs right away. */
  reveal: (level: Level) => void;
  /** Ends the throw and the climb at once. */
  skip: () => void;
  /** A new round: the fire goes back to its own colors, as big as it has grown, and Sol walks off to fetch the next log. */
  next: () => void;
  /** The camp as it stands in a game already begun: the fire as big as `points` have made it, and Sol here or away fetching a log. */
  restore: (points: number, away: boolean) => void;
  /** The words and the answer box have moved aside, so the camera may come closer. */
  aside: (on: boolean) => void;
  /** How much of the screen, from the top down, words cover right now (0 to 1). The fire is kept under them, however big it grows. */
  words: (share: number) => void;
  /** Stops drawing while something covers the camp, and starts again. */
  rest: (on: boolean) => void;
  /** Slow motion, for the page where the throws are tried out. */
  pace: (speed: number) => void;
  dispose: () => void;
}

const UP = new Vector3(0, 1, 0);
/** The fire is in the middle of the picture: the camera looks straight at this place. */
const FIRE = new Vector3(0.25, 0, -0.1);
/** Where Sol throws from. */
const HOME = { x: FIRE.x - 4.1, z: 0.95, yaw: 0.5 };
const PILE = new Vector3(HOME.x - 1.05, 0, HOME.z - 2.3);
const STUMP = new Vector3(FIRE.x - 2.3, 0, -2.75);
const STUMP_TALL = 0.98;
const LOG = { long: 1.05, thick: 0.17 };
/** A short hush between the log landing and the fire starting to climb. */
const HUSH = 0.8;
/** How high the foot of the flame is. */
const FOOT = 0.3;

/** How far a place is from the middle of the valley that the camera looks down, toward the mountains. */
const fromValley = (x: number, z: number) => Math.abs(x - 0.17 * z);
/** The hills of the home page, flat in the clearing, with a valley through them so that the sky and the mountains show. */
const land = (x: number, z: number) => (ground(x, z) - (z < -16 ? (-z - 16) * 0.075 : 0)) * MathUtils.smoothstep(Math.hypot(x + 1, z - 1), 6.5, 9) * (0.12 + 0.88 * MathUtils.smoothstep(fromValley(x, z), 7, 36));

/** Rows of far mountains around the back of the camp. They are flat shapes, painted lighter toward the peaks. */
function createMountains() {
  const group = new Group();
  const rows = [
    { far: 176, low: 26, high: 60, seed: 1.3, body: '#7d5bb5', cap: '#f3b9c4', haze: '#c98aa8' },
    { far: 166, low: 18, high: 44, seed: 4.1, body: '#5b3f96', cap: '#b58fd6', haze: '#9a6aa6' },
    { far: 156, low: 12, high: 31, seed: 7.7, body: '#412a72', cap: '#7657a8', haze: '#6f4a8c' },
  ];
  for (const { far, low, high, seed, body, cap, haze } of rows) {
    const steps = 260;
    const place = new Float32Array((steps + 1) * 6);
    const colors = new Float32Array((steps + 1) * 6);
    const index: number[] = [];
    const [bodyColor, capColor, hazeColor, mix] = [new Color(body), new Color(cap), new Color(haze), new Color()];
    for (let i = 0; i <= steps; i++) {
      const angle = MathUtils.lerp(-1.45, 1.45, i / steps);
      // Sharp peaks: each wave has a point where it turns.
      let [total, size, count, sum] = [0, 1, 2.3, 0];
      for (let k = 0; k < 5; k++) { total += size * (1 - Math.abs(Math.sin(angle * count + seed * (k + 1) * 1.71))); sum += size; size *= 0.52; count *= 2.17; }
      const peak = (total / sum) ** 1.7;
      const [x, z, top] = [Math.sin(angle) * far, -Math.cos(angle) * far, low + (high - low) * peak];
      place.set([x, -6, z, x, top, z], i * 6);
      hazeColor.toArray(colors, i * 6);
      mix.copy(bodyColor).lerp(capColor, MathUtils.smoothstep(peak, 0.45, 0.95)).toArray(colors, i * 6 + 3);
      if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(place, 3)).setAttribute('color', new BufferAttribute(colors, 3));
    shape.setIndex(index);
    const mesh = new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -8;
    group.add(mesh);
  }
  return group;
}

/** Firewood: every log is the same two shapes, bark around a lighter middle that shows at both ends. */
function createLogs(air: Air, brush: ReturnType<typeof brushTexture>) {
  const bark = new CylinderGeometry(LOG.thick, LOG.thick * 0.96, LOG.long, 11, 1, true);
  const core = new CylinderGeometry(LOG.thick * 0.9, LOG.thick * 0.86, LOG.long + 0.012, 11);
  const looks = [paint(air, { map: brush, color: '#9a6038', rim: 0.3 }), paint(air, { map: brush, color: '#e6b87e' })];
  return () => {
    const log = new Group();
    for (const [shape, look] of [[bark, looks[0]], [core, looks[1]]] as const) {
      const mesh = new Mesh(shape, look);
      mesh.castShadow = mesh.receiveShadow = true;
      log.add(mesh);
    }
    return log;
  };
}

/** Builds the camp inside `canvas`. Fails when the browser cannot draw 3D, and the page then shows its flat version. */
export async function createLife(canvas: HTMLCanvasElement, hooks: LifeHooks): Promise<Life> {
  const stage = createStage(canvas);
  const { scene, camera, small } = stage;
  let gone = false;
  const files = Promise.all(['pine', 'pine-far', 'campfire', 'bench'].map(model));
  const extras = Promise.allSettled(['tent', 'lantern', 'backpack'].map(model));
  const solFile = loadSol();
  // If one of these fails first, the other must not be left without anyone listening.
  solFile.catch(() => {});
  await breathe();
  const air = createAir();
  air.rim.value.set('#b48be6');
  air.rimFrom.value.set(-0.5, 0.7, -0.5);
  const random = seeded(2027);
  const glow = glowTexture();
  const brush = brushTexture();

  // ---- Evening sky ----
  scene.fog = new FogExp2('#6d4787', 0.0105);
  const sky = createSky(air);
  sky.colors.top.value.set('#2a1b6c');
  sky.colors.mid.value.set('#8449b0');
  sky.colors.low.value.set('#f2a08f');
  // The sun has just set behind the mountains, so only its glow is left.
  sky.colors.sun.value.set(-0.42, -0.05, -1);
  sky.colors.sunlight.value = 0.6;
  const stars = createStars(air, small ? 320 : 700, random);
  stars.look.uniforms.show.value = 0.7;
  scene.add(sky.mesh, stars.points, createMountains());
  await breathe();
  scene.add(createLand(air, brush, small, 8.5, land));
  await breathe();

  // ---- Forest ----
  const trees: Tree[] = [
    { x: -13.2, z: -3.8, size: 7.6 }, { x: -17.4, z: -1.6, size: 8.8 }, { x: -11.4, z: -7.6, size: 6.6 }, { x: -16.4, z: -8.4, size: 8 }, { x: -20.6, z: -4, size: 9 },
    { x: 11.6, z: -3.4, size: 7.4 }, { x: 14.6, z: 0.2, size: 9 }, { x: 8.4, z: -8.4, size: 6.2 }, { x: 13.2, z: -8.6, size: 7.6 }, { x: 18.4, z: -4.6, size: 9.2 },
    { x: 4.6, z: -12.8, size: 4.8 }, { x: -7.8, z: -12.6, size: 4.6 },
  ];
  const closeUp = trees.length;
  const total = small ? 180 : 420;
  for (let tries = 0; trees.length < total && tries < 9000; tries++) {
    const [x, z] = [(random() - 0.5) * 170, -12 - random() * 98];
    // Few trees stand in the valley, and those are small.
    const open = 1 - MathUtils.smoothstep(fromValley(x, z), 6, 22);
    if (random() < open * 0.94) continue;
    if (Math.sin(x * 0.16) + Math.cos(z * 0.21 + x * 0.05) < random() * 1.5 - 0.35) continue;
    trees.push({ x, z, size: (4.4 + random() * 3.4) * (1 - open * 0.45) });
  }
  const [pine, pineFar, fireplace, bench] = await files.catch((problem) => { stage.dispose(); throw problem; });
  const [tent, lantern, backpack] = (await extras).map((file) => (file.status === 'fulfilled' ? file.value : null));
  scene.add(createForest(air, pine, pineFar, trees, closeUp, random, land).group);
  await breathe();
  scene.add(createGrass(air, small ? 220 : 520, (x, z) => { const away = Math.hypot((x + 1) * 0.8, z - 0.5); return z > -15 && away > 6.8 && (away < 15 || random() < 0.3) && !(z > 5.5 && Math.abs(x) < 7); }, random));
  await breathe();

  // ---- Camp ----
  const stand = (object: Object3D, x: number, z: number, turn = 0, shade: [number, number] | null = [1, 1]) => {
    const group = new Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.add(object);
    if (shade) group.add(createContact(glow, ...shade));
    scene.add(group);
    return group;
  };
  // The stones stand on a thin disc. It goes under the ground, or its edge shows as a broken dark line.
  stand(prop(fireplace, paint(air, { map: fireplace.map, rim: 0.2 }), 2.7), FIRE.x, FIRE.z, 0.4, [2, 2]).children[0].position.y = -0.12;
  stand(prop(bench, paint(air, { map: bench.map }), [3.5, 2.1, 2.2]), 4.6, -1.5, -0.62, [2.3, 1.1]);
  if (tent) stand(prop(tent, paint(air, { map: tent.map }), 4.4), -9.4, -4.2, 0.72, [2.6, 3]);
  if (backpack) stand(prop(backpack, paint(air, { map: backpack.map }), 1.8), 6.4, -0.4, -0.7, [1, 0.85]);
  const tentLight = new PointLight('#ffb25e', tent ? 15 : 0, 7.5, 1.4);
  tentLight.position.set(-9.2, 1.3, -3.9);
  scene.add(tentLight);
  const lamp = { look: paint(air, { glass: true }), halo: createGlow(glow, '#ffb84f', 3.6, false), light: new PointLight('#ffb452', lantern ? 9 : 0, 8, 1.3) };
  if (lantern) {
    lamp.look.map = lantern.map;
    stand(prop(lantern, lamp.look, 1.35), -6.9, -1.7, 0.3, [0.55, 0.55]);
    lamp.halo.position.set(-6.9, 0.62, -1.7);
    lamp.halo.material.opacity = 0.4;
    scene.add(lamp.halo);
  }
  lamp.light.position.set(-6.7, 1.1, -0.9);
  scene.add(lamp.light);

  // The stump that the bank shot bounces off.
  const wood = paint(air, { map: brush, color: '#7d4c31' });
  const stump = new Mesh(new CylinderGeometry(0.58, 0.76, STUMP_TALL, 14).translate(0, STUMP_TALL / 2, 0), wood);
  const stumpTop = new Mesh(new CylinderGeometry(0.54, 0.58, 0.05, 14).translate(0, STUMP_TALL + 0.01, 0), paint(air, { map: brush, color: '#d9a56c' }));
  stump.castShadow = stump.receiveShadow = stumpTop.receiveShadow = true;
  const stumpPlace = stand(stump, STUMP.x, STUMP.z, 0.5, [1.05, 0.95]);
  stumpPlace.add(stumpTop);
  const stumpShake = { value: 0 };

  // ---- Firewood ----
  const pile = new Group();
  pile.position.copy(PILE);
  // The logs lie with one end toward the camera, so their pale ends show.
  pile.rotation.y = 0.32;
  pile.add(createContact(glow, 1.25, 0.95));
  scene.add(pile);
  const newLog = createLogs(air, brush);
  const lie = new Quaternion().setFromUnitVectors(UP, new Vector3(0, 0, 1));
  const rise = LOG.thick * Math.sqrt(3);
  const rows = [[-1.5, -0.5, 0.5, 1.5], [-1, 0, 1], [-0.5, 0.5]];
  rows.forEach((row, level) => row.forEach((across) => {
    const piled = newLog();
    piled.position.set(across * LOG.thick * 2.04, LOG.thick + level * rise, (random() - 0.5) * 0.16);
    piled.quaternion.copy(lie).multiply(new Quaternion().setFromAxisAngle(UP, random() * 6));
    pile.add(piled);
  }));

  /** The log Sol brings in. It is the same one every round: once it has burned, Sol comes back with it as a new one. */
  const carried = newLog();
  carried.visible = false;
  scene.add(carried);
  /** The log while it is in Sol's hand or in the air. */
  let log: Group | null = null;
  const holdAt = new Vector3(0, LOG.long / 2 - 0.16, 0);
  const none = new Quaternion();
  const flight = { on: false, from: new Vector3(), to: new Vector3(), time: 1, t: 0, turns: 1, spiral: false, start: new Quaternion(), axis: new Vector3(1, 0, 0) };
  const logSpot = new Vector3();
  const logShade = createContact(glow, 0.62, 0.34, 0.45);
  logShade.visible = false;
  scene.add(logShade);

  // ---- Fire ----
  const fire = createFire(scene, air, glow, FIRE, small);
  scene.add(new AmbientLight('#9384dc', 1.3));
  const evening = new DirectionalLight('#c3a8ff', 0.95);
  evening.position.set(-10, 18, 12);
  scene.add(evening);

  // Embers that float over the camp.
  const embers = Array.from({ length: small ? 14 : 30 }, () => ({ home: new Vector3((random() - 0.5) * 22, 0.6 + random() * 4.2, 4.5 - random() * 11), seed: random() * 40, speed: 0.12 + random() * 0.2 }));
  const emberPlace = new BufferAttribute(new Float32Array(embers.length * 3), 3);
  const emberPoints = new Points(new BufferGeometry().setAttribute('position', emberPlace), new PointsMaterial({ map: glow, color: '#ffb066', size: 0.3, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.85 }));
  emberPoints.frustumCulled = false;
  scene.add(emberPoints);

  // ---- Sol ----
  const sol = await solFile.catch((problem) => { stage.dispose(); throw problem; });
  if (gone) { sol.dispose(); throw new Error('left'); }
  sol.root.traverse((item) => { if (item instanceof Mesh && !(item.material instanceof MeshBasicMaterial)) item.castShadow = true; });
  scene.add(sol.root);
  const puppet = createPuppet(sol, 1);
  let step = 0;
  let clock = 0;
  let watching: 'sol' | 'fire' = 'sol';
  let lowness = 0;
  let lift = 0;
  /** Sol is out of the picture, fetching a log. */
  let away = false;
  /** The day's points that the fire already shows, and what they will be once the answer being shown is counted in. */
  let points = 0;
  let after = 0;
  /** How much of the screen, from the top, the words cover. */
  let roof = 0.1;
  const spare = new Vector3();
  const ahead = new Vector3();
  const side = new Vector3();
  const spareTurn = new Quaternion();

  const door = { x: HOME.x - 8, z: HOME.z - 1.7 };
  const throws = createThrows(puppet, {
    home: HOME,
    door: () => {
      // The first place to the left where nothing of Sol shows in the picture as it is right now.
      door.z = HOME.z - 1.7;
      for (door.x = HOME.x - 2; door.x > -24; door.x -= 0.1) if (spare.set(door.x + 1.25, 1.3, door.z).project(camera).x < -1.03) break;
      return door;
    },
    ground: (x, z) => Math.max(0, land(x, z)),
    fire: new Vector3(FIRE.x - 0.1, 0.8, FIRE.z + 0.15),
    stump: new Vector3(STUMP.x, STUMP_TALL + 0.16, STUMP.z),
    step: () => step,
    carry: () => {
      log = carried;
      flight.on = false;
      sol.root.visible = true;
      away = false;
      puppet.grip.add(log);
      log.position.copy(holdAt);
      log.quaternion.copy(none);
      log.scale.setScalar(1);
      log.visible = true;
    },
    release: (to, time, turns, spiral = false) => {
      if (!log) return;
      scene.attach(log);
      Object.assign(flight, { on: true, time, t: 0, turns, spiral });
      flight.from.copy(log.position);
      flight.to.copy(to);
      flight.start.copy(log.quaternion);
      // It tumbles end over end, the way it was thrown.
      spare.subVectors(to, log.position).setY(0).normalize();
      flight.axis.crossVectors(UP, spare).normalize();
    },
    flying: () => flight.on,
    log: () => (log ? log.getWorldPosition(logSpot) : logSpot.set(FIRE.x, 1, FIRE.z)),
    land: () => land_(),
    dust: (at, much = 1) => {
      fire.puff(at, '#c9a58a', { wide: 0.7 * much, lift: 0.7 * much, fall: 0.9, grain: 1.5 });
      if (at.distanceTo(spare.set(STUMP.x, at.y, STUMP.z)) < 0.5) stumpShake.value = 1;
    },
    cue: (name, strength = 1) => hooks.cue(name, strength),
    watch: (what, low = 0) => { watching = what; lowness = low; },
  });

  // ---- What is going on ----
  /** Sol's part right now. When it is over, Sol goes back to small things. */
  let act: Act | null = null;
  let phase: 'idle' | 'throwing' | 'hush' | 'climbing' | 'shown' = 'idle';
  let pending: Level | null = null;
  let landedAt = 0;
  let turned = false;
  /** The player asked to skip, so the fire goes straight to its end once it knows what the answer earned. */
  let skipped = false;
  let speed = 1;
  let isAside = false;
  /** Sol is on the way out of the picture. */
  let leaving = false;
  function* chain(...acts: Act[]): Act { for (const one of acts) yield* one; }
  const idle = () => throws.idle(Math.random);
  const watch = () => throws.watchFire(() => fire.state.tall, turned);
  const shown = (level: Level) => { phase = 'shown'; points = after; hooks.revealed(level); };
  const climb = (level: Level) => {
    phase = 'climbing';
    watching = 'fire';
    fire.climb(level, after, (name, at) => hooks.cue(name, at), () => shown(level));
  };
  const dropLog = () => {
    if (log) log.visible = false;
    log = null;
    flight.on = false;
    logShade.visible = false;
  };
  function land_() {
    dropLog();
    if (phase !== 'throwing') return;
    phase = 'hush';
    landedAt = clock;
    fire.impact();
    hooks.cue('impact', 1);
    hooks.landed();
  }

  // ---- Camera ----
  interface Shot { eye: Vector3; aim: Vector3; down: number }
  const shot = (): Shot => ({ eye: new Vector3(), aim: new Vector3(), down: 0 });
  /** While the player thinks, close on Sol for the throw, on the fire for the climb, and low for the big jump. */
  const shots = { think: shot(), sol: shot(), fire: shot(), low: shot() };
  const [now, goal] = [shot(), shot()];
  /** `span` is how much of the world fits in the height of the picture, for each unit of distance from the camera. */
  const frame = { width: 1, height: 1, down: -1, set: false, span: 0.73 };

  const draw = (_: number, real: number) => {
    step = real * speed;
    clock += step;
    air.time.value = clock;

    // Sol
    if (act?.next().done) {
      act = null;
      if (leaving) { leaving = false; away = true; sol.root.visible = false; }
    }
    if (!act && !away && (phase === 'idle' || phase === 'shown')) act = phase === 'idle' ? idle() : watch();
    sol.glow(0.6, 0.3);
    puppet.apply(clock, step);

    // The log flies.
    if (log && flight.on) {
      flight.t = Math.min(flight.time, flight.t + step);
      arc(flight.from, flight.to, flight.time, flight.t, log.position);
      const angle = flight.turns * Math.PI * 2 * (flight.t / flight.time);
      if (flight.spiral) {
        // Thrown like a dart: it points where it goes and spins around itself.
        spare.subVectors(flight.to, flight.from).divideScalar(flight.time);
        spare.y += GRAVITY * (flight.time / 2 - flight.t);
        log.quaternion.setFromUnitVectors(UP, spare.normalize()).multiply(spareTurn.setFromAxisAngle(UP, angle));
        log.quaternion.slerpQuaternions(flight.start, log.quaternion, Math.min(1, flight.t / 0.05));
      } else {
        log.quaternion.setFromAxisAngle(flight.axis, angle).multiply(flight.start);
      }
      const high = Math.max(0, log.position.y - LOG.thick);
      logShade.visible = true;
      logShade.position.set(log.position.x, 0.05, log.position.z);
      logShade.scale.set(0.62 / (1 + high * 0.22), 1, 0.34 / (1 + high * 0.22));
      logShade.material.opacity = 0.45 / (1 + high * 0.55);
      if (flight.t >= flight.time) flight.on = false;
    }
    stumpShake.value = Math.max(0, stumpShake.value - step * 3.5);
    stumpPlace.rotation.z = Math.sin(clock * 38) * 0.035 * stumpShake.value;

    if (phase === 'hush' && !skipped && pending !== null && clock - landedAt > HUSH) climb(pending);
    fire.update(clock, step);
    lamp.look.knobs.glow.value = 0.9 + Math.sin(clock * 3.1) * 0.06;

    embers.forEach((ember, i) => {
      const drift = (clock * ember.speed + ember.seed) % 1;
      emberPlace.setXYZ(i, ember.home.x + Math.sin(clock * 0.31 + ember.seed) * 1.5 + drift * 1.2, ember.home.y + drift * 2.4 + Math.sin(clock * 0.53 + ember.seed * 2) * 0.35, ember.home.z + Math.cos(clock * 0.27 + ember.seed) * 1.1);
    });
    emberPlace.needsUpdate = true;

    // Camera
    const close = isAside ? (watching === 'fire' ? shots.fire : shots.sol) : shots.think;
    goal.eye.copy(close.eye).lerp(shots.low.eye, isAside ? lowness : 0);
    goal.aim.copy(close.aim).lerp(shots.low.aim, isAside ? lowness : 0);
    goal.down = close.down;
    // While Sol walks in or out, the camera turns a little that way.
    const trail = isAside && watching === 'sol' && !away ? MathUtils.clamp((puppet.pose.x - HOME.x) * 0.3, -1.8, 0) : 0;
    goal.eye.x += trail;
    goal.aim.x += trail;
    // The fire has to fit under the words, however big it has grown. Its foot stays where it is in the picture, and the camera
    // moves back until its tip is under them. During a throw nothing is up there but the log, so the fire may use that room.
    const reach = spare.subVectors(goal.eye, goal.aim).length();
    const foot = 0.5 + goal.down + (goal.aim.y - FOOT) / (reach * frame.span);
    const room = Math.max(0.12, foot - (phase === 'throwing' ? Math.min(roof, 0.12) : roof) - 0.035);
    const back = MathUtils.clamp((fire.state.tall - FOOT) / (room * frame.span * reach), 1, 2.3);
    if (back > 1) {
      goal.eye.sub(goal.aim).multiplyScalar(back).add(goal.aim);
      const rise = FOOT + (foot - 0.5 - goal.down) * reach * back * frame.span - goal.aim.y;
      goal.eye.y += rise;
      goal.aim.y += rise;
    }
    // On a narrow screen Sol's throwing place can fall outside the picture. While Sol is at the camp, the camera stays far enough
    // back to show all of Sol.
    if (!away) {
      ahead.subVectors(goal.aim, goal.eye).normalize();
      side.crossVectors(ahead, UP).normalize();
      spare.set(HOME.x - 1.3, 1.3, HOME.z).sub(goal.eye);
      const deep = spare.dot(ahead);
      const needed = -spare.dot(side) / (0.95 * 0.5 * frame.span * camera.aspect);
      if (needed > deep) goal.eye.addScaledVector(ahead, deep - needed);
    }
    const quick = frame.set ? 1 - Math.exp(-step * (lowness ? 4.2 : 2.5)) : 1;
    now.eye.lerp(goal.eye, quick);
    now.aim.lerp(goal.aim, quick);
    now.down = MathUtils.lerp(now.down, goal.down, quick);
    frame.set = true;
    if (Math.abs(now.down - frame.down) > 0.0004) {
      frame.down = now.down;
      camera.setViewOffset(frame.width, frame.height, 0, -frame.height * now.down, frame.width, frame.height);
    }
    const sway = Math.sin(clock * 0.17) * 0.014;
    const shake = fire.state.shake * 0.11;
    // A log thrown very high takes the camera up and back with it.
    lift = MathUtils.damp(lift, isAside && log && flight.on ? Math.max(0, log.position.y - 4.4) : 0, 5.5, step);
    spare.subVectors(now.eye, now.aim);
    camera.position.set(
      now.aim.x + spare.x * Math.cos(sway) + spare.z * Math.sin(sway) + Math.sin(clock * 61) * shake,
      now.eye.y + lift * 0.3 + Math.sin(clock * 0.23) * 0.05 + Math.sin(clock * 47 + 1) * shake,
      now.aim.z + spare.z * Math.cos(sway) - spare.x * Math.sin(sway) + lift * 1.1,
    );
    camera.lookAt(spare.copy(now.aim).setY(now.aim.y + lift * 0.62));
  };

  fire.kindle(true);
  fire.restore(0);
  restPose(puppet.pose, HOME);
  act = idle();
  await stage.ready();
  if (gone) throw new Error('left');
  stage.start({
    draw,
    resize: (width, height, ratio) => {
      const tall = camera.aspect < 0.95;
      camera.fov = tall ? 52 : 40;
      frame.span = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));
      // On a wide screen the words sit in the sky above the camp. On a phone they take the top of the screen, and the camp the rest.
      const room = tall ? MathUtils.clamp(0.19 + (700 - height) * 0.0002, 0.15, 0.22) : MathUtils.clamp(0.1 + (720 - height) * 0.0003, 0.08, 0.15);
      // The fire is in the middle of every picture but one: on a narrow screen the throw needs Sol and the fire side by side.
      const [x, z] = [FIRE.x, FIRE.z];
      if (tall) {
        shots.think.eye.set(x + 1.7, 4.9, 20.5); shots.think.aim.set(x, 3.1, z); shots.think.down = room;
        shots.sol.eye.set(x - 0.8, 3.9, 15.8); shots.sol.aim.set(x - 2.2, 2.3, 0); shots.sol.down = 0.05;
        shots.fire.eye.set(x + 1.5, 4.1, 18.8); shots.fire.aim.set(x, 2.7, z); shots.fire.down = 0.06;
        shots.low.eye.set(x - 0.6, 2.1, 15.2); shots.low.aim.set(x - 1.8, 2.9, 0); shots.low.down = 0.04;
      } else {
        shots.think.eye.set(x + 3.45, 4.7, 14.6); shots.think.aim.set(x, 3.5, z); shots.think.down = room;
        shots.sol.eye.set(x + 2.7, 3.5, 11.4); shots.sol.aim.set(x - 0.7, 2.05, 0.1); shots.sol.down = 0.03;
        shots.fire.eye.set(x + 2.9, 3.8, 11.9); shots.fire.aim.set(x, 2.45, z); shots.fire.down = 0.04;
        shots.low.eye.set(x + 2.3, 2.1, 11.2); shots.low.aim.set(x - 0.5, 2.45, 0); shots.low.down = 0.02;
      }
      Object.assign(frame, { width, height, down: -1 });
      fire.resize(ratio);
      stars.look.uniforms.ratio.value = ratio;
    },
  });

  return {
    throwLog: (kind) => {
      if (phase === 'throwing' || phase === 'hush' || phase === 'climbing') return;
      fire.calm(points);
      phase = 'throwing';
      pending = null;
      skipped = false;
      turned = kind === 3;
      dropLog();
      // Sol is away fetching the log. If not, Sol hurries off first and comes back with it.
      act = away ? chain(throws.perform(kind), watch()) : chain(throws.leave(true), throws.perform(kind), watch());
      leaving = false;
      stage.stir();
    },
    reveal: (level) => {
      if (phase === 'climbing') return;
      pending = level;
      after = Math.min(MAX_SCORE, points + pointsFor(level));
      if (phase === 'idle' || phase === 'shown') {
        turned = false;
        if (!away && !leaving) act = watch();
        climb(level);
      } else if (phase === 'hush' && skipped) { fire.settle(level, after); shown(level); }
    },
    skip: () => {
      if (phase !== 'throwing' && phase !== 'hush' && phase !== 'climbing') return;
      dropLog();
      lowness = 0;
      watching = 'fire';
      // A skip while Sol is still out of the picture brings Sol to the throwing place at once.
      if (away) { away = false; sol.root.visible = true; restPose(puppet.pose, HOME); }
      leaving = false;
      act = chain(throws.recover(), watch());
      skipped = true;
      if (phase === 'throwing') hooks.landed();
      phase = 'hush';
      if (pending !== null) { fire.settle(pending, after); shown(pending); }
    },
    next: () => {
      fire.calm(points);
      phase = 'idle';
      pending = null;
      watching = 'sol';
      lowness = 0;
      dropLog();
      if (!away) { leaving = true; act = throws.leave(); }
    },
    restore: (total, gone) => {
      points = after = MathUtils.clamp(total, 0, MAX_SCORE);
      fire.restore(points);
      phase = 'idle';
      pending = null;
      skipped = false;
      watching = 'sol';
      lowness = 0;
      dropLog();
      leaving = false;
      away = gone;
      sol.root.visible = !gone;
      restPose(puppet.pose, HOME);
      act = gone ? null : idle();
      stage.stir();
    },
    aside: (on) => { isAside = on; },
    words: (share) => { roof = MathUtils.clamp(share, 0, 0.75); },
    rest: (on) => { if (on) stage.rest(); else stage.stir(); },
    pace: (value) => { speed = value; },
    dispose: () => {
      gone = true;
      sol.dispose();
      glow.dispose();
      brush.dispose();
      stage.dispose();
    },
  };
}
