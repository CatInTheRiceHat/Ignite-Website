import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, Group, InstancedMesh, MathUtils, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Points, RepeatWrapping, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
  type ColorRepresentation, type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { breathe } from './pace';

// Everything the hero and the story share, so both take place at the same camp.
// The props in public/home3d were made with Tripo, then simplified and compressed (meshopt geometry, WebP textures). Each one stands on y = 0, faces +z and is 1 unit long on its longest side.

/** The same shape every visit: a small seeded random number. */
export const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
export const ease = (x: number) => { const t = MathUtils.clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

/** Pulls a number toward a target like a weight on a spring, so things land with a little bounce. */
export class Spring {
  speed = 0;
  value: number;
  private pull: number;
  private drag: number;
  constructor(value: number, pull = 120, drag = 14) { this.value = value; this.pull = pull; this.drag = drag; }
  to(target: number, step: number) {
    for (let left = Math.min(step, 0.12); left > 0; left -= 1 / 120) {
      const by = Math.min(left, 1 / 120);
      this.speed += ((target - this.value) * this.pull - this.speed * this.drag) * by;
      this.value += this.speed * by;
    }
    return this.value;
  }
}

// ---- Models ----

export interface Model { geometry: BufferGeometry; map: Texture | null }
const files = new Map<string, Promise<Model>>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** The address of a 3D file. Browsers keep these files for good, so the address changes when a file does (config/earlyScenes.ts). */
export const sceneFile = (path: string) => `${path}?v=${import.meta.env.VITE_SCENE_VERSION}`;

/** Downloads by address. The page itself starts the first ones, before this code is here (config/earlyScenes.ts). */
const asked = ((window as { igniteScenes?: Record<string, Promise<ArrayBuffer>> }).igniteScenes ??= {});
/** One 3D file. However many ask for it, it is downloaded once. */
export function sceneBytes(path: string) {
  const url = sceneFile(path);
  if (!asked[url]) {
    asked[url] = fetch(url).then((answer) => { if (!answer.ok) throw new Error(`${path}: ${answer.status}`); return answer.arrayBuffer(); });
    asked[url].catch(() => { delete asked[url]; });
  }
  return asked[url];
}

/** One prop from public/home3d. It stands on y = 0, faces +z and is 1 unit on its longest side. */
export function model(name: string): Promise<Model> {
  const known = files.get(name);
  if (known) return known;
  const file = sceneBytes(`/home3d/${name}.glb`).then(async (bytes) => { await breathe(); return loader.parseAsync(bytes, ''); }).then(async ({ scene }) => {
    await breathe();
    scene.updateMatrixWorld(true);
    let found: Mesh | null = null;
    scene.traverse((item) => { if (item instanceof Mesh) found ??= item; });
    const mesh = found as Mesh | null;
    if (!mesh) throw new Error(`${name} has no mesh`);
    // The file stores small whole numbers. Instances and shaders need the real sizes.
    const geometry = new BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) {
      const from = mesh.geometry.getAttribute(key);
      if (!from) continue;
      const data = new Float32Array(from.count * from.itemSize);
      for (let i = 0; i < from.count; i++) for (let k = 0; k < from.itemSize; k++) data[i * from.itemSize + k] = from.getComponent(i, k);
      geometry.setAttribute(key, new BufferAttribute(data, from.itemSize));
    }
    geometry.setIndex(mesh.geometry.getIndex());
    geometry.applyMatrix4(mesh.matrixWorld);
    const { map } = mesh.material as MeshStandardMaterial;
    if (map) map.anisotropy = 4;
    return { geometry, map };
  });
  files.set(name, file);
  file.catch(() => files.delete(name));
  return file;
}

// ---- Painted materials ----

/** What every painted surface in one scene shares. */
export interface Air { time: { value: number }; rim: { value: Color }; rimFrom: { value: Vector3 } }
export const createAir = (): Air => ({ time: { value: 0 }, rim: { value: new Color('#6f74d8') }, rimFrom: { value: new Vector3(0.5, 0.8, -0.2) } });

