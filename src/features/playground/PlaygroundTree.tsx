import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import type { PlaygroundNode } from '../../types';
import { Avatar } from '../../shared/Avatar';
import {
  type PlaygroundTreeNode,
  reparentNode,
  subtreeIds,
} from './usePlaygroundData';
import { useCanvasTransform } from './useCanvasTransform';
import { mixFlagText, type HealthLimits, type ManagerHealth, type ScenarioHealth } from './playgroundHealth';
import { LevelMixBar } from './LevelMixBar';
import { levelLabel } from '../talent-discussion/segments';

/* ── Constants ── */

const CARD_WIDTH = 160;
const CARD_GAP_X = 24;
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
  /** Called once a `focusRequest` has been acted on, so it isn't replayed on remount. */
  onFocusRequestHandled?: () => void;
  /** The manager whose team fills the canvas; null = the top level (all roots). */
  focusId: number | null;
  /** Make a manager's team the canvas (null = top level). */
  onFocus: (id: number | null) => void;
  /** Reports which outline row (if any) a card drag is hovering. */
  onOutlineDrag?: (state: OutlineDragState | null) => void;
  /** A card was dropped on an outline row: move `nodeId` under `targetId` (null = top level). */
  onOutlineDrop?: (nodeId: number, targetId: number | null) => void;
  health: ScenarioHealth;
  limits: HealthLimits;
  /** A person's level for display, or undefined if unknown or hidden. */
  levelOf: (node: PlaygroundNode) => string | undefined;
}

/**
 * A card drag in progress, as seen by the outline. `targetId` is the row under the
 * cursor: a node id, null for the "Top level" row, or undefined when over no row.
 */
export interface OutlineDragState {
  draggedId: number;
  targetId: number | null | undefined;
}

/** Attribute marking an outline row as a drop target: a node id, or "top". */
export const OUTLINE_DROP_ATTR = 'data-outline-drop';

export interface FocusRequest {
  nodeId: number;
  expectedParentId: number | null;
  seq: number;
}

const HIGHLIGHT_MS = 1600;
/** The smallest zoom a team opens at; below this, names get hard to read. */
const READABLE_MIN_SCALE = 0.7;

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
  /** The dragged node and everyone under it, including people hidden on the canvas. */
  subtree: Set<number>;
  hasMoved: boolean;
  /** Outline row under the cursor (see OutlineDragState.targetId). */
  outlineTarget: number | null | undefined;
  /** Whether the outline has been told about this drag yet. */
  hasReported?: boolean;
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

