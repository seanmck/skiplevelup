import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import type { PlaygroundNode } from '../../types';
import { Avatar } from '../../shared/Avatar';
import {
  type PlaygroundTreeNode,
  reparentNode,
} from './usePlaygroundData';
import { useCanvasTransform } from './useCanvasTransform';

/* ── Constants ── */

const CARD_WIDTH = 160;
const CARD_GAP_X = 32;
const ROOT_GAP_X = 64;
const LEVEL_GAP_Y = 80;
const CARD_HEIGHT_EST = 110;
const DRAG_THRESHOLD = 4;

/* ── Types ── */

interface Props {
  roots: PlaygroundTreeNode[];
  allNodes: PlaygroundNode[];
  onSelectNode: (node: PlaygroundNode) => void;
  selectedNodeId: number | null;
  photoMap: Map<number, string>;
  /**
   * Ask the canvas to re-organise and bring a node into view once its parent in
   * `allNodes` matches `expectedParentId` (i.e. once a reparent has landed).
   * Bump `seq` to issue a new request.
   */
  focusRequest?: FocusRequest | null;
}

export interface FocusRequest {
  nodeId: number;
  expectedParentId: number | null;
  seq: number;
}

const HIGHLIGHT_MS = 1600;

interface ConnectorLine {
  x1: number; y1: number;
  x2: number; y2: number;
}

interface DragState {
  nodeId: number;
  mode: 'move' | 'reparent';
  startMouseX: number;
  startMouseY: number;
  startPositions: Map<number, { x: number; y: number }>;
  descendantIds: Set<number>;
  hasMoved: boolean;
}

/* ── Tree-layout algorithm ── */

function stWidth(node: PlaygroundTreeNode, collapsed: Set<number>): number {
  if (collapsed.has(node.node.id!) || node.children.length === 0) return CARD_WIDTH;
  const cw = node.children.reduce((s, c) => s + stWidth(c, collapsed), 0)
    + CARD_GAP_X * (node.children.length - 1);
  return Math.max(CARD_WIDTH, cw);
}

function computeTreeLayout(
  roots: PlaygroundTreeNode[],
  collapsed: Set<number>,
): Map<number, { x: number; y: number }> {
  const positions = new Map<number, { x: number; y: number }>();

  function place(node: PlaygroundTreeNode, x: number, y: number) {
    const w = stWidth(node, collapsed);
    positions.set(node.node.id!, { x: x + (w - CARD_WIDTH) / 2, y });
    if (collapsed.has(node.node.id!) || node.children.length === 0) return;

    const childrenW = node.children.reduce((s, c) => s + stWidth(c, collapsed), 0)
      + CARD_GAP_X * (node.children.length - 1);
    let cx = x + (w - childrenW) / 2;
    const cy = y + CARD_HEIGHT_EST + LEVEL_GAP_Y;
    for (const child of node.children) {
      const cw = stWidth(child, collapsed);
      place(child, cx, cy);
      cx += cw + CARD_GAP_X;
    }
  }

  let startX = 0;
  for (const root of roots) {
    place(root, startX, 0);
    startX += stWidth(root, collapsed) + ROOT_GAP_X;
  }
  return positions;
}

/* ── Helpers ── */

function collectVisibleDescendantIds(
  nodeId: number,
  roots: PlaygroundTreeNode[],
  collapsed: Set<number>,
): Set<number> {
  const ids = new Set<number>();
  function find(nodes: PlaygroundTreeNode[]): boolean {
    for (const tn of nodes) {
      if (tn.node.id === nodeId) { gather(tn.children); return true; }
      if (!collapsed.has(tn.node.id!) && find(tn.children)) return true;
    }
    return false;
  }
  function gather(children: PlaygroundTreeNode[]) {
    for (const c of children) {
      ids.add(c.node.id!);
      if (!collapsed.has(c.node.id!)) gather(c.children);
    }
  }
  find(roots);
  return ids;
}

function countDescendants(tn: PlaygroundTreeNode): number {
  let n = tn.children.length;
  for (const c of tn.children) n += countDescendants(c);
  return n;
}

function findTreeNode(roots: PlaygroundTreeNode[], id: number): PlaygroundTreeNode | null {
  for (const r of roots) {
    if (r.node.id === id) return r;
    const f = findTreeNode(r.children, id);
    if (f) return f;
  }
  return null;
}

