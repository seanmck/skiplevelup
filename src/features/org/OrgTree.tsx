import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Person, Mood } from '../../types';
import { MoodDot } from '../../shared/MoodBadge';
import { Avatar } from '../../shared/Avatar';

interface TreeNode {
  person: Person;
  children: TreeNode[];
}

function buildTree(people: Person[]): TreeNode[] {
  const byId = new Map<number, Person>();
  for (const p of people) {
    if (p.id) byId.set(p.id, p);
  }

  const childrenOf = new Map<number | undefined, Person[]>();
  for (const p of people) {
    const parentId = p.managerId;
    const key = parentId && byId.has(parentId) ? parentId : undefined;
    const list = childrenOf.get(key) ?? [];
    list.push(p);
    childrenOf.set(key, list);
  }

  function build(parentId: number | undefined): TreeNode[] {
    const children = childrenOf.get(parentId) ?? [];
    return children
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((person) => ({
        person,
        children: build(person.id),
      }));
  }

  return build(undefined);
}

function countDescendants(node: TreeNode): number {
  let count = node.children.length;
  for (const child of node.children) {
    count += countDescendants(child);
  }
  return count;
}

function collectAllIds(nodes: TreeNode[]): Set<number> {
  const ids = new Set<number>();
  function walk(node: TreeNode) {
    if (node.person.id && node.children.length > 0) {
      ids.add(node.person.id);
    }
    for (const child of node.children) walk(child);
  }
  for (const n of nodes) walk(n);
  return ids;
}

function collectIdsAtDepth(nodes: TreeNode[], maxDepth: number): Set<number> {
  const ids = new Set<number>();
  function walk(node: TreeNode, depth: number) {
    if (node.person.id && node.children.length > 0 && depth < maxDepth) {
      ids.add(node.person.id);
    }
    for (const child of node.children) walk(child, depth + 1);
  }
  for (const n of nodes) walk(n, 0);
  return ids;
}

export function OrgTree() {
  const people = useActivePeople();
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];

  const latestMoods = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = latestMoods.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      latestMoods.set(mood.personId, mood);
    }
  }

  const roots = useMemo(() => buildTree(people), [people]);

  const defaultExpanded = useMemo(() => collectIdsAtDepth(roots, 2), [roots]);
  const [expanded, setExpanded] = useState<Set<number>>(defaultExpanded);

  function toggleNode(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function expandAll() {
    setExpanded(collectAllIds(roots));
  }

  function collapseAll() {
    setExpanded(new Set());
  }

  if (people.length === 0) {
    return (
      <div>
        <h1 className="mb-8 text-3xl font-bold text-walnut">Org Structure</h1>
        <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
          No people yet. Import your team first.
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-walnut">Org Structure</h1>
          <p className="mt-1 text-sm text-warm-gray">
            {people.length} people &middot; {roots.length} top-level
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={expandAll}
            className="rounded border border-border bg-cream-card px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
          >
            Expand All
          </button>
          <button
            onClick={collapseAll}
            className="rounded border border-border bg-cream-card px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
          >
            Collapse All
          </button>
        </div>
      </div>
      <div className="space-y-1">
        {roots.map((node) => (
          <OrgNode
            key={node.person.id}
            node={node}
            depth={0}
            latestMoods={latestMoods}
            expanded={expanded}
            onToggle={toggleNode}
          />
        ))}
      </div>
    </div>
  );
}

function OrgNode({
  node,
  depth,
  latestMoods,
  expanded,
  onToggle,
}: {
  node: TreeNode;
  depth: number;
  latestMoods: Map<number, Mood>;
  expanded: Set<number>;
  onToggle: (id: number) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expanded.has(node.person.id!);
  const descendantCount = countDescendants(node);
  const mood = latestMoods.get(node.person.id!);

  return (
    <div>
      <div
        className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-cream-card transition-colors"
        style={{ paddingLeft: `${depth * 24 + 12}px` }}
      >
        {hasChildren ? (
          <button
            onClick={() => onToggle(node.person.id!)}
            className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-warm-gray hover:text-walnut transition-colors"
          >
            <span className={`text-xs transition-transform ${isExpanded ? 'rotate-90' : ''}`}>
              &#9654;
            </span>
          </button>
        ) : (
          <span className="w-5 flex-shrink-0" />
        )}

        <Link
          to={`/person/${node.person.id}`}
          className="flex flex-1 items-center gap-3 min-w-0"
        >
          <Avatar name={node.person.name} photo={node.person.photo} size="sm" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-medium text-walnut truncate">
              {node.person.name}
            </span>
            {mood && <MoodDot score={mood.score} />}
            {node.person.level && (
              <span className="rounded border border-border bg-cream px-1.5 py-0.5 font-mono text-[10px] text-walnut">
                {node.person.level}
              </span>
            )}
          </div>
          <span className="ml-auto text-sm text-warm-gray truncate">
            {node.person.role}
          </span>
          {hasChildren && (
            <span className="flex-shrink-0 font-mono text-[11px] text-warm-gray/60">
              {descendantCount}
            </span>
          )}
        </Link>
      </div>

      {isExpanded && hasChildren && (
        <div>
          {node.children.map((child) => (
            <OrgNode
              key={child.person.id}
              node={child}
              depth={depth + 1}
              latestMoods={latestMoods}
              expanded={expanded}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}