export interface PaintOptions {
  map?: Texture | null;
  color?: ColorRepresentation;
  vertexColors?: boolean;
  /** How strong the cool edge light is. */
  rim?: number;
  /** Recolors the blue cover of the book and leaves its pages and corners alone. */
  cover?: ColorRepresentation;
  /** Lets the thing burn away into cold light. */
  fades?: boolean;
  /** Lets the yellow glass of a lantern light up. */
  glass?: boolean;
  /** Lets a tree sway. */
  sways?: boolean;
  /** Thin leaves that are lit the same on both sides. */
  leafy?: boolean;
}
export interface Paint extends MeshStandardMaterial { knobs: { gone: { value: number }; glow: { value: number }; tint: { value: Color } } }

export function paint(air: Air, options: PaintOptions = {}): Paint {
  const material = new MeshStandardMaterial({ map: options.map ?? null, color: options.color ?? '#ffffff', vertexColors: !!options.vertexColors, roughness: 1, metalness: 0 }) as Paint;
  const knobs = material.knobs = { gone: { value: 0 }, glow: { value: 1 }, tint: { value: new Color(options.cover ?? '#fff') } };
  const strength = { value: (options.rim ?? 0.5) * 0.5 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { airTime: air.time, rimColor: air.rim, rimFrom: air.rimFrom, rimPower: strength, gone: knobs.gone, glow: knobs.glow, coverTint: knobs.tint });
    if (options.sways) {
      shader.vertexShader = `uniform float airTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float where = instanceMatrix[3].x * .7 + instanceMatrix[3].z;
          float bend = sin(airTime * .9 + where) * .012;
          transformed.x += bend * transformed.y * transformed.y;
        #endif`);
    }
    if (options.fades) shader.vertexShader = `varying vec3 vSpot;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSpot = position;');
    let body = `uniform vec3 rimColor; uniform vec3 rimFrom; uniform float rimPower; uniform float gone; uniform float glow; uniform vec3 coverTint;
      ${options.fades ? `varying vec3 vSpot;
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5); }
      float noise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }` : ''}
      ${shader.fragmentShader}`;
    if (options.leafy) body = body.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    if (options.cover) {
      body = body.replace('#include <map_fragment>', `#include <map_fragment>
        float isCover = smoothstep(.03, .22, diffuseColor.b - diffuseColor.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, coverTint * clamp(.25 + diffuseColor.b * .95, 0., 1.25), isCover);`);
    }
    body = body.replace('#include <opaque_fragment>', `
      // Everything is matte: no shiny spots.
      outgoingLight -= totalSpecular;
      float edge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6);
      outgoingLight += rimColor * edge * saturate(dot(normal, normalize((viewMatrix * vec4(rimFrom, 0.)).xyz)) + .25) * rimPower;
      ${options.glass ? 'float lamp = smoothstep(.18, .5, diffuseColor.r - diffuseColor.b) * smoothstep(.35, .7, diffuseColor.g); outgoingLight += diffuseColor.rgb * lamp * glow * 1.6;' : ''}
      ${options.fades ? `if (gone > 0.) { float crumb = noise3(vSpot * 9.) * .7 + noise3(vSpot * 26.) * .3; if (crumb < gone * 1.08 - .04) discard; outgoingLight += vec3(.45, .85, 1.) * smoothstep(.13, 0., crumb - gone * 1.08 + .04) * 2.2; }` : ''}
      #include <opaque_fragment>`);
    shader.fragmentShader = body;
  };
  material.customProgramCacheKey = () => JSON.stringify([options.cover ? 1 : 0, !!options.fades, !!options.glass, !!options.sways, !!options.leafy]);
  return material;
}