/* ═══════════════════════════════════════════════
   PlaygroundTree — the main canvas component
   ═══════════════════════════════════════════════ */

export function PlaygroundTree({ roots, allNodes, onSelectNode, selectedNodeId, photoMap, focusRequest }: Props) {
  /* ── zoom / pan ── */
  const {
    transform, viewportRef, spaceHeldRef,
    handleViewportMouseDown, handleDragStartCapture,
    zoomIn, zoomOut, resetTransform, fitToView, centerOn,
  } = useCanvasTransform();

  /* ── positions (absolute canvas coords per node) ── */
  const [positions, setPositions] = useState<Map<number, { x: number; y: number }>>(new Map());
  const [collapsed, setCollapsed]  = useState<Set<number>>(new Set());
  const [draggingNodeId, setDraggingNodeId] = useState<number | null>(null);
  const [reparentMode, setReparentMode]     = useState(false);
  const [dropTargetId, setDropTargetId]     = useState<number | null>(null);
  const [isAnimating, setIsAnimating]       = useState(false);
  const [highlightNodeId, setHighlightNodeId] = useState<number | null>(null);

  const cardRefs          = useRef<Map<number, HTMLDivElement>>(new Map());
  const dragRef           = useRef<DragState | null>(null);
  const transformRef      = useRef(transform);
  const dropTargetIdRef   = useRef<number | null>(null);
  const pendingOrganize   = useRef(false);
  const hasInitialLayout  = useRef(false);
  const hasInitialFit     = useRef(false);

  transformRef.current    = transform;
  dropTargetIdRef.current = dropTargetId;

  /* ── auto-layout (recomputed when tree shape or collapsed set changes) ── */
  const autoLayout = useMemo(
    () => computeTreeLayout(roots, collapsed),
    [roots, collapsed],
  );

  /* ── visible node set ── */
  const visibleNodeIds = useMemo(() => {
    const ids = new Set<number>();
    (function walk(nodes: PlaygroundTreeNode[]) {
      for (const tn of nodes) {
        ids.add(tn.node.id!);
        if (!collapsed.has(tn.node.id!)) walk(tn.children);
      }
    })(roots);
    return ids;
  }, [roots, collapsed]);

  /* ── initialise positions from auto-layout on first meaningful render ── */
  useEffect(() => {
    if (!hasInitialLayout.current && autoLayout.size > 0) {
      hasInitialLayout.current = true;
      setPositions(new Map(autoLayout));
    }
  }, [autoLayout]);

  /* ── keep positions in sync: add new nodes, prune deleted ones ── */
  const prevNodeIdsRef = useRef<Set<number> | null>(null);
  useEffect(() => {
    const currentIds = new Set(allNodes.map(n => n.id!));

    // Someone left (e.g. departed from the team): re-organise so their reports
    // don't hang under an empty gap.
    const prevIds = prevNodeIdsRef.current;
    if (prevIds && [...prevIds].some(id => !currentIds.has(id))) pendingOrganize.current = true;
    prevNodeIdsRef.current = currentIds;
    setPositions(prev => {
      const next = new Map(prev);
      let changed = false;
      for (const id of visibleNodeIds) {
        if (!next.has(id)) {
          const p = autoLayout.get(id);
          if (p) { next.set(id, p); changed = true; }
        }
      }
      for (const id of next.keys()) {
        if (!currentIds.has(id)) { next.delete(id); changed = true; }
      }
      return changed ? next : prev;
    });
  }, [visibleNodeIds, autoLayout, allNodes]);

  /* ── auto-organise after a reparent ── */
  useEffect(() => {
    if (pendingOrganize.current) {
      pendingOrganize.current = false;
      setIsAnimating(true);
      setPositions(new Map(autoLayout));
      setTimeout(() => setIsAnimating(false), 350);
    }
  }, [allNodes, autoLayout]);

  /* ── focus a node after an out-of-canvas reparent (e.g. the drawer's picker) ── */
  const handledFocusSeq = useRef<number | null>(null);
  const highlightTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const req = focusRequest;
    if (!req || handledFocusSeq.current === req.seq) return;

    // Wait for the reparent to show up in the data.
    const node = allNodes.find(n => n.id === req.nodeId);
    if (!node || node.parentNodeId !== req.expectedParentId) return;

    // Expand any collapsed ancestor so the node is visible; the layout recomputes
    // and this effect runs again.
    const byId = new Map(allNodes.map(n => [n.id!, n]));
    const collapsedAncestors: number[] = [];
    for (let pid = node.parentNodeId, guard = 0; pid !== null && guard < allNodes.length; guard++) {
      if (collapsed.has(pid)) collapsedAncestors.push(pid);
      pid = byId.get(pid)?.parentNodeId ?? null;
    }
    if (collapsedAncestors.length > 0) {
      setCollapsed(prev => {
        const next = new Set(prev);
        for (const id of collapsedAncestors) next.delete(id);
        return next;
      });
      return;
    }

    handledFocusSeq.current = req.seq;
    setIsAnimating(true);
    setPositions(new Map(autoLayout));
    setTimeout(() => setIsAnimating(false), 350);

    const p = autoLayout.get(req.nodeId);
    if (p) centerOn(p.x + CARD_WIDTH / 2, p.y + CARD_HEIGHT_EST / 2);

    setHighlightNodeId(req.nodeId);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightNodeId(null), HIGHLIGHT_MS);
  }, [focusRequest, allNodes, autoLayout, collapsed, centerOn]);

  useEffect(() => () => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);

  /* ── collapse / expand ── */
  const toggleCollapse = useCallback((id: number) => {
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  /* ── Organise (reset layout) ── */
  const handleOrganize = useCallback(() => {
    setIsAnimating(true);
    setPositions(new Map(autoLayout));
    setTimeout(() => setIsAnimating(false), 350);
  }, [autoLayout]);

  /* ── card refs ── */
  const setCardRef = useCallback((id: number, el: HTMLDivElement | null) => {
    if (el) cardRefs.current.set(id, el);
    else cardRefs.current.delete(id);
  }, []);

  /* ── connector lines (derived from positions) ── */
  const lines = useMemo(() => {
    const out: ConnectorLine[] = [];
    (function walk(nodes: PlaygroundTreeNode[]) {
      for (const tn of nodes) {
        const nid = tn.node.id!;
        if (collapsed.has(nid)) continue;
        const pp = positions.get(nid);
        if (!pp) continue;
        const ch = cardRefs.current.get(nid)?.offsetHeight ?? CARD_HEIGHT_EST;
        const px = pp.x + CARD_WIDTH / 2;
        const py = pp.y + ch;
        for (const child of tn.children) {
          const cp = positions.get(child.node.id!);
          if (!cp) continue;
          const cx = cp.x + CARD_WIDTH / 2;
          const cy = cp.y;
          const midY = py + (cy - py) / 2;
          out.push({ x1: px, y1: py, x2: px, y2: midY });
          out.push({ x1: px, y1: midY, x2: cx, y2: midY });
          out.push({ x1: cx, y1: midY, x2: cx, y2: cy });
        }
        walk(tn.children);
      }
    })(roots);
    return out;
  }, [positions, roots, collapsed]);

  /* ── canvas bounds (for fit-to-view) ── */
  const canvasBounds = useMemo(() => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [id, p] of positions) {
      if (!visibleNodeIds.has(id)) continue;
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + CARD_WIDTH);
      maxY = Math.max(maxY, p.y + CARD_HEIGHT_EST);
    }
    if (!isFinite(minX)) return { minX: 0, minY: 0, width: 200, height: 200 };
    const pad = 40;
    return {
      minX: minX - pad,
      minY: minY - pad,
      width: maxX - minX + pad * 2,
      height: maxY - minY + pad * 2,
    };
  }, [positions, visibleNodeIds]);

  /* ── card mousedown: start free-move or reparent ── */
  const positionsRef = useRef(positions);   positionsRef.current = positions;
  const rootsRef     = useRef(roots);       rootsRef.current     = roots;
  const collapsedRef = useRef(collapsed);   collapsedRef.current = collapsed;

  const handleCardMouseDown = useCallback((e: React.MouseEvent, nodeId: number) => {
    if (e.button !== 0) return;
    if (spaceHeldRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    e.stopPropagation();

    const descs = collectVisibleDescendantIds(nodeId, rootsRef.current, collapsedRef.current);
    const affected = new Set([nodeId, ...descs]);
    const sp = new Map<number, { x: number; y: number }>();
    for (const id of affected) {
      const p = positionsRef.current.get(id);
      if (p) sp.set(id, { ...p });
    }

    dragRef.current = {
      nodeId,
      mode: e.altKey ? 'reparent' : 'move',
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startPositions: sp,
      descendantIds: descs,
      hasMoved: false,
    };
    setDraggingNodeId(nodeId);
    setReparentMode(e.altKey);
  }, [spaceHeldRef]);

  /* ── global mouse-move / mouse-up for card drag ── */
  const allNodesRef = useRef(allNodes);     allNodesRef.current = allNodes;
  const onSelectRef = useRef(onSelectNode); onSelectRef.current = onSelectNode;

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const scale = transformRef.current.scale;
      const dx = (e.clientX - d.startMouseX) / scale;
      const dy = (e.clientY - d.startMouseY) / scale;

      if (!d.hasMoved) {
        if (Math.abs(dx) < DRAG_THRESHOLD / scale && Math.abs(dy) < DRAG_THRESHOLD / scale) return;
        d.hasMoved = true;
      }

      if (d.mode === 'move') {
        setPositions(prev => {
          const next = new Map(prev);
          for (const [id, sp] of d.startPositions) next.set(id, { x: sp.x + dx, y: sp.y + dy });
          return next;
        });

        // Detect card under cursor for drop-to-reparent (look through dragged subtree)
        const excludeIds = new Set([d.nodeId, ...d.descendantIds]);
        const elements = document.elementsFromPoint(e.clientX, e.clientY);
        let targetId: number | null = null;
        for (const el of elements) {
          const cardEl = el.closest('[data-node-id]');
          if (!cardEl) continue;
          const nid = Number(cardEl.getAttribute('data-node-id'));
          if (!excludeIds.has(nid)) { targetId = nid; break; }
        }
        setDropTargetId(targetId);
      } else {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const rootDrop = el?.closest('[data-root-drop-zone]');
        const cardEl   = el?.closest('[data-node-id]');
        if (rootDrop) {
          setDropTargetId(-1);
        } else if (cardEl) {
          const tid = Number(cardEl.getAttribute('data-node-id'));
          setDropTargetId(tid !== d.nodeId && !d.descendantIds.has(tid) ? tid : null);
        } else {
          setDropTargetId(null);
        }
      }
    };

    const onUp = async () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;

      if (!d.hasMoved) {
        const node = allNodesRef.current.find(n => n.id === d.nodeId);
        if (node) onSelectRef.current(node);
      } else if (d.mode === 'move') {
        // Dropped on another card → reparent
        const tid = dropTargetIdRef.current;
        if (tid !== null && tid > 0) {
          await reparentNode(d.nodeId, tid);
          pendingOrganize.current = true;
        }
      } else if (d.mode === 'reparent') {
        const tid = dropTargetIdRef.current;
        if (tid !== null) {
          await reparentNode(d.nodeId, tid === -1 ? null : tid);
          pendingOrganize.current = true;
        }
      }

      setDraggingNodeId(null);
      setReparentMode(false);
      setDropTargetId(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  /* ── initial fit-to-view ── */
  useEffect(() => {
    if (!hasInitialFit.current && positions.size > 0 && canvasBounds.width > 0) {
      hasInitialFit.current = true;
      requestAnimationFrame(() =>
        fitToView(canvasBounds.width, canvasBounds.height, canvasBounds.minX, canvasBounds.minY),
      );
    }
  }, [positions, canvasBounds, fitToView]);

  const handleFitToView = useCallback(() => {
    fitToView(canvasBounds.width, canvasBounds.height, canvasBounds.minX, canvasBounds.minY);
  }, [fitToView, canvasBounds]);

  /* ═══════ Render ═══════ */

  if (roots.length === 0) {
    return (
      <div
        ref={viewportRef}
        className="relative rounded border border-dashed border-rule"
        style={{ height: 'calc(100vh - 260px)', minHeight: '400px', overflow: 'hidden' }}
      >
        <div className="flex h-full items-center justify-center italic text-warm-gray">
          No people in this scenario. Add someone to get started.
        </div>
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      className="relative rounded border border-rule"
      style={{
        height: 'calc(100vh - 260px)',
        minHeight: '400px',
        overflow: 'hidden',
        background: 'var(--color-cream)',
      }}
      onMouseDown={handleViewportMouseDown}
      onDragStartCapture={handleDragStartCapture}
    >
      {/* Canvas transform wrapper */}
      <div
        style={{
          transform: `translate(${transform.panX}px, ${transform.panY}px) scale(${transform.scale})`,
          transformOrigin: '0 0',
          willChange: 'transform',
        }}
      >
        <div className="relative" style={{ overflow: 'visible' }}>
          {/* SVG connector lines */}
          <svg
            className="pointer-events-none absolute top-0 left-0"
            width="1" height="1"
            style={{ overflow: 'visible' }}
          >
            {lines.map((l, i) => (
              <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2}
                stroke="var(--color-rule)" strokeWidth="1.5" />
            ))}
          </svg>

          {/* Absolutely-positioned cards */}
          {allNodes.map(node => {
            const nid = node.id!;
            if (!visibleNodeIds.has(nid)) return null;
            const pos = positions.get(nid);
            if (!pos) return null;
            const tn = findTreeNode(roots, nid);

            return (
              <div
                key={nid}
                style={{
                  position: 'absolute',
                  left: pos.x,
                  top: pos.y,
                  transition: isAnimating ? 'left 0.3s ease, top 0.3s ease' : 'none',
                }}
              >
                <OrgCard
                  node={node}
                  photoMap={photoMap}
                  isSelected={selectedNodeId === nid}
                  isHighlighted={highlightNodeId === nid}
                  isDragging={draggingNodeId === nid}
                  isReparentSource={reparentMode && draggingNodeId === nid}
                  isDropTarget={dropTargetId === nid}
                  hasChildren={tn ? tn.children.length > 0 : false}
                  isCollapsed={collapsed.has(nid)}
                  descendantCount={tn ? countDescendants(tn) : 0}
                  onToggleCollapse={toggleCollapse}
                  onMouseDown={handleCardMouseDown}
                  setCardRef={setCardRef}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Reparent "make top-level" drop zone */}
      {reparentMode && draggingNodeId !== null && (
        <div
          data-root-drop-zone
          className="absolute bottom-16 left-1/2 -translate-x-1/2 z-10 rounded-lg px-5 py-2.5 text-xs font-medium transition-colors select-none"
          style={{
            background: dropTargetId === -1 ? 'rgba(63,93,74,0.12)' : 'var(--color-paper)',
            border: dropTargetId === -1 ? '2px solid var(--color-moss)' : '2px dashed var(--color-border)',
            color: dropTargetId === -1 ? 'var(--color-moss)' : 'var(--color-warm-gray)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          }}
        >
          Drop to make top-level
        </div>
      )}

      {/* Zoom + Organize controls */}
      <div
        data-zoom-controls
        className="absolute bottom-4 right-4 z-20 flex items-center gap-0.5 rounded border border-rule select-none"
        style={{ background: 'var(--color-paper)', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
      >
        <button onClick={zoomOut} title="Zoom out"
          className="px-2.5 py-1.5 text-sm text-ink-2 hover:bg-paper-2 transition-colors rounded-l cursor-pointer">−</button>
        <span className="cs-mono px-2 py-1.5 text-[11px] text-ink-2"
          style={{ minWidth: '3.5em', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(transform.scale * 100)}%
        </span>
        <button onClick={zoomIn} title="Zoom in"
          className="px-2.5 py-1.5 text-sm text-ink-2 hover:bg-paper-2 transition-colors cursor-pointer">+</button>
        <div className="w-px self-stretch bg-rule" />
        <button onClick={handleFitToView} title="Fit to view"
          className="px-2 py-1.5 text-[11px] cs-mono text-ink-2 hover:bg-paper-2 transition-colors cursor-pointer">FIT</button>
        <button onClick={handleOrganize} title="Organize layout"
          className="px-2 py-1.5 text-[11px] cs-mono text-ink-2 hover:bg-paper-2 transition-colors cursor-pointer">ORGANIZE</button>
        <button onClick={resetTransform} title="Reset to 100%"
          className="px-2 py-1.5 text-[11px] cs-mono text-ink-2 hover:bg-paper-2 transition-colors rounded-r cursor-pointer">1:1</button>
      </div>

      {/* Interaction hint */}
      <div className="absolute bottom-4 left-4 z-20 cs-mono text-[10px] select-none pointer-events-none" style={{ color: 'var(--color-mist)' }}>
        Drop a card on another to change its manager · Alt/⌥ + drag to make top-level · Scroll to zoom · Space + drag to pan
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   OrgCard — individual person card
   ═══════════════════════════════════════════════ */

function OrgCard({
  node, photoMap, isSelected, isHighlighted, isDragging, isReparentSource, isDropTarget,
  hasChildren, isCollapsed, descendantCount,
  onToggleCollapse, onMouseDown, setCardRef,
}: {
  node: PlaygroundNode;
  photoMap: Map<number, string>;
  isSelected: boolean;
  isHighlighted: boolean;
  isDragging: boolean;
  isReparentSource: boolean;
  isDropTarget: boolean;
  hasChildren: boolean;
  isCollapsed: boolean;
  descendantCount: number;
  onToggleCollapse: (id: number) => void;
  onMouseDown: (e: React.MouseEvent, id: number) => void;
  setCardRef: (id: number, el: HTMLDivElement | null) => void;
}) {
  const nodeId = node.id!;
  const isHypothetical = node.sourcePersonId === null;
  const photo = node.sourcePersonId !== null ? photoMap.get(node.sourcePersonId) : undefined;

  return (
    <div
      ref={el => setCardRef(nodeId, el)}
      data-org-card
      data-node-id={nodeId}
      onMouseDown={e => onMouseDown(e, nodeId)}
      className="flex flex-col items-center text-center rounded-lg px-4 py-3 transition-shadow"
      style={{
        width: `${CARD_WIDTH}px`,
        cursor: isDragging ? 'grabbing' : 'grab',
        background: isDropTarget
          ? 'rgba(63,93,74,0.12)'
          : isSelected ? 'var(--color-cream-card)' : 'var(--color-paper)',
        border: isDropTarget
          ? '2px solid var(--color-moss)'
          : isReparentSource
            ? '2px dashed var(--color-signal)'
            : isSelected
              ? '2px solid var(--color-gold)'
              : '1px solid var(--color-border)',
        boxShadow: isHighlighted
          ? '0 0 0 4px var(--color-gold), 0 6px 20px rgba(0,0,0,0.12)'
          : isDragging
          ? '0 6px 20px rgba(0,0,0,0.12)'
          : isSelected ? '0 2px 8px rgba(0,0,0,0.08)' : '0 1px 3px rgba(0,0,0,0.04)',
        userSelect: 'none',
      }}
    >
      {/* Photo / Avatar */}
      <div className="mb-2">
        {isHypothetical ? (
          <div
            className="flex items-center justify-center rounded-full"
            style={{
              width: '44px', height: '44px',
              background: 'var(--color-mist)', color: 'var(--color-paper)',
              border: '2px dashed var(--color-warm-gray)',
              fontSize: '16px', fontWeight: 600,
            }}
          >
            {node.label.charAt(0).toUpperCase()}
          </div>
        ) : (
          <Avatar name={node.label} photo={photo} size="base" />
        )}
      </div>

      {/* Name */}
      <div className="font-medium text-walnut text-sm leading-tight truncate w-full">
        {node.label}
      </div>

      {/* Team size badge */}
      {descendantCount > 0 && (
        <span className="mt-1 font-mono text-[10px]"
          style={{ color: 'var(--color-warm-gray)', letterSpacing: '0.04em' }}>
          {descendantCount} {descendantCount === 1 ? 'report' : 'reports'}
        </span>
      )}

      {isHypothetical && (
        <span className="mt-1 rounded px-1.5 py-0.5 font-mono text-[9px]"
          style={{ background: 'var(--color-mist)', color: 'var(--color-paper)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          New
        </span>
      )}

      <div className="text-xs text-warm-gray mt-0.5 truncate w-full">{node.role}</div>

      {node.charter && (
        <div className="mt-1 text-[11px] leading-snug w-full"
          style={{
            color: 'var(--color-moss)', fontStyle: 'italic',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
          {node.charter}
        </div>
      )}

      {/* Collapse / expand toggle */}
      {hasChildren && (
        <button
          onMouseDown={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); onToggleCollapse(nodeId); }}
          className="mt-2 flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-mono transition-colors"
          style={{
            background: 'var(--color-cream-card)', color: 'var(--color-warm-gray)',
            border: '1px solid var(--color-border)', cursor: 'pointer', letterSpacing: '0.06em',
          }}
        >
          <span className={`inline-block transition-transform ${isCollapsed ? '' : 'rotate-90'}`} style={{ fontSize: '8px' }}>▶</span>
          {isCollapsed ? 'Expand' : 'Collapse'}
        </button>
      )}
    </div>
  );
}
