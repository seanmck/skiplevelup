import { useState, useCallback, useRef, useLayoutEffect, useEffect } from 'react';
import type { PlaygroundNode } from '../../types';
import { Avatar } from '../../shared/Avatar';
import {
  type PlaygroundTreeNode,
  reparentNode,
  isDescendantOf,
} from './usePlaygroundData';
import { useCanvasTransform } from './useCanvasTransform';

interface Props {
  roots: PlaygroundTreeNode[];
  allNodes: PlaygroundNode[];
  onSelectNode: (node: PlaygroundNode) => void;
  selectedNodeId: number | null;
  /** Map from sourcePersonId → photo URL */
  photoMap: Map<number, string>;
}

interface ConnectorLine {
  x1: number; y1: number;
  x2: number; y2: number;
}

function countDescendants(treeNode: PlaygroundTreeNode): number {
  let count = treeNode.children.length;
  for (const child of treeNode.children) {
    count += countDescendants(child);
  }
  return count;
}

export function PlaygroundTree({ roots, allNodes, onSelectNode, selectedNodeId, photoMap }: Props) {
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropTargetId, setDropTargetId] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const {
    transform,
    viewportRef,
    handleViewportMouseDown,
    handleDragStartCapture,
    zoomIn,
    zoomOut,
    resetTransform,
    fitToView,
  } = useCanvasTransform();

  const toggleCollapse = useCallback((id: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Recompute connector lines after layout (accounting for CSS scale transform)
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const el = container;
    const scale = transform.scale;

    const raf = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      setContainerSize({ width: el.scrollWidth, height: el.scrollHeight });

      const newLines: ConnectorLine[] = [];

      function walkTree(treeNodes: PlaygroundTreeNode[]) {
        for (const tn of treeNodes) {
          if (collapsed.has(tn.node.id!)) continue;
          const parentEl = cardRefs.current.get(tn.node.id!);
          if (!parentEl) continue;
          const pRect = parentEl.getBoundingClientRect();
          // Divide screen-space deltas by scale to get local coordinates
          const px = (pRect.left + pRect.width / 2 - rect.left) / scale + el.scrollLeft;
          const py = (pRect.top + pRect.height - rect.top) / scale + el.scrollTop;

          for (const child of tn.children) {
            const childEl = cardRefs.current.get(child.node.id!);
            if (!childEl) continue;
            const cRect = childEl.getBoundingClientRect();
            const cx = (cRect.left + cRect.width / 2 - rect.left) / scale + el.scrollLeft;
            const cy = (cRect.top - rect.top) / scale + el.scrollTop;

            const midY = py + (cy - py) / 2;
            newLines.push({ x1: px, y1: py, x2: px, y2: midY });
            newLines.push({ x1: px, y1: midY, x2: cx, y2: midY });
            newLines.push({ x1: cx, y1: midY, x2: cx, y2: cy });
          }

          walkTree(tn.children);
        }
      }

      walkTree(roots);
      setLines(newLines);
    });

    return () => cancelAnimationFrame(raf);
  }, [roots, allNodes, collapsed, transform.scale]);

  // Auto fit-to-view on initial load
  const hasInitialFit = useRef(false);
  useEffect(() => {
    if (hasInitialFit.current || roots.length === 0) return;
    const raf = requestAnimationFrame(() => {
      const el = containerRef.current;
      if (el && el.scrollWidth > 0 && el.scrollHeight > 0) {
        fitToView(el.scrollWidth, el.scrollHeight);
        hasInitialFit.current = true;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [roots, fitToView]);

  const handleFitToView = useCallback(() => {
    const el = containerRef.current;
    if (el) fitToView(el.scrollWidth, el.scrollHeight);
  }, [fitToView]);

  const setCardRef = useCallback((id: number, el: HTMLDivElement | null) => {
    if (el) cardRefs.current.set(id, el);
    else cardRefs.current.delete(id);
  }, []);

  const handleDragStart = useCallback((e: React.DragEvent, nodeId: number) => {
    setDraggedId(nodeId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(nodeId));
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, targetId: number) => {
    e.preventDefault();
    if (draggedId === null || draggedId === targetId) return;
    if (isDescendantOf(targetId, draggedId, allNodes)) return;
    e.dataTransfer.dropEffect = 'move';
    setDropTargetId(targetId);
  }, [draggedId, allNodes]);

  const handleDragLeave = useCallback(() => {
    setDropTargetId(null);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent, targetId: number) => {
    e.preventDefault();
    setDropTargetId(null);
    if (draggedId === null || draggedId === targetId) return;
    if (isDescendantOf(targetId, draggedId, allNodes)) return;
    await reparentNode(draggedId, targetId);
    setDraggedId(null);
  }, [draggedId, allNodes]);

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDropTargetId(null);
  }, []);

  const handleRootDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedId === null) return;
    await reparentNode(draggedId, null);
    setDraggedId(null);
    setDropTargetId(null);
  }, [draggedId]);

  const handleRootDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTargetId(-1);
  }, []);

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
        <div
          ref={containerRef}
          className="relative pb-8"
          style={{ minHeight: '200px' }}
        >
          {/* SVG connector lines */}
          <svg
            className="pointer-events-none absolute top-0 left-0"
            width={containerSize.width || '100%'}
            height={containerSize.height || '100%'}
            style={{ zIndex: 0 }}
          >
            {lines.map((line, i) => (
              <line
                key={i}
                x1={line.x1} y1={line.y1}
                x2={line.x2} y2={line.y2}
                stroke="var(--color-rule)"
                strokeWidth="1.5"
              />
            ))}
          </svg>

          {/* Top-level managers in a horizontal row */}
          <div className="relative flex items-start justify-center gap-8 flex-wrap" style={{ zIndex: 1 }}>
            {roots.map((root) => (
              <div key={root.node.id} className="flex flex-col items-center">
                <OrgCard
                  node={root.node}
                  photoMap={photoMap}
                  isDragging={draggedId === root.node.id}
                  isDropTarget={dropTargetId === root.node.id}
                  isSelected={selectedNodeId === root.node.id}
                  hasChildren={root.children.length > 0}
                  isCollapsed={collapsed.has(root.node.id!)}
                  descendantCount={countDescendants(root)}
                  onToggleCollapse={toggleCollapse}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onDragEnd={handleDragEnd}
                  onSelectNode={onSelectNode}
                  setCardRef={setCardRef}
                />

                {/* Collapsible subtree */}
                {root.children.length > 0 && !collapsed.has(root.node.id!) && (
                  <div className="flex items-start justify-center gap-4 mt-8">
                    {root.children.map((child) => (
                      <OrgSubtree
                        key={child.node.id}
                        treeNode={child}
                        allNodes={allNodes}
                        photoMap={photoMap}
                        draggedId={draggedId}
                        dropTargetId={dropTargetId}
                        selectedNodeId={selectedNodeId}
                        collapsed={collapsed}
                        onToggleCollapse={toggleCollapse}
                        onDragStart={handleDragStart}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onDragEnd={handleDragEnd}
                        onSelectNode={onSelectNode}
                        setCardRef={setCardRef}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Root drop zone */}
          {draggedId !== null && (
            <div
              onDragOver={handleRootDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleRootDrop}
              className="mt-6 rounded-lg border-2 border-dashed px-4 py-3 text-center text-xs transition-colors"
              style={{
                borderColor: dropTargetId === -1 ? 'var(--color-moss)' : 'var(--color-border)',
                background: dropTargetId === -1 ? 'rgba(63,93,74,0.06)' : 'transparent',
                color: 'var(--color-warm-gray)',
                position: 'relative',
                zIndex: 1,
              }}
            >
              Drop here to make top-level
            </div>
          )}
        </div>
      </div>

      {/* Zoom controls — positioned over the canvas */}
      <div
        data-zoom-controls
        className="absolute bottom-4 right-4 z-20 flex items-center gap-0.5 rounded border border-rule select-none"
        style={{ background: 'var(--color-paper)', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
      >
        <button
          onClick={zoomOut}
          title="Zoom out"
          className="px-2.5 py-1.5 text-sm text-ink-2 hover:bg-paper-2 transition-colors rounded-l cursor-pointer"
        >
          −
        </button>
        <span
          className="cs-mono px-2 py-1.5 text-[11px] text-ink-2"
          style={{ minWidth: '3.5em', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
        >
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          onClick={zoomIn}
          title="Zoom in"
          className="px-2.5 py-1.5 text-sm text-ink-2 hover:bg-paper-2 transition-colors cursor-pointer"
        >
          +
        </button>
        <div className="w-px self-stretch bg-rule" />
        <button
          onClick={handleFitToView}
          title="Fit to view"
          className="px-2 py-1.5 text-[11px] cs-mono text-ink-2 hover:bg-paper-2 transition-colors cursor-pointer"
        >
          FIT
        </button>
        <button
          onClick={resetTransform}
          title="Reset to 100%"
          className="px-2 py-1.5 text-[11px] cs-mono text-ink-2 hover:bg-paper-2 transition-colors rounded-r cursor-pointer"
        >
          1:1
        </button>
      </div>

      {/* Interaction hint */}
      <div className="absolute bottom-4 left-4 z-20 cs-mono text-[10px] select-none pointer-events-none" style={{ color: 'var(--color-mist)' }}>
        Scroll to zoom · Space + drag to pan
      </div>
    </div>
  );
}

/** Recursively renders a centered subtree */
function OrgSubtree({
  treeNode,
  allNodes,
  photoMap,
  draggedId,
  dropTargetId,
  selectedNodeId,
  collapsed,
  onToggleCollapse,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onSelectNode,
  setCardRef,
}: {
  treeNode: PlaygroundTreeNode;
  allNodes: PlaygroundNode[];
  photoMap: Map<number, string>;
  draggedId: number | null;
  dropTargetId: number | null;
  selectedNodeId: number | null;
  collapsed: Set<number>;
  onToggleCollapse: (id: number) => void;
  onDragStart: (e: React.DragEvent, id: number) => void;
  onDragOver: (e: React.DragEvent, id: number) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, id: number) => void;
  onDragEnd: () => void;
  onSelectNode: (node: PlaygroundNode) => void;
  setCardRef: (id: number, el: HTMLDivElement | null) => void;
}) {
  const { node } = treeNode;
  const nodeId = node.id!;
  const isCollapsed = collapsed.has(nodeId);

  return (
    <div className="flex flex-col items-center">
      <OrgCard
        node={node}
        photoMap={photoMap}
        isDragging={draggedId === nodeId}
        isDropTarget={dropTargetId === nodeId}
        isSelected={selectedNodeId === nodeId}
        hasChildren={treeNode.children.length > 0}
        isCollapsed={isCollapsed}
        descendantCount={countDescendants(treeNode)}
        onToggleCollapse={onToggleCollapse}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        onSelectNode={onSelectNode}
        setCardRef={setCardRef}
      />

      {treeNode.children.length > 0 && !isCollapsed && (
        <div className="flex items-start justify-center gap-4 mt-8">
          {treeNode.children.map((child) => (
            <OrgSubtree
              key={child.node.id}
              treeNode={child}
              allNodes={allNodes}
              photoMap={photoMap}
              draggedId={draggedId}
              dropTargetId={dropTargetId}
              selectedNodeId={selectedNodeId}
              collapsed={collapsed}
              onToggleCollapse={onToggleCollapse}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
              onSelectNode={onSelectNode}
              setCardRef={setCardRef}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Individual person card in the org chart */
function OrgCard({
  node,
  photoMap,
  isDragging,
  isDropTarget,
  isSelected,
  hasChildren,
  isCollapsed,
  descendantCount,
  onToggleCollapse,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onSelectNode,
  setCardRef,
}: {
  node: PlaygroundNode;
  photoMap: Map<number, string>;
  isDragging: boolean;
  isDropTarget: boolean;
  isSelected: boolean;
  hasChildren: boolean;
  isCollapsed: boolean;
  descendantCount: number;
  onToggleCollapse: (id: number) => void;
  onDragStart: (e: React.DragEvent, id: number) => void;
  onDragOver: (e: React.DragEvent, id: number) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, id: number) => void;
  onDragEnd: () => void;
  onSelectNode: (node: PlaygroundNode) => void;
  setCardRef: (id: number, el: HTMLDivElement | null) => void;
}) {
  const nodeId = node.id!;
  const isHypothetical = node.sourcePersonId === null;
  const photo = node.sourcePersonId !== null ? photoMap.get(node.sourcePersonId) : undefined;

  return (
    <div
      ref={(el) => setCardRef(nodeId, el)}
      data-org-card
      draggable
      onDragStart={(e) => onDragStart(e, nodeId)}
      onDragOver={(e) => onDragOver(e, nodeId)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, nodeId)}
      onDragEnd={onDragEnd}
      className="flex flex-col items-center text-center rounded-lg px-4 py-3 transition-all cursor-grab active:cursor-grabbing"
      style={{
        width: '160px',
        opacity: isDragging ? 0.35 : 1,
        background: isDropTarget
          ? 'rgba(63,93,74,0.12)'
          : isSelected
            ? 'var(--color-cream-card)'
            : 'var(--color-paper)',
        border: isDropTarget
          ? '2px solid var(--color-moss)'
          : isSelected
            ? '2px solid var(--color-gold)'
            : '1px solid var(--color-border)',
        boxShadow: isSelected
          ? '0 2px 8px rgba(0,0,0,0.08)'
          : '0 1px 3px rgba(0,0,0,0.04)',
      }}
    >
      {/* Photo / Avatar */}
      <div className="mb-2" onClick={() => onSelectNode(node)}>
        {isHypothetical ? (
          <div
            className="flex items-center justify-center rounded-full"
            style={{
              width: '44px',
              height: '44px',
              background: 'var(--color-mist)',
              color: 'var(--color-paper)',
              border: '2px dashed var(--color-warm-gray)',
              fontSize: '16px',
              fontWeight: 600,
            }}
          >
            {node.label.charAt(0).toUpperCase()}
          </div>
        ) : (
          <Avatar name={node.label} photo={photo} size="base" />
        )}
      </div>

      {/* Name — click to open drawer */}
      <div
        className="font-medium text-walnut text-sm leading-tight truncate w-full cursor-pointer"
        onClick={() => onSelectNode(node)}
      >
        {node.label}
      </div>

      {/* Team size badge */}
      {descendantCount > 0 && (
        <span
          className="mt-1 font-mono text-[10px]"
          style={{ color: 'var(--color-warm-gray)', letterSpacing: '0.04em' }}
        >
          {descendantCount} {descendantCount === 1 ? 'report' : 'reports'}
        </span>
      )}

      {isHypothetical && (
        <span
          className="mt-1 rounded px-1.5 py-0.5 font-mono text-[9px]"
          style={{
            background: 'var(--color-mist)',
            color: 'var(--color-paper)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          New
        </span>
      )}

      <div
        className="text-xs text-warm-gray mt-0.5 truncate w-full cursor-pointer"
        onClick={() => onSelectNode(node)}
      >
        {node.role}
      </div>

      {node.charter && (
        <div
          className="mt-1 text-[11px] leading-snug w-full cursor-pointer"
          onClick={() => onSelectNode(node)}
          style={{
            color: 'var(--color-moss)',
            fontStyle: 'italic',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {node.charter}
        </div>
      )}

      {/* Collapse / expand toggle */}
      {hasChildren && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleCollapse(nodeId); }}
          className="mt-2 flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-mono transition-colors"
          style={{
            background: 'var(--color-cream-card)',
            color: 'var(--color-warm-gray)',
            border: '1px solid var(--color-border)',
            cursor: 'pointer',
            letterSpacing: '0.06em',
          }}
        >
          <span className={`inline-block transition-transform ${isCollapsed ? '' : 'rotate-90'}`} style={{ fontSize: '8px' }}>
            ▶
          </span>
          {isCollapsed ? 'Expand' : 'Collapse'}
        </button>
      )}
    </div>
  );
}
