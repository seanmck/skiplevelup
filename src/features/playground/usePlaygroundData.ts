import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { PlaygroundScenario, PlaygroundNode } from '../../types';

/** Map sourcePersonId → photo URL for real people linked in a scenario. */
export function usePersonPhotos(nodes: PlaygroundNode[]): Map<number, string> {
  const sourceIds = nodes
    .filter((n) => n.sourcePersonId !== null)
    .map((n) => n.sourcePersonId!);

  const people = useLiveQuery(async () => {
    if (sourceIds.length === 0) return [];
    return db.people.where('id').anyOf(sourceIds).toArray();
  }, [sourceIds.join(',')]) ?? [];

  const map = new Map<number, string>();
  for (const p of people) {
    if (p.id && p.photo) map.set(p.id, p.photo);
  }
  return map;
}

/** Map sourcePersonId → level for real people linked in a scenario (live from the roster). */
export function usePersonLevels(nodes: PlaygroundNode[]): Map<number, string> {
  const sourceIds = nodes
    .filter((n) => n.sourcePersonId !== null)
    .map((n) => n.sourcePersonId!);

  const people = useLiveQuery(async () => {
    if (sourceIds.length === 0) return [];
    return db.people.where('id').anyOf(sourceIds).toArray();
  }, [sourceIds.join(',')]) ?? [];

  const map = new Map<number, string>();
  for (const p of people) {
    if (p.id && p.level) map.set(p.id, p.level);
  }
  return map;
}

/* ── Scenario CRUD ── */

export function useScenarios() {
  return useLiveQuery(async () => {
    const all = await db.playgroundScenarios.toArray();
    return all.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }) ?? [];
}

export function useScenario(id: number | undefined) {
  return useLiveQuery(() => (id ? db.playgroundScenarios.get(id) : undefined), [id]);
}

export async function createScenario(name: string): Promise<number> {
  const now = new Date();

  const scenarioId = await db.playgroundScenarios.add({
    name,
    createdAt: now,
    updatedAt: now,
  } as PlaygroundScenario);

  // Snapshot current org into playground nodes
  const people = await db.people.filter((p) => !p.departed).toArray();

  // Build a map from person.id → playgroundNode.id so we can wire parentNodeId
  const personIdToNodeId = new Map<number, number>();

  // First pass: create nodes without parentNodeId
  const nodeIds: number[] = [];
  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    const nodeId = await db.playgroundNodes.add({
      scenarioId,
      sourcePersonId: p.id ?? null,
      parentNodeId: null,
      label: p.name,
      role: p.role,
      charter: '',
      sortOrder: i,
    } as PlaygroundNode);
    nodeIds.push(nodeId);
    if (p.id) personIdToNodeId.set(p.id, nodeId);
  }

  // Second pass: wire parentNodeId based on managerId
  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    if (p.managerId) {
      const parentNodeId = personIdToNodeId.get(p.managerId);
      if (parentNodeId !== undefined) {
        await db.playgroundNodes.update(nodeIds[i], { parentNodeId });
      }
    }
  }

  return scenarioId;
}

export async function deleteScenario(id: number) {
  await db.transaction('rw', db.playgroundScenarios, db.playgroundNodes, async () => {
    await db.playgroundNodes.where('scenarioId').equals(id).delete();
    await db.playgroundScenarios.delete(id);
  });
}

export async function renameScenario(id: number, name: string) {
  await db.playgroundScenarios.update(id, { name, updatedAt: new Date() });
}

/* ── Node CRUD ── */

/**
 * Nodes for a scenario, minus anyone who has left the team since it was created.
 *
 * Roster-linked nodes whose person is departed (or no longer exists) are hidden, and
 * their reports are shown under the nearest remaining manager. Nothing is deleted, so
 * restoring a departed person brings their card back. Re-renders when people change.
 */
export function usePlaygroundNodes(scenarioId: number | undefined) {
  return useLiveQuery(async () => {
    if (!scenarioId) return [];
    const nodes = await db.playgroundNodes.where('scenarioId').equals(scenarioId).toArray();
    const sourceIds = [...new Set(
      nodes.flatMap((n) => (n.sourcePersonId !== null ? [n.sourcePersonId] : [])),
    )];
    const people = await db.people.bulkGet(sourceIds);
    const activePersonIds = new Set<number>();
    for (const p of people) {
      if (p?.id !== undefined && !p.departed) activePersonIds.add(p.id);
    }
    return withoutDepartedPeople(nodes, activePersonIds);
  }, [scenarioId]) ?? [];
}

/**
 * Drop roster-linked nodes whose person isn't in `activePersonIds`, re-pointing each
 * remaining node's parent at its nearest ancestor that is still present.
 */
