import { MathUtils, Mesh, NeutralToneMapping, PerspectiveCamera, Points, Quaternion, Raycaster, Scene, Sprite, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three';

/** Everything is animated on twos, like a drawn film: 12 pictures a second, each held for two film frames. Only the camera moves in between. */
const HOLD = 1 / 12;
/** The most pixels a sharp screen draws at first. A few million more look almost the same and make laptops stutter. */
const PIXELS = 3_500_000;
/** How much of that sharpness this computer can keep up with. Every scene shares it, so the next one starts where the last one ended up. */
const pace = { share: 1, settled: false };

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

  const resize = () => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (!width || !height) return;
    share = pace.share;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.max(1, Math.sqrt(PIXELS / (width * height)))) * share);
    renderer.setSize(width, height, false);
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

  const ray = new Raycaster();
  const spot = new Vector2();
  /** The line from the camera through a place on the screen. */
  const aim = (event: { clientX: number; clientY: number }) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(spot.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    return ray.ray;
  };

  return {
    renderer, scene, camera, small, aim,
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