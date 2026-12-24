import { MathUtils, Vector3, type Object3D } from 'three';
import type { Mood } from '../../../data/samples';
import { SOL_FLOOR, type SolModel } from '../../sol/solModel';

// Sol's free time at the camp: a walk around, then one small thing to do, then the next. The order is shuffled.
type Act = Generator<undefined, void, undefined>;

export interface Haunts {
  size: number;
  /** Where Sol stands on the log. */
  log: Vector3;
  /** Sol pokes the backpack. */
  poke: () => void;
  /** A shooting star. Returns the side it comes from, -1 or 1. */
  star: () => number;
  /** A firefly to jump for. */
  fly: Object3D;
  random: () => number;
}

const TURN = Math.PI * 2;
/** Close enough to the camera to stay clear of the log. */
const NEAR = 1.5;
const still = { turn: 0, left: 0, right: 0, leftOut: 0, rightOut: 0, side: 0, fore: 0, x: 0, y: 0, feel: 'normal' as Mood, prance: 0, spin: false };

export function createWander(sol: SolModel, { size, log, poke, star, fly, random }: Haunts) {
  /** How high Sol is with both feet on the ground. */
  const floor = -SOL_FLOOR * size;
  const at = new Vector3(1.5, floor, NEAR + 0.2);
  const me = { yaw: 0, phase: 0, pace: 0, lift: 0, air: false, walking: false };
  const other = { until: -1, feel: 'normal' as Mood };
  let pose = { ...still };
  let [step, right, now] = [0, 4.2, 0];
  let shine = 0;

  // ---- Small moves ----
  /** Holds a pose for some seconds. */
  function* hold(seconds: number, each: (t: number) => void = () => {}): Act {
    for (let t = 0; t < seconds; t += step) { each(t); yield; }
  }
  function* walk(x: number, z: number, speed = 1.45): Act {
    for (;;) {
      const [dx, dz] = [x - at.x, z - at.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.03) return;
      const going = Math.min(far, step * speed);
      at.x += (dx / far) * going;
      at.z += (dz / far) * going;
      me.phase += going / (0.76 * size);
      me.walking = true;
      // Never fully from the side, so the face still shows.
      pose.turn = MathUtils.clamp(Math.atan2(dx, dz), -0.85, 0.85);
      pose.x = Math.sign(dx) * 0.5;
      yield;
    }
  }
  /** Walks to a new place, not too close to the last one. */
  function* stroll(): Act {
    let x = at.x;
    for (let tries = 0; tries < 12 && Math.abs(x - at.x) < 1.1; tries++) x = MathUtils.lerp(0.35, right, random());
    yield* walk(x, NEAR + random() * 0.4);
  }
  function* leap(x: number, y: number, z: number): Act {
    const from = at.clone();
    const base = Math.min(from.y, y);
    sol.hop();
    me.air = true;
    for (let t = step; t < 0.68; t += step) {
      const k = MathUtils.clamp((t - 0.15) / 0.5, 0, 1);
      at.set(MathUtils.lerp(from.x, x, k), k > 0 ? base : from.y, MathUtils.lerp(from.z, z, k));
      me.lift = k > 0 ? MathUtils.lerp(from.y, y, k) - base + 1.8 * k * (1 - k) : 0;
      pose.left = pose.right = 1.1;
      yield;
    }
    at.set(x, y, z);
    me.lift = 0;
    me.air = false;
  }

  // ---- Things to do ----
  function* wave(): Act {
    sol.wave();
    yield* hold(2.3, () => { pose.feel = 'happy'; pose.side = -0.06; });
  }
  function* gaze(seconds = 2): Act {
    const up = (turn: number, x: number) => () => { pose.turn = turn; pose.x = x; pose.y = -1; pose.fore = -0.15; };
    yield* hold(seconds, up(0.2, 0.4));
    const from = star();
    yield* hold(2.6, () => { up(from * 0.3, from * 0.7)(); pose.feel = 'sparkle'; pose.left = pose.right = 0.35; });
  }
  function* climb(): Act {
    yield* walk(log.x - 0.1, NEAR);
    yield* hold(0.5, () => { pose.y = 0.4; });
    yield* leap(log.x, log.y, log.z);
    yield* hold(0.9, () => { pose.feel = 'happy'; pose.left = pose.right = 0.7; });
    if (random() < 0.5) yield* gaze(1.2); else {
      yield* hold(1.3, () => { pose.turn = -0.7; pose.x = -0.8; });
      yield* hold(1.3, () => { pose.turn = 0.7; pose.x = 0.8; });
    }
    yield* leap(log.x - 0.2, floor, NEAR + 0.2);
  }
  function* twirl(): Act {
    yield* hold(1.5, (t) => {
      pose.spin = true;
      me.yaw += step * TURN * 1.35 * Math.sin((t / 1.5) * Math.PI) ** 0.5;
      pose.left = pose.right = 1;
      pose.feel = 'happy';
    });
    // Dizzy
    yield* hold(1.9, (t) => { const left = 1 - t / 1.9; pose.side = Math.sin(t * 6) * 0.2 * left; pose.fore = Math.cos(t * 6) * 0.08 * left; pose.feel = 'laughing'; pose.left = pose.right = 0.5; });
  }
  function* dance(): Act {
    yield* hold(4, (t) => {
      const beat = Math.sin(t * TURN * 0.9);
      me.phase += step * 0.9;
      pose.prance = 0.65;
      pose.side = beat * 0.13;
      pose.turn = beat * 0.3;
      pose.left = 0.75 + beat * 0.6;
      pose.right = 0.75 - beat * 0.6;
      pose.feel = 'happy';
    });
    sol.hop();
    yield* hold(1.1, () => { pose.feel = 'excited'; pose.left = pose.right = 1; });
  }
  function* warm(): Act {
    yield* walk(0.45, NEAR - 0.1);
    yield* hold(4.2, (t) => {
      pose.turn = -0.8;
      pose.x = -0.6;
      pose.left = 0.75 + Math.sin(t * 7) * 0.07;
      pose.right = 0.75 - Math.sin(t * 7) * 0.07;
      pose.leftOut = pose.rightOut = 1;
      pose.fore = 0.07;
      if (t > 1) pose.feel = 'happy';
    });
  }
  function* pester(): Act {
    yield* walk(4.2, NEAR + 0.1);
    const near = () => { pose.turn = 0.85; pose.x = 0.8; };
    yield* hold(1, () => { near(); pose.side = -0.1; });
    for (let i = 0; i < 3; i++) {
      yield* hold(0.3, () => { near(); pose.right = 1.25; pose.rightOut = 0.3; pose.side = -0.14; });
      poke();
      yield* hold(0.35, () => { near(); pose.right = 0.5; pose.rightOut = 0.3; });
    }
    sol.hop();
    yield* hold(1.3, () => { near(); pose.feel = 'surprised'; pose.left = pose.right = 0.8; });
  }
  function* chase(): Act {
    const spot = new Vector3();
    const buzz = (t: number, high: number) => {
      spot.set(at.x + Math.sin(t * 2.1) * 0.7, high + Math.sin(t * 3.7) * 0.16, at.z + 0.7);
      fly.position.lerp(spot, 1 - Math.exp(-step * 5));
      pose.x = MathUtils.clamp((fly.position.x - at.x) * 1.3, -1, 1);
      pose.turn = pose.x * 0.3;
      pose.y = -1;
      pose.fore = -0.12;
    };
    fly.position.set(right + 2, 3.6, at.z);
    yield* hold(2, (t) => { shine = 1; buzz(t, 2.75); });
    for (let i = 0; i < 3; i++) {
      sol.hop();
      yield* hold(1.05, (t) => { buzz(2 + i * 1.05 + t, 2.75 + Math.sin(Math.min(1, t) * Math.PI) * 0.6); pose.left = pose.right = 1.6; pose.feel = 'excited'; });
    }
    yield* hold(1.5, (t) => { shine = 1 - t / 1.5; fly.position.y += step * 1.6; fly.position.x += step * 0.7; pose.x = 0.5; pose.y = -1; });
    shine = 0;
  }
  function* doze(): Act {
    yield* hold(3.6, (t) => { const deep = MathUtils.smoothstep(t, 0.3, 3.2); pose.feel = 'sad'; pose.fore = deep * 0.24 + Math.sin(t * 2.2) * 0.03; pose.side = deep * 0.14; });
    sol.hop();
    yield* hold(1.2, () => { pose.feel = 'surprised'; pose.left = pose.right = 0.9; });
    yield* hold(1.6, () => { pose.feel = 'shy'; pose.turn = 0.25; pose.x = -0.4; });
  }

  function* day(): Act {
    yield* wave();
    let next: (() => Act)[] = [];
    let last: (() => Act) | null = null;
    for (;;) {
      if (!next.length) {
        next = [climb, gaze, twirl, dance, warm, chase, doze, wave, ...(right > 4.1 ? [pester] : [])];
        for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
        if (next[next.length - 1] === last) next.reverse();
      }
      last = next.pop()!;
      yield* stroll();
      yield* hold(0.4 + random() * 0.6);
      yield* last();
      yield* hold(0.4);
    }
  }
  const story = day();

  return {
    at,
    /** Someone tapped something: Sol stops and shows a feeling. */
    react: (feel: Mood, seconds: number) => {
      if (!me.air) sol.hop();
      other.feel = feel;
      other.until = now + seconds;
    },
    /** `awake` starts the day, `eye` is the camera and `edge` is how far right Sol may walk. */
    update: (clock: number, passed: number, awake: boolean, eye: Vector3, edge: number) => {
      [now, step, right] = [clock, Math.min(passed, 0.1), edge];
      pose = { ...still };
      me.walking = false;
      const busy = clock < other.until;
      if (awake && (!busy || me.air)) story.next();
      if (busy) pose.feel = other.feel;
      const facing = Math.atan2(eye.x - at.x, eye.z - at.z);
      if (!pose.spin) {
        const turn = facing + pose.turn - me.yaw;
        me.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-step * 7));
      }
      me.pace = MathUtils.damp(me.pace, me.walking ? 1 : pose.prance, 10, step);
      sol.feel(pose.feel);
      sol.stride(me.phase, me.pace);
      sol.look(pose.x, pose.y);
      sol.tilt(pose.side, pose.fore);
      sol.arm(0, pose.left, pose.leftOut);
      sol.arm(1, pose.right, pose.rightOut);
      sol.update(clock, step);
      // The shadow stays on the ground during a jump.
      sol.body.position.y += me.lift / size;
      sol.root.position.copy(at);
      sol.root.rotation.y = me.yaw;
      return shine;
    },
  };
}
