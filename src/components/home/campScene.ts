import {
  AdditiveBlending, AmbientLight, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, ExtrudeGeometry, FogExp2, Group, InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, NormalBlending, Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Points, Quaternion, Raycaster, Scene, ShaderMaterial, Shape, ShapeGeometry,
  Sphere, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { Mood } from '../../data/samples';
import { loadSol, type SolModel } from '../sol/solModel';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// A camp drawn in 3D, so it stays sharp on every screen. The colors come from the painted camp and the brand kit.
const color = { skyTop: '#140f38', skyMid: '#33205f', skyLow: '#7d416f', pine: '#24454a', pineTip: '#5a8a6c', earth: '#b98358', fog: '#3a2354', tent: '#e0662d' };
const FIRE = new Vector3(-2.1, 0, 0);
const moods: Mood[] = ['normal', 'excited', 'laughing', 'love', 'wink', 'surprised'];

/** The same shape every visit: a small seeded random number. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const ground = (x: number, z: number) => {
  const away = Math.hypot(x + 1, z - 1);
  const rise = MathUtils.smoothstep(away, 9, 46);
  return rise * (4.2 + 2.6 * Math.sin(x * 0.07 + 1.2) + 2.2 * Math.cos(z * 0.085 + x * 0.03)) + (z < -16 ? (-z - 16) * 0.2 : 0) + 0.05 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
};

function paint(geometry: BufferGeometry, pick: (x: number, y: number, z: number) => Color) {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) pick(position.getX(i), position.getY(i), position.getZ(i)).toArray(colors, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** One pine: five soft skirts of branches, light at the edges and dark underneath. */
function pine(sides: number) {
  const dark = new Color(color.pine);
  const light = new Color(color.pineTip);
  const parts: BufferGeometry[] = [paint(new CylinderGeometry(0.13, 0.2, 1, sides).translate(0, 0.4, 0), () => new Color('#4a2f28'))];
  for (let i = 0; i < 5; i++) {
    const radius = 1.45 - i * 0.25;
    // From under the branches, around a rounded lip, up to a soft tip.
    const outline = [[0.02, 0.2], [0.7, 0.05], [0.93, 0], [1, 0.05], [0.97, 0.14], [0.78, 0.4], [0.5, 0.8], [0.24, 1.24], [0.1, 1.5], [0.04, 1.57], [0, 1.58]];
    const skirt = new LatheGeometry(outline.map(([x, y]) => new Vector2(x * radius, y)), sides).translate(0, 0.6 + i * 0.78, 0);
    parts.push(paint(skirt, (x, _y, z) => dark.clone().lerp(light, Math.min(1, Math.hypot(x, z) / radius) * 0.75)));
  }
  return mergeGeometries(parts)!;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,.62)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,.17)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

const flameShader = `
  varying vec2 vUv; uniform float time; uniform float lit; uniform float seed;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float shape(vec2 p, float size){
    float sway = (noise(vec2(p.y*2.2 - time*1.7, seed)) - .5) * .5 * p.y;
    float lick = (noise(vec2(p.x*5. + seed, p.y*3. - time*2.6)) - .5) * .34 * smoothstep(.1, .9, p.y);
    float width = size * (sin(pow(clamp(p.y / size, 0., 1.), .62) * 3.1416)) * .4;
    return width - abs(p.x + sway + lick * .5);
  }
  void main(){
    vec2 p = vec2(vUv.x - .5, vUv.y - .04);
    float grow = mix(.05, 1., lit);
    float a = shape(p, .94*grow), b = shape(p*vec2(1.12,1.), .72*grow), c = shape(p*vec2(1.25,1.), .46*grow);
    vec3 tint = vec3(.86,.29,.09);
    tint = mix(tint, vec3(.97,.52,.14), smoothstep(0.,.018,b));
    tint = mix(tint, vec3(1.,.9,.58), smoothstep(0.,.018,c));
    float alpha = smoothstep(0.,.014,a) * step(0., p.y) * smoothstep(0., .08, lit);
    if (alpha < .02) discard;
    gl_FragColor = vec4(tint, alpha);
    #include <colorspace_fragment>
  }`;
const plainVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

export interface Camp {
  /** Resolves when the first picture is drawn. */
  ready: Promise<void>;
  /** 0 to 1: how far the page has scrolled past the opening. */
  scroll: (amount: number) => void;
  light: () => void;
  dispose: () => void;
}

/** Builds the camp inside `canvas`. The fire stays unlit until `light` is called. Throws when the browser has no WebGL. */
export function createCamp(canvas: HTMLCanvasElement): Camp {
  const small = window.innerWidth < 768;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  scene.fog = new FogExp2(color.fog, 0.0105);
  const camera = new PerspectiveCamera(42, 1, 0.1, 400);
  const random = seeded(58);
  const glow = glowTexture();

  // Sky
  scene.add(new Mesh(new SphereGeometry(200, 32, 24), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new Color(color.skyTop) }, mid: { value: new Color(color.skyMid) }, low: { value: new Color(color.skyLow) } },
    vertexShader: 'varying vec3 vPlace; void main(){ vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vPlace; uniform vec3 top; uniform vec3 mid; uniform vec3 low;
      void main(){ float h = normalize(vPlace).y; vec3 c = mix(low, mid, smoothstep(-.02, .17, h)); c = mix(c, top, smoothstep(.13, .5, h)); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      }`,
  })));
  const starCount = small ? 500 : 1100;
  const starPlace = new Float32Array(starCount * 3);
  const starSeed = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const angle = random() * Math.PI * 2;
    const height = 0.06 + random() * 0.9;
    new Vector3(Math.cos(angle), height * 1.4, Math.sin(angle)).normalize().multiplyScalar(180).toArray(starPlace, i * 3);
    starSeed[i] = random();
  }
  const starShape = new BufferGeometry().setAttribute('position', new BufferAttribute(starPlace, 3)).setAttribute('seed', new BufferAttribute(starSeed, 1));
  const starLook = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { time: { value: 0 }, ratio: { value: 1 } },
    vertexShader: 'attribute float seed; uniform float time; uniform float ratio; varying float vGlow; void main(){ vGlow = .45 + .55 * sin(time * (.6 + seed * 2.) + seed * 40.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = ratio * (1.6 + pow(seed, 6.) * 5.5); }',
    fragmentShader: 'varying float vGlow; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .95, .84, smoothstep(.5, .12, d) * vGlow); }',
  });
  scene.add(new Points(starShape, starLook));
  const comet = new Mesh(new PlaneGeometry(16, 0.18), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { show: { value: 0 } }, vertexShader: plainVertex,
    fragmentShader: 'varying vec2 vUv; uniform float show; void main(){ gl_FragColor = vec4(1., .93, .8, pow(vUv.x, 3.) * (1. - abs(vUv.y - .5) * 2.) * show); }',
  }));
  scene.add(comet);

  // Hills
  const land = new PlaneGeometry(220, 170, small ? 90 : 160, small ? 70 : 130).rotateX(-Math.PI / 2).translate(0, 0, -45);
  const place = land.getAttribute('position');
  for (let i = 0; i < place.count; i++) place.setY(i, ground(place.getX(i), place.getZ(i)));
  land.computeVertexNormals();
  const earth = new Color(color.earth);
  const grass = new Color('#4c5f52');
  paint(land, (x, y, z) => earth.clone().lerp(grass, MathUtils.smoothstep(Math.hypot(x + 1, z - 1), 8, 24) * 0.85).offsetHSL(0, 0, 0.012 * Math.sin(x * 2.1 + z) + y * 0.002));
  scene.add(new Mesh(land, new MeshLambertMaterial({ vertexColors: true })));

  // Forest
  const treeCount = small ? 220 : 470;
  const nearCount = 34;
  const leaves = new MeshLambertMaterial({ vertexColors: true });
  // Round trees up front. The ones far away can be simpler.
  const front = new InstancedMesh(pine(small ? 24 : 36), leaves, nearCount);
  const back = new InstancedMesh(pine(small ? 10 : 14), leaves, treeCount - nearCount);
  const helper = new Object3D();
  let planted = 0;
  for (let tries = 0; planted < treeCount && tries < 9000; tries++) {
    // The first few frame the clearing. The rest fill the hills behind it.
    const near = planted < nearCount;
    const x = near ? (random() - 0.5) * 46 : (random() - 0.5) * 170;
    const z = near ? 6 - random() * 24 : -8 - random() * 100;
    const away = Math.hypot(x + 1, z - 1);
    if (away < 9.5 || (z > -9 && Math.abs(x) < 11) || (z > -24 && Math.abs(x) < 7)) continue;
    // Clumps with open slopes between them, where the other fires are.
    if (!near && Math.sin(x * 0.16) + Math.cos(z * 0.21 + x * 0.05) < random() * 1.5 - 0.35) continue;
    const size = 0.8 + random() * 0.85;
    helper.position.set(x, ground(x, z) - 0.1, z);
    helper.rotation.set((random() - 0.5) * 0.07, random() * Math.PI * 2, (random() - 0.5) * 0.07);
    helper.scale.set(size * 0.95, size * (1 + random() * 0.35), size * 0.95);
    helper.updateMatrix();
    const trees = near ? front : back;
    const index = near ? planted : planted - nearCount;
    trees.setMatrixAt(index, helper.matrix);
    trees.setColorAt(index, new Color().setHSL(0.45 + random() * 0.1, 0.1 + random() * 0.18, 0.72 + random() * 0.25));
    planted++;
  }
  back.count = Math.max(0, planted - nearCount);
  front.frustumCulled = back.frustumCulled = false;
  scene.add(front, back);

  // Camp
  const camp = new Group();
  const bark = new MeshLambertMaterial({ color: '#8a5334' });
  const cut = new MeshLambertMaterial({ color: '#d79a63' });
  const log = (from: Vector3, to: Vector3, radius: number) => {
    const length = from.distanceTo(to);
    const lip = radius * 0.16;
    const outline = [[radius - lip, -length / 2], [radius - lip * 0.3, -length / 2 + lip * 0.3], [radius, -length / 2 + lip], [radius, length / 2 - lip], [radius - lip * 0.3, length / 2 - lip * 0.3], [radius - lip, length / 2]];
    const mesh = new Mesh(new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), 40), bark);
    for (const end of [1, -1]) {
      const cap = new Mesh(new CircleGeometry(radius - lip, 40).rotateX(-end * Math.PI / 2).translate(0, (end * length) / 2, 0), cut);
      mesh.add(cap);
    }
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    camp.add(mesh);
  };
  log(new Vector3(-0.35, 0.36, -1.15), new Vector3(2.75, 0.36, 0.35), 0.37);
  log(new Vector3(-6.1, 0.34, 0.15), new Vector3(-4.0, 0.34, 1.9), 0.35);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    log(new Vector3(FIRE.x + Math.cos(angle) * 0.78, 0.1, Math.sin(angle) * 0.78), new Vector3(FIRE.x - Math.cos(angle) * 0.12, 0.5, -Math.sin(angle) * 0.12), 0.115);
  }
  const stone = new MeshLambertMaterial({ color: '#b59a8c' });
  for (let i = 0; i < 13; i++) {
    const angle = (i / 13) * Math.PI * 2;
    const mesh = new Mesh(new SphereGeometry(0.22 + random() * 0.07, 28, 20), stone);
    mesh.position.set(FIRE.x + Math.cos(angle) * 1.12, 0.13, Math.sin(angle) * 1.12);
    mesh.rotation.set(0, random() * 3, (random() - 0.5) * 0.3);
    mesh.scale.set(1 + random() * 0.25, 0.78, 0.9 + random() * 0.15);
    camp.add(mesh);
  }
  // The tent: one thick, rounded piece of cloth with a dark doorway that curves open.
  const tent = new Group();
  const cloth = (points: [number, number][], round: number) => {
    // A shape with its corners rounded off.
    const shape = new Shape();
    points.forEach((point, i) => {
      const corner = new Vector2(...point);
      const before = new Vector2(...points[(i + points.length - 1) % points.length]).sub(corner).setLength(round).add(corner);
      const after = new Vector2(...points[(i + 1) % points.length]).sub(corner).setLength(round).add(corner);
      if (i) shape.lineTo(before.x, before.y); else shape.moveTo(before.x, before.y);
      shape.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
    });
    return shape.closePath();
  };
  const body = new ExtrudeGeometry(cloth([[-1.75, 0], [1.75, 0], [0, 2.75]], 0.24), { depth: 3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 6, curveSegments: 14 }).translate(0, 0.06, -1.6);
  tent.add(new Mesh(body, [new MeshLambertMaterial({ color: '#f28b45' }), new MeshLambertMaterial({ color: color.tent })]));
  const door = new Shape().moveTo(-0.72, 0);
  door.quadraticCurveTo(-0.22, 0.9, 0, 2.15).quadraticCurveTo(0.22, 0.9, 0.72, 0).closePath();
  tent.add(new Mesh(new ShapeGeometry(door, 24).translate(0, 0.02, 1.515), new MeshBasicMaterial({ color: '#3a1a22' })));
  tent.position.set(-6.9, 0, -2.6);
  tent.rotation.y = 0.55;
  tent.scale.setScalar(1.12);
  camp.add(tent);
  scene.add(camp);

  // Fire
  const flame = new Mesh(new PlaneGeometry(2.5, 3), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending, vertexShader: plainVertex, fragmentShader: flameShader,
    uniforms: { time: { value: 0 }, lit: { value: 0 }, seed: { value: 3.7 } },
  }));
  flame.position.set(FIRE.x, 1.62, 0.1);
  flame.renderOrder = 3;
  scene.add(flame);
  const halo = new Sprite(new SpriteMaterial({ map: glow, color: '#f07b2a', transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, opacity: 0 }));
  halo.position.set(FIRE.x, 1.3, 0);
  halo.renderOrder = 2;
  scene.add(halo);
  const fire = new PointLight('#ffb368', 0, 60, 1.3);
  fire.position.set(FIRE.x, 1.9, 0.7);
  scene.add(fire);
  scene.add(new AmbientLight('#8e7ccb', 0.8));
  const moon = new DirectionalLight('#b3a8ff', 0.95);
  moon.position.set(20, 30, 14);
  scene.add(moon);

  // Every other fire in the hills. They catch from the nearest to the farthest.
  const spots: number[] = [];
  const delays: number[] = [];
  const sizes: number[] = [];
  for (let tries = 0; spots.length < (small ? 90 : 210) * 3 && tries < 5000; tries++) {
    const x = (random() - 0.5) * 150;
    const z = -14 - random() * 92;
    const y = ground(x, z);
    spots.push(x, y + 0.6, z);
    delays.push(Math.hypot(x, z) / 110);
    sizes.push(0.6 + random() * 0.8);
  }
  const others = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(spots), 3)).setAttribute('wait', new BufferAttribute(new Float32Array(delays), 1)).setAttribute('size', new BufferAttribute(new Float32Array(sizes), 1));
  const othersLook = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: { value: 0 }, spread: { value: 0 }, scale: { value: 600 }, map: { value: glow } },
    vertexShader: 'attribute float wait; attribute float size; uniform float time; uniform float spread; uniform float scale; varying float vShow; void main(){ float on = smoothstep(wait, wait + .06, spread); vShow = on * (.82 + .18 * sin(time * 5. + wait * 90.)); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * vec4(p.xyz * (1. - 3.5 / length(p.xyz)), 1.); gl_PointSize = scale * size * (1. + (1. - smoothstep(wait + .06, wait + .2, spread)) * .9) * 3.6 / -p.z; }',
    fragmentShader: 'uniform sampler2D map; varying float vShow; void main(){ float a = texture2D(map, gl_PointCoord).a; vec3 c = mix(vec3(.95,.38,.1), vec3(1.,.88,.58), smoothstep(.45, .95, a)); gl_FragColor = vec4(c, a * vShow); }',
  });
  const otherFires = new Points(others, othersLook);
  otherFires.frustumCulled = false;
  scene.add(otherFires);

  // Sol, next to the fire. Tap to say hi.
  const seat = new Vector3(1.15, 0.86, -0.25);
  const reach = new Sphere(seat.clone().setY(seat.y + 0.95), 0.95);
  let sol: SolModel | null = null;
  let mood = 0;
  loadSol().then(async (model) => {
    model.root.position.copy(seat);
    model.root.scale.setScalar(0.9);
    if (!gone) await renderer.compileAsync(model.root, camera, scene);
    if (gone) { model.dispose(); return; }
    sol = model;
    scene.add(sol.root);
    // Before the fire is lit nothing else draws, so draw Sol once now.
    if (drawn && started === null) renderer.render(scene, camera);
  }).catch(() => { /* The camp still works without Sol. */ });

  // Camera
  const target = new Vector3();
  const from = new Vector3(FIRE.x + 0.5, 1.9, 11.5);
  const fromLook = new Vector3(FIRE.x + 0.5, 2.2, 0);
  const to = new Vector3();
  const toLook = new Vector3();
  const pointer = new Vector2();
  const lean = new Vector2();
  let sharpest = 2;
  let slow = 0;
  let width = 0;
  let height = 0;
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpest));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const tall = camera.aspect < 0.95;
    camera.fov = tall ? 50 : 40;
    to.set(tall ? -0.6 : -1.5, 2.7, tall ? 18.5 : 16.2);
    toLook.set(tall ? -0.6 : -1.5, tall ? 3.3 : 3.0, 0);
    camera.updateProjectionMatrix();
    starLook.uniforms.ratio.value = renderer.getPixelRatio();
    othersLook.uniforms.scale.value = height * renderer.getPixelRatio() * 0.62;
  };

  let started: number | null = null;
  let scrolled = 0;
  let last = 0;
  let clock = 0;
  let frame = 0;
  let onScreen = true;
  let gone = false;
  let drawn = false;
  const ease = (x: number) => { const t = MathUtils.clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
  const draw = (now: number) => {
    frame = 0;
    if (gone) return;
    // The browser's frame time can be a moment before the time we last noted, so never step backward.
    const step = MathUtils.clamp((now - last) / 1000, 0, 0.3);
    last = now;
    // On a slow computer or phone, draw fewer pixels so it stays smooth.
    slow = step > 0.032 ? slow + 1 : Math.max(0, slow - 1);
    // Never so few that the edges look rough.
    if (slow > 40 && Math.min(sharpest, window.devicePixelRatio) > 1.5) { sharpest = 1.5; slow = 0; resize(); }
    clock += step;
    const since = started === null ? 0 : clock - started;
    const catching = started === null ? 0 : ease(since / 0.9);
    const flicker = 0.9 + 0.07 * Math.sin(clock * 9.1) + 0.06 * Math.sin(clock * 14.7 + 1) + 0.04 * Math.sin(clock * 23.3);
    // A bright burst as the fire catches, then a steady glow.
    const burst = started === null ? 0 : Math.exp(-((since - 0.65) ** 2) / 0.09) * 0.9;
    fire.intensity = catching * (40 * flicker + burst * 55);
    halo.material.opacity = catching * (0.42 * flicker + burst * 0.4);
    halo.scale.setScalar(11 * (0.4 + 0.6 * catching) + burst * 6);
    flame.material.uniforms.time.value = clock;
    flame.material.uniforms.lit.value = started === null ? 0 : MathUtils.clamp(ease(since / 0.8) + burst * 0.12, 0, 1.12);
    starLook.uniforms.time.value = clock;
    othersLook.uniforms.time.value = clock;
    othersLook.uniforms.spread.value = started === null ? 0 : Math.max(0, (since - 1.3) / 2.1);

    const pull = started === null ? 0 : ease((since - 0.5) / 2.5);
    lean.lerp(pointer, 1 - Math.exp(-step * 3));
    camera.position.lerpVectors(from, to, pull);
    target.lerpVectors(fromLook, toLook, pull);
    // The camera swings around a little as it pulls away from the fire.
    camera.position.x += Math.sin(pull * Math.PI) * 1.2 + lean.x * 0.9 * pull + Math.sin(clock * 0.16) * 0.28 * pull;
    camera.position.y += Math.sin(pull * Math.PI) * 0.5 - lean.y * 0.35 * pull + scrolled * 7;
    camera.position.z += scrolled * 5;
    target.y += scrolled * 13;
    camera.lookAt(target);

    if (sol) {
      // Sol faces you, turned a little toward the fire.
      sol.root.rotation.y = Math.atan2(camera.position.x - seat.x, camera.position.z - seat.z) - 0.22 + pointer.x * 0.35;
      sol.look(pointer.x, pointer.y);
      sol.glow(0.1 + 0.55 * catching, 0.3);
      sol.update(clock, step);
    }
    flame.rotation.y = Math.atan2(camera.position.x - flame.position.x, camera.position.z - flame.position.z);

    const round = (clock % 9) / 1.1;
    comet.visible = round < 1 && since > 5;
    if (comet.visible) {
      const side = Math.floor(clock / 9) % 2 ? 1 : -1;
      comet.position.set(side * (75 - round * 60), 66 - round * 17, -120);
      comet.quaternion.copy(camera.quaternion);
      comet.rotateZ(side > 0 ? Math.PI + 0.28 : -0.28);
      (comet.material as ShaderMaterial).uniforms.show.value = Math.sin(round * Math.PI);
    }
    renderer.render(scene, camera);
    ask();
  };
  // Nothing moves before the fire is lit, so nothing is drawn again until then.
  const ask = () => { if (!frame && !gone && drawn && started !== null && onScreen && !document.hidden) frame = requestAnimationFrame(draw); };
  const wake = () => { last = performance.now(); ask(); };

  const watch = new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting; if (onScreen) wake(); });
  const measure = new ResizeObserver(() => { resize(); if (drawn) renderer.render(scene, camera); });
  const ray = new Raycaster();
  const overSol = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    return !!sol && ray.ray.intersectsSphere(reach);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') pointer.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    canvas.style.cursor = event.target === canvas && overSol(event) ? 'pointer' : '';
  };
  const poke = (event: PointerEvent) => {
    if (!overSol(event)) return;
    sol?.hop();
    mood = (mood + 1) % moods.length;
    sol?.feel(moods[mood]);
  };
  resize();
  watch.observe(canvas);
  measure.observe(canvas);
  window.addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('pointerdown', poke);
  document.addEventListener('visibilitychange', wake);
  camera.position.copy(from);
  camera.lookAt(fromLook);
  camera.updateMatrixWorld();
  // The graphics card gets everything ready in the background, so the page does not freeze.
  const ready = renderer.compileAsync(scene, camera).then(() => {
    if (gone) return;
    drawn = true;
    renderer.render(scene, camera);
    wake();
  });

  return {
    ready,
    scroll: (amount) => { scrolled = amount; },
    light: () => { if (started === null) { started = clock; wake(); } },
    dispose: () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      measure.disconnect();
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', poke);
      document.removeEventListener('visibilitychange', wake);
      scene.traverse((item) => {
        if (!(item instanceof Mesh || item instanceof Points || item instanceof Sprite)) return;
        item.geometry.dispose();
        for (const material of Array.isArray(item.material) ? item.material : [item.material]) material.dispose();
      });
      glow.dispose();
      sol?.dispose();
      renderer.dispose();
    },
  };
}
