import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, FogExp2, Group, LatheGeometry,
  MathUtils, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, PointLight, Points, PointsMaterial, Raycaster, ShaderMaterial, TubeGeometry, Vector2, Vector3,
} from 'three';
import type { Mood } from '../../data/samples';
import { loadSol, SOL_FLOOR, type SolModel } from '../sol/solModel';
import { campFirst, campSides } from './camp/files';
import {
  brushTexture, createAir, createContact, createFlame, createForest, createGlow, createGrass, createLand, createPuffs, createSky, createSparks, createStars, ease, glowTexture, ground, model,
  paint, prop, seeded, Spring, type Tree,
} from './camp/kit';
import { createStage } from './camp/stage';
import { createWander } from './camp/wander';

// The camp behind the home title. The props are Tripo models. Sol is the same Sol as everywhere else.
// Things to do here: tap Sol, the fire, the little Sol who toasts a marshmallow, the lanterns, the tent, the trees and the sky, and drag to look around.
const FIRE = new Vector3(-1.9, 0, 0);
const moods: Mood[] = ['excited', 'laughing', 'love', 'wink', 'surprised', 'normal'];
const UP = new Vector3(0, 1, 0);
/** The hills, but flat in the clearing, so no bump pokes through Sol's shadow. */
const land = (x: number, z: number) => ground(x, z) * MathUtils.smoothstep(Math.hypot(x + 1, z - 1), 6.5, 9);

export interface Camp {
  /** 0 to 1: how far the page has scrolled past the opening. */
  scroll: (amount: number) => void;
  /** Lights the fire. `burning` skips the opening and shows the camp as it looks a few seconds later. */
  light: (burning?: boolean) => void;
  dispose: () => void;
}

/** A promise, and the function that keeps it. */
const signal = () => {
  let keep = () => {};
  return [new Promise<void>((done) => { keep = done; }), () => keep()] as const;
};

/** Something people can tap. */
interface Thing { spot: Vector3; reach: number; tap: () => void; grows?: Object3D; perk: Spring }

