import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, MathUtils, PointLight, Points, ShaderMaterial, SRGBColorSpace, Vector3, type Object3D, type Texture } from 'three';
import { createFlame, createGlow, createPuffs, seeded, Spring, type Air } from '../../home/camp/kit';
import { MAX_SCORE, RATINGS, type Level } from '../../../secondlife/shared/ratings';

// The campfire of Second Life. At rest it is the orange campfire of the home page. After an answer it climbs through the five rating
// colors, one stage at a time, and stops at the one the answer earned. Each stage is livelier and brighter than the last.
// The fire keeps what it has earned: it starts the day small and grows with every answer, a little for a Kindling and a lot for an
// Inferno, and it stays that big for the rest of the day's game.

type Act = Generator<undefined, void, undefined>;
/** What the fire tells the page, so that it can play the right sound. */
export type FireCue = (name: 'stage' | 'fizzle' | 'erupt', level: Level) => void;

/** The numbers of a color as the screen shows them. */
const screen = (color: Color) => { const { r, g, b } = color.getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace); return new Vector3(r, g, b); };
/** A color made lighter or darker, and richer. */
const toned = (hex: string, light: number, rich = 1) => {
  const color = new Color(hex);
  const { h, s, l } = color.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
  return color.setHSL(h, Math.min(1, s * rich), MathUtils.clamp(l * light, 0, 1), SRGBColorSpace);
};
const toward = (hex: string, other: string, amount: number) => new Color(hex).lerp(new Color(other), amount);

interface Stage {
  outerLow: Vector3; outerHigh: Vector3; innerLow: Vector3; innerHigh: Vector3; heartLow: Vector3; heartHigh: Vector3; edge: Vector3; edged: number;
  sparkHot: Vector3; sparkCool: Vector3;
  light: Color; halo: Color;
  /** How wide the flame spreads, how fast it moves, how many sparks fly and how bright it lights the camp. */
  wide: number; speed: number; sparks: number; power: number;
}
const shape = [
  { wide: 1, speed: 1, sparks: 0.2, power: 1 },
  { wide: 1.03, speed: 1.15, sparks: 0.3, power: 1.12 },
  { wide: 1.06, speed: 1.3, sparks: 0.42, power: 1.3 },
  { wide: 1.09, speed: 1.5, sparks: 0.58, power: 1.52 },
  { wide: 1.12, speed: 1.75, sparks: 0.78, power: 1.8 },
  { wide: 1.16, speed: 2.1, sparks: 1, power: 2.25 },
];
/** The fire before the first answer of the day, and how much it can grow by the last one: a small campfire that can end more than four times its size, so that every answer's share is plain to see. */
const [SMALL, GROWTH] = [0.6, 2];
/** How high above the ground the tip of a flame of this size is. */
const tipOf = (big: number) => 0.42 + 2.25 * 1.12 * big;
/**
 * How big the fire is once the day's answers have earned this many points. The curve bends a little, so that the first answers
 * show too, but more points always mean a bigger fire.
 */
