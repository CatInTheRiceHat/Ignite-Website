import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

// The live preview. The email is the renderer's real output inside an iframe; nothing is added to it
// apart from the data-block markers the renderer writes for the editor. Selection outlines are drawn
// on a layer above the iframe, and edits are patched in place so typing never makes the preview flash.

interface Box { top: number; left: number; width: number; height: number }

/** The page with every block emptied: if two versions match here, only block contents changed. */
function skeleton(body: HTMLElement): string {
  const copy = body.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[data-block]').forEach((element) => {
    element.innerHTML = '';
    for (const attribute of [...element.attributes]) if (attribute.name !== 'data-block') element.removeAttribute(attribute.name);
  });
  return copy.innerHTML;
}

function patch(document: Document, html: string) {
  const next = new DOMParser().parseFromString(html, 'text/html');
  const style = document.getElementById('em-styles');
  const nextStyle = next.getElementById('em-styles');
  if (!style || !nextStyle || !document.body) {
    document.documentElement.innerHTML = next.documentElement.innerHTML;
    return;
  }
  if (style.textContent !== nextStyle.textContent) style.textContent = nextStyle.textContent;
  const fonts = document.head.querySelector('link[rel="stylesheet"]');
  const nextFonts = next.head.querySelector('link[rel="stylesheet"]');
  if (fonts?.getAttribute('href') !== nextFonts?.getAttribute('href')) {
    fonts?.remove();
    if (nextFonts) document.head.append(document.importNode(nextFonts, true));
  }
  document.querySelectorAll('meta[name="color-scheme"], meta[name="supported-color-schemes"]').forEach((meta) => {
    meta.setAttribute('content', next.querySelector(`meta[name="${meta.getAttribute('name')}"]`)?.getAttribute('content') ?? 'light');
  });
  document.body.className = next.body.className;
  document.body.setAttribute('style', next.body.getAttribute('style') ?? '');
  if (skeleton(document.body) !== skeleton(next.body)) {
    document.body.innerHTML = next.body.innerHTML;
    return;
  }
  const incoming = next.body.querySelectorAll('[data-block]');
  document.body.querySelectorAll('[data-block]').forEach((element, index) => {
    if (element.outerHTML !== incoming[index].outerHTML) element.replaceWith(document.importNode(incoming[index], true));
  });
}

// Targets come from the iframe's own document, where instanceof Element (this window's) is always false.
function blockId(target: EventTarget | null): string | null {
  const node = target as Node | null;
  const element = (node?.nodeType === 1 ? node : node?.parentElement) as Element | null | undefined;
  return element?.closest?.('[data-block]')?.getAttribute('data-block') ?? null;
}

export function Preview({ html, selectedId, onSelect, onKeyDown, blockActions, title }: {
  html: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  /** Buttons shown on the selected block. */
  blockActions?: ReactNode;
  title: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [initial] = useState(html);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(640);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<{ selected?: Box; hover?: Box; width: number }>({ width: 0 });
  const latest = useRef({ onSelect, onKeyDown, selectedId, hoverId });
  latest.current = { onSelect, onKeyDown, selectedId, hoverId };

  const measure = useCallback(() => {
    const body = frame.current?.contentDocument?.body;
    if (!body) return;
    setHeight(Math.max(240, Math.ceil(body.getBoundingClientRect().height)));
    const box = (id: string | null): Box | undefined => {
      const rect = id ? body.querySelector(`[data-block="${CSS.escape(id)}"]`)?.getBoundingClientRect() : undefined;
      return rect && { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
    };
    const { selectedId: selected, hoverId: hover } = latest.current;
    setBoxes({ selected: box(selected), hover: hover && hover !== selected ? box(hover) : undefined, width: body.ownerDocument.documentElement.clientWidth });
  }, []);

  // Make the email's document respond to the pointer and keyboard. Returns whether it is wired.
  const wired = useRef<Document | null>(null);
  const wire = useCallback(() => {
    const document = frame.current?.contentDocument;
    if (!document) return false;
    if (wired.current === document) return true;
    // Wait for the email itself (not the frame's first blank page) to be read in. Its pictures may still
    // be on their way: the preview must be usable, and its links held back, before they arrive.
    if (document.URL !== 'about:srcdoc' || document.readyState === 'loading') return false;
    wired.current = document;
    // Clicks choose a block. Links never open from the preview.
    document.addEventListener('click', (event) => { event.preventDefault(); latest.current.onSelect(blockId(event.target)); });
    document.addEventListener('mousemove', (event) => setHoverId(blockId(event.target)));
    document.addEventListener('mouseleave', () => setHoverId(null));
    document.addEventListener('keydown', (event) => latest.current.onKeyDown(event));
    document.addEventListener('load', measure, true);
    new ResizeObserver(measure).observe(document.documentElement);
    setReady(true);
    return true;
  }, [measure]);
  // Check each frame until the email has been read in. The frame's own load event, which waits for
  // every picture, is the fallback (a tab in the background draws no frames).
  useEffect(() => {
    let next = 0;
    const attempt = () => { if (!wire()) next = requestAnimationFrame(attempt); };
    attempt();
    return () => cancelAnimationFrame(next);
  }, [wire]);

  useEffect(() => {
    const document = frame.current?.contentDocument;
    if (!ready || !document) return;
    patch(document, html);
    measure();
  }, [html, ready, measure]);

  useEffect(measure, [selectedId, hoverId, measure]);

  useEffect(() => {
    if (!ready || !selectedId) return;
    frame.current?.contentDocument?.querySelector(`[data-block="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId, ready]);

  const outline = (box: Box) => ({ top: box.top, left: box.left, width: box.width, height: box.height });
  return (
    <div className="es-preview" style={{ height }}>
      <iframe ref={frame} title={title} srcDoc={initial} onLoad={wire} style={{ height }} />
      <div className="es-preview__layer" aria-hidden={!boxes.selected}>
        {boxes.hover && <div className="es-preview__hover" style={outline(boxes.hover)} />}
        {boxes.selected && (
          <div className="es-preview__selected" style={outline(boxes.selected)}>
            {/* Beside the email when there is a margin to sit in, so the buttons never cover the words. Otherwise in the block's corner. */}
            {blockActions && <div className={`es-preview__actions es-preview__actions--${boxes.width - boxes.selected.left - boxes.selected.width >= 38 ? 'side' : 'inside'}`}>{blockActions}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

/** A small, still picture of an email for the template library. */
export function Thumbnail({ html, title }: { html: string; title: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(0.45);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / THUMBNAIL_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <span className="es-thumb" ref={box}>
      <iframe title={title} srcDoc={html} sandbox="" loading="lazy" tabIndex={-1} aria-hidden="true" scrolling="no"
        style={{ width: THUMBNAIL_WIDTH, transform: `scale(${scale})` }} />
    </span>
  );
}

const THUMBNAIL_WIDTH = 640;