/** Builds the camp inside `canvas`. The fire stays unlit until `light` is called. Fails when the browser has no WebGL. */
export async function createCamp(canvas: HTMLCanvasElement): Promise<Camp> {
  const stage = createStage(canvas);
  const { scene, camera, small, renderer } = stage;
  let gone = false;
  // Sol moves in right after the first picture, so the picture does not wait for that. On a phone the props at the sides come after Sol.
  const [opened, open] = signal();
  const [settled, settle] = signal();
  // The sky and the hills need no files, so they are built while the models come in.
  const first = Promise.all(campFirst.map(model));
  const sides = small ? null : Promise.allSettled(campSides.map(model));
  const air = createAir();
  const random = seeded(58);
  const glow = glowTexture();
  const brush = brushTexture();
  scene.fog = new FogExp2('#38234f', 0.0125);
  const sky = createSky(air);
  const stars = createStars(air, small ? 500 : 1100, random);
  scene.add(sky.mesh, stars.points, createLand(air, brush, small, 8.5, land));

  const comet = new Mesh(new PlaneGeometry(16, 0.18), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { show: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float show; void main(){ gl_FragColor = vec4(1., .93, .8, pow(vUv.x, 3.) * (1. - abs(vUv.y - .5) * 2.) * show); }',
  }));
  comet.visible = false;
  scene.add(comet);

  // ---- Forest: a few big pines frame the camp, the rest fill the hills ----
  const trees: Tree[] = [
    { x: -12.4, z: -1.2, size: 7.4 }, { x: -15.6, z: 1.6, size: 8.6 }, { x: -10.4, z: -6.4, size: 6.8 }, { x: -14.6, z: -6.8, size: 8 }, { x: -7.4, z: -9.6, size: 6.2 },
    { x: 12.2, z: -3, size: 7.2 }, { x: 14.4, z: 0.6, size: 8.8 }, { x: 9.2, z: -7.2, size: 6.6 }, { x: 13.4, z: -7.6, size: 7.8 }, { x: 5.4, z: -10.6, size: 5.8 },
    { x: -3.2, z: -13.6, size: 5.4 }, { x: 1.6, z: -14.8, size: 5.8 }, { x: -18.6, z: -3, size: 9 }, { x: 18, z: -4, size: 9 },
  ];
  const closeUp = trees.length;
  const total = small ? 200 : 460;
  for (let tries = 0; trees.length < total && tries < 9000; tries++) {
    const [x, z] = [(random() - 0.5) * 170, -10 - random() * 100];
    if (z > -26 && Math.abs(x + 1) < 6) continue;
    // Clumps with open slopes between them, where the other fires are.
    if (Math.sin(x * 0.16) + Math.cos(z * 0.21 + x * 0.05) < random() * 1.5 - 0.35) continue;
    trees.push({ x, z, size: 4.6 + random() * 3.6 });
  }
  const [pine, pineFar, fireplace, bench] = await first.catch((problem) => { stage.dispose(); throw problem; });
  await sides;
  const forest = createForest(air, pine, pineFar, trees, closeUp, random);
  scene.add(forest.group);
  const shake = { tree: -1, power: 0 };
  scene.add(createGrass(air, small ? 260 : 620, (x, z) => { const away = Math.hypot((x + 1) * 0.8, z - 0.5); return away > 6.6 && (away < 15 || random() < 0.3) && !(z > 5 && Math.abs(x) < 6); }, random));

  // ---- Camp ----
  const things: Thing[] = [];
  const touch = (spot: Vector3, reach: number, tap: () => void, grows?: Object3D) => { const thing = { spot, reach, tap, grows, perk: new Spring(0, 260, 15) }; things.push(thing); return thing; };
  const stand = (object: Object3D, x: number, z: number, turn = 0, shade: [number, number] | null = [1, 1]) => {
    const group = new Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.add(object);
    if (shade) group.add(createContact(glow, ...shade));
    scene.add(group);
    return group;
  };
  const skin = (from: typeof pine, options = {}) => paint(air, { map: from.map, ...options });
  /** Gets something ready to draw before it goes into the picture, so the picture does not freeze when it does. */
  const ready = (object: Object3D) => renderer.compileAsync(object, camera, scene).catch(() => { /* It compiles while drawing instead. */ });
  /** A prop at the side of the camp. On a phone it joins the picture later. Its light and shadow are already there. */
  const waiting: Promise<void>[] = [];
  const side = (name: (typeof campSides)[number], size: number, material = paint(air)) => {
    const place = new Group();
    waiting.push((small ? settled : Promise.resolve()).then(() => model(name)).then(async (from) => {
      material.map = from.map;
      material.needsUpdate = true;
      const mesh = prop(from, material, size);
      if (small) await ready(mesh);
      if (gone) return;
      place.add(mesh);
      stage.stir();
    }).catch(() => { /* The camp still works without it. */ }));
    return place;
  };

  // The stones stand on a thin disc. It goes under the ground, or its edge shows as a broken dark line.
  stand(prop(fireplace, skin(fireplace, { rim: 0.2 }), 2.7), FIRE.x, FIRE.z, 0.4, [2, 2]).children[0].position.y = -0.12;
  const log = prop(bench, skin(bench), [3.7, 2.2, 2.3]);
  stand(log, 2.2, -0.45, -0.3, [2.4, 1.1]).updateMatrixWorld(true);
  // Sol climbs onto the log, so find the top of the wood under each foot.
  const seat = new Vector3(2.15, 1, -0.4);
  const solSize = 1.02;
  const bark = [-0.33, 0.33].flatMap((side) => [-0.08, 0.08].map((deep) => new Raycaster(new Vector3(seat.x + side, 4, seat.z + deep), new Vector3(0, -1, 0)).intersectObject(log)[0]?.point.y ?? 0.8));
  seat.y = Math.max(...bark) - SOL_FLOOR * solSize - 0.03;
  const tent = stand(side('tent', 4.5), -7.7, -2.3, 0.62, [2.6, 3]);
  const bag = { group: stand(side('backpack', 1.95), 5.95, 0.5, -0.5, [1.1, 0.9]), sway: new Spring(0, 130, 5) };
  stand(side('cooler', 1.9), 5.05, -2.1, -0.35, [1.3, 0.9]);
  stand(side('crates', 2.7), 7.5, -1.6, -0.45, [1.8, 1.4]);

  // The tent has its own light.
  const inside = new Vector3(Math.sin(0.62), 0, Math.cos(0.62));
  const tentLight = new PointLight('#ffb25e', 0, 7, 1.4);
  tentLight.position.copy(tent.position).addScaledVector(inside, 0.3).setY(1.3);
  scene.add(tentLight);
  const cosy = { on: 1, level: new Spring(0, 90, 11) };
  touch(new Vector3(-7.3, 1.6, -1.8), 1.7, () => { cosy.on = cosy.on ? 0 : 1; });

  // Lanterns: one on the ground, one on a pole by the crates.
  const lanterns = [[-9.8, 0, 0.55, 1.45], [8.75, 2.35, -0.3, 1.25]].map(([x, y, z, size], i) => {
    const material = paint(air, { glass: true });
    const mesh = side('lantern', size, material);
    const swing = new Group();
    swing.position.set(x, y + size, z);
    mesh.position.y = -size;
    swing.add(mesh);
    const halo = createGlow(glow, '#ffb84f', 3.8, false);
    halo.position.y = -size * 0.58;
    swing.add(halo);
    scene.add(swing);
    if (!i) { const shade = createContact(glow, 0.55, 0.55); shade.position.set(x, 0.04, z); scene.add(shade); }
    const lamp = { material, swing, halo, on: 1, level: new Spring(0, 160, 13), sway: new Spring(0, 40, 2.2), size };
    touch(new Vector3(x, y + size * 0.5, z), size * 0.62, () => { lamp.on = lamp.on ? 0 : 1; lamp.sway.speed += 3.4; });
    return lamp;
  });
  const lampLights = [[-9.55, 1.1, 1.5], [6.9, 2.7, 3.4]].map(([x, y, z]) => {
    const light = new PointLight('#ffb452', 0, 9, 1.3);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  });
  const wood = paint(air, { map: brush, color: '#7d4c31' });
  const pole = new Mesh(new TubeGeometry(new CatmullRomCurve3([[9.7, -0.2, -0.6], [9.6, 2, -0.5], [9.72, 3.7, -0.45], [9.45, 4.3, -0.4], [8.75, 4.2, -0.3]].map(([x, y, z]) => new Vector3(x, y, z))), 30, 0.13, 10), wood);
  pole.castShadow = true;
  const hook = new Mesh(new CylinderGeometry(0.02, 0.02, 0.7, 6).translate(8.75, 3.9, -0.3), wood);
  scene.add(pole, hook);

  // ---- Marshmallows ----
  const outline = [[0, -0.24], [0.2, -0.24], [0.265, -0.2], [0.285, -0.12], [0.28, 0.12], [0.26, 0.2], [0.2, 0.24], [0, 0.24]];
  const tones = [[0, '#fff6ea'], [0.35, '#f6d7a2'], [0.62, '#d9963f'], [0.85, '#8a4c22'], [1, '#2a1712']].map(([at, tone]) => ({ at: at as number, tone: new Color(tone as string) }));
  const twig = paint(air, { map: brush, color: '#b98555' });
  twig.emissive.set('#8a5a36');
  twig.emissiveIntensity = 0.35;
  /** One marshmallow on a stick. The stick runs up from the candy. */
  const createSweet = (long: number) => {
    const look = paint(air, { color: '#fff6ea', rim: 0 });
    look.emissiveIntensity = 0.62;
    const candy = new Mesh(new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), 28), look);
    const stick = new Mesh(new CylinderGeometry(0.045, 0.065, long, 8).translate(0, long / 2 - 0.05, 0), twig);
    candy.castShadow = stick.castShadow = true;
    const group = new Group();
    group.add(candy, stick);
    scene.add(group);
    return { group, candy, look };
  };
  /** 0 is raw, 0.6 is golden and 1 is burnt. */
  const bake = ({ candy, look }: ReturnType<typeof createSweet>, done: number, size: number) => {
    candy.scale.set(size * (1 + done * 0.12), size * (1 - done * 0.06), size * (1 + done * 0.12));
    const cooked = Math.min(1, done);
    const tone = tones.findIndex((item) => item.at >= cooked);
    if (tone > 0) look.color.lerpColors(tones[tone - 1].tone, tones[tone].tone, (cooked - tones[tone - 1].at) / (tones[tone].at - tones[tone - 1].at)); else look.color.copy(tones[0].tone);
    // Lit mostly from within, so it stays creamy in the blue night.
    look.emissive.copy(look.color);
    look.color.multiplyScalar(0.42);
  };

  // A little Sol on a stump, who toasts a marshmallow and eats it when it is golden.
  const place = new Group();
  const stumpTall = 0.56;
  const stump = new Mesh(new CylinderGeometry(0.6, 0.72, stumpTall, 14).translate(0, stumpTall / 2, 0), wood);
  const stumpTop = new Mesh(new CylinderGeometry(0.56, 0.6, 0.05, 14).translate(0, stumpTall + 0.01, 0), paint(air, { map: brush, color: '#d9a56c' }));
  stump.castShadow = stump.receiveShadow = stumpTop.receiveShadow = true;
  place.add(stump, stumpTop, createContact(glow, 1, 0.9));
  scene.add(place);
  const mateSize = 0.7;
  const mate = {
    model: null as SolModel | null, sweet: createSweet(2.7), size: new Spring(1, 200, 13), done: 0, eatAt: -1, eaten: false, mood: 'normal' as Mood,
    spot: new Vector3(), over: new Vector3(), face: new Vector3(),
  };
  mate.sweet.group.scale.setScalar(0.68);
  mate.sweet.group.visible = false;

  // Fire
  const flame = createFlame(air, 2.25);
  flame.group.position.set(FIRE.x, 0.42, FIRE.z + 0.05);
  const halo = createGlow(glow, '#f07b2a', 11);
  halo.position.set(FIRE.x, 1.5, 0);
  const sparks = createSparks(air, small ? 34 : 70, 6);
  sparks.points.position.copy(FIRE);
  const puffs = createPuffs(scene);
  const fire = new PointLight('#ffab5c', 0, 60, 1.25);
  fire.position.set(FIRE.x, 2.1, 0.45);
  fire.castShadow = true;
  fire.shadow.mapSize.setScalar(small ? 512 : 1024);
  fire.shadow.camera.near = 0.3;
  fire.shadow.camera.far = 24;
  fire.shadow.bias = -0.004;
  fire.shadow.normalBias = 0.05;
  fire.shadow.radius = 5;
  fire.shadow.autoUpdate = false;
  scene.add(flame.group, halo, sparks.points, fire, new AmbientLight('#7f74c9', 1.15));
  const moon = new DirectionalLight('#a7a4ff', 1.05);
  moon.position.set(16, 22, 12);
  scene.add(moon);
  const flare = { value: 0 };
  const feed = (power: number) => { flare.value = Math.min(1.6, flare.value + power); puffs.puff(new Vector3(FIRE.x, 1.5, 0.3), '#ffb04a', { wide: 1.7, lift: 4.2, fall: 1.6, grain: 0.75 }); };
  touch(new Vector3(FIRE.x, 1.3, 0), 1.35, () => { feed(1); wander?.react('awe', 1.8); });

  // Every other fire in the hills. They catch from the nearest to the farthest.
  const spots: number[] = [];
  const delays: number[] = [];
  const sizes: number[] = [];
  while (spots.length < (small ? 80 : 190) * 3) {
    const [x, z] = [(random() - 0.5) * 150, -16 - random() * 92];
    spots.push(x, ground(x, z) + 0.6, z);
    delays.push(Math.hypot(x, z) / 110);
    sizes.push(0.6 + random() * 0.8);
  }
  const othersLook = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: air.time, spread: { value: 0 }, scale: { value: 600 }, map: { value: glow } },
    vertexShader: 'attribute float wait; attribute float size; uniform float time; uniform float spread; uniform float scale; varying float vShow; void main(){ float on = smoothstep(wait, wait + .06, spread); vShow = on * (.82 + .18 * sin(time * 5. + wait * 90.)); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * vec4(p.xyz * (1. - 3.5 / length(p.xyz)), 1.); gl_PointSize = scale * size * (1. + (1. - smoothstep(wait + .06, wait + .2, spread)) * .9) * 3.6 / -p.z; }',
    fragmentShader: 'uniform sampler2D map; varying float vShow; void main(){ float a = texture2D(map, gl_PointCoord).a; vec3 c = mix(vec3(.95,.38,.1), vec3(1.,.88,.58), smoothstep(.45, .95, a)); gl_FragColor = vec4(c, a * vShow); }',
  });
  const otherFires = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(spots), 3)).setAttribute('wait', new BufferAttribute(new Float32Array(delays), 1)).setAttribute('size', new BufferAttribute(new Float32Array(sizes), 1)), othersLook);
  otherFires.frustumCulled = false;
  scene.add(otherFires);

  // Fireflies. They drift over to a mouse that stays near them.
  const flies = Array.from({ length: small ? 12 : 26 }, () => ({ home: new Vector3((random() - 0.5) * 24, 0.8 + random() * 3, 5 - random() * 11), at: new Vector3(), seed: random() * 40 }));
  flies.forEach((fly) => fly.at.copy(fly.home));
  const flyPlace = new BufferAttribute(new Float32Array(flies.length * 3), 3);
  const flyLook = new PointsMaterial({ map: glow, color: '#ffe08a', size: 0.36, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 });
  const flyPoints = new Points(new BufferGeometry().setAttribute('position', flyPlace), flyLook);
  flyPoints.frustumCulled = false;
  scene.add(flyPoints);

  // ---- Who lives here ----
  let sol: SolModel | null = null;
  let mood = 0;
  /** What Sol gets up to on their own. */
  let wander: ReturnType<typeof createWander> | null = null;
  /** How far right Sol can walk and still be in the picture. */
  let edge = 4.2;
  /** How big the fire is next to its normal size. */
  let fit = 1;
  const catchMe = createGlow(glow, '#ffe08a', 0.85, false);
  scene.add(catchMe);
  const shades = (one: SolModel) => one.root.traverse((item) => { if (item instanceof Mesh && !(item.material instanceof MeshBasicMaterial)) item.castShadow = true; });
  void opened.then(() => loadSol()).then(async (one) => {
    shades(one);
    await ready(one.root);
    if (gone) { one.dispose(); return; }
    sol = one;
    one.root.scale.setScalar(solSize);
    wander = createWander(one, {
      size: solSize, log: seat, fly: catchMe, random: Math.random,
      poke: () => { bag.sway.speed += 2.6; },
      star: () => { cometAt = stage.clock(); return (cometSide = -cometSide); },
    });
    scene.add(one.root);
    stage.stir();
  }).catch(() => { /* The camp still works without Sol. */ }).finally(settle);
  void opened.then(() => loadSol()).then(async (one) => {
    shades(one);
    await ready(one.root);
    if (gone) { one.dispose(); return; }
    mate.model = one;
    one.root.scale.setScalar(mateSize);
    one.root.position.set(0, stumpTall + 0.02 - SOL_FLOOR * mateSize, 0);
    one.root.rotation.y = 0.6;
    place.add(one.root);
    mate.sweet.group.visible = true;
    stage.stir();
  }).catch(() => { /* An empty stump is fine too. */ });
  const solSpot = new Vector3();
  touch(solSpot, 1.1, () => wander?.react(moods[mood++ % moods.length], 3));
  // No waiting: little Sol eats it right away.
  touch(mate.spot, 0.95, () => { if (mate.eatAt < 0) mate.eatAt = stage.clock(); else mate.model?.hop(); });

  trees.slice(0, 10).forEach((tree, i) => touch(new Vector3(tree.x, tree.size * 0.5, tree.z), tree.size * 0.36, () => {
    shake.tree = i;
    shake.power = 0.09;
    puffs.puff(new Vector3(tree.x, tree.size * 0.75, tree.z + 1), '#6f9a72', { wide: 2.2, lift: 0.5, fall: 2.4, grain: 1.1 });
  }));

  // ---- Camera ----
  const target = new Vector3();
  const from = new Vector3(FIRE.x + 0.5, 1.9, 10.5);
  const fromLook = new Vector3(FIRE.x + 0.5, 2.3, 0);
  const to = new Vector3();
  const toLook = new Vector3();
  const pointer = new Vector2();
  const lean = new Vector2();
  const look = { held: null as { id: number; x: number; from: number; moved: number } | null, yaw: new Spring(0, 26, 9), to: 0 };
  const mouse = { ray: null as ReturnType<typeof stage.aim> | null, over: null as Thing | null, x: 0, y: 0 };
  let started: number | null = null;
  let scrolled = 0;
  let cometAt = -10;
  let cometSide = 1;
  const spare = new Vector3();

  const draw = (clock: number, step: number) => {
    air.time.value = clock;
    const since = started === null ? 0 : clock - started;
    const catching = started === null ? 0 : ease(since / 0.9);
    const lit = started !== null;
    flare.value *= Math.exp(-step * 1.7);
    const flicker = 0.92 + 0.05 * Math.sin(clock * 9.1) + 0.05 * Math.sin(clock * 14.7 + 1) + 0.03 * Math.sin(clock * 23.3);
    // A bright burst as the fire catches, then a steady glow.
    const burst = lit ? Math.exp(-((since - 0.65) ** 2) / 0.09) * 0.9 : 0;
    fire.intensity = catching * (62 * flicker + burst * 60 + flare.value * 60);
    fire.position.x = FIRE.x + Math.sin(clock * 7.3) * 0.05;
    fire.position.y = 2.1 + Math.sin(clock * 11.9) * 0.05 + flare.value * 0.4;
    halo.material.opacity = catching * (0.3 * flicker + burst * 0.4 + flare.value * 0.25);
    halo.scale.setScalar(10 * (0.4 + 0.6 * catching) + burst * 6 + flare.value * 4);
    flame.lit.value = lit ? MathUtils.clamp(ease(since / 0.8) + burst * 0.15, 0, 1.15) : 0;
    flame.group.scale.setScalar(fit * (1 + flare.value * 0.42));
    sparks.look.uniforms.lit.value = catching;
    othersLook.uniforms.spread.value = lit ? Math.max(0, (since - 1.3) / 2.1) : 0;
    flyLook.opacity = MathUtils.clamp(since - 2.4, 0, 1) * 0.9;
    puffs.update(step);
    if (shake.power > 0.001) { shake.power *= Math.exp(-step * 3.2); forest.front.material.knobs.shaken.value.set(shake.tree, shake.power); }

    // Lanterns come on after the fire, one by one.
    lanterns.forEach((lamp, i) => {
      const level = lamp.level.to(lamp.on && since > 1.2 + i * 0.5 ? 1 : 0, step);
      lamp.material.knobs.glow.value = Math.max(0, level);
      lamp.halo.material.opacity = Math.max(0, level) * 0.42;
      lamp.swing.rotation.z = lamp.sway.to(0, step) * 0.16 + (i ? Math.sin(clock * 1.1) * 0.035 : 0);
    });
    lampLights.forEach((light, i) => { light.intensity = Math.max(0, lanterns[i].level.value) * (i ? 22 : 10); });

    // Tent
    tentLight.intensity = Math.max(0, cosy.level.to(cosy.on && since > 2 ? 1 : 0, step)) * 16;

    // Little Sol toasts, eats, and starts again.
    if (mate.model) {
      const one = mate.model;
      if (mate.eatAt < 0) {
        mate.done += catching * step * 0.085;
        if (mate.done > 0.64) mate.eatAt = clock;
      }
      const eating = mate.eatAt < 0 ? -1 : clock - mate.eatAt;
      if (eating > 0.95 && !mate.eaten) {
        mate.eaten = true;
        one.hop();
        puffs.puff(mate.sweet.group.position, '#ffe3ab', { wide: 0.5, lift: 1.1, fall: 1.8, grain: 0.5 });
      }
      if (eating > 3) { mate.eatAt = -1; mate.eaten = false; mate.done = 0; }
      const near = MathUtils.smoothstep(eating, 0, 0.8) * (1 - MathUtils.smoothstep(eating, 1.1, 1.8));
      const feeling: Mood = eating < 0 ? 'normal' : !mate.eaten ? 'happy' : mate.done > 0.3 ? 'love' : 'laughing';
      if (feeling !== mate.mood) { mate.mood = feeling; one.feel(feeling); }
      one.arm(1, 0.55 + near * 0.55, 0.95 + near * 0.15);
      one.arm(0, 0.3 + near * 0.5, 0.7);
      one.tilt(0, 0.08 - near * 0.12);
      one.look(near > 0.2 ? 0.1 : 0.55, near > 0.2 ? 0.2 : 0.15);
      one.glow(0.16 + 0.36 * catching, 0.4);
      one.update(clock + 3, step);
      one.root.updateWorldMatrix(true, true);
      // Over the fire, or up at the face. The stick always runs through the hand.
      const stick = mate.sweet.group;
      stick.position.copy(mate.over);
      stick.position.y += Math.sin(clock * 1.5) * 0.04;
      stick.position.lerp(mate.face, near);
      one.hands[1].getWorldPosition(spare).sub(stick.position).normalize();
      stick.quaternion.setFromUnitVectors(UP, spare);
      stick.rotateY(clock * 0.9);
      bake(mate.sweet, mate.done, Math.max(0.001, mate.size.to(mate.eaten ? 0 : 1, step)));
    }

    // Camera: it swings around a little as it pulls away from the fire.
    const pull = lit ? ease((since - 0.5) / 2.5) : 0;
    lean.lerp(pointer, 1 - Math.exp(-step * 3));
    camera.position.lerpVectors(from, to, pull);
    target.lerpVectors(fromLook, toLook, pull);
    const yaw = look.yaw.to(look.held ? look.to : 0, step) + lean.x * 0.055 * pull + Math.sin(clock * 0.16) * 0.012 * pull + Math.sin(pull * Math.PI) * 0.07;
    spare.copy(camera.position).sub(target);
    camera.position.x = target.x + spare.x * Math.cos(yaw) + spare.z * Math.sin(yaw);
    camera.position.z = target.z + spare.z * Math.cos(yaw) - spare.x * Math.sin(yaw);
    camera.position.y += Math.sin(pull * Math.PI) * 0.5 - lean.y * 0.4 * pull + scrolled * 7;
    camera.position.z += scrolled * 5;
    target.y += scrolled * 13;
    camera.lookAt(target);

    if (sol && wander) {
      sol.glow(0.16 + 0.42 * catching + flare.value * 0.12, 0.34);
      catchMe.material.opacity = wander.update(clock, step, since > 3, camera.position, edge);
      solSpot.copy(wander.at).setY(wander.at.y + 1.15);
    }
    bag.group.rotation.z = -bag.sway.to(0, step) * 0.5;

    for (const thing of things) {
      const perk = thing.perk.to(mouse.over === thing ? 1 : 0, step);
      if (thing.grows) thing.grows.scale.setScalar(1 + perk * 0.05);
    }

    flies.forEach((fly, i) => {
      spare.copy(fly.home);
      spare.x += Math.sin(clock * 0.31 + fly.seed) * 1.6;
      spare.y += Math.sin(clock * 0.53 + fly.seed * 2) * 0.5;
      spare.z += Math.cos(clock * 0.27 + fly.seed) * 1.2;
      if (mouse.ray) {
        const close = mouse.ray.closestPointToPoint(fly.at, target);
        const far = close.distanceTo(fly.at);
        if (far < 2.4) spare.lerp(close, 0.65);
      }
      fly.at.lerp(spare, 1 - Math.exp(-step * 1.4));
      flyPlace.setXYZ(i, fly.at.x, fly.at.y, fly.at.z);
    });
    flyPlace.needsUpdate = true;

    if (since > 5 && clock - cometAt > 11) { cometAt = clock; cometSide = -cometSide; }
    const round = (clock - cometAt) / 1.1;
    comet.visible = round < 1;
    if (comet.visible) {
      comet.position.set(cometSide * (75 - round * 60), 66 - round * 17, -120);
      comet.quaternion.copy(camera.quaternion);
      comet.rotateZ(cometSide > 0 ? Math.PI + 0.28 : -0.28);
      comet.material.uniforms.show.value = Math.sin(round * Math.PI);
    }
    // The shadows move with the flames.
    fire.shadow.needsUpdate = true;
    // Nothing moves before the fire is lit, so one picture is enough until then.
    if (!lit) stage.rest();
  };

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
      look.to = MathUtils.clamp(look.held.from - ((event.clientX - look.held.x) / canvas.clientWidth) * 1.5, -0.5, 0.5);
      return;
    }
    if (event.pointerType !== 'mouse') return;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    const here = event.target === canvas;
    const found = here ? pick(event) : null;
    mouse.over = found;
    mouse.ray = here ? stage.aim(event).clone() : null;
    canvas.style.cursor = found ? 'pointer' : '';
  };
  const down = (event: PointerEvent) => {
    if (event.button) return;
    look.held = { id: event.pointerId, x: event.clientX, from: look.yaw.value, moved: 0 };
    look.to = look.yaw.value;
  };
  const up = (event: PointerEvent) => {
    if (look.held?.id !== event.pointerId) return;
    const tapped = look.held.moved < 8 && event.type === 'pointerup';
    look.held = null;
    if (!tapped || event.target !== canvas) return;
    const found = pick(event);
    if (found) { found.perk.speed += 7; found.tap(); } else if (stage.aim(event).direction.y > 0.05) cometAt = -99;
  };
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  camera.position.copy(from);
  camera.lookAt(fromLook);
  if (!small) await Promise.all(waiting);
  await renderer.compileAsync(scene, camera).catch(() => { /* It compiles while drawing instead. */ });
  stage.start({
    draw,
    resize: (width, height, ratio) => {
      const tall = camera.aspect < 0.95;
      camera.fov = tall ? 50 : 40;
      to.set(tall ? -0.5 : -0.9, 2.9, tall ? 18.5 : 15.4);
      toLook.set(tall ? -0.5 : -0.9, tall ? 3.5 : 3.35, 0);
      // Slides the whole picture down, which leaves the sky free for the title and the buttons under it. On a wide window the
      // words shrink with the height, so the camp can stay in the same place. On a phone a tall window has more room, so there the
      // camp sits higher. In a short window the fire is also smaller, so its tip stays under the buttons.
      const down = tall ? MathUtils.clamp(0.075 + (700 - height) * 0.0003, -0.02, 0.11) : MathUtils.clamp((640 - height) * 0.0003 - 0.005, -0.005, 0.03);
      camera.setViewOffset(width, height, 0, -height * down, width, height);
      fit = tall ? MathUtils.clamp(0.87 + (height - 700) * 0.0006, 0.86, 1) : MathUtils.clamp(0.95 + (height - 640) * 0.0005, 0.86, 1);
      edge = MathUtils.clamp(to.x + Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect * (to.z - 1.7) - 1.15, 1.6, 4.2);
      stars.look.uniforms.ratio.value = sparks.look.uniforms.ratio.value = puffs.ratio.value = ratio;
      othersLook.uniforms.scale.value = height * ratio * 0.62;
      place.position.set(tall ? -3.05 : -4.75, 0, tall ? 2.6 : 1.5);
      mate.spot.copy(place.position).setY(1.45);
      mate.over.set(tall ? -1.95 : -3.05, tall ? 1.5 : 1.55, tall ? 1.75 : 1.1);
      mate.face.copy(place.position).add(new Vector3(0.5, 1.28, 0.68));
    },
  });
  requestAnimationFrame(() => setTimeout(open));

  return {
    scroll: (amount) => { scrolled = amount; },
    light: (burning) => { if (started === null) { started = stage.clock() - (burning ? 5 : 0); stage.stir(); } },
    dispose: () => {
      gone = true;
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      sol?.dispose();
      mate.model?.dispose();
      glow.dispose();
      brush.dispose();
      stage.dispose();
    },
  };
}