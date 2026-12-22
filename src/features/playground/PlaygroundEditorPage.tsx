import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router';
import {
  useScenario,
  usePlaygroundNodes,
  usePersonPhotos,
  usePersonLevels,
  renameScenario,
  addHypotheticalNode,
  buildPlaygroundTree,
  reparentNode,
} from './usePlaygroundData';
import { PlaygroundTree, type FocusRequest, type OutlineDragState } from './PlaygroundTree';
import { PlaygroundOutline } from './PlaygroundOutline';
import { PlaygroundNodeDrawer } from './PlaygroundNodeDrawer';
import { computeHealth, useHealthLimits } from './playgroundHealth';
import { useManagerDataSettings } from '../../shared/ManagerDataContext';
import type { PlaygroundNode } from '../../types';

const OUTLINE_COLLAPSED_KEY = 'playground.outlineCollapsed';
const FLASH_MS = 1600;

export function PlaygroundEditorPage() {
  const { scenarioId: rawId } = useParams<{ scenarioId: string }>();
  const scenarioId = rawId ? parseInt(rawId, 10) : undefined;
  const scenario = useScenario(scenarioId);
  const nodes = usePlaygroundNodes(scenarioId);
  const photoMap = usePersonPhotos(nodes);
  const roots = useMemo(() => buildPlaygroundTree(nodes), [nodes]);

  /* ── org health: levels (live from the roster for real people), limits, flags ── */
  const personLevels = usePersonLevels(nodes);
  const healthLimits = useHealthLimits();
  const levelOf = useCallback(
    (n: PlaygroundNode) => (n.sourcePersonId !== null ? personLevels.get(n.sourcePersonId) : n.level),
    [personLevels],
  );
  const health = useMemo(
    () => computeHealth(nodes, levelOf, healthLimits),
    [nodes, levelOf, healthLimits],
  );
  // "Hide manager data": a redacted roster manager's level label is hidden (they still count).
  const { hideManagerData, managerIds } = useManagerDataSettings();
  const visibleLevelOf = useCallback((n: PlaygroundNode) => {
    if (hideManagerData && n.sourcePersonId !== null && managerIds.has(n.sourcePersonId)) return undefined;
    return levelOf(n);
  }, [hideManagerData, managerIds, levelOf]);

  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addLabel, setAddLabel] = useState('');
  const [addRole, setAddRole] = useState('');
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  /* ── which team fills the canvas (null = top level) ── */
  // undefined = not chosen yet: open on the top level, or, if there's only one
  // top-level person, on their team.
  const [focusIdState, setFocusId] = useState<number | null | undefined>(undefined);
  const chosenFocus = focusIdState !== undefined
    ? focusIdState
    : roots.length === 1 && roots[0].children.length > 0 ? roots[0].node.id ?? null : null;
  // Fall back to the top level if the focused person is removed or leaves the team.
  const focusId = chosenFocus !== null && nodes.some((n) => n.id === chosenFocus) ? chosenFocus : null;

  /* ── outline ── */
  const [outlineCollapsed, setOutlineCollapsed] = useState(
    () => localStorage.getItem(OUTLINE_COLLAPSED_KEY) === '1',
  );
  const toggleOutline = useCallback(() => {
    setOutlineCollapsed((prev) => {
      localStorage.setItem(OUTLINE_COLLAPSED_KEY, prev ? '0' : '1');
      return !prev;
    });
  }, []);
  const [outlineDrag, setOutlineDrag] = useState<OutlineDragState | null>(null);
  const [flashRow, setFlashRow] = useState<{ id: number | null } | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashOutlineRow = useCallback((id: number | null) => {
    setFlashRow({ id });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashRow(null), FLASH_MS);
  }, []);
  useEffect(() => () => { if (flashTimer.current) clearTimeout(flashTimer.current); }, []);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [editingName]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id!, n])), [nodes]);

  const handleSelectNode = useCallback((node: PlaygroundNode) => {
    setSelectedNodeId(node.id ?? null);
  }, []);

  const requestFocus = useCallback((nodeId: number, expectedParentId: number | null) => {
    setFocusRequest((prev) => ({ nodeId, expectedParentId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);
  const clearFocusRequest = useCallback(() => setFocusRequest(null), []);

  const handleReparented = useCallback((nodeId: number, newParentNodeId: number | null) => {
    requestFocus(nodeId, newParentNodeId);
    flashOutlineRow(newParentNodeId);
  }, [requestFocus, flashOutlineRow]);

  const handleOutlineDrop = useCallback(async (nodeId: number, targetId: number | null) => {
    await reparentNode(nodeId, targetId);
    flashOutlineRow(targetId);
  }, [flashOutlineRow]);

  /** Show someone on the canvas: focus their manager's team and highlight their card. */
  const handleReveal = useCallback((nodeId: number) => {
    const parentId = byId.get(nodeId)?.parentNodeId ?? null;
    const parent = parentId !== null && byId.has(parentId) ? parentId : null;
    setFocusId(parent);
    requestFocus(nodeId, byId.get(nodeId)?.parentNodeId ?? null);
  }, [byId, requestFocus]);

  /* ── breadcrumb: top level › … › focused manager ── */
  const trail = useMemo(() => {
    const out: PlaygroundNode[] = [];
    for (let id = focusId, guard = 0; id !== null && guard < nodes.length; guard++) {
      const n = byId.get(id);
      if (!n) break;
      out.unshift(n);
      id = n.parentNodeId;
    }
    return out;
  }, [focusId, byId, nodes.length]);

  function startRename() {
    if (!scenario) return;
    setNameValue(scenario.name);
    setEditingName(true);
  }

  async function commitRename() {
    if (!scenarioId || !nameValue.trim()) return;
    await renameScenario(scenarioId, nameValue.trim());
    setEditingName(false);
  }

  async function handleAddPerson() {
    if (!scenarioId || !addLabel.trim()) return;
    await addHypotheticalNode(scenarioId, focusId, addLabel.trim(), addRole.trim() || 'TBD');
    setAddLabel('');
    setAddRole('');
    setShowAddForm(false);
  }

  if (!scenario) {
    return (
      <div className="text-center text-warm-gray py-16">
        <p className="text-lg">Scenario not found.</p>
        <Link to="/playground" className="mt-4 inline-block text-sm text-walnut underline">
          Back to Org Playground
        </Link>
      </div>
    );
  }

  const focusName = trail.length > 0 ? trail[trail.length - 1].label : null;

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 150px)', minHeight: '480px' }}>
      {/* Slim header: back · name · breadcrumb · add */}
      <div className="mb-3 flex flex-shrink-0 items-center gap-4">
        <Link to="/playground" className="text-sm text-warm-gray hover:text-walnut transition-colors whitespace-nowrap">
          ← Scenarios
        </Link>
        {editingName ? (
          <input
            ref={nameInputRef}
            type="text"
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setEditingName(false);
            }}
            onBlur={commitRename}
            className="text-xl font-bold text-walnut bg-transparent border-b-2 border-gold focus:outline-none"
          />
        ) : (
          <h1
            className="text-xl font-bold text-walnut cursor-pointer hover:underline decoration-gold decoration-2 underline-offset-4 whitespace-nowrap"
            onClick={startRename}
            title="Click to rename"
          >
            {scenario.name}
          </h1>
        )}

        <nav className="flex min-w-0 items-center gap-1.5 text-sm text-warm-gray" aria-label="Team">
          <button
            onClick={() => setFocusId(null)}
            className={`whitespace-nowrap transition-colors cursor-pointer ${focusId === null ? 'text-walnut font-medium' : 'hover:text-walnut'}`}
          >
            Top level
          </button>
          {trail.map((n, i) => (
            <span key={n.id} className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden>›</span>
              <button
                onClick={() => setFocusId(n.id!)}
                className={`truncate transition-colors cursor-pointer ${i === trail.length - 1 ? 'text-walnut font-medium' : 'hover:text-walnut'}`}
              >
                {n.label}{i === trail.length - 1 && n.role ? ` — ${n.role}` : ''}
              </button>
            </span>
          ))}
        </nav>

        <div className="ml-auto flex flex-shrink-0 items-center gap-3">
          <span className="cs-mono text-[11px] text-warm-gray whitespace-nowrap">{nodes.length} people</span>
          <button
            onClick={() => setShowAddForm(true)}
            className="rounded-lg border border-border bg-cream-card px-3 py-1.5 text-sm font-medium text-walnut hover:border-gold transition-colors whitespace-nowrap"
          >
            + Add person
          </button>
        </div>
      </div>

      {/* Add person form */}
      {showAddForm && (
        <div
          className="mb-3 flex flex-shrink-0 items-center gap-3 rounded-lg border border-border p-3"
          style={{ background: 'var(--color-cream-card)' }}
        >
          <span className="text-sm text-warm-gray whitespace-nowrap">
            {focusName ? `Add to ${focusName}'s team` : 'Add at top level'}
          </span>
          <input
            autoFocus
            type="text"
            value={addLabel}
            onChange={(e) => setAddLabel(e.target.value)}
            placeholder="Name…"
            className="flex-1 rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          />
          <input
            type="text"
            value={addRole}
            onChange={(e) => setAddRole(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddPerson()}
            placeholder="Role…"
            className="flex-1 rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          />
          <button
            onClick={handleAddPerson}
            disabled={!addLabel.trim()}
            className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors disabled:opacity-50"
          >
            Add
          </button>
          <button
            onClick={() => { setShowAddForm(false); setAddLabel(''); setAddRole(''); }}
            className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Outline + canvas */}
      <div className="flex min-h-0 flex-1 overflow-hidden rounded border border-rule">
        <PlaygroundOutline
          roots={roots}
          focusId={focusId}
          onFocus={setFocusId}
          onReveal={handleReveal}
          collapsed={outlineCollapsed}
          onToggleCollapsed={toggleOutline}
          drag={outlineDrag}
          flashId={flashRow ? flashRow.id : undefined}
          health={health}
          limits={healthLimits}
        />
        <div className="min-w-0 flex-1">
          <PlaygroundTree
            key={focusId ?? 'top'}
            roots={roots}
            allNodes={nodes}
            onSelectNode={handleSelectNode}
            selectedNodeId={selectedNodeId}
            photoMap={photoMap}
            focusRequest={focusRequest}
            onFocusRequestHandled={clearFocusRequest}
            focusId={focusId}
            onFocus={setFocusId}
            onOutlineDrag={setOutlineDrag}
            onOutlineDrop={handleOutlineDrop}
            health={health}
            limits={healthLimits}
            levelOf={visibleLevelOf}
          />
        </div>
      </div>

      {/* Detail drawer */}
      <PlaygroundNodeDrawer
        node={selectedNode}
        allNodes={nodes}
        onClose={() => setSelectedNodeId(null)}
        onReparented={handleReparented}
        level={selectedNode ? visibleLevelOf(selectedNode) : undefined}
        levelHidden={!!selectedNode && levelOf(selectedNode) !== undefined && visibleLevelOf(selectedNode) === undefined}
      />
    </div>
  );
}
