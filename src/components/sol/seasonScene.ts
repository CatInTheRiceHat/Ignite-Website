import { Color, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, MathUtils, Mesh, Plane, Vector2, Vector3, type BufferGeometry, type MeshBasicMaterial } from 'three';
import type { Mood } from '../../data/samples';
import { brushTexture, createAir, createPuffs, createSky, glowTexture, paint, seeded } from '../home/camp/kit';
import { createStage } from '../home/camp/stage';
import { loadSol, SOL_FLOOR } from './solModel';
import {
  beanie, createFall, createSpring, createSummer, createWinter, mapleLeaf, strawHat, type Fall, type Place, type Season, type Spring, type Summer, type Tools, type Winter,
} from './seasonSets';

// Sol walks around in four places, one for each season (seasonSets.ts builds them). In every place Sol follows a small script, written below like a story: go there, look up, jump in.
// People can tap Sol, pick Sol up and drop Sol somewhere else, tap the things in the scene, or tap the ground to send Sol there.
export type { Season };
export interface Walk {
  /** Changes the place. Sol walks in from the left. */
  show: (season: Season) => Promise<void>;
  poke: (mood: Mood) => void;
  /** Someone pressed on Sol. Holding on, or dragging, picks Sol up until they let go. */
  hold: (event: { pointerId: number; clientX: number; clientY: number }) => void;
  /** True while Sol is up in the air in someone's hand. */
  carried: () => boolean;
  /** True right after Sol was carried, so letting go does not count as a poke. */
  dropped: () => boolean;
  dispose: () => void;
}
export interface WalkHooks {
  /** Where the top of Sol's head is, in pixels from the top left, and how tall Sol is. */
  spot: (x: number, y: number, tall: number) => void;
  /** Sol did everything there is to do here. Return true to leave for another season, or false to stay. */
  done: () => boolean;
  /** Someone picked Sol up. */
  lifted: () => void;
}
type Story = Generator<void, void, void>;

const TALL = 2.5;
const WALK = 2.2;
const RUN = 4.4;
/** How high Sol's feet are when they first touch the heap of leaves. */
const LEAVES = 1.9;
/** How far Sol goes down to sit. */
const SEAT = 0.17;
/** How many seconds a press takes to pick Sol up when the pointer stays still. */
const PRESS = 0.26;