export const fireSize = (points: number) => SMALL + GROWTH * MathUtils.clamp(points / MAX_SCORE, 0, 1) ** 0.85;
/** The fire at rest: the numbers of the home page's campfire. */
const resting: Stage = {
  outerLow: new Vector3(0.97, 0.5, 0.17), outerHigh: new Vector3(0.88, 0.3, 0.13), innerLow: new Vector3(1, 0.77, 0.33), innerHigh: new Vector3(0.98, 0.58, 0.19),
  heartLow: new Vector3(1, 0.96, 0.82), heartHigh: new Vector3(1, 0.87, 0.53), edge: new Vector3(0.88, 0.3, 0.13), edged: 0,
  sparkHot: new Vector3(1, 0.86, 0.5), sparkCool: new Vector3(1, 0.42, 0.1), light: new Color('#ffab5c'), halo: new Color('#f07b2a'), ...shape[0],
};
/** One rating's fire. Its own color is what most of the flame shows. The middle is lighter and the outside edge darker. */
const STAGES: Stage[] = [resting, ...RATINGS.map(({ color }, i): Stage => ({
  outerLow: screen(new Color(color)), outerHigh: screen(toned(color, 0.93, 1.1)), edge: screen(toned(color, 0.74, 1.25)), edged: 0.9,
  innerLow: screen(toward(color, '#ffffff', 0.36)), innerHigh: screen(toward(color, '#ffffff', 0.2)),
  heartLow: screen(toward(color, '#ffffff', 0.8)), heartHigh: screen(toward(color, '#ffffff', 0.58)),
  sparkHot: screen(toward(color, '#ffffff', 0.55)), sparkCool: screen(toned(color, 0.86, 1.4)),
  // Light of the pale rating colors would be nearly white, so the camp is lit with a richer shade of each.
  light: toned(color, 0.84, 3), halo: toned(color, 0.8, 2.2), ...shape[i + 1],
}))];
const FLAME_KEYS = ['outerLow', 'outerHigh', 'innerLow', 'innerHigh', 'heartLow', 'heartHigh', 'edge'] as const;

