import { useState, useCallback, useRef, useLayoutEffect } from 'react';
import type { PlaygroundNode } from '../../types';
import { Avatar } from '../../shared/Avatar';
import {
  type PlaygroundTreeNode,
  reparentNode,
  isDescendantOf,
} from './usePlaygroundData';

interface Props {
  roots: PlaygroundTreeNode[];
  allNodes: PlaygroundNode[];
  onSelectNode: (node: PlaygroundNode) => void;
  selectedNodeId: number | null;
  /** Map from sourcePersonId → photo URL */
  photoMap: Map<number, string>;
}

// Connector lines drawn via SVG overlaid on the chart
interface ConnectorLine {
  x1: number; y1: number;
  x2: number; y2: number;
}

export function PlaygroundTree({ roots, allNodes, onSelectNode, selectedNodeId, photoMap }: Props) {
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropTargetId, setDropTargetId] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  // Recompute connector lines whenever tree structure or container changes
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    setContainerSize({ width: rect.width, height: rect.height });

    const newLines: ConnectorLine[] = [];

    function walkTree(treeNodes: PlaygroundTreeNode[]) {
      for (const tn of treeNodes) {
        const parentEl = cardRefs.current.get(tn.node.id!);
        if (!parentEl) continue;
        const pRect = parentEl.getBoundingClientRect();
        const px = pRect.left + pRect.width / 2 - rect.left;
        const py = pRect.top + pRect.height - rect.top;

        for (const child of tn.children) {
          const childEl = cardRefs.current.get(child.node.id!);
          if (!childEl) continue;
          const cRect = childEl.getBoundingClientRect();
          const cx = cRect.left + cRect.width / 2 - rect.left;
          const cy = cRect.top - rect.top;

          // Elbow connector: parent bottom → midpoint → child top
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
  }, [roots, allNodes]);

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
      <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
        No people in this scenario. Add someone to get started.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative overflow-x-auto pb-8"
      style={{ minHeight: '200px' }}
    >
      {/* SVG connector lines */}
      <svg
        className="pointer-events-none absolute inset-0"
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

      {/* Layered tree */}
      <div className="relative" style={{ zIndex: 1 }}>
        {roots.map((root) => (
          <OrgSubtree
            key={root.node.id}
            treeNode={root}
            allNodes={allNodes}
            photoMap={photoMap}
            draggedId={draggedId}
            dropTargetId={dropTargetId}
            selectedNodeId={selectedNodeId}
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
  );
}

/** Recursively renders a centered subtree: parent card on top, children below */
function OrgSubtree({
  treeNode,
  allNodes,
  photoMap,
  draggedId,
  dropTargetId,
  selectedNodeId,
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

  return (
    <div className="flex flex-col items-center">
      <OrgCard
        node={node}
        photoMap={photoMap}
        isDragging={draggedId === nodeId}
        isDropTarget={dropTargetId === nodeId}
        isSelected={selectedNodeId === nodeId}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        onSelectNode={onSelectNode}
        setCardRef={setCardRef}
      />

      {treeNode.children.length > 0 && (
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
      draggable
      onDragStart={(e) => onDragStart(e, nodeId)}
      onDragOver={(e) => onDragOver(e, nodeId)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, nodeId)}
      onDragEnd={onDragEnd}
      onClick={() => onSelectNode(node)}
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
      <div className="mb-2">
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

      {/* Name */}
      <div className="font-medium text-walnut text-sm leading-tight truncate w-full">
        {node.label}
      </div>

      {/* Hypothetical badge */}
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

      {/* Role */}
      <div className="text-xs text-warm-gray mt-0.5 truncate w-full">{node.role}</div>

      {/* Charter */}
      {node.charter && (
        <div
          className="mt-1 text-[11px] leading-snug w-full"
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
    </div>
  );
}
