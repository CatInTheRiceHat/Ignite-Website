import {
  Light, MathUtils, Mesh, NeutralToneMapping, PerspectiveCamera, Points, Quaternion, Scene, Sprite, SRGBColorSpace, Texture, Vector3, WebGLRenderer, type DirectionalLight, type Material, type Object3D,
} from 'three';
import { breathe, building, moving } from './pace';

/** The most pixels a sharp screen draws. More look almost the same. */
const PIXELS = 5_000_000;
/** A sharp screen never gets fewer pixels than this for each of its points, because below that the edges look blurry. */
const SHARP = 1.5;
/**
 * From the best picture to the lightest one: how long each picture is held, in seconds, and how much of the sharpness is kept. A slow
 * computer first gets fewer pictures a second, then fewer pixels. The camera always moves in between pictures.
 */
const LEVELS = [{ hold: 1 / 60, share: 1 }, { hold: 1 / 30, share: 1 }, { hold: 1 / 30, share: 0.75 }, { hold: 1 / 15, share: 0.75 }];
/** The level this computer can keep up with. Every scene shares it, so the next one starts where the last one ended up. `patience` is how many seconds of fast frames it takes before a better one gets a try. It doubles when that try fails. */
const pace = { level: 0, patience: 5, trying: false };
/** Shadows are redrawn this often at most, in seconds. They are half the work, and nobody sees them trail by a moment. */
const SHADE = 1 / 20;
/** A scene that just came into view is still settling in, so its first seconds say nothing about speed. */
const SETTLE = 2;

type Part = Mesh | Points | Sprite;
/** Everything in `from` that is drawn. */
const partsOf = (from: Object3D) => { const parts: Part[] = []; from.traverse((item) => { if (item instanceof Mesh || item instanceof Points || item instanceof Sprite) parts.push(item); }); return parts; };
const looksOf = (part: Part): Material[] => [part.material].flat();
/** How many things with a look that is ready are drawn in one step. */
const BATCH = 12;
/** How many new looks or pictures the graphics chip gets at a time while nobody scrolls. */
const SEVERAL = 3;

export interface StageHooks {
  /** One new picture, up to 60 times a second. `clock` is the seconds this scene has been running, `step` the seconds since the last picture. */
  draw: (clock: number, step: number) => void;
  resize: (width: number, height: number, ratio: number) => void;
}

/**
 * A canvas that draws only while someone can see it, and does less work on slow computers and phones.
 * Fails when the browser would draw without the graphics chip, about one picture a second. The page then shows its painted version.
 */
