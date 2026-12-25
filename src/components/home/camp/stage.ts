import {
  Light, MathUtils, Mesh, NeutralToneMapping, PerspectiveCamera, Points, Quaternion, Scene, Sprite, SRGBColorSpace, Texture, Vector3, WebGLRenderer, type DirectionalLight, type Material, type Object3D,
} from 'three';
import { breathe, moving } from './pace';

/** Everything is animated on twos, like a drawn film: 12 pictures a second, each held for two film frames. Only the camera moves in between. */
const HOLD = 1 / 12;
/** The most pixels a sharp screen draws at first. A few million more look almost the same and make laptops stutter. */
const PIXELS = 3_500_000;
/** How much of that sharpness this computer can keep up with. Every scene shares it, so the next one starts where the last one ended up. */
const pace = { share: 1, settled: false };

type Part = Mesh | Points | Sprite;
/** Everything in `from` that is drawn. */
const partsOf = (from: Object3D) => { const parts: Part[] = []; from.traverse((item) => { if (item instanceof Mesh || item instanceof Points || item instanceof Sprite) parts.push(item); }); return parts; };
const looksOf = (part: Part): Material[] => [part.material].flat();
/** How many things with a look that is ready are drawn in one step. */
const BATCH = 12;
/** How many new looks or pictures the graphics chip gets at a time while nobody scrolls. */
const SEVERAL = 3;

export interface StageHooks {
  /** One new picture, 12 times a second. `clock` is the seconds this scene has been running, `step` the seconds since the last picture. */
  draw: (clock: number, step: number) => void;
  resize: (width: number, height: number, ratio: number) => void;
}

/**
 * A canvas that draws only while someone can see it, and draws fewer pixels on slow computers and phones.
 * Fails when the browser would draw without the graphics chip, about one picture a second. The page then shows its painted version.
 */
export function createStage(canvas: HTMLCanvasElement) {
  const small = window.innerWidth < 768;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  // Shadows only change with a new picture, not while the camera moves in between.
  renderer.shadowMap.autoUpdate = false;
  // Asking the graphics chip for shader errors makes the page wait for it, so only development does.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 420);

  let hooks: StageHooks | null = null;
  let frame = 0;
  let last = 0;
  let clock = 0;
  /** How long the last frames took, and how it was before the picture was made less sharp. */
  let times: number[] = [];
  let first: { average: number; share: number } | null = null;
  let share = pace.share;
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
    share = pace.share;
    const ratio = Math.min(window.devicePixelRatio, 2, Math.max(1, Math.sqrt(PIXELS / (width * height)))) * share;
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
  /**
   * Draws fewer pixels when the frames come too slowly. When that changes nothing, something else is slow, or the browser
   * holds the page at 30 frames a second to save battery. Then the picture gets sharp again.
   */
  const keepUp = (step: number) => {
    times.push(step);
    const total = times.reduce((sum, time) => sum + time, 0);
    if (pace.settled || times.length < 8 || (times.length < 24 && total < 0.6)) return;
    // Leaves out the slowest few, because the page itself also stops for a moment now and then.
    const usual = times.sort((a, b) => a - b).slice(0, -Math.ceil(times.length / 8));
    const average = usual.reduce((sum, time) => sum + time, 0) / usual.length;
    times = [];
    if (average < 0.022) { first = null; return; }
    const ratio = renderer.getPixelRatio();
    const least = ratio < 0.66;
    if (first && average > first.average * 0.92 && (least || (average < 0.036 && pace.share < first.share * 0.6))) { pace.share = first.share; pace.settled = true; }
    else if (!least) { first ??= { average, share: pace.share }; pace.share *= Math.max(0.65, ratio * (average > 0.045 ? 0.56 : 0.75)) / ratio; }
    else return;
    resize();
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
    if (share !== pace.share) resize();
    // Only frames drawn one right after the other say how fast this computer draws.
    if (drew) keepUp(step); else times = [];
    drew = false;
    held += step;
    if (held >= HOLD) {
      const first = held === Infinity;
      const passed = first ? 0 : held < HOLD * 2 ? HOLD : held;
      held = first ? 0 : held - passed;
      clock += passed;
      // The scene goes on from where it left the camera, not from where the camera is on screen.
      if (!first) { camera.position.copy(after.spot); camera.quaternion.copy(after.turn); }
      hooks.draw(clock, passed);
      before.spot.copy(first ? camera.position : after.spot);
      before.turn.copy(first ? camera.quaternion : after.turn);
      after.spot.copy(camera.position);
      after.turn.copy(camera.quaternion);
      stale = renderer.shadowMap.needsUpdate = true;
    }
    // A camera that only sways a little moves with the pictures. Nobody can see the difference, and it is a fifth of the work.
    if (stale || drift() > 0.75) {
      camera.position.lerpVectors(before.spot, after.spot, held / HOLD);
      camera.quaternion.slerpQuaternions(before.turn, after.turn, held / HOLD);
      renderer.render(scene, camera);
      stale = false;
      drew = true;
    }
    ask();
  };
  const ask = () => { if (!frame && !gone && !resting && onScreen && !document.hidden) frame = requestAnimationFrame(draw); };
  const wake = () => { last = performance.now(); ask(); };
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