import { Euler, Group, MathUtils, Quaternion, Vector3, type Mesh, type MeshBasicMaterial } from 'three';
import { SOL_FLOOR, type SolModel } from '../../sol/solModel';

// Sol's part in Second Life: walking in with a log in both hands and throwing it on the fire, five different ways. Sol's face never changes.
// Everything Sol says is in how the body moves: where the weight goes, how it turns, and when.

export type Act = Generator<undefined, void, undefined>;
export const THROWS = ['Casual Toss', 'Slam Dunk', 'Baseball Pitch', 'No-Look Trick Shot', 'Bank Shot'] as const;

/** How hard things fall, in units a second each second. Sol is 2.5 units tall. */
export const GRAVITY = 17;
const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);
const TURN = Math.PI * 2;

/** How Sol stands. Every number is 0 when Sol just stands there. */
const still = {
  /** Where on the ground, how high in the air, and which way Sol faces. `ground` is how high the ground is there. */
  x: 0, z: 0, y: 0, yaw: 0, ground: 0,
  /** The whole body tips forward (`lean`), tips to the side of the free hand (`roll`, below 0 to the side that holds the log), and turns without the feet (`twist`). */
  lean: 0, roll: 0, twist: 0,
  /** Shorter and wider above 0, taller and thinner below. */
  squash: 0,
  /** Each arm: raised, and swung forward. Arm 0 is the one that holds the log. */
  raise0: 0, fore0: 0, raise1: 0, fore1: 0,
  /** Each foot lifted. */
  foot0: 0, foot1: 0,
  gazeX: 0, gazeY: 0,
  /** The log in the hand: tipped forward, tipped away from the body, and held out in front of the hand. */
  logFore: 0, logOut: 0.2, logAway: 0,
  /** A waddle: how far along, and how much of one. */
  phase: 0, pace: 0,
};
export type Pose = typeof still;
type Goal = Partial<Pose>;

// ---- How a move runs from its start to its end ----
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Fast first, then it settles. */
const settle = (k: number) => 1 - (1 - k) ** 3;
/** Slow first, then faster and faster. */
const gather = (k: number) => k * k * k;
/** Goes a little too far and comes back. */
const spring = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const line = (k: number) => k;

/** The shortest way round from one direction to another. */
const nearest = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Sol with strings on: a pose that the moves below change, put on the model after its own breathing and blinking. */
export function createPuppet(sol: SolModel, size: number) {
  const floor = -SOL_FLOOR * size;
  const pose: Pose = { ...still };
  const feet = ['footL', 'footR'].map((name) => sol.root.getObjectByName(name)!);
  const arms = sol.hands.map((hand) => hand.parent!);
  const shadow = sol.root.children[1] as Mesh<Mesh['geometry'], MeshBasicMaterial>;
  // What the hand holds turns in here, so a log can keep its direction while the arm swings.
  const grip = new Group();
  sol.hands[0].add(grip);
  const [swing, held, bend] = [new Quaternion(), new Quaternion(), new Euler()];

  return {
    pose, grip, floor,
    /** Where the holding hand is in the world. */
    hand: (into: Vector3) => sol.hands[0].getWorldPosition(into),
    apply: (clock: number, step: number) => {
      sol.look(pose.gazeX, pose.gazeY);
      sol.stride(pose.phase, pose.pace);
      sol.update(clock, step);
      sol.root.position.set(pose.x, floor + pose.ground, pose.z);
      sol.root.rotation.y = pose.yaw;
      // The shadow stays on the ground during a jump.
      sol.body.position.y += pose.y / size;
      sol.body.rotation.set(pose.lean, pose.twist, -pose.roll);
      const tall = Math.max(0.5, 1 - pose.squash);
      sol.body.scale.y *= tall;
      sol.body.scale.x /= Math.sqrt(tall);
      sol.body.scale.z /= Math.sqrt(tall);
      shadow.scale.setScalar(1 / (1 + pose.y * 0.16));
      shadow.material.opacity = 0.5 / (1 + pose.y * 0.5);
      arms.forEach((arm, i) => {
        const way = i ? 1 : -1;
        const [raise, fore] = i ? [pose.raise1, pose.fore1] : [pose.raise0, pose.fore0];
        arm.quaternion.setFromAxisAngle(UP, -way * fore).multiply(swing.setFromAxisAngle(AHEAD, way * (raise + Math.sin(clock * 2.1 + way) * 0.04)));
      });
      feet.forEach((foot, i) => { foot.position.y += (i ? pose.foot1 : pose.foot0) * 0.13; });
      // The log points where the pose says, whatever the arm is doing.
      held.setFromEuler(bend.set(pose.logFore, 0, pose.logOut));
      grip.quaternion.copy(arms[0].quaternion).invert();
      grip.position.set(0, 0, pose.logAway).applyQuaternion(grip.quaternion);
      grip.quaternion.multiply(held);
      sol.root.updateMatrixWorld(true);
    },
  };
}
export type Puppet = ReturnType<typeof createPuppet>;

