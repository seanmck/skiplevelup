import { useState, useCallback, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router';
import {
  useScenario,
  usePlaygroundNodes,
  usePersonPhotos,
  renameScenario,
  addHypotheticalNode,
  buildPlaygroundTree,
} from './usePlaygroundData';
import { PlaygroundTree, type FocusRequest } from './PlaygroundTree';
import { PlaygroundNodeDrawer } from './PlaygroundNodeDrawer';
import type { PlaygroundNode } from '../../types';

export function PlaygroundEditorPage() {
  const { scenarioId: rawId } = useParams<{ scenarioId: string }>();
  const scenarioId = rawId ? parseInt(rawId, 10) : undefined;
  const scenario = useScenario(scenarioId);
  const nodes = usePlaygroundNodes(scenarioId);
  const photoMap = usePersonPhotos(nodes);
  const roots = buildPlaygroundTree(nodes);

  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addLabel, setAddLabel] = useState('');
  const [addRole, setAddRole] = useState('');
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [editingName]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  const handleSelectNode = useCallback((node: PlaygroundNode) => {
    setSelectedNodeId(node.id ?? null);
  }, []);

  const handleReparented = useCallback((nodeId: number, newParentNodeId: number | null) => {
    setFocusRequest((prev) => ({ nodeId, expectedParentId: newParentNodeId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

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
    await addHypotheticalNode(scenarioId, null, addLabel.trim(), addRole.trim() || 'TBD');
    setAddLabel('');
    setAddRole('');
    setShowAddForm(false);
  }

  if (!scenario) {
    return (
      <div className="text-center text-warm-gray py-16">
        <p className="text-lg">Scenario not found.</p>
        <Link to="/playground" className="mt-4 inline-block text-sm text-walnut underline">
          Back to Playground
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <Link to="/playground" className="text-sm text-warm-gray hover:text-walnut transition-colors">
          ← Back to Scenarios
        </Link>

        <div className="mt-3 flex items-end justify-between">
          <div>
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
                className="text-3xl font-bold text-walnut bg-transparent border-b-2 border-gold focus:outline-none"
              />
            ) : (
              <h1
                className="text-3xl font-bold text-walnut cursor-pointer hover:underline decoration-gold decoration-2 underline-offset-4"
                onClick={startRename}
                title="Click to rename"
              >
                {scenario.name}
              </h1>
            )}
            <p className="mt-1 text-sm text-warm-gray">
              {nodes.length} people · Drag a card onto another, or click a card and change “Reports to”
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAddForm(true)}
              className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
            >
              Add Person
            </button>
          </div>
        </div>
      </div>

      {/* Add person form */}
      {showAddForm && (
        <div
          className="mb-6 flex items-center gap-3 rounded-lg border border-border p-4"
          style={{ background: 'var(--color-cream-card)' }}
        >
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

      {/* Tree */}
      <PlaygroundTree
        roots={roots}
        allNodes={nodes}
        onSelectNode={handleSelectNode}
        selectedNodeId={selectedNodeId}
        photoMap={photoMap}
        focusRequest={focusRequest}
      />

      {/* Detail drawer */}
      <PlaygroundNodeDrawer
        node={selectedNode}
        allNodes={nodes}
        onClose={() => setSelectedNodeId(null)}
        onReparented={handleReparented}
      />
    </div>
  );
}