/** One prop, ready to stand in the set. It throws a shadow from the fire. */
export function prop(from: Model, material: MeshStandardMaterial, size: number | [number, number, number]) {
  const mesh = new Mesh(from.geometry, material);
  if (typeof size === 'number') mesh.scale.setScalar(size); else mesh.scale.set(...size);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ---- Textures drawn by hand ----

function drawn(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  return new CanvasTexture(canvas);
}

export const glowTexture = () => drawn(128, 128, (context) => {
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [[0, 1], [0.18, 0.62], [0.45, 0.17], [1, 0]]) gradient.addColorStop(stop, `rgba(255,255,255,${alpha})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
});

/** Faint, wide tones for big flat surfaces, so they are not one dead color. */
export const brushTexture = () => {
  const random = seeded(77);
  const size = 512;
  const map = drawn(size, size, (context) => {
    context.fillStyle = '#dcd9d6';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i++) {
      const [x, y, long] = [random() * size, random() * size, 70 + random() * 90];
      context.fillStyle = random() < 0.5 ? 'rgba(255, 250, 240, .1)' : 'rgba(150, 140, 160, .07)';
      // Drawn again past each edge, so the pattern repeats without a seam.
      for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) { context.beginPath(); context.ellipse(x + dx, y + dy, long, long * 0.2, 0, 0, Math.PI * 2); context.fill(); }
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = SRGBColorSpace;
  return map;
};

export { drawn };

/** What `computeVertexNormals` does, several times faster. For shapes with an index. */
export function smooth(geometry: BufferGeometry) {
  const spot = geometry.getAttribute('position').array;
  const index = geometry.getIndex()!.array;
  const normal = new Float32Array(spot.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const [ax, ay, az] = [spot[a] - spot[b], spot[a + 1] - spot[b + 1], spot[a + 2] - spot[b + 2]];
    const [cx, cy, cz] = [spot[c] - spot[b], spot[c + 1] - spot[b + 1], spot[c + 2] - spot[b + 2]];
    const [x, y, z] = [cy * az - cz * ay, cz * ax - cx * az, cx * ay - cy * ax];
    for (const at of [a, b, c]) { normal[at] += x; normal[at + 1] += y; normal[at + 2] += z; }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const long = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    normal[i] /= long; normal[i + 1] /= long; normal[i + 2] /= long;
  }
  return geometry.setAttribute('normal', new BufferAttribute(normal, 3));
}

// ---- The set ----

/** How high the ground is. Flat around the camp, with hills behind it. */
export const ground = (x: number, z: number) => {
  const away = Math.hypot(x + 1, z - 1);
  const rise = MathUtils.smoothstep(away, 11, 48);
  // Low in front, so a camera that stands far back is not inside a hill.
  const open = 1 - MathUtils.smoothstep(z, 6, 16);
  return open * rise * (4.2 + 2.6 * Math.sin(x * 0.07 + 1.2) + 2.2 * Math.cos(z * 0.085 + x * 0.03)) + (z < -16 ? (-z - 16) * 0.2 : 0) + 0.05 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
};

export function createLand(air: Air, brush: Texture, small: boolean, clearing = 8.5, height = ground) {
  const land = new PlaneGeometry(220, 200, small ? 100 : 170, small ? 90 : 160);
  const place = land.getAttribute('position').array;
  const colors = new Float32Array(place.length);
  const uv = land.getAttribute('uv').array;
  const [earth, trodden, grass, moss, mix] = [new Color('#a8714a'), new Color('#c48f5f'), new Color('#46614f'), new Color('#5d7a50'), new Color()];
  for (let i = 0; i < place.length; i += 3) {
    // The plane comes standing up. Here it is laid down and moved back.
    const [x, z] = [place[i], -place[i + 1] - 30];
    place[i + 1] = height(x, z);
    place[i + 2] = z;
    const away = Math.hypot((x + 1) * 0.8, z - 0.5) + Math.sin(x * 0.9) * 0.8 + Math.cos(z * 1.1 + x * 0.4) * 0.7;
    mix.copy(trodden).lerp(earth, MathUtils.smoothstep(away, 1.5, 6)).lerp(moss, MathUtils.smoothstep(away, clearing - 2.5, clearing + 1)).lerp(grass, MathUtils.smoothstep(away, clearing, clearing + 10));
    mix.toArray(colors, i);
    uv[(i / 3) * 2] = x * 0.11;
    uv[(i / 3) * 2 + 1] = z * 0.11;
  }
  land.setAttribute('color', new BufferAttribute(colors, 3));
  const mesh = new Mesh(smooth(land), paint(air, { map: brush, vertexColors: true, rim: 0 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Tufts of grass around the edge of the clearing, plus a few inside it. */
export function createGrass(air: Air, count: number, keep: (x: number, z: number) => boolean, random: () => number) {
  const blades: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const turn = (i / 7) * Math.PI * 2;
    const blade = new PlaneGeometry(0.26, 1, 4, 8).translate(0, 0.5, 0);
    const spot = blade.getAttribute('position');
    for (let k = 0; k < spot.count; k++) {
      const y = spot.getY(k);
      // Fat at the bottom, a round tip, and a droop like the pine's branches.
      spot.setX(k, spot.getX(k) * Math.sqrt(Math.max(0, 1 - y * y)));
      spot.setZ(k, 0.05 + y * (0.3 + (i % 3) * 0.14));
      spot.setY(k, Math.sin(y * 1.9) * (0.5 + (i % 4) * 0.12));
    }
    blade.rotateY(turn);
    const colors = new Float32Array(spot.count * 3);
    for (let k = 0; k < spot.count; k++) new Color('#3b5a4a').lerp(new Color('#7fa068'), Math.max(0, spot.getY(k)) * 1.25).toArray(colors, k * 3);
    blade.setAttribute('color', new BufferAttribute(colors, 3));
    // Lit from above like the ground, so tufts sit in it.
    const up = new Float32Array(spot.count * 3).map((_, k) => (k % 3 === 1 ? 1 : 0));
    blade.setAttribute('normal', new BufferAttribute(up, 3));
    blades.push(blade);
  }
  const material = paint(air, { vertexColors: true, rim: 0, sways: true, leafy: true });
  material.side = DoubleSide;
  const mesh = new InstancedMesh(mergeGeometries(blades)!, material, count);
  const helper = new Object3D();
  let grown = 0;
  for (let tries = 0; grown < count && tries < count * 30; tries++) {
    const [x, z] = [(random() - 0.5) * 44, 10 - random() * 30];
    if (!keep(x, z)) continue;
    helper.position.set(x, ground(x, z) - 0.03, z);
    helper.rotation.y = random() * 7;
    const size = 0.35 + random() * 0.5;
    helper.scale.set(size * 1.3, size, size * 1.3);
    helper.updateMatrix();
    mesh.setMatrixAt(grown, helper.matrix);
    mesh.setColorAt(grown++, new Color().setHSL(0.2 + random() * 0.14, 0.25, 0.6 + random() * 0.3));
  }
  mesh.count = grown;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export interface Tree { x: number; z: number; size: number }
/** A forest from one pine: full detail up close, a light version for the hills. */
export function createForest(air: Air, near: Model, far: Model, trees: Tree[], closeUp: number, random: () => number, height = ground) {
  const group = new Group();
  const helper = new Object3D();
  const plant = (from: Model, list: Tree[]) => {
    // The light version for the hills has no picture, only the pine's own green.
    const material = paint(air, { ...(from.geometry.hasAttribute('uv') ? { map: from.map } : { color: '#1f7a4f' }), sways: true, rim: 0.42 });
    const mesh = new InstancedMesh(from.geometry, material, list.length);
    list.forEach(({ x, z, size }, i) => {
      helper.position.set(x, height(x, z) - 0.12, z);
      helper.rotation.set((random() - 0.5) * 0.09, random() * 7, (random() - 0.5) * 0.09);
      helper.scale.set(size * (0.92 + random() * 0.2), size * (1.05 + random() * 0.45), size * (0.92 + random() * 0.2));
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
      // Cooler and quieter than the painted green, so Sol stays the brightest thing here.
      mesh.setColorAt(i, new Color().setHSL(0.47 + random() * 0.12, 0.3 + random() * 0.15, 0.5 + random() * 0.16));
    });
    mesh.frustumCulled = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    return { mesh, material };
  };
  const front = plant(near, trees.slice(0, closeUp));
  plant(far, trees.slice(closeUp));
  return { group, front };
}

export interface Mood { top: string; mid: string; low: string }
export function createSky(air: Air) {
  const colors = { top: { value: new Color('#140f38') }, mid: { value: new Color('#33205f') }, low: { value: new Color('#7d416f') }, sun: { value: new Vector3(0.45, -0.3, -1) }, sunlight: { value: 0 } };
  const mesh = new Mesh(new SphereGeometry(200, 40, 28), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { ...colors, time: air.time },
    vertexShader: 'varying vec3 vPlace; void main(){ vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vPlace; uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sun; uniform float sunlight; uniform float time;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 d = normalize(vPlace); float h = d.y;
        // A little haze, so the sky is not one flat blend.
        vec2 p = vec2(atan(d.x, -d.z) * 3.2 + time * .004, h * 16.);
        float haze = noise(p) * .7 + noise(p * vec2(2.3, 2.9) + 4.) * .3 - .5;
        h += haze * .04;
        vec3 c = mix(low, mid, smoothstep(-.03, .2, h)); c = mix(c, top, smoothstep(.13, .52, h));
        c *= 1. + haze * .07;
        float near = max(0., dot(d, normalize(sun)));
        c += sunlight * (vec3(1., .62, .28) * pow(near, 7.) * .5 + vec3(1., .86, .6) * pow(near, 60.) * .55 + vec3(1., .95, .8) * smoothstep(.9965, .9975, near));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -10;
  return { mesh, colors };
}

export function createStars(air: Air, count: number, random: () => number) {
  const place = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    new Vector3(Math.cos(angle), 0.1 + random() * 1.2, Math.sin(angle)).normalize().multiplyScalar(180).toArray(place, i * 3);
    seed[i] = random();
  }
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { time: air.time, ratio: { value: 1 }, show: { value: 1 } },
    vertexShader: 'attribute float seed; uniform float time; uniform float ratio; varying float vGlow; void main(){ vGlow = .45 + .55 * sin(time * (.6 + seed * 2.) + seed * 40.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = seed < .55 ? 0. : ratio * (4. + pow(seed, 8.) * 5.); }',
    fragmentShader: 'varying float vGlow; uniform float show; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .95, .84, smoothstep(.5, .3, d) * vGlow * show); }',
  });
  const points = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(place, 3)).setAttribute('seed', new BufferAttribute(seed, 1)), look);
  points.renderOrder = -9;
  return { points, look };
}

// ---- Fire ----

/**
 * One flat flame like the campfire in the drawn pictures: a round bottom, a tip that curls, a lick on each side, and three colors. It always faces the camera.
 * A scene can give it a clock of its own, so that its fire can burn faster, and change the colors in `look`. Left alone, it is the orange campfire.
 */
export function createFlame(air: Air, size: number, time: { value: number } = air.time) {
  const group = new Group();
  const lit = { value: 0 };
  // Each of the three colors runs from the bottom of the flame to its top. They are the numbers that reach the screen, so nothing converts them.
  const look = {
    outerLow: { value: new Vector3(0.97, 0.5, 0.17) }, outerHigh: { value: new Vector3(0.88, 0.3, 0.13) },
    innerLow: { value: new Vector3(1, 0.77, 0.33) }, innerHigh: { value: new Vector3(0.98, 0.58, 0.19) },
    heartLow: { value: new Vector3(1, 0.96, 0.82) }, heartHigh: { value: new Vector3(1, 0.87, 0.53) },
    /** A darker line along the outside, and how strong it is. */
    edge: { value: new Vector3() }, edged: { value: 0 },
    /** How wide the flame is next to its own shape. */
    wide: { value: 1 },
    /** How far in front of its own place the flame is drawn, as a share of its size. */
    front: { value: 0.34 },
  };
  const mesh = new Mesh(new PlaneGeometry(1.3, 1.3).translate(0, 0.6, 0), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time, lit, ...look },
    vertexShader: `uniform float lit; uniform float wide; uniform float front; varying vec2 vSpot;
      void main(){
        vSpot = position.xy;
        vec3 up = (modelViewMatrix * vec4(0., 1., 0., 0.)).xyz; float big = length(up);
        vec4 view = modelViewMatrix * vec4(0., 0., 0., 1.);
        view.xyz += vec3(1., 0., 0.) * big * position.x * mix(.35, 1., lit) * wide + up * position.y * lit;
        // A little in front of the logs, so they do not cut through it.
        view.z += big * front;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform float time; uniform float lit; varying vec2 vSpot;
      uniform vec3 outerLow; uniform vec3 outerHigh; uniform vec3 innerLow; uniform vec3 innerHigh; uniform vec3 heartLow; uniform vec3 heartHigh; uniform vec3 edge; uniform float edged;
      // Below 0 inside one lick of the flame: round at the bottom, pointed at the top. \`lean\` bends it.
      float lick(vec2 p, float tall, float wide, float lean, float beat){
        float k = clamp(p.y / tall, 0., 1.);
        float sway = (sin(beat - k * 2.8) * .07 + sin(beat * 1.7 - k * 4.4) * .025) * k;
        // First it bends out, then the tip turns up again.
        float side = abs(p.x - lean * sin(k * 2.1) - sway) - wide * 3.08 * sqrt(k) * pow(1. - k, 1.5);
        return max(side, max(-p.y, p.y - tall));
      }
      // Joins two licks with a soft curve instead of a corner.
      float join(float a, float b){ float h = clamp(.5 + .5 * (b - a) / .12, 0., 1.); return mix(b, a, h) - .12 * h * (1. - h); }
      float flame(vec2 p, float t){
        float middle = lick(p, 1.12 + .05 * sin(t * 2.3), .34, .045, t * 2.1);
        float left = lick(p - vec2(-.16, .05), .66 + .05 * sin(t * 2.9 + 1.), .165, -.1, t * 2.4 + 2.);
        float right = lick(p - vec2(.17, .04), .76 + .05 * sin(t * 2.6 + 4.), .16, .1, t * 2.2 + 4.);
        return join(join(middle, left), right);
      }
      float fill(float d){ return clamp(.5 - d / max(1e-4, length(vec2(dFdx(d), dFdy(d)))), 0., 1.); }
      void main(){
        float outer = flame(vSpot, time);
        float inner = flame((vSpot - vec2(0., .025)) / vec2(.7, .68), time + .35);
        float heart = flame((vSpot - vec2(0., .045)) / vec2(.4, .38), time + .7);
        float h = vSpot.y;
        vec3 color = mix(outerLow, outerHigh, smoothstep(.1, .95, h));
        color = mix(color, edge, edged * smoothstep(-.055, -.012, outer));
        color = mix(color, mix(innerLow, innerHigh, smoothstep(.05, .66, h)), fill(inner));
        color = mix(color, mix(heartLow, heartHigh, smoothstep(.05, .38, h)), fill(heart));
        gl_FragColor = vec4(color, fill(outer) * smoothstep(0., .05, lit));
      }`,
  }));
  mesh.scale.setScalar(size);
  mesh.renderOrder = 4;
  group.add(mesh);
  return { group, lit, look };
}

/** Sparks that keep drifting up from the fire. */
export function createSparks(air: Air, count: number, high: number) {
  const random = seeded(913);
  const seeds = new Float32Array(count * 4).map(() => random());
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { time: air.time, ratio: { value: 1 }, lit: { value: 0 } },
    vertexShader: `attribute vec4 seeds; uniform float time; uniform float ratio; uniform float lit; varying float vShow;
      void main(){
        float t = fract(time * (.12 + seeds.x * .16) + seeds.y);
        vec3 p = vec3((seeds.z - .5) * .9, .5 + t * ${high.toFixed(1)}, (seeds.w - .5) * .7);
        p.x += sin(time * (1. + seeds.x) + seeds.y * 30.) * .55 * t + t * t * 1.2 * (seeds.z - .3);
        p.z += cos(time * (.8 + seeds.w) + seeds.z * 30.) * .4 * t;
        vShow = lit * smoothstep(0., .06, t) * (1. - t) * (.6 + .4 * sin(time * 14. + seeds.x * 60.));
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = ratio * (26. + seeds.x * 44.) * (1. - t * .6) / -view.z;
      }`,
    fragmentShader: 'varying float vShow; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(vec3(1., .42, .1), vec3(1., .86, .5), smoothstep(.3, .05, d)), smoothstep(.5, .1, d) * vShow); }',
  });
  const points = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3)).setAttribute('seeds', new BufferAttribute(seeds, 4)), look);
  points.frustumCulled = false;
  points.renderOrder = 8;
  return { points, look };
}

/** Short puffs: sparks from the fire, dust when something lands, bits of cold light. */
export function createPuffs(scene: Object3D, many = 5) {
  const random = seeded(4021);
  const count = 46;
  const seeds = new Float32Array(count * 4).map(() => random());
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3)).setAttribute('seeds', new BufferAttribute(seeds, 4));
  const ratio = { value: 1 };
  const pool = Array.from({ length: many }, () => {
    const look = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ratio, age: { value: 9 }, tint: { value: new Color() }, wide: { value: 1 }, lift: { value: 1 }, fall: { value: 1 }, grain: { value: 1 } },
      vertexShader: `attribute vec4 seeds; uniform float ratio; uniform float age; uniform float wide; uniform float lift; uniform float fall; uniform float grain; varying float vShow;
        void main(){
          float angle = seeds.x * 6.283; float life = .55 + seeds.w * .7; float t = age / life; float slow = 1. - exp(-age * 3.2);
          vec3 p = vec3(cos(angle) * wide * (.35 + seeds.y) * slow, lift * (.3 + seeds.z) * slow - fall * age * age, sin(angle) * wide * (.35 + seeds.y) * slow);
          vShow = t < 1. ? (1. - t) : 0.;
          vec4 view = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * view;
          gl_PointSize = t < 1. ? ratio * grain * (30. + seeds.y * 60.) * (1. - t * .5) / -view.z : 0.;
        }`,
      fragmentShader: 'uniform vec3 tint; varying float vShow; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(tint, smoothstep(.5, .3, d) * min(1., vShow * 1.4));\n#include <colorspace_fragment>\n}',
    });
    const points = new Points(geometry, look);
    points.frustumCulled = false;
    points.visible = false;
    points.renderOrder = 9;
    scene.add(points);
    return { points, look };
  });
  let next = 0;
  return {
    ratio,
    puff: (at: Vector3, tint: string, { wide = 1.6, lift = 2, fall = 1.6, grain = 1 } = {}) => {
      const { points, look } = pool[next++ % pool.length];
      points.position.copy(at);
      points.visible = true;
      Object.assign(look.uniforms.wide, { value: wide });
      Object.assign(look.uniforms.lift, { value: lift });
      Object.assign(look.uniforms.fall, { value: fall });
      Object.assign(look.uniforms.grain, { value: grain });
      look.uniforms.tint.value.set(tint);
      look.uniforms.age.value = 0;
    },
    update: (step: number) => {
      for (const { points, look } of pool) if (points.visible) { look.uniforms.age.value += step; points.visible = look.uniforms.age.value < 1.4; }
    },
  };
}

export const createGlow = (map: Texture, color: ColorRepresentation, size: number, over = true) => {
  const sprite = new Sprite(new SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: !over, blending: AdditiveBlending, opacity: 0 }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 3;
  return sprite;
};

/** The soft dark spot where something touches the ground. */
export const createContact = (map: Texture, wide: number, deep: number, dark = 0.5) => {
  const mesh = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, color: '#1c1030', transparent: true, depthWrite: false, opacity: dark, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.scale.set(wide, 1, deep);
  mesh.position.y = 0.04;
  mesh.renderOrder = 1;
  return mesh;
};