export function createFire(scene: Object3D, air: Air, glow: Texture, at: Vector3, small: boolean) {
  /** The fire has a clock of its own, because a bigger fire moves faster. */
  const beat = { value: 0 };
  // One flame, and only one: nothing burns behind it.
  const flame = createFlame(air, 2.25, beat);
  flame.group.position.set(at.x, 0.42, at.z + 0.05);
  scene.add(flame.group);

  const halo = createGlow(glow, '#f07b2a', 11);
  halo.position.set(at.x, 1.5, at.z);
  const light = new PointLight('#ffab5c', 0, 60, 1.25);
  light.position.set(at.x, 2.1, at.z + 0.45);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(small ? 512 : 1024);
  light.shadow.camera.near = 0.3;
  light.shadow.camera.far = 26;
  light.shadow.bias = -0.004;
  light.shadow.normalBias = 0.05;
  light.shadow.radius = 5;
  light.shadow.autoUpdate = false;
  scene.add(halo, light);

  // Sparks that keep rising. More of them show as the fire grows.
  const random = seeded(2718);
  const count = small ? 90 : 170;
  const sparkLook = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: beat, ratio: { value: 1 }, lit: { value: 0 }, share: { value: 0.2 }, high: { value: 6 }, spread: { value: 1 }, hot: { value: new Vector3() }, cool: { value: new Vector3() } },
    vertexShader: `attribute vec4 seeds; uniform float time; uniform float ratio; uniform float lit; uniform float share; uniform float high; uniform float spread; varying float vShow;
      void main(){
        float t = fract(time * (.12 + seeds.x * .16) + seeds.y);
        vec3 p = vec3((seeds.z - .5) * .9 * spread, .5 + t * high * (.6 + seeds.w * .5), (seeds.w - .5) * .7 * spread);
        p.x += sin(time * (1. + seeds.x) + seeds.y * 30.) * .55 * t * spread + t * t * 1.2 * (seeds.z - .3);
        p.z += cos(time * (.8 + seeds.w) + seeds.z * 30.) * .4 * t * spread;
        float on = step(fract(seeds.y * 7.31 + seeds.z * 3.17), share);
        vShow = on * lit * smoothstep(0., .06, t) * (1. - t) * (.6 + .4 * sin(time * 14. + seeds.x * 60.));
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = ratio * (26. + seeds.x * 44.) * (1. - t * .6) / -view.z;
      }`,
    fragmentShader: 'uniform vec3 hot; uniform vec3 cool; varying float vShow; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(cool, hot, smoothstep(.3, .05, d)), smoothstep(.5, .1, d) * vShow); }',
  });
  const sparks = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3)).setAttribute('seeds', new BufferAttribute(new Float32Array(count * 4).map(() => random()), 4)), sparkLook);
  sparks.position.copy(at);
  sparks.frustumCulled = false;
  sparks.renderOrder = 8;

  // The shower of embers after an Inferno: up and out in one burst, then they float down.
  const showerCount = small ? 90 : 150;
  const showerLook = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { age: { value: 99 }, ratio: { value: 1 }, hot: { value: STAGES[5].sparkHot }, cool: { value: STAGES[5].sparkCool } },
    vertexShader: `attribute vec4 seeds; uniform float age; uniform float ratio; varying float vShow;
      void main(){
        float life = 3.2 + seeds.w * 2.2;
        float turn = seeds.x * 6.2832;
        float out_ = (.5 + seeds.y * 4.4) * (1. - exp(-1.9 * age));
        float up = (2.8 + seeds.z * 4.6) * (1. - exp(-2.4 * age)) - (.35 + seeds.y * .5) * age;
        vec3 p = vec3(cos(turn) * out_ + sin(age * 1.7 + seeds.z * 20.) * .25, 1. + up, sin(turn) * out_ * .8 + cos(age * 1.3 + seeds.x * 20.) * .25);
        vShow = age < life && p.y > .1 ? smoothstep(0., .12, age) * (1. - smoothstep(life - 1.4, life, age)) * (.65 + .35 * sin(age * 11. + seeds.x * 50.)) : 0.;
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = vShow > 0. ? ratio * (44. + seeds.y * 70.) / -view.z : 0.;
      }`,
    fragmentShader: 'uniform vec3 hot; uniform vec3 cool; varying float vShow; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(cool, hot, smoothstep(.32, .04, d)), smoothstep(.5, .08, d) * vShow); }',
  });
  const shower = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(showerCount * 3), 3)).setAttribute('seeds', new BufferAttribute(new Float32Array(showerCount * 4).map(() => random()), 4)), showerLook);
  shower.position.copy(at);
  shower.frustumCulled = false;
  shower.renderOrder = 9;
  shower.visible = false;
  scene.add(sparks, shower);
  const puffs = createPuffs(scene, 8);
  const mouth = new Vector3(at.x, 0.9, at.z + 0.2);

  // ---- What the fire is doing ----
  /** The two stages the colors are between, and how far along. */
  const blend = { from: 0, to: 0, mix: 1 };
  /** How big the fire is meant to be: what the day's points so far have made it. */
  let goal = SMALL;
  const size = new Spring(SMALL, 90, 9);
  const wide = new Spring(1, 90, 10);
  /** The fire pulls in before it surges, holds its breath after a log lands, and gutters when an answer earns nothing. */
  let pull = 1;
  let speed = 1;
  let share = 0.2;
  let power = 1;
  let flash = 0;
  let dim = 1;
  let lit = 0;
  let step = 0;
  let act: Act | null = null;
  const state = { shake: 0, tall: tipOf(SMALL) };
  const spare = new Vector3();

  function* wait(seconds: number, each: (t: number) => void = () => {}): Act {
    for (let t = 0; t < seconds; t += step) { each(t); yield; }
  }
  const go = (stage: number) => { blend.from = blend.mix > 0.5 ? blend.to : blend.from; blend.to = stage; blend.mix = 0; };
  const burst = (stage: number, strength: number) => {
    const tint = `#${STAGES[stage].halo.getHexString()}`;
    puffs.puff(mouth, tint, { wide: 1.1 + strength * 0.9, lift: 2.2 + strength * 1.6, fall: 1.5, grain: 0.8 + strength * 0.4 });
    flash = Math.max(flash, 0.5 + strength * 0.5);
  };

  /** Climbs one stage at a time up to `level`, growing to the size that `points` make it, then tells `done`. */
  function* climb(level: Level, points: number, cue: FireCue, done: () => void): Act {
    const [before, after] = [goal, fireSize(points)];
    if (level === 0) {
      // Nothing catches: the fire gutters, coughs up a little smoke, and stays low.
      cue('fizzle', 0);
      yield* wait(0.9, (t) => { pull = 0.62 - 0.2 * Math.abs(Math.sin(t * 17)) * (1 - t / 0.9); dim = 0.5 + 0.2 * Math.sin(t * 23); });
      puffs.puff(spare.copy(mouth).setY(1.1), '#8f8a9c', { wide: 0.55, lift: 2.3, fall: -0.7, grain: 2.3 });
      puffs.puff(spare.setY(1.5), '#6f6a80', { wide: 0.4, lift: 1.7, fall: -0.5, grain: 1.8 });
      yield* wait(0.7, (t) => { pull = 0.42 + 0.05 * Math.sin(t * 9); dim = 0.42; });
      done();
      return;
    }
    for (let stage = 1; stage <= level; stage++) {
      // A breath in before each surge, a little longer every time.
      const breath = 0.2 + stage * 0.035;
      yield* wait(breath, (t) => { pull = 1 - 0.13 * Math.sin((t / breath) * Math.PI * 0.5); });
      pull = 1;
      go(stage);
      // Every stage takes the fire one step nearer to its new size, and a surge carries it past for a moment.
      goal = MathUtils.lerp(before, after, stage / level);
      size.speed += 1.6 + stage * 0.5;
      burst(stage, stage / 5);
      // Every new color jolts the whole picture, harder each time, and the flame shudders from side to side.
      state.shake = Math.max(state.shake, 0.45 + stage * 0.11);
      wide.speed += stage < 5 ? 1.1 + stage * 0.3 : 0;
      cue('stage', stage as Level);
      if (stage === 5) {
        // The eruption
        cue('erupt', 5);
        size.speed += 5.5;
        wide.speed += 2.4;
        showerLook.uniforms.age.value = 0;
        shower.visible = true;
        state.shake = 1;
        flash = 1.6;
        for (const [dx, dy] of [[-0.5, 0.4], [0.5, 0.7], [0, 1.4]]) puffs.puff(spare.set(mouth.x + dx, mouth.y + dy, mouth.z), '#e3d3ff', { wide: 2.6, lift: 5.2, fall: 1.1, grain: 1.3 });
      }
      yield* wait(stage === level ? 0.75 + (stage === 5 ? 0.55 : 0) : 0.46 + stage * 0.07);
    }
    done();
  }

  return {
    light, state,
    /** The sizes of dots on screen follow the sharpness of the picture. */
    resize: (ratio: number) => { sparkLook.uniforms.ratio.value = showerLook.uniforms.ratio.value = puffs.ratio.value = ratio; },
    puff: puffs.puff,
    /** Lights the fire, right away or as it catches. */
    kindle: (now = false) => { lit = now ? 1 : Math.max(lit, 0.001); },
    /** A log lands: sparks fly, and the fire holds its breath until it hears what the answer earned. */
    impact: () => {
      act = null;
      burst(Math.round(blend.to), 0.55);
      puffs.puff(mouth, '#ffd9a0', { wide: 1.5, lift: 2.6, fall: 2.4, grain: 0.7 });
      pull = 0.74;
      dim = 0.8;
    },
    /** Starts the climb to what the answer earned. `points` are the day's points with this answer counted in. */
    climb: (level: Level, points: number, cue: FireCue, done: () => void) => { act = climb(level, points, cue, done); },
    /** Goes straight to the end of the climb, for someone who skips it. */
    settle: (level: Level, points: number) => {
      act = null;
      blend.from = blend.to = level;
      blend.mix = 1;
      pull = level ? 1 : 0.42;
      dim = level ? 1 : 0.42;
      state.shake = 0;
      goal = fireSize(points);
      size.value = goal * pull;
      size.speed = 0;
    },
    /** Back to its own colors. The fire stays as big as the day's points have made it. */
    calm: (points: number) => { act = null; go(0); pull = 1; dim = 1; goal = fireSize(points); },
    /** The fire as it stands after this many points, at once: for someone who comes back to a game already begun. */
    restore: (points: number) => {
      act = null;
      blend.from = blend.to = 0;
      blend.mix = 1;
      pull = dim = 1;
      state.shake = 0;
      goal = fireSize(points);
      size.value = goal;
      size.speed = 0;
    },
    /** Which stage the fire shows. */
    stage: () => blend.to,
    /** How high the tip will be once the fire has stopped growing or sinking. */
    settled: () => tipOf(Math.max(0.2, goal * pull)),
    update: (clock: number, passed: number) => {
      step = passed;
      act?.next();
      if (lit > 0 && lit < 1) lit = Math.min(1, lit + passed / 0.9);
      blend.mix = Math.min(1, blend.mix + passed / 0.32);
      const [a, b, k] = [STAGES[blend.from], STAGES[blend.to], blend.mix * blend.mix * (3 - 2 * blend.mix)];
      const between = (key: 'wide' | 'speed' | 'sparks' | 'power' | 'edged') => MathUtils.lerp(a[key], b[key], k);
      // A bigger fire is a little livelier, throws more sparks and lights more of the camp, at rest too.
      const grown = MathUtils.clamp((goal - SMALL) / GROWTH, 0, 1);
      speed = MathUtils.damp(speed, between('speed') * (1 + 0.15 * grown) * (pull < 0.8 ? 1.5 : 1), 5, passed);
      share = MathUtils.damp(share, Math.min(1, between('sparks') + 0.3 * grown), 4, passed);
      power = MathUtils.damp(power, between('power') * (0.85 + 0.5 * grown), 5, passed);
      beat.value += passed * speed;
      flash = Math.max(0, flash - passed * 2.6);
      state.shake = Math.max(0, state.shake - passed * 1.5);
      const big = Math.max(0.2, size.to(goal * pull, passed));
      // It grows taller more than it grows wider, or it would outgrow its ring of stones.
      const broad = Math.max(0.6, wide.to(between('wide') * (1 - 0.2 * grown), passed));
      const flicker = 0.92 + 0.05 * Math.sin(beat.value * 9.1) + 0.05 * Math.sin(beat.value * 14.7 + 1) + 0.03 * Math.sin(beat.value * 23.3);
      flame.lit.value = lit * (1 + flash * 0.06);
      flame.group.scale.setScalar(big);
      flame.group.visible = flame.lit.value > 0.01;
      flame.look.wide.value = broad;
      // However big it is, it is drawn the same small way in front of the logs, so it never covers someone who stands beside it.
      flame.look.front.value = 0.34 / Math.max(1, big);
      flame.look.edged.value = between('edged');
      for (const key of FLAME_KEYS) flame.look[key].value.lerpVectors(a[key], b[key], k);
      sparkLook.uniforms.lit.value = lit;
      sparkLook.uniforms.share.value = share;
      sparkLook.uniforms.high.value = 4.6 + big * 1.9;
      sparkLook.uniforms.spread.value = broad * (0.8 + big * 0.25);
      sparkLook.uniforms.hot.value.lerpVectors(a.sparkHot, b.sparkHot, k);
      sparkLook.uniforms.cool.value.lerpVectors(a.sparkCool, b.sparkCool, k);
      if (shower.visible) { showerLook.uniforms.age.value += passed; shower.visible = showerLook.uniforms.age.value < 5.6; }
      puffs.update(passed);

      light.color.lerpColors(a.light, b.light, k);
      light.intensity = lit * (62 * flicker * power * dim + flash * 70);
      light.position.set(at.x + Math.sin(clock * 7.3) * 0.05, 1.9 + big * 0.35 + Math.sin(clock * 11.9) * 0.05, at.z + 0.45);
      halo.material.color.lerpColors(a.halo, b.halo, k);
      halo.material.opacity = lit * Math.min(0.75, 0.3 * flicker * dim * (0.8 + power * 0.25) + flash * 0.28);
      halo.scale.setScalar(7 + big * 4 + flash * 5);
      halo.position.y = 1.2 + big * 0.5;
      // The shadows move with the flames.
      light.shadow.needsUpdate = true;
      state.tall = tipOf(big * lit);
    },
  };
}
export type Fire = ReturnType<typeof createFire>;