/** What the throws need from the camp around Sol. */
export interface Camp {
  /** Where Sol throws from, and which way Sol faces there. */
  home: { x: number; z: number; yaw: number };
  /** A place just out of the picture on the left, where Sol comes in from and leaves to. */
  door: () => { x: number; z: number };
  /** How high the ground is at a place. */
  ground: (x: number, z: number) => number;
  /** Where a log lands in the fire, and the top of the stump. */
  fire: Vector3;
  stump: Vector3;
  /** The seconds since the last picture. */
  step: () => number;
  /** Puts a log in Sol's hand. */
  carry: () => void;
  /** Lets go of the log: it flies to `to` in `time` seconds and turns `turns` times on the way. */
  release: (to: Vector3, time: number, turns: number, spiral?: boolean) => void;
  /** True while the log is in the air. */
  flying: () => boolean;
  /** Where the log is. */
  log: () => Vector3;
  /** The log has reached the fire. */
  land: () => void;
  /** A bit of dust where something hits the ground or the stump. */
  dust: (at: Vector3, much?: number) => void;
  /** A sound for the page to play. */
  cue: (name: 'grab' | 'whoosh' | 'knock' | 'thump' | 'jump' | 'step', strength?: number) => void;
  /** What the camera should watch, and whether it drops low for a dramatic moment. */
  watch: (what: 'sol' | 'fire', low?: number) => void;
}

