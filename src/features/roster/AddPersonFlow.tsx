import { useState } from 'react';
import { addPerson } from '../../db/hooks/usePeople';

export function AddPersonFlow({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [team, setTeam] = useState('');

  async function handleSave() {
    if (!name.trim()) return;
    await addPerson({
      name: name.trim(),
      role: role.trim() || 'Unknown',
      team: team.trim(),
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-walnut/30">
      <div className="mx-4 w-full max-w-md rounded-lg border border-border bg-cream p-6 shadow-[0_4px_12px_rgba(44,36,24,0.12)]">
        <h2 className="mb-4 text-xl font-bold text-walnut">Add Person</h2>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              placeholder="Full name"
              className="w-full rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Role
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g., Senior Software Engineer"
              className="w-full rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Team
            </label>
            <input
              type="text"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="e.g., Platform"
              className="w-full rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            />
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 disabled:opacity-40 transition-colors"
          >
            Add
          </button>
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