/** Whether `id` currently has anyone under it (i.e. was already a manager). */
function rootsHaveChildren(roots: PlaygroundTreeNode[], id: number): boolean {
  const tn = findTreeNode(roots, id);
  return !!tn && tn.children.length > 0;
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

export function PlaygroundTree({
  roots: allRoots, allNodes, onSelectNode, selectedNodeId, photoMap,
  focusRequest, onFocusRequestHandled, focusId, onFocus, onOutlineDrag, onOutlineDrop,
  health, limits, levelOf,
}: Props) {
  /* ── what's on the canvas: the focused manager's team, or every top-level person ── */
  const focusTreeNode = useMemo(
    () => (focusId === null ? null : findTreeNode(allRoots, focusId)),
    [allRoots, focusId],
  );
  const roots = useMemo(
    () => (focusTreeNode ? [focusTreeNode] : allRoots),
    [focusTreeNode, allRoots],
  );

  /* ── zoom / pan ── */
  const {
    transform, viewportRef, spaceHeldRef,
    handleViewportMouseDown, handleDragStartCapture,
    zoomIn, zoomOut, resetTransform, fitToView, centerOn,
  } = useCanvasTransform();

  /* ── positions (absolute canvas coords per node) ── */
  const [positions, setPositions] = useState<Map<number, { x: number; y: number }>>(new Map());
  /** Teams opened in place. Everything else below the focused manager starts closed. */
  const [expanded, setExpanded]    = useState<Set<number>>(new Set());
  const [draggingNodeId, setDraggingNodeId] = useState<number | null>(null);
  const [reparentMode, setReparentMode]     = useState(false);
  const [dropTargetId, setDropTargetId]     = useState<number | null>(null);
  const [isAnimating, setIsAnimating]       = useState(false);
  const [highlightNodeId, setHighlightNodeId] = useState<number | null>(null);
  /** The opening zoom has been applied; anything that pans must wait for it. */
  const [initialFitDone, setInitialFitDone] = useState(false);
  /** Cursor chip shown while a card is dragged over an outline row. */
  const [outlineChip, setOutlineChip] = useState<{ x: number; y: number } | null>(null);

  const cardRefs          = useRef<Map<number, HTMLDivElement>>(new Map());
  const dragRef           = useRef<DragState | null>(null);
  const transformRef      = useRef(transform);
  const dropTargetIdRef   = useRef<number | null>(null);
  const pendingOrganize   = useRef(false);
  const hasInitialLayout  = useRef(false);
  const hasInitialFit     = useRef(false);

  transformRef.current    = transform;
  dropTargetIdRef.current = dropTargetId;

  /* ── closed teams: every manager on the canvas except the focus and those opened in place ── */
  const collapsed = useMemo(() => {
    const ids = new Set<number>();
    (function walk(nodes: PlaygroundTreeNode[]) {
      for (const tn of nodes) {
        const id = tn.node.id!;
        if (tn.children.length === 0) continue;
        if (id === focusId || expanded.has(id)) walk(tn.children);
        else ids.add(id);
      }
    })(roots);
    return ids;
  }, [roots, focusId, expanded]);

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

  /* ── pulse a card with the gold highlight ring ── */
  const highlightTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashCard = useCallback((id: number) => {
    setHighlightNodeId(id);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightNodeId(null), HIGHLIGHT_MS);
  }, []);

  /*
   * ── bring a node into view after a reparent made outside the canvas (the drawer's
   * picker) or a search in the outline. If the person is on the canvas, centre and
   * highlight them; if only their (closed) manager is, pulse the manager. Teams are
   * never opened for this — the outline shows where someone went when it's off-canvas.
   */
  const handledFocusSeq = useRef<number | null>(null);
  useEffect(() => {
    const req = focusRequest;
    if (!req || handledFocusSeq.current === req.seq) return;

    // Wait for the reparent to show up in the data.
    const node = allNodes.find(n => n.id === req.nodeId);
    if (!node || node.parentNodeId !== req.expectedParentId) return;
    if (autoLayout.size === 0 || !initialFitDone) return;

    handledFocusSeq.current = req.seq;
    setIsAnimating(true);
    setPositions(new Map(autoLayout));
    setTimeout(() => setIsAnimating(false), 350);

    const shown = visibleNodeIds.has(req.nodeId)
      ? req.nodeId
      : node.parentNodeId !== null && visibleNodeIds.has(node.parentNodeId) ? node.parentNodeId : null;
    if (shown !== null) {
      const p = autoLayout.get(shown);
      if (p) centerOn(p.x + CARD_WIDTH / 2, p.y + CARD_HEIGHT_EST / 2);
      flashCard(shown);
    }
    onFocusRequestHandled?.();
  }, [focusRequest, allNodes, autoLayout, visibleNodeIds, centerOn, flashCard, onFocusRequestHandled, initialFitDone]);

  useEffect(() => () => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);

  /* ── collapse / expand ── */
  const toggleCollapse = useCallback((id: number) => {
    setExpanded(prev => {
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
  const allNodesRef  = useRef(allNodes);    allNodesRef.current  = allNodes;
  const onSelectRef  = useRef(onSelectNode); onSelectRef.current = onSelectNode;
  const onOutlineDragRef = useRef(onOutlineDrag); onOutlineDragRef.current = onOutlineDrag;
  const onOutlineDropRef = useRef(onOutlineDrop); onOutlineDropRef.current = onOutlineDrop;
  const flashCardRef = useRef(flashCard);   flashCardRef.current = flashCard;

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
      subtree: subtreeIds(nodeId, allNodesRef.current),
      hasMoved: false,
      outlineTarget: undefined,
    };
    setDraggingNodeId(nodeId);
    setReparentMode(e.altKey);
  }, [spaceHeldRef]);

  /* ── global mouse-move / mouse-up for card drag ── */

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

        // Detect an outline row, or a card, under the cursor for drop-to-reparent
        // (look through the dragged subtree).
        const excludeIds = new Set([d.nodeId, ...d.descendantIds]);
        const elements = document.elementsFromPoint(e.clientX, e.clientY);
        let targetId: number | null = null;
        let outlineTarget: number | null | undefined = undefined;
        for (const el of elements) {
          const rowEl = el.closest(`[${OUTLINE_DROP_ATTR}]`);
          if (rowEl) {
            const raw = rowEl.getAttribute(OUTLINE_DROP_ATTR);
            const rid = raw === 'top' ? null : Number(raw);
            // Never onto yourself or anyone under you, even people hidden on the canvas.
            if (rid === null || !d.subtree.has(rid)) outlineTarget = rid;
            break;
          }
          const cardEl = el.closest('[data-node-id]');
          if (!cardEl) continue;
          const nid = Number(cardEl.getAttribute('data-node-id'));
          if (!excludeIds.has(nid)) { targetId = nid; break; }
        }
        setDropTargetId(targetId);
        setOutlineChip(outlineTarget !== undefined ? { x: e.clientX, y: e.clientY } : null);
        if (outlineTarget !== d.outlineTarget || !d.hasReported) {
          d.outlineTarget = outlineTarget;
          d.hasReported = true;
          onOutlineDragRef.current?.({ draggedId: d.nodeId, targetId: outlineTarget });
        }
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
        onOutlineDragRef.current?.(null);
        const tid = dropTargetIdRef.current;
        if (d.outlineTarget !== undefined) {
          // Dropped on an outline row → move to that team (or the top level)
          pendingOrganize.current = true;
          onOutlineDropRef.current?.(d.nodeId, d.outlineTarget);
        } else if (tid !== null && tid > 0) {
          // Dropped on another card → reparent. A closed manager stays closed;
          // their card pulses and their count goes up instead.
          await reparentNode(d.nodeId, tid);
          pendingOrganize.current = true;
          if (collapsedRef.current.has(tid) || !rootsHaveChildren(rootsRef.current, tid)) {
            flashCardRef.current(tid);
          }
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
      setOutlineChip(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  /* ── initial fit-to-view ── */
  useEffect(() => {
    if (!hasInitialFit.current && positions.size > 0 && canvasBounds.width > 0) {
      hasInitialFit.current = true;
      // Open at a readable size: never zoom past 100%, and never shrink below
      // READABLE_MIN_SCALE just to squeeze a wide team in.
      requestAnimationFrame(() => {
        fitToView(canvasBounds.width, canvasBounds.height, canvasBounds.minX, canvasBounds.minY,
          { minScale: READABLE_MIN_SCALE, maxScale: 1, padding: 32 });
        setInitialFitDone(true);
      });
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
        className="relative"
        style={{ height: '100%', minHeight: '400px', overflow: 'hidden' }}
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
      className="relative"
      style={{
        height: '100%',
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
                  isFocusRoot={nid === focusId}
                  level={levelOf(node)}
                  health={health.managers.get(nid)}
                  limits={limits}
                  descendantCount={tn ? countDescendants(tn) : 0}
                  onToggleCollapse={toggleCollapse}
                  onFocus={onFocus}
                  onMouseDown={handleCardMouseDown}
                  setCardRef={setCardRef}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Cursor chip while dragging over the outline (the card itself is clipped to the canvas) */}
      {outlineChip && draggingNodeId !== null && (
        <div
          className="pointer-events-none fixed z-50 rounded-md px-2.5 py-1 text-xs font-medium"
          style={{
            left: outlineChip.x + 14, top: outlineChip.y + 10,
            background: 'var(--color-paper)', color: 'var(--color-walnut)',
            border: '1px solid var(--color-moss)', boxShadow: '0 4px 14px rgba(0,0,0,0.14)',
          }}
        >
          {allNodes.find(n => n.id === draggingNodeId)?.label}
        </div>
      )}

      {/* Health strip: the focused team, or the whole scenario */}
      <HealthStrip
        focusNode={focusTreeNode?.node ?? null}
        health={health}
        limits={limits}
      />

      {/* Up a level */}
      {focusId !== null && (() => {
        const parentId = focusTreeNode?.node.parentNodeId ?? null;
        const parent = parentId !== null ? allNodes.find(n => n.id === parentId) : undefined;
        return (
          <button
            onMouseDown={e => e.stopPropagation()}
            onClick={() => onFocus(parent ? parentId : null)}
            className="absolute top-14 left-1/2 -translate-x-1/2 z-20 rounded-full px-3 py-1 text-xs transition-colors cursor-pointer hover:text-walnut"
            style={{
              background: 'var(--color-paper)', color: 'var(--color-warm-gray)',
              border: '1px dashed var(--color-border)',
            }}
          >
            ↑ {parent ? `${parent.label}'s team` : 'Top level'}
          </button>
        );
      })()}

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
      <div className="absolute bottom-4 left-4 z-20 cs-mono text-[10px] select-none pointer-events-none"
        style={{ color: 'var(--color-mist)', maxWidth: 'calc(100% - 330px)' }}>
        Drop on a card or an outline name to change manager · ⌥-drag for top level · Space-drag to pan
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   OrgCard — individual person card
   ═══════════════════════════════════════════════ */

function OrgCard({
  node, photoMap, isSelected, isHighlighted, isDragging, isReparentSource, isDropTarget,
  hasChildren, isCollapsed, isFocusRoot, descendantCount, level, health, limits,
  onToggleCollapse, onFocus, onMouseDown, setCardRef,
}: {
  level: string | undefined;
  health: ManagerHealth | undefined;
  limits: HealthLimits;
  node: PlaygroundNode;
  photoMap: Map<number, string>;
  isSelected: boolean;
  isHighlighted: boolean;
  isDragging: boolean;
  isReparentSource: boolean;
  isDropTarget: boolean;
  hasChildren: boolean;
  isCollapsed: boolean;
  isFocusRoot: boolean;
  descendantCount: number;
  onToggleCollapse: (id: number) => void;
  onFocus: (id: number) => void;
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
      className="relative flex flex-col items-center text-center rounded-lg px-4 py-3 transition-shadow"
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

      {isHypothetical && (
        <span className="mt-1 rounded px-1.5 py-0.5 font-mono text-[9px]"
          style={{ background: 'var(--color-mist)', color: 'var(--color-paper)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          New
        </span>
      )}

      <div className="text-xs text-warm-gray mt-0.5 truncate w-full">{node.role}</div>
      {level && (
        <div className="cs-mono mt-0.5 text-[10px] text-ink-2">{levelLabel(level)}</div>
      )}

      {/* Health marks */}
      {health && (health.spanFlag || health.mixFlag) && (
        <div className="absolute top-1.5 right-2 flex gap-1 text-[11px]" title={cardHealthTitle(health, limits)}>
          {health.mixFlag && <span style={{ color: 'var(--color-amber-signal)' }}>◐</span>}
          {health.spanFlag === 'over' && <span style={{ color: 'var(--color-signal)' }}>▲</span>}
          {health.spanFlag === 'under' && <span style={{ color: 'var(--color-amber-signal)' }}>▼</span>}
        </div>
      )}

      {node.charter && (
        <div className="mt-1 text-[11px] leading-snug w-full"
          style={{
            color: 'var(--color-moss)', fontStyle: 'italic',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
          {node.charter}
        </div>
      )}

      {/* Team: size, open in place, focus */}
      {hasChildren && (isFocusRoot ? (
        <span className="mt-2 font-mono text-[10px]"
          style={{ color: 'var(--color-warm-gray)', letterSpacing: '0.04em' }}>
          {peopleLabel(descendantCount)}
        </span>
      ) : (
        <div className="mt-2 flex items-center gap-1">
          <button
            onMouseDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onToggleCollapse(nodeId); }}
            title={isCollapsed ? 'Show their team here' : 'Hide their team'}
            className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-mono transition-colors hover:text-walnut"
            style={{
              background: 'var(--color-cream-card)', color: 'var(--color-warm-gray)',
              border: '1px solid var(--color-border)', cursor: 'pointer', letterSpacing: '0.04em',
            }}
          >
            <span className={`inline-block transition-transform ${isCollapsed ? '' : 'rotate-90'}`} style={{ fontSize: '8px' }}>▶</span>
            {peopleLabel(descendantCount)}
          </button>
          <button
            onMouseDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onFocus(nodeId); }}
            title="Focus on this team"
            aria-label="Focus on this team"
            className="rounded px-1.5 py-0.5 text-[10px] font-mono transition-colors hover:text-walnut hover:border-gold"
            style={{
              background: 'var(--color-cream-card)', color: 'var(--color-warm-gray)',
              border: '1px solid var(--color-border)', cursor: 'pointer', letterSpacing: '0.04em',
            }}
          >
            →
          </button>
        </div>
      ))}
    </div>
  );
}

function peopleLabel(n: number): string {
  return `${n} ${n === 1 ? 'person' : 'people'}`;
}

function cardHealthTitle(h: ManagerHealth, limits: HealthLimits): string {
  const parts: string[] = [];
  if (h.spanFlag === 'over') parts.push(`${h.span} direct reports (more than ${limits.maxSpan})`);
  if (h.spanFlag === 'under') parts.push(`${h.span} direct reports (fewer than ${limits.minSpan})`);
  if (h.mixFlag) parts.push(mixFlagText(h.mixFlag));
  return parts.join(' · ');
}

/* ═══════════════════════════════════════════════
   HealthStrip — span and level mix for what's on the canvas
   ═══════════════════════════════════════════════ */

function HealthStrip({ focusNode, health, limits }: {
  focusNode: PlaygroundNode | null;
  health: ScenarioHealth;
  limits: HealthLimits;
}) {
  const pill = (text: string, color: string, filled = true) => (
    <span className="cs-mono whitespace-nowrap rounded-full px-2 py-px text-[10px]"
      style={{ color, border: `1px solid ${color}`, background: filled ? 'rgba(0,0,0,0.03)' : 'transparent' }}>
      {text}
    </span>
  );

  let left: React.ReactNode;
  let mixLabel: string;
  let mix: number[];
  let mixFlag: React.ReactNode = null;

  if (!focusNode) {
    left = (
      <span className="whitespace-nowrap">
        <b className="text-walnut">Whole scenario</b>
        {health.avgSpan !== null && <> · Avg span {health.avgSpan} · {health.managers.size} {health.managers.size === 1 ? 'manager' : 'managers'}</>}
      </span>
    );
    mixLabel = 'Level mix';
    mix = health.overall;
  } else {
    const h = health.managers.get(focusNode.id!);
    const span = h?.span ?? 0;
    left = (
      <span className="flex items-center gap-2 whitespace-nowrap">
        <span><b className="text-walnut">{focusNode.label}'s team</b> · {span === 0 ? 'No direct reports' : `${span} direct ${span === 1 ? 'report' : 'reports'}`}</span>
        {h?.spanFlag === 'over' && pill(`▲ over ${limits.maxSpan}`, 'var(--color-signal)')}
        {h?.spanFlag === 'under' && pill(`▼ under ${limits.minSpan}`, 'var(--color-amber-signal)')}
        {h && !h.spanFlag && pill('OK', 'var(--color-moss)', false)}
      </span>
    );
    mixLabel = !h || h.isM1 ? 'Level mix' : `Level mix (everyone under ${focusNode.label})`;
    mix = h?.mix ?? [];
    if (h?.mixFlag) mixFlag = pill(`◐ ${mixFlagText(h.mixFlag)}`, 'var(--color-amber-signal)');
  }

  return (
    <div
      data-zoom-controls
      onMouseDown={e => e.stopPropagation()}
      className="absolute top-0 left-0 right-0 z-20 flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 text-xs text-ink-2"
      style={{ background: 'var(--color-paper)', borderBottom: '1px solid var(--color-rule-2)' }}
    >
      {left}
      {mix.length > 0 && mix.some(n => n > 0) && (
        <span className="flex items-center gap-2">
          <span className="whitespace-nowrap">{mixLabel}</span>
          <LevelMixBar counts={mix} width={140} />
          {mixFlag}
        </span>
      )}
    </div>
  );
}