export function createThrows(puppet: Puppet, camp: Camp) {
  const { pose } = puppet;
  const { home, fire } = camp;
  Object.assign(pose, { x: home.x, z: home.z, yaw: home.yaw });
  const [spot, aim] = [new Vector3(), new Vector3()];
  /** Which way Sol faces to look straight at a place. */
  const toward = (x: number, z: number) => Math.atan2(x - pose.x, z - pose.z);
  /** Facing the fire, but turned a little to the camera, so the face still shows. */
  const fireYaw = () => nearest(pose.yaw, toward(fire.x, fire.z) - 0.16);
  /** Watching the fire: turned half to the camera, with the eyes on the fire. */
  const watchYaw = () => nearest(pose.yaw, toward(fire.x, fire.z) - 0.72);

  // ---- Small moves ----
  function* wait(seconds: number, each: (k: number, t: number) => void = () => {}): Act {
    for (let t = 0; t < seconds; t += camp.step()) { each(Math.min(1, t / seconds), t); yield; }
    each(1, seconds);
  }
  /** Moves the pose to `goal` in `seconds`. Whatever is not named stays as it is. */
  function* to(seconds: number, goal: Goal, curve = smooth): Act {
    const keys = Object.keys(goal) as (keyof Pose)[];
    const from = keys.map((key) => pose[key]);
    yield* wait(seconds, (k) => { keys.forEach((key, i) => { pose[key] = MathUtils.lerp(from[i], goal[key]!, curve(k)); }); });
  }
  /** Runs several moves side by side until all are over. */
  function* together(...acts: Act[]): Act {
    let left = acts;
    while (left.length) { left = left.filter((act) => !act.next().done); if (left.length) yield; }
  }
  function* one(...acts: Act[]): Act { for (const act of acts) yield* act; }
  /** The eyes follow the log. */
  const follow = () => {
    const log = camp.log();
    const side = Math.atan2(log.x - pose.x, log.z - pose.z) - pose.yaw - pose.twist;
    pose.gazeX = MathUtils.clamp(Math.atan2(Math.sin(side), Math.cos(side)) * 1.1, -1, 1);
    pose.gazeY = MathUtils.clamp(-(log.y - 1.6) * 0.3, -1, 0.6);
  };
  function* whileFlying(each: () => void = follow): Act { while (camp.flying()) { each(); yield; } }
  /** Follows the log to the fire. The fire is hit the moment the log gets there, whatever Sol is still doing. */
  function* untilLanded(each: () => void = follow): Act { yield* whileFlying(each); camp.land(); }
  const upright: Goal = { y: 0, lean: 0, roll: 0, twist: 0, squash: 0, raise0: 0, fore0: 0, raise1: 0, fore1: 0, foot0: 0, foot1: 0, logFore: 0, logOut: 0.2, logAway: 0 };

  /** Both arms out in front with the log lying across them, leaning back a little against its weight. */
  // On the way in the log rests on Sol's shoulder, on the side of the camera, so it shows and the face stays free.
  const carrying: Goal = { raise0: 0.3, fore0: 0.6, raise1: 0, fore1: -0.15, logFore: -1.05, logOut: 0.1, logAway: 0, lean: 0.05, twist: -0.22 };
  /** Waddles to a place, at `speed` units a second. The place may move while Sol is on the way. Each foot that comes down makes a soft sound. */
  function* walk(where: () => { x: number; z: number }, speed: number, loud: number): Act {
    let gone = 0;
    let feet = Math.floor(pose.phase * 2);
    for (;;) {
      const { x, z } = where();
      const left = Math.hypot(x - pose.x, z - pose.z);
      if (left < 0.02) break;
      const by = Math.min(left, speed * camp.step());
      pose.x += ((x - pose.x) / left) * by;
      pose.z += ((z - pose.z) / left) * by;
      pose.ground = camp.ground(pose.x, pose.z);
      gone += by;
      pose.phase += by / 1.8;
      // Into the waddle over the first steps, and out of it over the last.
      pose.pace = Math.min(1, 0.15 + gone * 2.2, 0.15 + (left - by) * 2.2);
      if (Math.floor(pose.phase * 2) > feet) { feet = Math.floor(pose.phase * 2); camp.cue('step', loud); }
      yield;
    }
    pose.pace = 0;
  }
  /** Comes in from the left with the log on the shoulder, stops at the throwing place and tips the log up into the hand that throws. */
  function* walkIn(): Act {
    camp.watch('sol');
    let door = camp.door();
    Object.assign(pose, still, carrying, { x: door.x, z: door.z, phase: pose.phase, gazeX: 0.6 });
    camp.carry();
    // Sol waits just out of the picture while the camera comes closer, and sets off once it has nearly stopped.
    for (let waited = 0; waited < 1.4; waited += camp.step()) {
      const now = camp.door();
      const moved = Math.abs(now.x - door.x);
      door = now;
      Object.assign(pose, { x: door.x, z: door.z, ground: camp.ground(door.x, door.z), yaw: Math.atan2(home.x - door.x, home.z - door.z) });
      yield;
      if (waited > 0.1 && moved < 2.2 * camp.step()) break;
    }
    yield* walk(() => home, 3.4, 0.3);
    // The weight carries Sol half a step on.
    yield* to(0.16, { squash: 0.08, lean: 0.07 }, settle);
    camp.cue('grab');
    yield* to(0.36, { squash: 0, lean: 0, twist: 0, raise0: 0.35, fore0: 0, raise1: 0, fore1: 0, logFore: 0, logOut: 0.32, logAway: 0, gazeX: 0 }, spring);
  }
  /** Turns to the fire with the log. */
  function* face(extra = 0, seconds = 0.34): Act {
    yield* together(to(seconds, { yaw: fireYaw() + extra, gazeX: 0.55 }), one(to(seconds * 0.4, { y: 0.13, squash: -0.04 }, settle), to(seconds * 0.6, { y: 0, squash: 0.03 }, gather)));
    yield* to(0.12, { squash: 0 });
  }
  /** Lets go towards the fire. */
  const letFly = (time: number, turns: number, spiral = false) => {
    camp.release(fire, time, turns, spiral);
    camp.cue('whoosh', Math.min(1, 0.9 / time));
    camp.watch('fire');
  };

  // ---- The five throws ----

  /** Rocks back, swings the log forward from below and lets it sail. */
  function* toss(): Act {
    yield* face();
    yield* to(0.5, { lean: -0.2, squash: 0.06, fore0: -1.05, raise0: 0.2, logFore: -1.85, logOut: 0.1, raise1: 0.3, fore1: 0.5 }, smooth);
    yield* wait(0.08);
    yield* to(0.2, { lean: 0.2, squash: -0.07, y: 0.1, fore0: 1.15, raise0: 1.05, logFore: 0.5, raise1: 0.1, fore1: -0.4 }, gather);
    letFly(1.08, 1.25);
    // The arm keeps going, the body rocks on and comes back.
    yield* together(untilLanded(), one(
      to(0.22, { raise0: 1.55, fore0: 1.3, lean: 0.28, y: 0, squash: 0.05 }, settle),
      to(0.5, { raise0: 0.2, fore0: 0.2, lean: -0.05, squash: 0, fore1: 0 }, smooth),
      to(0.35, { lean: 0, raise0: 0, fore0: 0 }, smooth),
    ));
  }

  /** Crouches, leaps at the fire with the log held high, hangs in the air, and comes down ramming the log into it. Lands next to the fire. */
  function* dunk(): Act {
    yield* face();
    const high = 3.6;
    // The top of the jump is short of the fire. Sol comes down right beside it, on the camera's side.
    const top = { x: fire.x - 2.95, z: fire.z + 0.55 };
    const end = { x: fire.x - 2.2, z: fire.z + 0.65 };
    camp.watch('sol', 1);
    yield* to(0.42, { squash: 0.3, lean: 0.12, raise0: 0.1, raise1: 0.1, logFore: 0.25 }, settle);
    yield* wait(0.1);
    camp.cue('jump');
    camp.dust(spot.set(pose.x, 0.1, pose.z), 0.8);
    camp.watch('fire', 1);
    // Up: stretched thin, arms thrown high, the log above the head.
    yield* together(
      to(0.52, { x: top.x, z: top.z, yaw: nearest(pose.yaw, toward(fire.x, fire.z) - 0.3) }, line),
      to(0.52, { y: high }, settle),
      one(to(0.14, { squash: -0.26, lean: -0.05, raise0: 1.5, raise1: 1.3, logFore: -0.35, logOut: -0.1 }, settle), to(0.38, { squash: -0.05, lean: -0.5, raise0: 2.05, raise1: 1.7, logFore: -0.9 }, smooth)),
    );
    // The hang at the top: still drifting forward, arched back, the log as high as it goes.
    const [hangX, hangZ] = [pose.x, pose.z];
    yield* wait(0.36, (k) => {
      pose.y = high + Math.sin(k * Math.PI) * 0.12;
      pose.lean = -0.5 - Math.sin(k * Math.PI) * 0.14;
      pose.squash = -0.05 + 0.04 * k;
      pose.x = MathUtils.lerp(hangX, end.x, k * 0.2);
      pose.z = MathUtils.lerp(hangZ, end.z, k * 0.2);
    });
    // The slam: Sol drops, folds forward, and the arm brings the log down into the fire ahead of the body.
    const [fallX, fallZ] = [pose.x, pose.z];
    let gone = false;
    let hit = false;
    yield* together(
      wait(0.3, (k) => {
        pose.y = high * (1 - k * k);
        pose.x = MathUtils.lerp(fallX, end.x, k);
        pose.z = MathUtils.lerp(fallZ, end.z, k);
        if (!gone && k >= 0.5) { gone = true; camp.release(fire, 0.1, 0.12); camp.cue('whoosh', 1); }
        if (gone && !hit && !camp.flying()) { hit = true; camp.land(); camp.watch('fire', 0); }
      }),
      to(0.2, { lean: 0.95, raise0: 0.55, fore0: 1.2, logFore: 1.3, raise1: 0.3, squash: -0.14 }, gather),
    );
    if (!hit) { yield* whileFlying(() => {}); camp.land(); camp.watch('fire', 0); }
    // Down beside the fire, and one little bounce.
    camp.cue('thump', 1);
    camp.dust(spot.set(pose.x, 0.1, pose.z), 1.2);
    yield* to(0.1, { squash: 0.32, raise0: 0.9, fore0: 0.4, raise1: 0.9, lean: 0.12 }, settle);
    yield* together(one(to(0.16, { y: 0.34 }, settle), to(0.16, { y: 0 }, gather)), to(0.32, { squash: -0.04, raise0: 0.4, raise1: 0.4, lean: 0.04 }, smooth));
    camp.cue('thump', 0.4);
    yield* to(0.1, { squash: 0.13 }, settle);
    yield* to(0.4, { ...upright, yaw: watchYaw(), gazeX: 0.7, gazeY: -0.2 }, spring);
  }

  /** A huge windup on one foot, twisted all the way back, then the log goes off like a shot and Sol nearly goes over. */
  function* pitch(): Act {
    // Side on to the fire, like a pitcher.
    yield* face(-1.05);
    const side = pose.yaw;
    // The windup: the front foot comes up and the body winds back, wobbling on the other one.
    yield* together(
      // Sol stays turned to the camera, so the log shows high on the far side from the fire while the body tips away from it.
      to(0.55, { foot1: 3.4, twist: -0.5, roll: -0.44, lean: -0.06, raise0: 1.95, fore0: -0.2, logFore: -0.3, logOut: 0.12, raise1: 0.9, fore1: 0.7, squash: -0.05, gazeX: 0.9 }, smooth),
      wait(0.55),
    );
    yield* wait(0.5, (k, t) => { pose.roll = -0.44 + Math.sin(t * 21) * 0.05 * (1 - k * 0.4); pose.twist = -0.5 - k * 0.2; pose.foot1 = 3.4 + Math.sin(t * 9) * 0.4; pose.y = Math.abs(Math.sin(t * 10.5)) * 0.03; });
    // The whip: everything unwinds at once.
    yield* together(
      to(0.14, { twist: 0.75, roll: 0.3, lean: 0.5, foot1: 0, raise0: 1.1, fore0: 1.35, logFore: 1.1, logOut: 0.1, raise1: 0.2, fore1: -0.8, squash: 0.05 }, gather),
      to(0.14, { x: pose.x + Math.sin(side + 1.05) * 0.35, z: pose.z + Math.cos(side + 1.05) * 0.35 }, gather),
    );
    camp.cue('step', 1);
    camp.dust(spot.set(pose.x, 0.1, pose.z), 0.7);
    letFly(0.27, 2.5, true);
    // Carried right round by the throw, hopping on one foot to stay up.
    yield* together(
      untilLanded(),
      one(
        to(0.2, { twist: 1.5, lean: 0.72, roll: 0.42, foot0: 3.2, raise0: 0.2, fore0: 1.5, raise1: 1.5, fore1: -0.3 }, settle),
        wait(0.7, (k, t) => {
          pose.y = Math.abs(Math.sin(t * 9.5)) * 0.2 * (1 - k);
          pose.roll = 0.42 * (1 - k) + Math.sin(t * 13) * 0.16 * (1 - k);
          pose.lean = 0.72 - k * 0.5;
          pose.raise1 = 1.5 - k + Math.sin(t * 17) * 0.4 * (1 - k);
          pose.raise0 = 0.2 + Math.abs(Math.sin(t * 17 + 1)) * 0.9 * (1 - k);
          pose.twist = 1.5 - k * 0.5;
        }),
      ),
    );
    yield* to(0.45, { ...upright, yaw: nearest(pose.yaw + pose.twist, watchYaw()), twist: 0, gazeX: 0.7 }, spring);
  }

  /** Turns away from the fire and flips the log back over the head without a look. It lands anyway. Sol never turns round. */
  function* noLook(): Act {
    // Back to the fire as far as the face still shows.
    const away = nearest(pose.yaw, toward(fire.x, fire.z) - 2.15);
    yield* together(to(0.42, { yaw: away, gazeX: -0.2, gazeY: 0 }), one(to(0.16, { y: 0.14 }, settle), to(0.2, { y: 0 }, gather)));
    yield* wait(0.32, (k) => { pose.squash = Math.sin(k * Math.PI) * 0.03; });
    // A small dip, then a flick of the arm.
    yield* to(0.3, { squash: 0.14, lean: 0.12, raise0: 0.1, fore0: 0.6, logFore: 0.8 }, smooth);
    yield* to(0.16, { squash: -0.08, lean: -0.24, raise0: 2.0, fore0: -0.7, logFore: -1.2, logOut: -0.25 }, gather);
    camp.release(fire, 1.55, 3.25);
    camp.cue('whoosh', 0.55);
    camp.watch('fire');
    // Not a glance. Sol rocks on the heels and waits.
    yield* to(0.4, { squash: 0, lean: 0, raise0: 0, fore0: 0, logFore: 0, logOut: 0.2 }, spring);
    yield* together(untilLanded(() => {}), wait(1.0, (_, t) => { pose.lean = Math.sin(t * 3.4) * 0.05; pose.gazeX = -0.2 + Math.sin(t * 1.3) * 0.25; }));
    yield* to(0.18, { squash: 0.05 }, settle);
    yield* to(0.25, { squash: 0, lean: 0 }, spring);
  }

  /** Slings the log sideways at the stump. It knocks off the top, spins, and drops into the fire, and Sol's eyes go with it all the way. */
  function* bank(): Act {
    // The stump is off to one side, so Sol throws across the body.
    const square = nearest(pose.yaw, toward(camp.stump.x, camp.stump.z) - 1.25);
    yield* together(to(0.34, { yaw: square, gazeX: 0.9, gazeY: 0.1 }), one(to(0.14, { y: 0.12 }, settle), to(0.2, { y: 0 }, gather)));
    yield* to(0.46, { twist: -0.85, roll: -0.2, lean: 0.06, raise0: 0.7, fore0: -0.7, logFore: -0.4, logOut: 1.25, raise1: 0.5, fore1: 0.8, squash: 0.06 }, smooth);
    yield* wait(0.1);
    yield* to(0.15, { twist: 0.85, roll: 0.26, raise0: 0.75, fore0: 1.45, logFore: 0.5, logOut: 0.9, raise1: 0.2, fore1: -0.6, squash: -0.04 }, gather);
    camp.release(camp.stump, 0.52, 1.5);
    camp.cue('whoosh', 0.8);
    camp.watch('fire');
    const carry = to(0.5, { twist: 1.1, roll: 0.1, raise0: 0.4, fore0: 0.8, squash: 0, logOut: 0.2, logFore: 0 }, settle);
    yield* together(whileFlying(), carry);
    // Off the stump
    camp.cue('knock', 1);
    camp.dust(aim.copy(camp.stump), 0.9);
    camp.release(fire, 0.95, 2.75);
    // The body turns after the log without a flicker on the face.
    yield* together(untilLanded(() => {
      follow();
      const want = nearest(pose.yaw + pose.twist, toward(camp.log().x, camp.log().z) - 0.2) - pose.yaw;
      pose.twist = MathUtils.damp(pose.twist, MathUtils.clamp(want, -1.2, 1.6), 5, camp.step());
      pose.lean = MathUtils.damp(pose.lean, -0.1, 4, camp.step());
      pose.roll = MathUtils.damp(pose.roll, 0, 4, camp.step());
      pose.raise0 = MathUtils.damp(pose.raise0, 0, 4, camp.step());
      pose.fore0 = MathUtils.damp(pose.fore0, 0, 4, camp.step());
    }));
    yield* to(0.4, { ...upright, yaw: nearest(pose.yaw + pose.twist, watchYaw()), twist: 0, gazeX: 0.7 }, smooth);
  }
  const moves = [toss, dunk, pitch, noLook, bank];

  return {
    /** Walks in with a log and throws it: `kind` is the place of the throw in THROWS. */
    *perform(kind: number): Act {
      yield* walkIn();
      yield* moves[kind]();
    },
    /** Stands up straight, for when a throw is cut short. If Sol was still on the way in, Sol hurries the rest of the way. */
    *recover(): Act {
      yield* to(0.22, { ...upright, gazeX: 0, gazeY: 0, pace: 0 }, smooth);
      if (pose.x < home.x - 0.4) yield* walk(() => home, 6.5, 0.2);
    },
    /** Watches the fire while it climbs. Sol leans back as it grows, and rocks back from an Inferno. */
    *watchFire(tall: () => number, turned: boolean): Act {
      if (!turned) yield* to(0.35, { yaw: watchYaw(), gazeX: 0.8, gazeY: -0.1 });
      for (;;) {
        const high = MathUtils.clamp((tall() - 2.8) / 2.6, 0, 1);
        if (!turned) {
          pose.lean = MathUtils.damp(pose.lean, -0.05 - high * 0.2, 5, camp.step());
          pose.gazeY = MathUtils.damp(pose.gazeY, -0.1 - high * 0.8, 5, camp.step());
          pose.raise0 = MathUtils.damp(pose.raise0, high * 0.35, 5, camp.step());
          pose.raise1 = MathUtils.damp(pose.raise1, high * 0.35, 5, camp.step());
        }
        yield;
      }
    },
    /** Waddles off to the left until nothing of Sol shows, to fetch the next log. In a hurry when a throw is already waiting. */
    *leave(hurry = false): Act {
      yield* to(0.2, { ...upright, gazeX: 0, gazeY: 0, pace: 0 }, smooth);
      const door = camp.door();
      yield* to(hurry ? 0.16 : 0.3, { yaw: nearest(pose.yaw, toward(door.x, door.z)), gazeX: -0.3 });
      // The picture may be getting wider at the same time, so the way out is looked up again at every step.
      yield* walk(camp.door, hurry ? 6.5 : 3.4, 0.2);
    },
    /** What Sol does when there is nothing to throw: small things, one after the other, for as long as it takes. */
    *idle(random: () => number): Act {
      const glance = (x: number, y: number, seconds: number) => together(to(0.5, { gazeX: x, gazeY: y }), wait(seconds));
      for (;;) {
        const pick = Math.floor(random() * 6);
        if (pick === 0) yield* glance(0.8, 0, 1.6 + random());
        else if (pick === 1) yield* glance(-0.7, 0.4, 1.2 + random());
        else if (pick === 2) yield* glance(random() - 0.5, -1, 1.8 + random());
        else if (pick === 3) {
          // Warms the hands at the fire.
          yield* to(0.5, { yaw: fireYaw(), raise0: 0.7, fore0: 1.0, raise1: 0.7, fore1: 1.0, lean: 0.07, gazeX: 0.3, gazeY: 0.2 });
          yield* wait(2.2 + random(), (_, t) => { pose.raise0 = 0.7 + Math.sin(t * 6) * 0.06; pose.raise1 = 0.7 - Math.sin(t * 6) * 0.06; });
          yield* to(0.5, { yaw: nearest(pose.yaw, home.yaw), raise0: 0, fore0: 0, raise1: 0, fore1: 0, lean: 0 });
        } else if (pick === 4) {
          // Shifts from one foot to the other.
          yield* wait(2.4, (k, t) => { pose.roll = Math.sin(t * TURN * 0.6) * 0.07 * Math.sin(k * Math.PI); });
          pose.roll = 0;
        } else {
          yield* one(to(0.12, { squash: 0.1 }, settle), to(0.16, { y: 0.28, squash: -0.08 }, settle), to(0.16, { y: 0 }, gather), to(0.1, { squash: 0.1 }, settle), to(0.3, { squash: 0 }, spring));
        }
        yield* together(to(0.5, { gazeX: 0, gazeY: 0 }), wait(0.8 + random() * 1.6));
      }
    },
  };
}
export type Throws = ReturnType<typeof createThrows>;

/** Where a thrown thing is `t` seconds after it left `from` with the speed it needs to reach `to` in `time` seconds. */
export function arc(from: Vector3, to: Vector3, time: number, t: number, into: Vector3) {
  const k = t / time;
  return into.lerpVectors(from, to, k).setY(MathUtils.lerp(from.y, to.y, k) + 0.5 * GRAVITY * t * (time - t));
}

/** Nothing of the pose but the place, for putting Sol back at the start. */
export const restPose = (pose: Pose, place: { x: number; z: number; yaw: number }) => Object.assign(pose, still, place);
