import { useState } from 'react';
import type { FollowUp, FollowUpOwner } from '../../types';

export function OpenFollowUps({
  followUps,
  onToggle,
  onAdd,
}: {
  followUps: FollowUp[];
  onToggle: (id: number) => void;
  onAdd: (text: string, owner: FollowUpOwner) => void;
}) {
  const [newText, setNewText] = useState('');
  const [newOwner, setNewOwner] = useState<FollowUpOwner>('you');
  const [showAdd, setShowAdd] = useState(false);

  const openItems = followUps.filter((f) => !f.done);
  const doneItems = followUps.filter((f) => f.done);

  function handleAdd() {
    if (!newText.trim()) return;
    onAdd(newText.trim(), newOwner);
    setNewText('');
    setShowAdd(false);
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Follow-ups
          {openItems.length > 0 && (
            <span className="ml-1 normal-case tracking-normal text-warm-gray/60">
              ({openItems.length} open)
            </span>
          )}
        </h3>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="text-xs font-medium text-gold hover:text-walnut transition-colors"
        >
          + Add
        </button>
      </div>

      {showAdd && (
        <div className="mb-4 flex gap-2">
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="New follow-up..."
            className="flex-1 rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            autoFocus
          />
          <select
            value={newOwner}
            onChange={(e) => setNewOwner(e.target.value as FollowUpOwner)}
            className="rounded-lg border border-border bg-cream px-2 py-2 text-sm text-walnut"
          >
            <option value="you">You</option>
            <option value="them">Them</option>
          </select>
          <button
            onClick={handleAdd}
            className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90"
          >
            Add
          </button>
        </div>
      )}

      {followUps.length === 0 ? null : (
        <div className="space-y-2">
          {openItems.map((item) => (
            <FollowUpRow key={item.id} item={item} onToggle={onToggle} />
          ))}
          {doneItems.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-warm-gray/60 hover:text-warm-gray">
                {doneItems.length} completed
              </summary>
              <div className="mt-2 space-y-2">
                {doneItems.map((item) => (
                  <FollowUpRow key={item.id} item={item} onToggle={onToggle} />
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function FollowUpRow({
  item,
  onToggle,
}: {
  item: FollowUp;
  onToggle: (id: number) => void;
}) {
  return (
    <label className="flex items-start gap-2.5 text-sm">
      <input
        type="checkbox"
        checked={item.done}
        onChange={() => onToggle(item.id!)}
        className="mt-0.5 h-4 w-4 rounded border-border accent-walnut"
      />
      <span className={item.done ? 'text-warm-gray/50 line-through' : 'text-walnut'}>
        {item.text}
      </span>
      <span
        className={`ml-auto flex-shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] ${
          item.owner === 'you'
            ? 'border-gold/40 text-gold'
            : 'border-border text-warm-gray'
        }`}
      >
        {item.owner === 'you' ? 'You' : 'Them'}
      </span>
    </label>
  );
}
