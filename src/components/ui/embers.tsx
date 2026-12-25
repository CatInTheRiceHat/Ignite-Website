import { useEffect, useRef } from 'react';

/** Drifting embers (rising) or snow (falling), drawn on one canvas. Stops while off screen and stays empty for reduced motion. */
export default function Embers({ kind = 'embers', count = 40, className = 'absolute inset-0 h-full w-full' }: { kind?: 'embers' | 'snow'; count?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext('2d');
    if (!canvas || !pen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const snow = kind === 'snow';
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random(), y: Math.random(), size: snow ? 1.2 + Math.random() * 3.2 : 1 + Math.random() * 2.4,
      speed: 0.03 + Math.random() * 0.07, sway: Math.random() * 6.3,
    }));
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      // At most 4 million pixels, so a large sharp screen does not slow down for a few soft dots.
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / Math.max(1, width * height)));
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (now: number) => {
      // Measured on every picture: in Safari the first one can come before the page's styles, which left the flakes stretched.
      if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
      const step = Math.min((now - last) / 1000, 0.05);
      last = now;
      pen.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.sway += step;
        flake.y += (snow ? 1 : -1) * flake.speed * step * (snow ? 1.4 : 1);
        if (flake.y > 1.03) flake.y = -0.03;
        if (flake.y < -0.03) { flake.y = 1.03; flake.x = Math.random(); }
        pen.globalAlpha = snow ? 0.85 : Math.max(0, Math.min(1, flake.y * 1.3)) * (0.55 + 0.45 * Math.sin(flake.sway * 3));
        pen.fillStyle = snow ? '#FFFFFF' : '#F07B2A';
        pen.beginPath();
        pen.arc(flake.x * width + Math.sin(flake.sway) * 14, flake.y * height, flake.size, 0, 6.3);
        pen.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); }
    });
    observer.observe(canvas);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [kind, count]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