/** Builds the scene inside `canvas`. Fails when the browser has no WebGL. */
export async function createWalk(canvas: HTMLCanvasElement, first: Season, hooks: WalkHooks): Promise<Walk> {
  const sol = await loadSol();
  const stage = createStage(canvas);
  const { scene, camera, small, renderer } = stage;
  const air = createAir();
  const [glow, brush] = [glowTexture(), brushTexture()];
  const tools: Tools = { air, brush, glow, small, random: seeded(77) };
  const sky = createSky(air);
  const fog = new FogExp2('#ffffff', 0.015);
  scene.fog = fog;
  const soft = new HemisphereLight('#ffffff', '#ffffff', 1.7);
  const sun = new DirectionalLight('#ffffff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 42 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 4;
  const puffs = createPuffs(scene);
  scene.add(sky.mesh, soft, sun, sun.target, sol.root);
  sol.root.traverse((item) => { if (item instanceof Mesh && item.name) item.castShadow = true; });
  sol.glow(0.52, 0.5);

  // ---- What Sol wears ----
  const wear = new Group();
  // The model file is 2.4 times smaller than Sol.
  wear.scale.setScalar(1 / 2.4);
  sol.root.getObjectByName('body')?.add(wear);
  const leaf = new Mesh(mapleLeaf(), paint(air, { color: '#f0a03a', leafy: true, rim: 0.2 }));
  leaf.material.side = DoubleSide;
  leaf.scale.setScalar(0.62);
  leaf.position.set(-0.52, 1.82, 0.42);
  leaf.rotation.set(-0.7, -0.3, 0.6);
  const hats = { fall: leaf, winter: beanie(tools, '#a8324a', '#c9485c'), summer: strawHat(tools) };
  hats.winter.position.set(0.06, 1.62, 0);
  hats.winter.rotation.z = -0.1;
  hats.summer.position.set(0.05, 1.72, 0);
  hats.summer.rotation.z = -0.12;
  wear.add(hats.fall, hats.winter, hats.summer);

  // ---- Sol ----
  const at = new Vector3();
  const me = { yaw: 0, phase: 0, pace: 0, stride: 0, lift: 0, inAir: false, mood: 'normal' as Mood, walking: false, kicking: false, kick: 0, landed: -10, bob: 0, steps: [0, 0], wasUp: false, hopped: false, wet: false, plain: false, sit: 0, sitting: false };
  const rest = { left: 0.12, right: 0.12, leftOut: 0.2, rightOut: 0.2, side: 0, fore: 0, face: 0, lookX: null as number | null, lookY: null as number | null };
  let pose = { ...rest };
  let [clock, step, reach, phone] = [0, 0, 5, false];
  let place: Place | null = null;
  let story: Story | null = null;
  const feel = (mood: Mood) => { if (mood !== me.mood) sol.feel(mood); me.mood = mood; };
  const x = (part: number) => part * reach;

  /** One step toward a spot. True while Sol is still on the way. */
  const walk = (toX: number, toZ: number, speed: number) => {
    const [dx, dz] = [toX - at.x, toZ - at.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.05) return false;
    const going = Math.min(far, speed * step);
    at.x += (dx / far) * going;
    at.z += (dz / far) * going;
    for (const spot of place?.spots ?? []) {
      if (!spot.solid) continue;
      const [ox, oz] = [at.x - spot.at.x, at.z - spot.at.z];
      const near = Math.hypot(ox, oz);
      const room = spot.reach + 0.75;
      // Around things, along the front of them, instead of through them.
      if (near < room && Math.hypot(toX - spot.at.x, toZ - spot.at.z) >= room - 0.05) { at.x = spot.at.x + (ox / near) * room; at.z = spot.at.z + (oz / near) * room + going * 0.6; }
    }
    me.walking = true;
    me.phase += going / 0.76;
    // Mostly turned to the camera while walking sideways, so the face stays in the picture.
    const way = Math.atan2(dx, dz);
    pose.face = MathUtils.clamp(way * 0.42, -1.1, 1.1);
    if (speed > 3) { pose.fore = 0.14; pose.left = pose.right = 0.5; }
    return true;
  };
  function* go(toX: number, toZ: number, speed = WALK): Story { while (walk(toX, toZ, speed)) yield; }
  /** Time passes. `each` poses Sol: `k` goes from 0 to 1, and `t` counts seconds. */
  function* stay(seconds: number, each?: (k: number, t: number) => void): Story { for (let t = 0; t < seconds; t += step) { each?.(t / seconds, t); yield; } }
  /** A big jump to another spot. `touch` runs as soon as Sol comes down on something that high. */
  function* leap(toX: number, toZ: number, toLift: number, high: number, seconds: number, touch?: { high: number; run: () => void }): Story {
    // First a crouch
    yield* stay(0.22, (k) => { pose.fore = 0.16 * k; pose.left = pose.right = -0.2 * k; });
    const from = { x: at.x, z: at.z, lift: me.lift };
    me.inAir = true;
    for (let t = 0; t < seconds; t += step) {
      const k = t / seconds;
      at.x = MathUtils.lerp(from.x, toX, k);
      at.z = MathUtils.lerp(from.z, toZ, k);
      me.lift = MathUtils.lerp(from.lift, toLift, k) + high * 4 * k * (1 - k);
      if (touch && k > 0.5 && me.lift < touch.high) { touch.run(); touch = undefined; }
      pose.left = pose.right = 1.5;
      pose.face = MathUtils.clamp((toX - from.x) * 0.2, -0.6, 0.6);
      yield;
    }
    at.set(toX, at.y, toZ);
    me.lift = toLift;
    me.inAir = false;
    touch?.run();
  }
  const cheer = (t: number) => { pose.left = 1.35 + Math.sin(t * 11) * 0.25; pose.right = 1.35 - Math.sin(t * 11) * 0.25; };
  /** Arms and legs go everywhere, while Sol hangs in the air. */
  const flail = () => { me.kicking = true; pose.left = 0.85 + Math.sin(clock * 19) * 1.15; pose.right = 0.85 + Math.sin(clock * 19 + 2.4) * 1.15; };
  /** Sol falls from someone's hand: into the leaves or the puddle, or onto the ground in front of anything else. */
  function* drop(set: Place): Story {
    const soft = current === 'fall' ? (set as Fall).heap : current === 'spring' ? (set as Spring).puddle : null;
    const into = soft && Math.abs(at.x - soft.x) < 1.7 ? soft : null;
    const floor = into && current === 'fall' ? 0.66 : 0;
    const to = into ? { x: into.x + MathUtils.clamp(at.x - into.x, -0.5, 0.5), z: into.z + 0.1 } : { x: at.x, z: at.z };
    if (!into) for (const spot of set.spots) {
      const [aside, room] = [at.x - spot.at.x, spot.reach + 0.75];
      if (spot.solid && Math.abs(aside) < room) to.z = Math.max(to.z, spot.at.z + Math.sqrt(room ** 2 - aside ** 2));
    }
    me.inAir = true;
    let waiting = true;
    for (let speed = 0; me.lift !== floor || Math.abs(at.z - to.z) > 0.08;) {
      speed += 26 * step;
      me.lift = me.lift > floor ? Math.max(floor, me.lift - speed * step) : MathUtils.damp(me.lift, floor + 0.01, 14, step);
      if (floor && waiting && me.lift < LEAVES) { waiting = false; (set as Fall).rustle(1); }
      at.x = MathUtils.damp(at.x, to.x, 9, step);
      at.z = MathUtils.damp(at.z, to.z, 9, step);
      flail();
      yield;
    }
    me.inAir = false;
    me.landed = clock;
    if (!into) puffs.puff(at.clone().setY(0.1), '#ffffff', { wide: 1.2, lift: 0.8, fall: 1.3, grain: 0.7 });
    yield* stay(1.3, (_k, t) => { pose.side = Math.sin(t * 15) * 0.13 * Math.exp(-t * 2.4); pose.left = pose.right = 0.7 * Math.exp(-t * 2); });
    if (floor) { feel('excited'); yield* leap(at.x - (phone ? 0.9 : 1.6), at.z + 2.65, 0, 1.6, 0.7); yield* stay(0.5); }
    feel('normal');
    yield* stay(0.5);
    me.plain = false;
    yield* tell(current, set);
  }
  function* hello(): Story { feel('happy'); sol.wave(); yield* stay(2.3, (_k, t) => { pose.side = Math.sin(t * 3) * 0.04; }); feel('normal'); }

  // ---- What Sol does in each season ----
  function* fall(set: Fall): Story {
    yield* go(x(-0.4), 1.5);
    feel('awe');
    yield* stay(2.4, (k) => { pose.fore = -0.16; pose.lookY = -1; pose.right = 1.5; pose.rightOut = 0.5; pose.face = 0.25 * k; });
    feel('normal');
    yield* go(set.heap.x - (phone ? 2 : 3.6), set.heap.z + 1.9);
    feel('excited');
    sol.hop();
    yield* stay(0.7, () => { pose.face = 0.7; });
    feel('determined');
    yield* stay(0.35, (k) => { pose.face = 0.7; pose.fore = 0.12 * k; });
    // The leaves fly up when Sol's feet reach the top of the heap, not when Sol sits in it.
    yield* leap(set.heap.x, set.heap.z + 0.1, 0.66, 2, 0.75, { high: LEAVES, run: () => set.rustle(1) });
    feel('laughing');
    yield* stay(1.5, (_k, t) => cheer(t));
    feel('normal');
    yield* stay(2.2, (k) => { pose.face = Math.sin(k * Math.PI * 2) * 0.6; pose.lookX = Math.sin(k * Math.PI * 2); });
    set.rustle(0.8);
    hats.fall.visible = true;
    feel('excited');
    yield* leap(set.heap.x - (phone ? 0.9 : 1.6), set.heap.z + 2.75, 0, 1.6, 0.7);
    yield* stay(1.2, (_k, t) => { pose.side = Math.sin(t * 16) * 0.12 * Math.exp(-t); });
    feel('normal');
    yield* go(x(-0.12), 1.9);
    yield* hello();
  }

  function* winter(set: Winter): Story {
    const { pond } = set;
    const [wide, deep] = [set.wide * pond.scale.x, set.deep * pond.scale.z];
    yield* go(pond.position.x - wide - (phone ? 0.2 : 1.5), pond.position.z + 0.6);
    feel('sparkle');
    yield* stay(1.4, () => { pose.face = 0.5; });
    feel('happy');
    // A hop onto the ice, then two rounds
    const [rx, rz] = [wide * 0.62, deep * 0.5];
    yield* leap(pond.position.x - rx, pond.position.z, 0, 0.7, 0.5);
    for (let t = 0; t < 7.6; t += step) {
      const angle = Math.PI - Math.PI * 4 * MathUtils.smootherstep(t / 7.6, 0, 1);
      const [px, pz] = [at.x, at.z];
      at.x = pond.position.x + Math.cos(angle) * rx;
      at.z = pond.position.z + Math.sin(angle) * rz;
      const speed = Math.hypot(at.x - px, at.z - pz) / Math.max(step, 0.001);
      pose.face = MathUtils.clamp(((at.x - px) / Math.max(step, 0.001)) * 0.22, -0.75, 0.75);
      pose.side = -pose.face * 0.2;
      pose.left = 0.95 + Math.sin(t * 2.4) * 0.25;
      pose.right = 0.95 - Math.sin(t * 2.4) * 0.25;
      me.phase = t * 0.8;
      me.stride = Math.min(0.4, speed * 0.2);
      yield;
    }
    // A pirouette that goes a little wrong
    const turned = me.yaw;
    yield* stay(1.5, (k) => { pose.left = pose.right = 1.55; me.yaw = turned + Math.PI * 6 * MathUtils.smootherstep(k, 0, 1); pose.face = me.yaw; });
    me.yaw = turned;
    feel('surprised');
    yield* stay(1.1, (_k, t) => { pose.side = Math.sin(t * 13) * 0.24; pose.left = 1.2 + Math.sin(t * 13) * 0.5; pose.right = 1.2 - Math.sin(t * 13) * 0.5; });
    puffs.puff(at.clone().setY(0.2), '#ffffff', { wide: 1.8, lift: 1.4, fall: 1.4, grain: 0.9 });
    feel('laughing');
    yield* stay(1.6, (_k, t) => { me.sitting = true; pose.fore = -0.12; pose.left = pose.right = 0.9 + Math.sin(t * 9) * 0.12; });
    feel('normal');
    yield* go(set.man.x - (phone ? 1.5 : 2.1), set.man.z + 1.3);
    yield* stay(0.5, () => { pose.face = 0.9; });
    set.shake();
    feel('happy');
    yield* stay(1.9, (_k, t) => { pose.face = 0.75; pose.right = 0.9 + Math.sin(t * 10) * 0.25; pose.rightOut = 1.1; });
    feel('normal');
    yield* go(x(0.1), phone ? 3 : 2.7);
    yield* hello();
  }

  /** The butterfly keeps circling Sol until it lands. */
  const flutter = (set: Spring) => {
    if (set.flight.still) set.flight.to.set(at.x + 0.12, at.y + me.lift + 2.62, at.z + 0.05);
    else set.flight.to.set(at.x + Math.sin(clock * 0.9) * (phone ? 1.4 : 2.3), 2.7 + Math.sin(clock * 1.7) * 0.5, at.z + 0.6 + Math.cos(clock * 0.9) * 0.7);
  };
  function* spring(set: Spring): Story {
    set.flight.still = false;
    yield* go(x(-0.52), 1.2);
    feel('happy');
    yield* stay(2.6, (k, t) => { pose.face = -0.35; pose.fore = 0.2 * Math.sin(Math.min(1, k * 1.3) * Math.PI); pose.lookY = 1; pose.side = Math.sin(t * 2) * 0.03; });
    feel('surprised');
    sol.hop();
    yield* stay(0.9, () => { pose.face = 0.6; });
    feel('excited');
    yield* go(set.puddle.x - (phone ? 1.7 : 3), set.puddle.z + 0.3, RUN);
    yield* leap(set.puddle.x, set.puddle.z, 0, 1.7, 0.65);
    feel('laughing');
    yield* stay(0.45, (_k, t) => cheer(t));
    for (let i = 0; i < 3; i++) { yield* leap(set.puddle.x + (i % 2 ? 0.2 : -0.25), set.puddle.z, 0, 0.75, 0.44); }
    yield* stay(0.9, (_k, t) => cheer(t));
    feel('normal');
    yield* go(x(-0.1), 2.3);
    set.flight.still = true;
    feel('awe');
    yield* stay(3.4, (k) => { pose.fore = -0.08; pose.lookY = -1; pose.left = pose.right = 0.5 * Math.min(1, k * 4); });
    set.flight.still = false;
    yield* hello();
  }

  function* summer(set: Summer): Story {
    const { ball, roll } = set;
    yield* go(roll.home.x - 1.6, roll.home.z);
    feel('excited');
    yield* stay(0.7, () => { pose.face = 0.6; });
    // Heads the ball, four times
    set.bounce(-1.05, 7.7);
    yield* go(roll.home.x - 1.05, roll.home.z, 3);
    const [low, seconds] = [2.92, 0.95];
    while (ball.y > low || roll.speed.y > 0) { pose.lookY = -1; yield; }
    roll.held = true;
    const drift = ball.x - at.x;
    for (let i = 0; i < 4; i++) {
      sol.hop();
      yield* stay(seconds, (k) => {
        ball.set(at.x + drift * (i ? 0 : 1 - k), low + 2.4 * k * (1 - k), roll.home.z + 0.05);
        pose.lookY = -1;
        pose.left = pose.right = 1 + Math.sin(k * Math.PI) * 0.5;
      });
    }
    roll.held = false;
    roll.speed.set(1, 3.6, 0);
    feel('laughing');
    yield* stay(1.2, (_k, t) => cheer(t));
    // Down to the water, and back again faster
    feel('normal');
    yield* go(x(0.18), -2.9);
    yield* stay(1, () => { pose.face = 2.5; });
    set.wave();
    // Until the water is at Sol's feet
    for (let t = 0; t < 1.6 && !me.wet; t += step) { pose.face = 2.5; yield; }
    feel('surprised');
    sol.hop();
    yield* stay(0.35, () => { pose.face = 0.6; });
    for (let t = 0; walk(x(-0.25), 1.7, RUN); t += step) { cheer(t); yield; }
    feel('laughing');
    yield* stay(1.4, (_k, t) => { pose.side = Math.sin(t * 9) * 0.05; });
    feel('normal');
    yield* go(x(0.2), 2.9);
    yield* go(set.castle.x - (phone ? 1 : 1.5), set.castle.z + 2);
    feel('awe');
    yield* stay(2.2, () => { pose.face = 0.6; pose.lookX = 0.7; });
    if (set.towel.visible) {
      feel('normal');
      yield* go(x(0.2), 2.9);
      yield* go(set.towel.position.x + 0.1, set.towel.position.z + 0.1);
      feel('happy');
      yield* stay(3.2, (k) => { me.sitting = k < 0.88; pose.face = 0.3; pose.fore = me.sitting ? -0.1 : 0; pose.left = pose.right = 0.6; });
    }
    yield* go(x(-0.1), 2.2);
    yield* hello();
  }

  // ---- The places ----
  const built: { [key in Season]?: Promise<Place> } = {};
  const build = (season: Season) => built[season] ??= (async () => {
    const made: Place = await { fall: createFall, winter: createWinter, spring: createSpring, summer: createSummer }[season](tools);
    made.group.visible = false;
    scene.add(made.group);
    return made;
  })();
  const tell = (season: Season, set: Place): Story => ({ fall: () => fall(set as Fall), winter: () => winter(set as Winter), spring: () => spring(set as Spring), summer: () => summer(set as Summer) })[season]();
  let current: Season = first;
  let asked = 0;
  const size = { width: 1, height: 1, wide: 14, high: 8 };
  const settle = (season: Season, set: Place) => {
    if (place) place.group.visible = false;
    place = set;
    current = season;
    set.group.visible = true;
    set.fit(reach, phone);
    sky.colors.top.value.set(set.sky.top);
    sky.colors.mid.value.set(set.sky.mid);
    sky.colors.low.value.set(set.sky.low);
    fog.color.set(set.sky.low).lerp(new Color(set.sky.mid), 0.25);
    fog.density = set.fog;
    sun.color.set(set.sun.color);
    sun.intensity = set.sun.power;
    sun.position.set(...set.sun.from).multiplyScalar(1.3);
    soft.color.set(set.soft.sky);
    soft.groundColor.set(set.soft.ground);
    soft.intensity = set.soft.power;
    air.rim.value.set(set.rim);
    hats.fall.visible = false;
    hats.winter.visible = season === 'winter';
    hats.summer.visible = season === 'summer';
    at.set(-size.wide / 2 - 1.3, 0, 1.6);
    hand = null;
    Object.assign(me, { yaw: 0.6, pace: 1, stride: 0, lift: 0, inAir: false, plain: false, sit: 0, wet: false });
    feel('normal');
    story = tell(season, set);
  };

  // ---- Every frame ----
  const pointer = new Vector2();
  const lean = new Vector2();
  const aim = new Vector3();
  const home = new Vector3();
  const spare = new Vector3();
  /** The pointer that holds Sol. `gripX` and `gripY` go from the pointer to Sol's feet, so Sol hangs where the pointer took hold. */
  let hand: { id: number; x: number; y: number; since: number; up: boolean; scrolls: boolean; gripX: number; gripY: number } | null = null;
  let wasCarried = false;
  const wall = new Plane(new Vector3(0, 0, 1), 0);
  /** Hanging from a hand, Sol swings like a bell. `from` is how far above the feet the hand is. */
  const swing = { angle: 0, speed: 0, from: 1.6, x: 0 };
  const feet = ['footL', 'footR'].map((name) => sol.root.getObjectByName(name)!);
  const shade = sol.root.children.find((item) => item instanceof Mesh) as Mesh<BufferGeometry, MeshBasicMaterial>;
  let pokedUntil = -1;

  const under = () => { wall.constant = -at.z; return hand && stage.aim({ clientX: hand.x, clientY: hand.y }).intersectPlane(wall, new Vector3()); };
  /** Puts Sol under the pointer. */
  const carry = () => {
    const spot = under();
    if (!spot || !hand) return;
    const near = (14 - at.z) / 14;
    const side = (size.wide / 2) * near - 0.9;
    at.x = MathUtils.clamp(spot.x + hand.gripX, -side, side);
    me.lift = MathUtils.clamp(spot.y + hand.gripY, 0.15, Math.max(1, aim.y + size.high * 0.5 * near - TALL));
  };
  const pickUp = () => {
    const spot = under();
    if (!spot || !hand || !place) return;
    Object.assign(hand, { up: true, gripX: at.x - spot.x, gripY: me.lift - spot.y + 0.3 });
    swing.from = MathUtils.clamp(spot.y - me.lift, 1, 2.4);
    swing.x = at.x;
    wasCarried = true;
    leave();
    feel('laughing');
    me.plain = true;
    hooks.lifted();
  };
  const letGo = () => {
    if (hand?.up && place) story = drop(place);
    hand = null;
  };
  /** Sol stops in the middle of a story. Nothing may wait for Sol to go on. */
  const leave = () => {
    story = null;
    me.inAir = false;
    // Only the face, without the yellow marks, from the moment Sol is picked up until Sol walks on.
    me.plain = false;
    pokedUntil = -1;
    if (current === 'summer' && place) (place as Summer).roll.held = false;
    if (current === 'spring' && place) (place as Spring).flight.still = false;
  };
  const put = () => {
    sol.root.position.set(at.x, -SOL_FLOOR, at.z);
    // The soft shadow stays on the ground.
    sol.body.position.set(Math.sin(swing.angle) * swing.from, me.bob + me.lift - me.sit * SEAT + swing.from * (1 - Math.cos(swing.angle)), 0);
  };
  const tellSpot = () => {
    const feet = me.lift + me.bob;
    spare.set(at.x, feet + TALL, at.z).project(camera);
    const [left, top] = [(spare.x * 0.5 + 0.5) * size.width, (0.5 - spare.y * 0.5) * size.height];
    spare.set(at.x, feet, at.z).project(camera);
    hooks.spot(left, top, (0.5 - spare.y * 0.5) * size.height - top);
  };

  const draw = (now: number, passed: number) => {
    [clock, step] = [now, Math.min(passed, 0.1)];
    air.time.value = clock;
    puffs.update(step);
    pose = { ...rest };
    me.walking = false;
    me.stride = 0;
    me.kicking = false;
    me.sitting = false;
    if (hand && !hand.up && !hand.scrolls && clock - hand.since > PRESS) pickUp();
    if (hand?.up) {
      // In front of everything, so Sol never goes through a tree or the snowman.
      at.z = MathUtils.damp(at.z, phone ? 2.8 : 2.3, 6, step);
      carry();
      flail();
    }
    const busy = hand || clock < pokedUntil;
    // A jump always finishes. Everything else waits while someone plays with Sol.
    if (story && (!busy || me.inAir)) {
      if (story.next().done && place) story = hooks.done() ? (function* (): Story { yield* stay(1.5); })() : tell(current, place);
    }
    if (current === 'spring' && place) flutter(place as Spring);
    place?.update(clock, step);

    me.pace = MathUtils.damp(me.pace, me.walking ? 1 : me.stride, 9, step);
    sol.stride(me.phase, me.pace);
    const turn = Math.atan2(Math.sin(pose.face - me.yaw), Math.cos(pose.face - me.yaw));
    me.yaw += turn * (1 - Math.exp(-step * 8));
    sol.root.rotation.y = me.yaw;
    sol.arm(0, pose.left, pose.leftOut);
    sol.arm(1, pose.right, pose.rightOut);
    sol.tilt(pose.side, pose.fore);
    sol.look(pose.lookX ?? pointer.x * 0.8, pose.lookY ?? pointer.y);
    sol.update(clock, step);
    if (me.plain) sol.marks.visible = false;
    me.bob = sol.body.position.y;
    const pull = hand?.up ? MathUtils.clamp(((swing.x - at.x) / Math.max(step, 0.001)) * 0.07, -0.55, 0.55) : 0;
    swing.x = at.x;
    swing.speed += ((pull - swing.angle) * 70 - swing.speed * 7) * step;
    swing.angle += swing.speed * step;
    sol.body.rotation.z = swing.angle;
    put();
    me.kick = MathUtils.damp(me.kick, me.kicking ? 1 : 0, 12, step);
    me.sit = MathUtils.damp(me.sit, me.sitting ? 1 : 0, 11, step);
    feet.forEach((foot, i) => {
      const way = Math.sin(clock * 19 + i * Math.PI) * me.kick;
      foot.position.y += Math.max(0, way) * 0.1 - me.kick * 0.09;
      // Sitting, both legs point to the front and lie on top of the ground.
      foot.position.y += me.sit * (SEAT + 0.12);
      foot.position.z += way * 0.12 + me.sit * 0.42;
      foot.rotation.x -= way * 0.45 + me.sit * 1.2;
      foot.rotation.z = Math.sin(clock * 19 + i * 2.2) * 0.42 * me.kick;
    });
    // Every step leaves a footprint in the snow, and a splash in the water. So does every landing.
    const landed = (me.wasUp && me.lift <= 0) || (me.hopped && me.bob < 0.03);
    const wet = Boolean(place?.water?.(at.x, at.z)) && me.lift <= 0;
    feet.forEach((foot, i) => {
      const count = Math.floor(me.phase + i * 0.5);
      if ((me.walking && count !== me.steps[i]) || landed) {
        foot.getWorldPosition(spare);
        if (current === 'winter') (place as Winter).print(spare.x, spare.z, me.yaw);
        else if (wet && !landed) place?.splash?.(spare, 0.35);
      }
      me.steps[i] = count;
    });
    if (wet && (landed || (!me.wet && !me.walking))) place?.splash?.(at, 1);
    Object.assign(me, { wet, wasUp: me.lift > 0, hopped: me.bob > 0.05 });
    // A landing: flat first, then a little too tall, then back to normal.
    const since = clock - me.landed;
    if (since < 0.9) { const flat = 0.3 * Math.exp(-6 * since) * Math.cos(13 * since); sol.body.scale.multiply(spare.set(1 + flat * 0.6, 1 - flat, 1 + flat * 0.6)); }
    const away = Math.max(0, me.lift);
    shade.scale.multiplyScalar(1 - Math.min(0.45, away * 0.12));
    shade.material.opacity /= 1 + away * 0.6;

    lean.lerp(pointer, 1 - Math.exp(-step * 3));
    camera.position.set(home.x + lean.x * 0.55 + Math.sin(clock * 0.16) * 0.12, home.y - lean.y * 0.25, home.z);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    tellSpot();
  };

  // ---- Touch ----
  const flat = new Plane(new Vector3(0, 1, 0), 0);
  let pressed: { id: number; x: number; y: number } | null = null;
  const tappable = (event: PointerEvent) => {
    const ray = stage.aim(event);
    return place?.spots.find((spot) => spot.tap && ray.distanceSqToPoint(spare.copy(spot.at).setY(Math.max(spot.at.y, 0.7))) < spot.reach ** 2);
  };
  const move = (event: PointerEvent) => {
    if (hand?.id === event.pointerId) {
      // The button came up somewhere outside of the page.
      if (event.pointerType === 'mouse' && !event.buttons) { letGo(); return; }
      if (hand.up) {
        // Sol follows the pointer right away, not only in the next picture.
        Object.assign(hand, { x: event.clientX, y: event.clientY });
        carry();
        put();
        tellSpot();
        return;
      }
      const [aside, along] = [Math.abs(event.clientX - hand.x), Math.abs(event.clientY - hand.y)];
      if (Math.hypot(aside, along) < 7) return;
      // A quick swipe up or down with a finger scrolls the page.
      if (event.pointerType === 'touch' && along > aside) { hand.scrolls = true; return; }
      pickUp();
      return;
    }
    if (event.pointerType !== 'mouse') return;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    canvas.style.cursor = event.target === canvas && tappable(event) ? 'pointer' : '';
  };
  const down = (event: PointerEvent) => { pressed = event.button ? null : { id: event.pointerId, x: event.clientX, y: event.clientY }; };
  const up = (event: PointerEvent) => {
    if (hand?.id === event.pointerId) { letGo(); return; }
    if (pressed?.id !== event.pointerId) return;
    const tapped = event.type === 'pointerup' && event.target === canvas && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 8;
    pressed = null;
    if (!tapped || !place) return;
    const found = tappable(event);
    if (found) { found.tap?.(); return; }
    const to = stage.aim(event).intersectPlane(flat, new Vector3());
    if (!to || to.z < -5 || me.inAir || me.lift > 0.1) return;
    const [toX, toZ] = [MathUtils.clamp(to.x, -reach, reach), MathUtils.clamp(to.z, -2.4, 3)];
    if (place.spots.some((spot) => spot.solid && Math.hypot(toX - spot.at.x, toZ - spot.at.z) < spot.reach + 0.7)) return;
    const set = place;
    leave();
    me.lift = 0;
    puffs.puff(new Vector3(toX, 0.1, toZ), '#ffffff', { wide: 0.7, lift: 0.7, fall: 1.2, grain: 0.6 });
    // Sol goes where you tapped, looks at you, and then starts over.
    story = (function* (): Story { feel('normal'); yield* go(toX, toZ, 2.9); feel('happy'); sol.hop(); yield* stay(1.6); feel('normal'); yield* tell(current, set); })();
  };
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  const show = async (season: Season) => {
    const turn = ++asked;
    const set = await build(season);
    if (turn !== asked) return;
    set.group.visible = true;
    // The other place stays up until this one is ready to draw.
    await renderer.compileAsync(set.group, camera, scene).catch(() => { /* It compiles while drawing instead. */ });
    if (turn === asked) settle(season, set);
    else if (place !== set) set.group.visible = false;
  };
  const resize = (width: number, height: number, ratio: number) => {
    phone = width < 720;
    const high = Math.max(phone ? 0 : 7.9, ((phone ? 6.6 : 11) * height) / width);
    Object.assign(size, { width, height, high, wide: (high * width) / height });
    reach = MathUtils.clamp(size.wide / 2 - 1.2, 1.9, 5.8);
    const far = 14;
    camera.fov = MathUtils.radToDeg(2 * Math.atan(high / 2 / far));
    // The ground stays near the bottom, and everything above it is room for the words.
    aim.set(0, high * (phone ? 0.195 : 0.25), 0);
    home.set(0, aim.y + 1.9, far);
    puffs.ratio.value = ratio;
    place?.fit(reach, phone);
  };
  camera.position.set(0, 4, 14);
  await show(first);
  stage.start({ draw, resize });
  if (place) settle(first, place);

  // The other places are built one by one while Sol is busy with the first.
  let gone = false;
  void (async () => { for (const season of ['winter', 'spring', 'summer', 'fall'] as Season[]) { await new Promise((next) => setTimeout(next, 1500)); if (gone) return; await build(season).catch(() => { delete built[season]; }); } })();

  return {
    show,
    poke: (mood) => {
      if (me.inAir) return;
      pokedUntil = clock + 1.7;
      sol.hop();
      feel(mood);
    },
    hold: (event) => {
      wasCarried = false;
      hand = { id: event.pointerId, x: event.clientX, y: event.clientY, since: clock, up: false, scrolls: false, gripX: 0, gripY: 0 };
    },
    carried: () => !!hand?.up,
    dropped: () => wasCarried,
    dispose: () => {
      gone = true;
      asked++;
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      sol.dispose();
      for (const texture of [glow, brush]) texture.dispose();
      stage.dispose();
    },
  };
}