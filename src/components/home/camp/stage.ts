import { Mesh, NeutralToneMapping, PerspectiveCamera, Points, Quaternion, Raycaster, Scene, Sprite, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three';

/** Everything is animated on twos, like a drawn film: 12 pictures a second, each held for two film frames. Only the camera moves in between. */
const HOLD = 1 / 12;

export interface StageHooks {
  /** One new picture, 12 times a second. `clock` is the seconds this scene has been running, `step` the seconds since the last picture. */
  draw: (clock: number, step: number) => void;
  resize: (width: number, height: number, ratio: number) => void;
}

/** A canvas that draws only while someone can see it, and draws fewer pixels on slow computers and phones. */
export function createStage(canvas: HTMLCanvasElement) {
  const small = window.innerWidth < 768;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 420);

  let hooks: StageHooks | null = null;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let slow = 0;
  let sharpest = 2;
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpest));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    hooks?.resize(width, height, renderer.getPixelRatio());
    camera.updateProjectionMatrix();
    stale = true;
  };
  const draw = (now: number) => {
    frame = 0;
    if (gone || !hooks) return;
    // The browser's frame time can be a moment before the time we last noted, so never step backward.
    const step = Math.min(0.3, Math.max(0, (now - last) / 1000));
    last = now;
    slow = step > 0.032 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && Math.min(sharpest, window.devicePixelRatio) > 1) { sharpest = 1; slow = 0; resize(); }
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
      stale = true;
    }
    const still = before.spot.distanceToSquared(after.spot) < 1e-9 && before.turn.angleTo(after.turn) < 1e-5;
    if (stale || !still) {
      camera.position.lerpVectors(before.spot, after.spot, held / HOLD);
      camera.quaternion.slerpQuaternions(before.turn, after.turn, held / HOLD);
      renderer.render(scene, camera);
      stale = false;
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