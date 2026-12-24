import { DirectionalLight, HemisphereLight, MathUtils, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Mood } from '../../data/samples';
import { loadSol } from './solModel';

export interface SolStage {
  feel: (mood: Mood) => void;
  hop: () => void;
  /** True right after a drag, so letting go of Sol does not count as a poke. */
  spun: () => boolean;
  dispose: () => void;
}

/** Sol alone on a clear canvas. Sol watches the pointer. Drag sideways to spin Sol around. */
export async function createSolStage(canvas: HTMLCanvasElement): Promise<SolStage> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const sol = await loadSol().catch((error: unknown) => { renderer.dispose(); throw error; });
  const scene = new Scene();
  scene.add(new HemisphereLight('#fffaf2', '#ff9d7c', 1.9));
  const key = new DirectionalLight('#ffffff', 1.1);
  key.position.set(-2, 4, 5);
  const rim = new DirectionalLight('#ffb27a', 1.4);
  rim.position.set(3, 2, -4);
  scene.add(key, rim, sol.root);
  const camera = new PerspectiveCamera(24, 1, 0.1, 40);
  camera.position.set(0, 1.5, 8.1);
  camera.lookAt(0, 1.2, 0);

  let frame = 0;
  let last = performance.now();
  let clock = 0;
  let onScreen = true;
  let gone = false;
  let yaw = -0.5;
  let pitch = 0;
  let speed = 0;
  let held: { id: number; x: number; moved: number } | null = null;
  let dragged = false;
  const pointer = { x: 0, y: 0 };

  const draw = (at: number) => {
    frame = 0;
    const step = Math.min(0.05, Math.max(0, (at - last) / 1000));
    last = at;
    clock += step;
    if (!held) {
      yaw += speed * step;
      speed *= Math.exp(-step * 1.8);
      // Once the spin slows down, Sol turns back to face you.
      if (Math.abs(speed) < 2) {
        const front = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 + pointer.x * 0.5;
        yaw = MathUtils.damp(yaw, front, 3.2, step);
      }
    }
    pitch = MathUtils.damp(pitch, pointer.y * 0.2, 4, step);
    sol.root.rotation.set(pitch, yaw, 0);
    sol.look(pointer.x, pointer.y);
    sol.update(clock, step);
    renderer.render(scene, camera);
    ask();
  };
  const ask = () => { if (!frame && !gone && onScreen && !document.hidden) frame = requestAnimationFrame(draw); };
  const wake = () => { last = performance.now(); ask(); };
  const resize = () => {
    const size = canvas.clientWidth;
    if (!size) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(size, canvas.clientHeight, false);
    camera.aspect = size / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  const down = (event: PointerEvent) => { held = { id: event.pointerId, x: event.clientX, moved: 0 }; dragged = false; };
  const move = (event: PointerEvent) => {
    if (held?.id === event.pointerId) {
      const by = event.clientX - held.x;
      held.x = event.clientX;
      held.moved += Math.abs(by);
      dragged = held.moved > 8;
      if (dragged) {
        yaw += by * 0.012;
        speed = MathUtils.clamp(by * 0.6, -14, 14);
      }
      return;
    }
    if (event.pointerType !== 'mouse') return;
    const box = canvas.getBoundingClientRect();
    pointer.x = MathUtils.clamp((event.clientX - box.left - box.width / 2) / (box.width * 1.2), -1, 1);
    pointer.y = MathUtils.clamp((event.clientY - box.top - box.height * 0.6) / (box.height * 1.2), -1, 1);
  };
  const up = (event: PointerEvent) => { if (held?.id === event.pointerId) held = null; };

  const watch = new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting; if (onScreen) wake(); });
  const measure = new ResizeObserver(resize);
  resize();
  watch.observe(canvas);
  measure.observe(canvas);
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  document.addEventListener('visibilitychange', wake);
  sol.update(0, 0);
  sol.wave();
  wake();

  return {
    feel: sol.feel,
    hop: sol.hop,
    spun: () => dragged,
    dispose: () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      measure.disconnect();
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.removeEventListener('visibilitychange', wake);
      sol.dispose();
      renderer.dispose();
    },
  };
}
