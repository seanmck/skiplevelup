import { useState } from 'react';
import { Drawer } from '../../shared/Drawer';
import { updateNode, removeNode, reparentNode } from './usePlaygroundData';
import { ManagerPicker } from './ManagerPicker';
import type { PlaygroundNode } from '../../types';

interface Props {
  node: PlaygroundNode | null;
  /** Every node currently in the scenario (departed people already removed). */
  allNodes: PlaygroundNode[];
  onClose: () => void;
  /** Fired after the "Reports to" picker has moved `nodeId` under `newParentNodeId`. */
  onReparented: (nodeId: number, newParentNodeId: number | null) => void;
}

export function PlaygroundNodeDrawer({ node, allNodes, onClose, onReparented }: Props) {
  const [edits, setEdits] = useState<{ label: string; role: string; charter: string } | null>(null);

  // Track which node we're editing so we can reset when the node changes
  const [editingNodeId, setEditingNodeId] = useState<number | null>(null);

  const currentNodeId = node?.id ?? null;
  const needsReset = currentNodeId !== editingNodeId;

  const label = needsReset ? (node?.label ?? '') : (edits?.label ?? '');
  const role = needsReset ? (node?.role ?? '') : (edits?.role ?? '');
  const charter = needsReset ? (node?.charter ?? '') : (edits?.charter ?? '');

  function handleChange(field: 'label' | 'role' | 'charter', value: string) {
    if (needsReset) {
      setEditingNodeId(currentNodeId);
      setEdits({ label: node?.label ?? '', role: node?.role ?? '', charter: node?.charter ?? '', [field]: value });
    } else {
      setEdits((prev) => prev ? { ...prev, [field]: value } : null);
    }
  }

  async function handleSave() {
    if (!node?.id) return;
    await updateNode(node.id, { label, role, charter });
    setEdits(null);
    setEditingNodeId(null);
    onClose();
  }

  /** Picking a manager applies immediately (keeping any unsaved edits) and closes the
   *  drawer so the canvas can show where the person landed. */
  async function handlePickManager(newParentNodeId: number | null) {
    if (!node?.id) return;
    const nodeId = node.id;
    if (!needsReset && edits) await updateNode(nodeId, { label, role, charter });
    await reparentNode(nodeId, newParentNodeId);
    setEdits(null);
    setEditingNodeId(null);
    onClose();
    onReparented(nodeId, newParentNodeId);
  }

  async function handleRemove() {
    if (!node?.id) return;
    await removeNode(node.id);
    setEdits(null);
    setEditingNodeId(null);
    onClose();
  }

  function handleClose() {
    setEdits(null);
    setEditingNodeId(null);
    onClose();
  }

  const isHypothetical = node?.sourcePersonId === null;

  return (
    <Drawer
      open={node !== null}
      onClose={handleClose}
      eyebrow="Playground"
      title={node?.label ?? ''}
    >
      {node && (
        <div className="p-5 space-y-5">
          {/* Source badge */}
          {node.sourcePersonId !== null ? (
            <div
              className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px]"
              style={{
                background: 'var(--color-cream-card)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-warm-gray)',
              }}
            >
              <span>●</span> From roster
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 rounded px-2 py-1 font-mono text-[10px]"
              style={{
                background: 'var(--color-mist)',
                color: 'var(--color-paper)',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Hypothetical
            </div>
          )}

          {/* Name */}
          <div>
            <label className="cs-eyebrow block mb-1.5">Name</label>
            <input
              type="text"
              value={label}
              onChange={(e) => handleChange('label', e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none"
            />
          </div>

          {/* Role */}
          <div>
            <label className="cs-eyebrow block mb-1.5">Role</label>
            <input
              type="text"
              value={role}
              onChange={(e) => handleChange('role', e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none"
            />
          </div>

          {/* Reports to */}
          <ManagerPicker
            key={node.id}
            node={node}
            allNodes={allNodes}
            onPick={handlePickManager}
          />

          {/* Charter */}
          <div>
            <label className="cs-eyebrow block mb-1.5">Charter</label>
            <textarea
              value={charter}
              onChange={(e) => handleChange('charter', e.target.value)}
              rows={4}
              placeholder="Describe this person's charter or area of responsibility…"
              className="w-full rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none resize-y"
            />
            <p className="mt-1 text-[11px] text-warm-gray">
              What is this person responsible for in this scenario?
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleSave}
              className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
            >
              Save
            </button>
            <button
              onClick={handleClose}
              className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
            >
              Cancel
            </button>
            {isHypothetical && (
              <button
                onClick={handleRemove}
                className="ml-auto rounded-lg px-4 py-2 text-sm font-medium text-signal hover:bg-cream transition-colors"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
