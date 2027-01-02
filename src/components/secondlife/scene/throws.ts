import { Euler, Group, MathUtils, Quaternion, Vector3, type Mesh, type MeshBasicMaterial } from 'three';
import type { Mood } from '../../../data/samples';
import { SOL_FLOOR, type SolModel } from '../../sol/solModel';

// Sol's part in Second Life: walking in with a log and throwing it on the fire, five different ways, and small things to do at
// the camp when there is nothing to throw. Sol moves like a cartoon: a hard landing bounces, a big throw kicks back, and the
// face shows what each moment of a throw feels like. While the fire climbs, Sol answers every new color of it.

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
  /** The free arm reaches out from the body, because Sol's arms are short and hardly show past it. */
  reach1: 0,
  /** Each foot lifted. A foot that lifts high swings out to its own side, like a leg kicked up from the hip. */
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
  const shoulder = arms[1].position.clone();
  const reach = new Vector3();
  const shadow = sol.root.children[1] as Mesh<Mesh['geometry'], MeshBasicMaterial>;
  // What the hand holds turns in here, so a log can keep its direction while the arm swings.
  const grip = new Group();
  sol.hands[0].add(grip);
  const [swing, held, bend] = [new Quaternion(), new Quaternion(), new Euler()];
  let mood: Mood = 'normal';

  return {
    pose, grip, floor,
    /** The face Sol wears from now on. Sol dips a little and springs back up with it on. */
    feel: (feeling: Mood) => { mood = feeling; },
    /** Where the holding hand is in the world. */
    hand: (into: Vector3) => sol.hands[0].getWorldPosition(into),
    apply: (clock: number, step: number) => {
      sol.feel(mood);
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
      // It slides out the way it points.
      arms[1].position.copy(shoulder).addScaledVector(reach.copy(sol.hands[1].position).normalize().applyQuaternion(arms[1].quaternion), pose.reach1);
      feet.forEach((foot, i) => {
        // Sol's feet sit under a body that is wider than they are: lifted straight up, a foot slides inside the body and is gone.
        // So the higher a foot lifts, the more it swings out to its own side, and it always shows.
        const lift = Math.max(0, i ? pose.foot1 : pose.foot0);
        const out = 1 - Math.exp(-((lift / 1.6) ** 2));
        const side = i ? 1 : -1;
        foot.position.x += side * 0.58 * out;
        foot.position.y += 0.13 * (1 - Math.exp(-lift));
        foot.position.z += 0.2 * out;
        foot.rotation.z = side * 1.15 * out;
      });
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
  const upright: Goal = { y: 0, lean: 0, roll: 0, twist: 0, squash: 0, raise0: 0, fore0: 0, raise1: 0, fore1: 0, reach1: 0, foot0: 0, foot1: 0, logFore: 0, logOut: 0.2, logAway: 0 };
  /**
   * After a hard landing Sol bounces like a ball: up and down the way things really fall, each bounce lower than the last,
   * thin in the air and squashed flat every time the ground is touched, with the arms flying up.
   */
  function* bounce(high: number, times = 3): Act {
    const arms = [pose.raise0, pose.raise1];
    for (let i = 0; i < times; i++) {
      const top = high * 0.38 ** i;
      const much = 0.62 ** i;
      yield* wait(Math.sqrt((8 * top) / GRAVITY), (k) => {
        pose.y = 4 * top * k * (1 - k);
        pose.squash = -0.17 * much * Math.abs(1 - 2 * k);
        pose.raise0 = arms[0] + 1.1 * much * Math.sin(k * Math.PI);
        pose.raise1 = arms[1] + 1.1 * much * Math.sin(k * Math.PI);
      });
      pose.y = 0;
      camp.cue('thump', 0.55 * much);
      camp.dust(spot.set(pose.x, 0.1, pose.z), 0.8 * much);
      yield* to(0.07, { squash: 0.3 * much }, settle);
    }
    yield* to(0.28, { squash: 0 }, spring);
  }
  /** A quick jump on the spot, arms up by `arms`, over in half a second. */
  function* hop(high: number, arms = 0): Act {
    yield* to(0.07, { squash: 0.13 }, settle);
    yield* to(0.14, { y: high, squash: -0.1, raise0: arms, raise1: arms }, settle);
    yield* to(0.14, { y: 0 }, gather);
    yield* to(0.06, { squash: 0.14 }, settle);
    yield* to(0.16, { squash: 0, raise0: arms * 0.3, raise1: arms * 0.3 }, spring);
  }
  /** A big throw kicks back: Sol skids `far` away from where the log went, heels dug in and leaning back, in a puff of dust. */
  function* kick(towards: { x: number; z: number }, far: number, also: Goal = {}): Act {
    const away = Math.atan2(pose.x - towards.x, pose.z - towards.z);
    camp.dust(spot.set(pose.x, 0.1, pose.z), 0.9);
    camp.cue('step', 0.8);
    yield* to(0.17, { x: pose.x + Math.sin(away) * far, z: pose.z + Math.cos(away) * far, squash: 0.15, ...also }, settle);
  }

  /** Both arms out in front with the log lying across them, leaning back a little against its weight. */
  // On the way in the log rests on Sol's shoulder, on the side of the camera, so it shows and the face stays free.
  const carrying: Goal = { raise0: 0.3, fore0: 0.6, raise1: 0, fore1: -0.15, logFore: -1.05, logOut: 0.1, logAway: 0, lean: 0.05, twist: -0.22 };
  /** Waddles to a place, at `speed` units a second. The place may move while Sol is on the way. Each foot that comes down makes a soft sound, unless `loud` is 0. */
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
      if (Math.floor(pose.phase * 2) > feet) { feet = Math.floor(pose.phase * 2); if (loud > 0) camp.cue('step', loud); }
      yield;
    }
    pose.pace = 0;
  }
  /** Comes in from the left with the log on the shoulder, stops at the throwing place and tips the log up into the hand that throws. */
  function* walkIn(feeling: Mood): Act {
    camp.watch('sol');
    puppet.feel(feeling);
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
    // Easy. A wink for whoever is watching.
    puppet.feel('wink');
    // The arm keeps going, the body rocks on and comes back.
    yield* together(untilLanded(), one(
      to(0.22, { raise0: 1.55, fore0: 1.3, lean: 0.28, y: 0, squash: 0.05 }, settle),
      to(0.5, { raise0: 0.2, fore0: 0.2, lean: -0.05, squash: 0, fore1: 0 }, smooth),
      to(0.35, { lean: 0, raise0: 0, fore0: 0 }, smooth),
    ));
    puppet.feel('happy');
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
    puppet.feel('laughing');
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
    // Down beside the fire, flat as a pancake, and then Sol bounces like a ball.
    camp.cue('thump', 1);
    camp.dust(spot.set(pose.x, 0.1, pose.z), 1.4);
    puppet.feel('surprised');
    yield* to(0.09, { squash: 0.44, raise0: 0.5, fore0: 0.3, raise1: 0.5, fore1: 0, lean: 0.1, logFore: 0 }, settle);
    yield* together(bounce(0.95), to(0.5, { lean: 0, yaw: watchYaw(), gazeX: 0.7, gazeY: -0.2 }, smooth));
    puppet.feel('excited');
    yield* to(0.35, { ...upright, yaw: watchYaw(), gazeX: 0.7, gazeY: -0.2 }, spring);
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
    puppet.feel('laughing');
    yield* together(
      to(0.14, { twist: 0.75, roll: 0.3, lean: 0.5, foot1: 0, raise0: 1.1, fore0: 1.35, logFore: 1.1, logOut: 0.1, raise1: 0.2, fore1: -0.8, squash: 0.05 }, gather),
      to(0.14, { x: pose.x + Math.sin(side + 1.05) * 0.35, z: pose.z + Math.cos(side + 1.05) * 0.35 }, gather),
    );
    camp.cue('step', 1);
    camp.dust(spot.set(pose.x, 0.1, pose.z), 0.7);
    letFly(0.27, 2.5, true);
    // A throw that hard kicks back like a cannon. Sol skids away from the fire, thrown right round, and hops on one foot to stay up.
    puppet.feel('surprised');
    yield* together(
      untilLanded(),
      one(
        kick(fire, 0.55, { twist: 1.5, lean: -0.36, roll: 0.42, foot0: 3.2, raise0: 0.2, fore0: 1.5, raise1: 1.5, fore1: -0.3 }),
        wait(0.8, (k, t) => {
          pose.y = Math.abs(Math.sin(t * 9.5)) * 0.24 * (1 - k);
          pose.squash = 0.15 * (1 - k) ** 3;
          pose.roll = 0.42 * (1 - k) + Math.sin(t * 13) * 0.18 * (1 - k);
          pose.lean = -0.36 + k * 0.5 + Math.sin(t * 11) * 0.1 * (1 - k);
          pose.raise1 = 1.5 - k + Math.sin(t * 17) * 0.4 * (1 - k);
          pose.raise0 = 0.2 + Math.abs(Math.sin(t * 17 + 1)) * 0.9 * (1 - k);
          pose.twist = 1.5 - k * 0.5;
        }),
      ),
    );
    puppet.feel('shy');
    yield* to(0.45, { ...upright, yaw: nearest(pose.yaw + pose.twist, watchYaw()), twist: 0, gazeX: 0.7 }, spring);
  }

  /** Turns away from the fire and flips the log back over the head without a look. It lands anyway. Sol never turns round. */
  function* noLook(): Act {
    // Back to the fire as far as the face still shows.
    const away = nearest(pose.yaw, toward(fire.x, fire.z) - 2.15);
    puppet.feel('wink');
    yield* together(to(0.42, { yaw: away, gazeX: -0.2, gazeY: 0 }), one(to(0.16, { y: 0.14 }, settle), to(0.2, { y: 0 }, gather)));
    yield* wait(0.32, (k) => { pose.squash = Math.sin(k * Math.PI) * 0.03; });
    // A small dip, then a flick of the arm.
    yield* to(0.3, { squash: 0.14, lean: 0.12, raise0: 0.1, fore0: 0.6, logFore: 0.8 }, smooth);
    yield* to(0.16, { squash: -0.08, lean: -0.24, raise0: 2.0, fore0: -0.7, logFore: -1.2, logOut: -0.25 }, gather);
    camp.release(fire, 1.55, 3.25);
    camp.cue('whoosh', 0.55);
    camp.watch('fire');
    // Not a glance. Sol rocks on the heels and waits, sure of it.
    puppet.feel('happy');
    yield* to(0.4, { squash: 0, lean: 0, raise0: 0, fore0: 0, logFore: 0, logOut: 0.2 }, spring);
    yield* together(untilLanded(() => {}), wait(1.0, (_, t) => { pose.lean = Math.sin(t * 3.4) * 0.05; pose.gazeX = -0.2 + Math.sin(t * 1.3) * 0.25; }));
    yield* to(0.18, { squash: 0.05 }, settle);
    yield* to(0.25, { squash: 0, lean: 0 }, spring);
  }

  /**
   * Looks round at the stump and has an idea. Then Sol slings the log sideways at it. It knocks off the top, spins, and drops into the
   * fire, and Sol's eyes go with it all the way.
   */
  function* bank(): Act {
    // The look: a quick turn to the stump, and the face with the light bulb.
    puppet.feel('idea');
    yield* together(to(0.26, { yaw: nearest(pose.yaw, toward(camp.stump.x, camp.stump.z)), gazeX: 0, gazeY: 0 }), one(to(0.11, { y: 0.14 }, settle), to(0.15, { y: 0 }, gather)));
    yield* wait(0.42);
    // The stump is off to one side, so Sol throws across the body.
    const square = nearest(pose.yaw, toward(camp.stump.x, camp.stump.z) - 1.25);
    yield* together(to(0.34, { yaw: square, gazeX: 0.9, gazeY: 0.1 }), one(to(0.14, { y: 0.12 }, settle), to(0.2, { y: 0 }, gather)));
    puppet.feel('determined');
    yield* to(0.46, { twist: -0.85, roll: -0.2, lean: 0.06, raise0: 0.7, fore0: -0.7, logFore: -0.4, logOut: 1.25, raise1: 0.5, fore1: 0.8, squash: 0.06 }, smooth);
    yield* wait(0.1);
    yield* to(0.15, { twist: 0.85, roll: 0.26, raise0: 0.75, fore0: 1.45, logFore: 0.5, logOut: 0.9, raise1: 0.2, fore1: -0.6, squash: -0.04 }, gather);
    camp.release(camp.stump, 0.52, 1.5);
    camp.cue('whoosh', 0.8);
    camp.watch('fire');
    // The sling kicks back: a skid away from the stump, and the arm carries on round.
    const carry = one(kick(camp.stump, 0.5, { twist: 1.1, roll: 0.1, lean: -0.2, raise0: 0.4, fore0: 0.8, logOut: 0.2, logFore: 0 }), to(0.3, { squash: 0, lean: 0 }, spring));
    yield* together(whileFlying(), carry);
    // Off the stump
    puppet.feel('surprised');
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
    puppet.feel('sparkle');
    yield* to(0.4, { ...upright, yaw: nearest(pose.yaw + pose.twist, watchYaw()), twist: 0, gazeX: 0.7 }, smooth);
  }
  const moves = [toss, dunk, pitch, noLook, bank];

  /**
   * Sol's answer to the fire changing color. Every color up gets more of a jump than the one before, and it is over before the
   * next color comes. At the color the fire stays at (`last`), Sol also shows what that is worth. Color 0 is a fire that did not catch.
   */
  function* react(stage: number, last: boolean): Act {
    // Whatever the arms and the body were doing is dropped first, so the answer starts clean.
    const clean: Goal = { y: 0, roll: 0, twist: 0, squash: 0, foot0: 0, foot1: 0, fore0: 0, fore1: 0 };
    if (stage <= 0) {
      // Nothing caught: Sol sinks, arms hanging, and looks at the ground.
      puppet.feel('sad');
      yield* to(0.35, { ...clean, squash: 0.14, lean: 0.2, raise0: -0.12, raise1: -0.12, gazeY: 0.7 }, settle);
      yield* wait(0.8, (_, t) => { pose.roll = Math.sin(t * 4) * 0.03; });
      yield* to(0.4, { squash: 0, lean: 0.04, roll: 0, raise0: 0, raise1: 0, gazeY: 0.2 });
      puppet.feel('shy');
      return;
    }
    if (stage === 1) {
      // The first color: a start, up on the toes.
      puppet.feel('surprised');
      yield* to(0.1, { ...clean, squash: -0.1, lean: -0.12, raise0: 0.55, raise1: 0.55 }, settle);
      yield* to(0.3, { squash: 0, lean: -0.05, raise0: 0, raise1: 0 }, spring);
    } else if (stage === 2) {
      puppet.feel('happy');
      yield* to(0.05, clean);
      yield* hop(0.24, 0.7);
    } else if (stage === 3) {
      puppet.feel('excited');
      yield* to(0.05, clean);
      yield* hop(0.42, 1.5);
    } else if (stage === 4) {
      puppet.feel('awe');
      yield* to(0.05, clean);
      yield* hop(0.6, 1.9);
    } else {
      // The Inferno goes off like a blast: Sol is thrown back on the heels, arms flung up, and has to fight to stay standing.
      puppet.feel('surprised');
      yield* to(0.12, { ...clean, lean: -0.5, squash: 0.12, raise0: 1.9, raise1: 1.9 }, settle);
      camp.dust(spot.set(pose.x, 0.1, pose.z), 0.8);
      yield* wait(0.55, (k, t) => {
        pose.lean = -0.5 + k * 0.3 + Math.sin(t * 15) * 0.07 * (1 - k);
        pose.roll = Math.sin(t * 12) * 0.13 * (1 - k);
        pose.raise0 = 1.9 + Math.sin(t * 19) * 0.3;
        pose.raise1 = 1.9 - Math.sin(t * 19) * 0.3;
        pose.squash = 0.12 * (1 - k);
      });
      // Then it sinks in, and Sol jumps for joy.
      puppet.feel('awe');
      yield* to(0.1, { roll: 0, lean: -0.1 });
      camp.cue('jump');
      yield* hop(0.9, 2.1);
      yield* bounce(0.5, 2);
      yield* to(0.25, { raise0: 0.5, raise1: 0.5, lean: -0.2 });
      return;
    }
    if (!last) return;
    // What the fire stays at, for the smaller fires.
    if (stage === 1) {
      // Only just caught: a small shrug.
      puppet.feel('shy');
      yield* to(0.22, { raise0: 0.5, raise1: 0.5, roll: 0.09, squash: 0.05, gazeY: 0.2 }, settle);
      yield* wait(0.45);
      yield* to(0.3, { raise0: 0, raise1: 0, roll: 0, squash: 0, gazeY: -0.1 });
    } else if (stage === 2) {
      // A fair fire: two glad nods.
      for (let i = 0; i < 2; i++) { yield* to(0.13, { lean: 0.14, squash: 0.05 }, settle); yield* to(0.17, { lean: -0.05, squash: 0 }, spring); }
    } else if (stage === 3) {
      // A good fire: one arm punches the air.
      puppet.feel('happy');
      yield* together(hop(0.3), to(0.2, { raise1: 2, roll: -0.1 }, spring));
      yield* wait(0.35, (_, t) => { pose.raise1 = 2 + Math.sin(t * 14) * 0.2; });
      yield* to(0.3, { raise1: 0.3, roll: 0 });
    } else {
      // A great fire: two more jumps, both arms up.
      puppet.feel('laughing');
      yield* hop(0.5, 2);
      yield* hop(0.5, 2);
      yield* to(0.25, { raise0: 0.4, raise1: 0.4 });
    }
  }
  /** The face Sol walks in with for each throw: easy, set on it, set on it, cool, working out the angle. */
  const arriving: Mood[] = ['happy', 'determined', 'determined', 'normal', 'thinking'];

  return {
    /** Walks in with a log and throws it: `kind` is the place of the throw in THROWS. */
    *perform(kind: number): Act {
      yield* walkIn(arriving[kind]);
      yield* moves[kind]();
    },
    /** Stands up straight, for when a throw is cut short. If Sol was still on the way in, Sol hurries the rest of the way. */
    *recover(): Act {
      puppet.feel('normal');
      yield* to(0.22, { ...upright, gazeX: 0, gazeY: 0, pace: 0 }, smooth);
      if (pose.x < home.x - 0.4) yield* walk(() => home, 6.5, 0.2);
    },
    /**
     * Watches the fire while it climbs. Sol leans back as it grows, and answers every new color of it: `flared` gives the newest
     * color Sol has not answered yet, once, and whether the fire stays at it.
     */
    *watchFire(tall: () => number, turned: boolean, flared: () => { stage: number; last: boolean } | null = () => null): Act {
      if (!turned) yield* to(0.35, { yaw: watchYaw(), gazeX: 0.8, gazeY: -0.1 });
      let answered = false;
      // The face of the throw stays a moment longer. Then all eyes are on the fire.
      for (let kept = 0; ; kept += camp.step()) {
        const news = flared();
        if (news) {
          // After a throw with the back to the fire, the first new color makes Sol spin round to see.
          if (turned) {
            puppet.feel('surprised');
            yield* together(hop(0.3, 1.1), to(0.3, { yaw: watchYaw(), gazeX: 0.8, gazeY: -0.1 }));
            turned = false;
          }
          yield* react(news.stage, news.last);
          answered = true;
        }
        // The face of an answer stays until Sol goes for the next log.
        if (!answered && kept > 1.1) puppet.feel('normal');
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
      puppet.feel('normal');
      yield* to(0.2, { ...upright, gazeX: 0, gazeY: 0, pace: 0 }, smooth);
      const door = camp.door();
      yield* to(hurry ? 0.16 : 0.3, { yaw: nearest(pose.yaw, toward(door.x, door.z)), gazeX: -0.3 });
      // The picture may be getting wider at the same time, so the way out is looked up again at every step.
      yield* walk(camp.door, hurry ? 6.5 : 3.4, 0.2);
    },
    /**
     * What Sol does when there is nothing to throw, for as long as it takes: a wave first, then a wander around the throwing
     * place with something to do at every stop. The order is shuffled, and nothing comes twice in a row.
     */
    *idle(random: () => number): Act {
      const glance = (x: number, y: number, seconds: number) => together(to(0.5, { gazeX: x, gazeY: y }), wait(seconds));
      const hop = (high: number, arms = 0) => one(to(0.12, { squash: 0.12 }, settle), to(0.17, { y: high, squash: -0.1, raise0: arms, raise1: arms }, settle), to(0.17, { y: 0 }, gather), to(0.09, { squash: 0.15 }, settle), to(0.32, { squash: 0, raise0: 0, raise1: 0 }, spring));
      /** Turned to the player. */
      const front = () => to(0.4, { yaw: nearest(pose.yaw, home.yaw), twist: 0 });
      /** Waddles to another place near the throwing place: clear of the fire, the woodpile and the edge of the picture. */
      function* stroll(): Act {
        let [x, z] = [pose.x, pose.z];
        for (let tries = 0; tries < 12 && Math.hypot(x - pose.x, z - pose.z) < 0.9; tries++) [x, z] = [home.x - 0.3 + random() * 1.5, home.z - 0.5 + random() * 1.4];
        // Never fully from the side or from behind, so the face still shows.
        yield* to(0.3, { yaw: MathUtils.clamp(nearest(home.yaw, toward(x, z)), home.yaw - 0.95, home.yaw + 0.95), gazeX: 0, gazeY: 0 });
        yield* walk(() => ({ x, z }), 1.7, 0);
        yield* front();
      }
      function* wave(): Act {
        puppet.feel('happy');
        // Out to the side, not straight up: a raised arm is hidden against Sol's own body.
        yield* to(0.3, { raise1: 1.05, reach1: 0.11, roll: -0.07 }, spring);
        yield* wait(1.7, (_, t) => { pose.raise1 = 1.05 + Math.sin(t * 11) * 0.5; });
        yield* to(0.35, { raise1: 0, reach1: 0, roll: 0 });
      }
      /** Sways from foot to foot with the arms going up and down in turn, bobbing on every beat, and ends on a jump. */
      function* dance(): Act {
        puppet.feel('happy');
        const long = 4.4;
        yield* wait(long, (_, t) => {
          const beat = Math.sin(t * TURN * 1.15);
          const much = Math.min(1, t * 3, (long - t) * 3);
          pose.roll = beat * 0.16 * much;
          pose.twist = beat * 0.32 * much;
          pose.raise0 = (0.8 + beat * 0.65) * much;
          pose.raise1 = (0.8 - beat * 0.65) * much;
          pose.foot0 = Math.max(0, beat) * 2.4 * much;
          pose.foot1 = Math.max(0, -beat) * 2.4 * much;
          pose.y = Math.abs(beat) * 0.15 * much;
          pose.squash = (0.05 - Math.abs(beat) * 0.1) * much;
        });
        Object.assign(pose, { roll: 0, twist: 0, foot0: 0, foot1: 0, y: 0, squash: 0 });
        puppet.feel('excited');
        yield* hop(0.5, 1.7);
      }
      /** Spins round twice with the arms out, and is dizzy after. */
      function* twirl(): Act {
        puppet.feel('happy');
        yield* to(0.2, { raise0: 1, raise1: 1, squash: 0.08 }, settle);
        const from = pose.yaw;
        yield* wait(1.5, (k) => { pose.yaw = from + TURN * 2 * smooth(k); pose.squash = -0.05 * Math.sin(k * Math.PI); });
        pose.yaw = from;
        puppet.feel('laughing');
        yield* wait(1.8, (k, t) => { pose.roll = Math.sin(t * 6) * 0.2 * (1 - k); pose.lean = Math.cos(t * 6) * 0.08 * (1 - k); pose.raise0 = pose.raise1 = 0.5 * (1 - k); });
        Object.assign(pose, { roll: 0, lean: 0, raise0: 0, raise1: 0 });
      }
      /** Looks up at the stars. */
      function* gaze(): Act {
        yield* to(0.5, { lean: -0.16, gazeX: 0.3, gazeY: -1 });
        puppet.feel('sparkle');
        yield* wait(2.4 + random(), (_, t) => { pose.gazeX = 0.3 + Math.sin(t * 0.9) * 0.4; });
        yield* to(0.4, { lean: 0, gazeX: 0, gazeY: 0 });
      }
      /** Warms the hands at the fire. */
      function* warm(): Act {
        // Turned to the fire only as far as the face still shows.
        yield* to(0.5, { yaw: Math.min(fireYaw(), home.yaw + 0.7), raise0: 0.7, fore0: 1.0, raise1: 0.7, fore1: 1.0, lean: 0.07, gazeX: 0.7, gazeY: 0.2 });
        puppet.feel('happy');
        yield* wait(2.2 + random(), (_, t) => { pose.raise0 = 0.7 + Math.sin(t * 6) * 0.06; pose.raise1 = 0.7 - Math.sin(t * 6) * 0.06; });
        yield* to(0.5, { yaw: nearest(pose.yaw, home.yaw), raise0: 0, fore0: 0, raise1: 0, fore1: 0, lean: 0 });
      }
      /** Looks about, shifting from one foot to the other. */
      function* look(): Act {
        yield* glance(0.8, 0, 1 + random());
        yield* wait(2.4, (k, t) => { pose.roll = Math.sin(t * TURN * 0.6) * 0.07 * Math.sin(k * Math.PI); });
        pose.roll = 0;
        yield* glance(-0.7, 0.4, 1 + random());
      }
      const all = [dance, twirl, wave, gaze, warm, look, () => hop(0.32)];
      yield* wave();
      let [next, last]: [(() => Act)[], (() => Act) | null] = [[], null];
      for (;;) {
        if (!next.length) {
          next = [...all];
          for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
          if (next[next.length - 1] === last) next.reverse();
        }
        last = next.pop()!;
        puppet.feel('normal');
        yield* together(to(0.5, { gazeX: 0, gazeY: 0 }), wait(0.5 + random() * 0.9));
        // Warming the hands is done where Sol stands. Everything else starts with a few steps to somewhere new.
        if (last !== warm && random() < 0.7) yield* stroll();
        yield* last();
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
