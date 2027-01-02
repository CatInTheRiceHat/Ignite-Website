import { useEffect, useRef, useState } from 'react';
import type { ObjectView } from './scene/objectModels';

/** A small 3D model of one everyday object, turning slowly. Shows nothing where the browser cannot draw 3D: the name is enough then. */
export default function ObjectPicture({ id, still, resting = false, className = '' }: {
  id: string;
  still: boolean;
  /** True while the picture is out of sight, so that it stops drawing. */
  resting?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ObjectView | null>(null);
  const shown = useRef(id);
  shown.current = id;
  const paused = useRef(resting);
  paused.current = resting;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let left = false;
    void import('./scene/objectModels').then(({ createObjectView }) => {
      if (left || !canvas.current) return;
      view.current = createObjectView(canvas.current, still);
      view.current.show(shown.current);
      view.current.rest(paused.current);
    }).catch(() => { if (!left) setFailed(true); });
    return () => {
      left = true;
      view.current?.dispose();
      view.current = null;
    };
  }, [still]);
  useEffect(() => { view.current?.show(id); }, [id]);
  useEffect(() => { view.current?.rest(resting); }, [resting]);

  return failed ? null : <canvas ref={canvas} aria-hidden="true" className={className} />;
}