export function withoutDepartedPeople(
  nodes: PlaygroundNode[],
  activePersonIds: Set<number>,
): PlaygroundNode[] {
  const byId = new Map<number, PlaygroundNode>();
  for (const n of nodes) if (n.id !== undefined) byId.set(n.id, n);

  const isGone = (n: PlaygroundNode) =>
    n.sourcePersonId !== null && !activePersonIds.has(n.sourcePersonId);

  if (!nodes.some(isGone)) return nodes;

  const result: PlaygroundNode[] = [];
  for (const n of nodes) {
    if (isGone(n)) continue;
    let parentId = n.parentNodeId;
    const seen = new Set<number>();
    while (parentId !== null) {
      const parent = byId.get(parentId);
      if (!parent || !isGone(parent) || seen.has(parentId)) break;
      seen.add(parentId);
      parentId = parent.parentNodeId;
    }
    result.push(parentId === n.parentNodeId ? n : { ...n, parentNodeId: parentId });
  }
  return result;
}

/** Ids of `nodeId` and everyone below it, using the full (not collapsed) tree. */
export function subtreeIds(nodeId: number, nodes: PlaygroundNode[]): Set<number> {
  const childrenOf = new Map<number, number[]>();
  for (const n of nodes) {
    if (n.id === undefined || n.parentNodeId === null) continue;
    const list = childrenOf.get(n.parentNodeId) ?? [];
    list.push(n.id);
    childrenOf.set(n.parentNodeId, list);
  }
  const ids = new Set<number>([nodeId]);
  const stack = [nodeId];
  while (stack.length) {
    for (const c of childrenOf.get(stack.pop()!) ?? []) {
      if (!ids.has(c)) { ids.add(c); stack.push(c); }
    }
  }
  return ids;
}

export async function reparentNode(nodeId: number, newParentNodeId: number | null) {
  await db.playgroundNodes.update(nodeId, { parentNodeId: newParentNodeId });
  // Touch the scenario updatedAt
  const node = await db.playgroundNodes.get(nodeId);
  if (node) {
    await db.playgroundScenarios.update(node.scenarioId, { updatedAt: new Date() });
  }
}

export async function updateNode(nodeId: number, changes: Partial<Pick<PlaygroundNode, 'label' | 'role' | 'charter' | 'level'>>) {
  await db.playgroundNodes.update(nodeId, changes);
  const node = await db.playgroundNodes.get(nodeId);
  if (node) {
    await db.playgroundScenarios.update(node.scenarioId, { updatedAt: new Date() });
  }
}

export async function addHypotheticalNode(
  scenarioId: number,
  parentNodeId: number | null,
  label: string,
  role: string,
): Promise<number> {
  const count = await db.playgroundNodes.where('scenarioId').equals(scenarioId).count();
  const nodeId = await db.playgroundNodes.add({
    scenarioId,
    sourcePersonId: null,
    parentNodeId,
    label,
    role,
    charter: '',
    sortOrder: count,
  } as PlaygroundNode);
  await db.playgroundScenarios.update(scenarioId, { updatedAt: new Date() });
  return nodeId;
}

export async function removeNode(nodeId: number) {
  const node = await db.playgroundNodes.get(nodeId);
  if (!node) return;

  // Reparent children to this node's parent
  const children = await db.playgroundNodes
    .where('scenarioId').equals(node.scenarioId)
    .filter((n) => n.parentNodeId === nodeId)
    .toArray();

  for (const child of children) {
    if (child.id) {
      await db.playgroundNodes.update(child.id, { parentNodeId: node.parentNodeId });
    }
  }

  await db.playgroundNodes.delete(nodeId);
  await db.playgroundScenarios.update(node.scenarioId, { updatedAt: new Date() });
}

export async function nodeCount(scenarioId: number): Promise<number> {
  return db.playgroundNodes.where('scenarioId').equals(scenarioId).count();
}

/* ── Tree helpers ── */

export interface PlaygroundTreeNode {
  node: PlaygroundNode;
  children: PlaygroundTreeNode[];
}

export function buildPlaygroundTree(nodes: PlaygroundNode[]): PlaygroundTreeNode[] {
  const byId = new Map<number, PlaygroundNode>();
  for (const n of nodes) {
    if (n.id) byId.set(n.id, n);
  }

  const childrenOf = new Map<number | null, PlaygroundNode[]>();
  for (const n of nodes) {
    const key = n.parentNodeId !== null && byId.has(n.parentNodeId) ? n.parentNodeId : null;
    const list = childrenOf.get(key) ?? [];
    list.push(n);
    childrenOf.set(key, list);
  }

  function build(parentId: number | null): PlaygroundTreeNode[] {
    const children = childrenOf.get(parentId) ?? [];
    return children
      .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label))
      .map((node) => ({
        node,
        children: build(node.id ?? -1),
      }));
  }

  return build(null);
}

export function isDescendantOf(nodeId: number, ancestorId: number, nodes: PlaygroundNode[]): boolean {
  const byId = new Map<number, PlaygroundNode>();
  for (const n of nodes) {
    if (n.id) byId.set(n.id, n);
  }

  let current = byId.get(nodeId);
  while (current) {
    if (current.parentNodeId === ancestorId) return true;
    current = current.parentNodeId !== null ? byId.get(current.parentNodeId) : undefined;
  }
  return false;
}
