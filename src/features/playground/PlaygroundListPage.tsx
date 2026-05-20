import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useScenarios, createScenario, deleteScenario } from './usePlaygroundData';
import { EmptyState } from '../../shared/EmptyState';

export function PlaygroundListPage() {
  const scenarios = useScenarios();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  async function handleCreate() {
    const name = newName.trim() || `Scenario ${scenarios.length + 1}`;
    const id = await createScenario(name);
    setCreating(false);
    setNewName('');
    navigate(`/playground/${id}`);
  }

  async function handleDelete(id: number) {
    await deleteScenario(id);
  }

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold text-walnut">Org Playground</h1>
            <p className="mt-1 text-sm text-warm-gray">
              Experiment with hypothetical org structures without changing real data.
            </p>
          </div>
          <button
            onClick={() => setCreating(true)}
            className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            New Scenario
          </button>
        </div>
      </div>

      {creating && (
        <div
          className="mb-6 flex items-center gap-3 rounded-lg border border-border p-4"
          style={{ background: 'var(--color-cream-card)' }}
        >
          <input
            autoFocus
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="Scenario name…"
            className="flex-1 rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          />
          <button
            onClick={handleCreate}
            className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Create
          </button>
          <button
            onClick={() => { setCreating(false); setNewName(''); }}
            className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {scenarios.length === 0 && !creating ? (
        <EmptyState message="No scenarios yet. Create one to start experimenting with org structures." />
      ) : (
        <div className="space-y-2">
          {scenarios.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-lg border border-border px-5 py-4 hover:bg-cream-card transition-colors"
            >
              <button
                onClick={() => navigate(`/playground/${s.id}`)}
                className="flex flex-1 flex-col items-start gap-1 text-left bg-transparent border-none cursor-pointer p-0"
              >
                <span className="font-medium text-walnut">{s.name}</span>
                <span className="text-xs text-warm-gray">
                  Updated {new Date(s.updatedAt).toLocaleDateString('en-US', {
                    month: 'short', day: 'numeric', year: 'numeric',
                  })}
                </span>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(s.id!); }}
                className="rounded px-3 py-1.5 text-xs font-medium text-warm-gray hover:text-signal hover:bg-cream transition-colors"
                title="Delete scenario"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
