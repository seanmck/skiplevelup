import { useState, useCallback, useRef, useEffect } from 'react';

export interface CanvasTransform {
  scale: number;
  panX: number;
  panY: number;
}

const MIN_SCALE = 0.1;
const MAX_SCALE = 3;
const ZOOM_STEP = 1.25;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function useCanvasTransform() {
  const [transform, setTransform] = useState<CanvasTransform>({
    scale: 1,
    panX: 0,
    panY: 0,
  });

  const viewportRef = useRef<HTMLDivElement>(null);
  const isPanningRef = useRef(false);
  const spaceHeldRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });

  // Direct DOM cursor updates to avoid re-renders
  const updateCursor = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (isPanningRef.current) vp.style.cursor = 'grabbing';
    else if (spaceHeldRef.current) vp.style.cursor = 'grab';
    else vp.style.cursor = '';
  }, []);

  // --- Wheel: zoom toward cursor ---
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // Normalize deltaY across browsers
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 40; // line → pixel (Firefox)
      const factor = Math.exp(-dy * 0.001);

      setTransform((prev) => {
        const newScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
        const ratio = newScale / prev.scale;
        return {
          scale: newScale,
          panX: mx - ratio * (mx - prev.panX),
          panY: my - ratio * (my - prev.panY),
        };
      });
    };

    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, []);

  // --- Space key for space+drag pan ---
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const t = e.target as HTMLElement;
        if (
          t instanceof HTMLInputElement ||
          t instanceof HTMLTextAreaElement ||
          t instanceof HTMLButtonElement ||
          t.closest('button')
        )
          return;
        e.preventDefault();
        spaceHeldRef.current = true;
        updateCursor();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
        updateCursor();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [updateCursor]);

  // --- Mouse move/up for panning (global listeners) ---
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isPanningRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      setTransform((prev) => ({
        ...prev,
        panX: prev.panX + dx,
        panY: prev.panY + dy,
      }));
    };
    const onUp = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        updateCursor();
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [updateCursor]);

  // --- Viewport mousedown: start pan on middle-click, space+click, or background click ---
  const handleViewportMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const isMiddle = e.button === 1;
      const isSpacePan = e.button === 0 && spaceHeldRef.current;

      if (isMiddle || isSpacePan) {
        e.preventDefault();
        isPanningRef.current = true;
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        updateCursor();
        return;
      }

      // Left-click on background → pan
      if (e.button === 0) {
        const target = e.target as HTMLElement;
        if (
          target.closest('[data-org-card]') ||
          target.closest('[data-zoom-controls]') ||
          target.closest('button') ||
          target.closest('input') ||
          target.closest('textarea')
        )
          return;

        isPanningRef.current = true;
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        updateCursor();
      }
    },
    [updateCursor],
  );

  // --- Prevent native drag when space is held ---
  const handleDragStartCapture = useCallback((e: React.DragEvent) => {
    if (spaceHeldRef.current) e.preventDefault();
  }, []);

  // --- Zoom control functions ---
  const zoomToCenter = useCallback(
    (getNewScale: (prev: number) => number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const cx = vp.clientWidth / 2;
      const cy = vp.clientHeight / 2;
      setTransform((prev) => {
        const ns = clamp(getNewScale(prev.scale), MIN_SCALE, MAX_SCALE);
        const r = ns / prev.scale;
        return { scale: ns, panX: cx - r * (cx - prev.panX), panY: cy - r * (cy - prev.panY) };
      });
    },
    [],
  );

  const zoomIn = useCallback(() => zoomToCenter((s) => s * ZOOM_STEP), [zoomToCenter]);
  const zoomOut = useCallback(() => zoomToCenter((s) => s / ZOOM_STEP), [zoomToCenter]);

  const resetTransform = useCallback(() => {
    setTransform({ scale: 1, panX: 0, panY: 0 });
  }, []);

  const fitToView = useCallback((
    contentWidth: number,
    contentHeight: number,
    offsetX = 0,
    offsetY = 0,
    opts: { minScale?: number; maxScale?: number; padding?: number } = {},
  ) => {
    const vp = viewportRef.current;
    if (!vp || contentWidth <= 0 || contentHeight <= 0) return;
    const padding = opts.padding ?? 60;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const sx = (vw - padding * 2) / contentWidth;
    const sy = (vh - padding * 2) / contentHeight;
    const ns = clamp(Math.min(sx, sy), opts.minScale ?? MIN_SCALE, opts.maxScale ?? 1.5);
    // When the content is taller than the viewport at this scale, pin it to the top
    // (the manager card) rather than centring it.
    const fitsVertically = contentHeight * ns <= vh;
    setTransform({
      scale: ns,
      panX: (vw - contentWidth * ns) / 2 - offsetX * ns,
      panY: fitsVertically ? (vh - contentHeight * ns) / 2 - offsetY * ns : -offsetY * ns,
    });
  }, []);

  /** Pan (keeping the current zoom) so canvas point (x, y) sits at the viewport centre. */
  const centerOn = useCallback((x: number, y: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    setTransform((prev) => ({
      scale: prev.scale,
      panX: vp.clientWidth / 2 - x * prev.scale,
      panY: vp.clientHeight / 2 - y * prev.scale,
    }));
  }, []);

  return {
    transform,
    centerOn,
    viewportRef,
    spaceHeldRef,
    handleViewportMouseDown,
    handleDragStartCapture,
    zoomIn,
    zoomOut,
    resetTransform,
    fitToView,
  };
}
