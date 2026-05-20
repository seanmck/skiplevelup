import { useState, useCallback, useRef } from 'react';
import type { PlaygroundNode } from '../../types';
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
}

export function PlaygroundTree({ roots, allNodes, onSelectNode, selectedNodeId }: Props) {
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropTargetId, setDropTargetId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(() => {
    const ids = new Set<number>();
    function walk(nodes: PlaygroundTreeNode[], depth: number) {
      for (const n of nodes) {
        if (n.node.id && n.children.length > 0 && depth < 3) {
          ids.add(n.node.id);
        }
        walk(n.children, depth + 1);
      }
    }
    walk(roots, 0);
    return ids;
  });

  const toggleExpand = useCallback((id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleDragStart = useCallback((e: React.DragEvent, nodeId: number) => {
    setDraggedId(nodeId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(nodeId));
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, targetId: number) => {
    e.preventDefault();
    if (draggedId === null || draggedId === targetId) return;
    // Prevent dropping a node onto its own descendant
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
    // Auto-expand the target so user can see the moved node
    setExpanded((prev) => new Set([...prev, targetId]));
    setDraggedId(null);
  }, [draggedId, allNodes]);

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDropTargetId(null);
  }, []);

  // Drop zone for making a node top-level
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
    <div className="space-y-1">
      {roots.map((treeNode) => (
        <PlaygroundTreeNodeRow
          key={treeNode.node.id}
          treeNode={treeNode}
          depth={0}
          expanded={expanded}
          toggleExpand={toggleExpand}
          draggedId={draggedId}
          dropTargetId={dropTargetId}
          selectedNodeId={selectedNodeId}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onDragEnd={handleDragEnd}
          onSelectNode={onSelectNode}
        />
      ))}

      {/* Root drop zone */}
      {draggedId !== null && (
        <div
          onDragOver={handleRootDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleRootDrop}
          className="mt-2 rounded-lg border-2 border-dashed px-4 py-3 text-center text-xs transition-colors"
          style={{
            borderColor: dropTargetId === -1 ? 'var(--color-moss)' : 'var(--color-border)',
            background: dropTargetId === -1 ? 'rgba(63,93,74,0.06)' : 'transparent',
            color: 'var(--color-warm-gray)',
          }}
        >
          Drop here to make top-level
        </div>
      )}
    </div>
  );
}

function PlaygroundTreeNodeRow({
  treeNode,
  depth,
  expanded,
  toggleExpand,
  draggedId,
  dropTargetId,
  selectedNodeId,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onSelectNode,
}: {
  treeNode: PlaygroundTreeNode;
  depth: number;
  expanded: Set<number>;
  toggleExpand: (id: number) => void;
  draggedId: number | null;
  dropTargetId: number | null;
  selectedNodeId: number | null;
  onDragStart: (e: React.DragEvent, id: number) => void;
  onDragOver: (e: React.DragEvent, id: number) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, id: number) => void;
  onDragEnd: () => void;
  onSelectNode: (node: PlaygroundNode) => void;
}) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const { node } = treeNode;
  const nodeId = node.id!;
  const hasChildren = treeNode.children.length > 0;
  const isExpanded = expanded.has(nodeId);
  const isDragging = draggedId === nodeId;
  const isDropTarget = dropTargetId === nodeId;
  const isSelected = selectedNodeId === nodeId;
  const isHypothetical = node.sourcePersonId === null;

  return (
    <div>
      <div
        ref={nodeRef}
        draggable
        onDragStart={(e) => onDragStart(e, nodeId)}
        onDragOver={(e) => onDragOver(e, nodeId)}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, nodeId)}
        onDragEnd={onDragEnd}
        className="flex items-center gap-2 rounded-lg px-3 py-2 transition-colors cursor-grab active:cursor-grabbing"
        style={{
          paddingLeft: `${depth * 24 + 12}px`,
          opacity: isDragging ? 0.4 : 1,
          background: isDropTarget
            ? 'rgba(63,93,74,0.12)'
            : isSelected
              ? 'var(--color-cream-card)'
              : 'transparent',
          outline: isDropTarget ? '2px solid var(--color-moss)' : 'none',
          outlineOffset: '-2px',
          borderRadius: '8px',
        }}
      >
        {/* Expand toggle */}
        {hasChildren ? (
          <button
            onClick={(e) => { e.stopPropagation(); toggleExpand(nodeId); }}
            className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-warm-gray hover:text-walnut transition-colors"
          >
            <span className={`text-xs transition-transform ${isExpanded ? 'rotate-90' : ''}`}>
              &#9654;
            </span>
          </button>
        ) : (
          <span className="w-5 flex-shrink-0" />
        )}

        {/* Node content — click to select */}
        <button
          onClick={() => onSelectNode(node)}
          className="flex flex-1 items-start gap-3 min-w-0 text-left bg-transparent border-none cursor-pointer p-0"
        >
          {/* Avatar placeholder */}
          <div
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium"
            style={{
              background: isHypothetical ? 'var(--color-mist)' : 'var(--color-ink)',
              color: 'var(--color-paper)',
              border: isHypothetical ? '2px dashed var(--color-warm-gray)' : 'none',
            }}
          >
            {node.label.charAt(0).toUpperCase()}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-walnut truncate">{node.label}</span>
              {isHypothetical && (
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[9px]"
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
            </div>
            <div className="text-sm text-warm-gray truncate">{node.role}</div>
            {node.charter && (
              <div
                className="mt-0.5 text-xs truncate"
                style={{ color: 'var(--color-moss)', fontStyle: 'italic' }}
              >
                {node.charter}
              </div>
            )}
          </div>

          {hasChildren && (
            <span className="flex-shrink-0 self-center font-mono text-[11px] text-warm-gray/60">
              {countDescendants(treeNode)}
            </span>
          )}
        </button>
      </div>

      {isExpanded && hasChildren && (
        <div>
          {treeNode.children.map((child) => (
            <PlaygroundTreeNodeRow
              key={child.node.id}
              treeNode={child}
              depth={depth + 1}
              expanded={expanded}
              toggleExpand={toggleExpand}
              draggedId={draggedId}
              dropTargetId={dropTargetId}
              selectedNodeId={selectedNodeId}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
              onSelectNode={onSelectNode}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function countDescendants(treeNode: PlaygroundTreeNode): number {
  let count = treeNode.children.length;
  for (const child of treeNode.children) {
    count += countDescendants(child);
  }
  return count;
}