export function createStage(canvas: HTMLCanvasElement) {
  const small = window.innerWidth < 768;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  // Shadows change less often than the picture does.
  renderer.shadowMap.autoUpdate = false;
  // Asking the graphics chip for shader errors makes the page wait for it, so only development does.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 420);

  let hooks: StageHooks | null = null;
  let frame = 0;
  let last = 0;
  let clock = 0;
  /** How long the last frames took, how long they have been fast enough, and how long the scene has been in view. */
  let times: number[] = [];
  let good = 0;
  let inView = 0;
  let shaded = 0;
  // A phone starts at 30 pictures a second, which saves its battery.
  const best = small ? 1 : 0;
  pace.level = Math.max(pace.level, best);
  let level = pace.level;
  let onScreen = true;
  let gone = false;
  let held = Infinity;
  let stale = true;
  let resting = false;
  const pose = () => ({ spot: new Vector3(), turn: new Quaternion() });
  const [before, after] = [pose(), pose()];

  const size = { width: 0, height: 0, ratio: 0 };
  /** Gives the canvas the pixels it needs. A canvas of a new size is slow to make, so only when something changed. */
  const measured = () => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (!width || !height) return false;
    level = pace.level;
    const full = Math.min(window.devicePixelRatio, 2, Math.max(SHARP, Math.sqrt(PIXELS / (width * height))));
    const ratio = Math.max(Math.min(full, SHARP), full * LEVELS[level].share);
    if (width !== size.width || height !== size.height || ratio !== size.ratio) renderer.setDrawingBufferSize(width, height, ratio);
    Object.assign(size, { width, height, ratio });
    return true;
  };
  const resize = () => {
    if (!measured()) return;
    const { width, height } = size;
    camera.aspect = width / height;
    hooks?.resize(width, height, renderer.getPixelRatio());
    camera.updateProjectionMatrix();
    stale = true;
  };
  /** Goes to a lighter level when the frames come too slowly, and tries a better one again after a while of fast ones. */
  const keepUp = (step: number) => {
    times.push(step);
    const total = times.reduce((sum, time) => sum + time, 0);
    if (times.length < 8 || (times.length < 24 && total < 0.6)) return;
    // Leaves out the slowest few, because the page itself also stops for a moment now and then.
    const usual = times.sort((a, b) => a - b).slice(0, -Math.ceil(times.length / 8));
    const average = usual.reduce((sum, time) => sum + time, 0) / usual.length;
    times = [];
    const fits = (at: number) => average < LEVELS[at].hold * 1.35;
    if (!fits(level)) {
      good = 0;
      if (pace.trying) pace.patience = Math.min(80, pace.patience * 2);
      pace.trying = false;
      if (level < LEVELS.length - 1) pace.level = level + 1;
    } else if (level > best && fits(level - 1)) {
      good += total;
      if (good > pace.patience) { good = 0; pace.trying = true; pace.level = level - 1; }
    } else {
      good = 0;
      pace.trying = false;
    }
  };
  /** How many pixels the camera moves things on screen from one picture to the next. */
  const drift = () => Math.max(before.turn.angleTo(after.turn), before.spot.distanceTo(after.spot) / 8) * canvas.clientHeight / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
  let drew = false;
  const draw = (now: number) => {
    frame = 0;
    if (gone || !hooks) return;
    // The browser's frame time can be a moment before the time we last noted, so never step backward.
    const step = Math.min(0.3, Math.max(0, (now - last) / 1000));
    last = now;
    if (level !== pace.level) resize();
    const { hold } = LEVELS[level];
    inView += step;
    // Only the time right after a drawn frame says how fast this computer draws. While another scene is being built, it says nothing.
    if (inView < SETTLE || building()) times = []; else if (drew) keepUp(step);
    drew = false;
    held += step;
    // Screens do not keep time exactly, so a picture may come a little early. Waiting for the next frame would make the motion uneven.
    if (held >= hold * 0.8) {
      const first = held === Infinity;
      const passed = first ? 0 : held;
      held = 0;
      clock += passed;
      // The scene goes on from where it left the camera, not from where the camera is on screen.
      if (!first) { camera.position.copy(after.spot); camera.quaternion.copy(after.turn); }
      hooks.draw(clock, passed);
      before.spot.copy(first ? camera.position : after.spot);
      before.turn.copy(first ? camera.quaternion : after.turn);
      after.spot.copy(camera.position);
      after.turn.copy(camera.quaternion);
      stale = true;
      shaded += passed;
      if (first || shaded >= SHADE * 0.9) { shaded = 0; renderer.shadowMap.needsUpdate = true; }
    }
    // A camera that only sways a little moves with the pictures. Nobody can see the difference, and it is a fifth of the work.
    if (stale || drift() > 0.75) {
      camera.position.lerpVectors(before.spot, after.spot, Math.min(1, held / hold));
      camera.quaternion.slerpQuaternions(before.turn, after.turn, Math.min(1, held / hold));
      renderer.render(scene, camera);
      stale = false;
      drew = true;
    }
    ask();
  };
  const ask = () => { if (!frame && !gone && !resting && onScreen && !document.hidden) frame = requestAnimationFrame(draw); };
  const wake = () => { last = performance.now(); inView = 0; ask(); };
  const watch = new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting; if (onScreen) wake(); });
  const measure = new ResizeObserver(() => { resize(); if (!gone && hooks) renderer.render(scene, camera); });

  /** Waits until the graphics chip is done with what it was asked so far. */
  const finished = async () => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (mark) while (!gone && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((go) => { setTimeout(go, 4); });
    gl.deleteSync(mark);
    await breathe();
  };
  /** While someone scrolls the graphics chip gets one new thing at a time, because the page needs it too. */
  let given = 0;
  const handed = async () => { if (++given < SEVERAL && !moving()) { await breathe(); return; } given = 0; await finished(); };
  /** The shadows are drawn again with the next picture. */
  const shade = () => {
    renderer.shadowMap.needsUpdate = true;
    scene.traverse((item) => { if (item instanceof Light && item.castShadow) (item as DirectionalLight).shadow.needsUpdate = true; });
  };
  /** Draws only `parts`, into one pixel, so the graphics chip has seen them before anyone does. */
  const rehearse = (parts: Part[], guest: Object3D | null) => {
    const undo: (() => void)[] = [];
    const set = <T extends object, K extends keyof T>(on: T, key: K, value: T[K]) => { const was = on[key]; on[key] = value; undo.push(() => { on[key] = was; }); };
    if (guest) scene.add(guest);
    for (const part of partsOf(scene)) set(part.layers, 'mask', 0);
    for (const part of parts) {
      set(part.layers, 'mask', 1);
      set(part, 'frustumCulled', false);
      for (let up: Object3D | null = part; up; up = up.parent) set(up, 'visible', true);
    }
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    shade();
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    undo.reverse().forEach((back) => back());
    if (guest) scene.remove(guest);
    // Someone may be looking at this canvas already, so the real picture goes back over it right away.
    if (hooks) { shade(); renderer.render(scene, camera); }
  };
  /**
   * Gets everything in `object` ready to draw, a little at a time: first the shaders, then the pictures, then the shapes. Without this the first
   * picture makes all of it at once, and the whole page stands still. Something that joins the scene later goes through here before it is added.
   */
  const ready = async (object: Object3D = scene) => {
    const parts = partsOf(object);
    const seen = new Set<unknown>();
    const fresh = (thing: unknown) => !seen.has(thing) && !!seen.add(thing);
    for (const part of parts) {
      if (!looksOf(part).filter(fresh).length) continue;
      renderer.compile(part, camera, scene);
      await breathe();
      if (gone) return;
    }
    await renderer.compileAsync(object, camera, scene);
    for (const program of renderer.info.programs ?? []) { program.getUniforms(); await breathe(); }
    for (const look of parts.flatMap(looksOf)) {
      for (const picture of Object.values(look)) {
        if (gone) return;
        if (picture instanceof Texture && fresh(picture)) { renderer.initTexture(picture); await handed(); }
      }
    }
    seen.clear();
    const guest = object === scene || object.parent ? null : object;
    for (let i = 0; i < parts.length;) {
      const batch: Part[] = [];
      // One new look at a time
      do batch.push(parts[i++]); while (i < parts.length && batch.length < BATCH && looksOf(parts[i]).every((look) => seen.has(look)));
      batch.flatMap(looksOf).forEach((look) => seen.add(look));
      rehearse(batch, guest);
      await handed();
      if (gone) return;
    }
    if (!hooks) { measured(); await finished(); }
  };

  return {
    renderer, scene, camera, small, ready,
    clock: () => clock,
    /** Stops drawing after the current picture, for a scene that something else covers. */
    rest: () => { resting = true; },
    /** Draws again after a rest. */
    stir: () => { resting = false; wake(); },
    start: (next: StageHooks) => {
      hooks = next;
      resize();
      watch.observe(canvas);
      measure.observe(canvas);
      document.addEventListener('visibilitychange', wake);
      wake();
    },
    dispose: () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      measure.disconnect();
      document.removeEventListener('visibilitychange', wake);
      scene.traverse((item) => {
        if (!(item instanceof Mesh || item instanceof Points || item instanceof Sprite)) return;
        item.geometry.dispose();
        for (const material of Array.isArray(item.material) ? item.material : [item.material]) material.dispose();
      });
      renderer.dispose();
    },
  };
}
export type Stage = ReturnType<typeof createStage>;