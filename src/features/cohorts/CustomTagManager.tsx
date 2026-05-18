import { useState } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useTags, addTag, removeTagByValue } from '../../db/hooks/useTags';
import { Avatar } from '../../shared/Avatar';

interface Props {
  onClose: () => void;
}

export function CustomTagManager({ onClose }: Props) {
  const people = useActivePeople();
  const tags = useTags();

  const [newValueInput, setNewValueInput] = useState('');
  const [selectedPeople, setSelectedPeople] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');

  const distinctValues = Array.from(new Set(tags.map((t) => t.value))).sort();

  const taggedPeopleForValue = (value: string): Set<number> => {
    const s = new Set<number>();
    for (const t of tags) {
      if (t.value === value) s.add(t.personId);
    }
    return s;
  };

  async function handleAssignTag() {
    if (!newValueInput.trim() || selectedPeople.size === 0) return;
    const value = newValueInput.trim();
    for (const personId of selectedPeople) {
      await addTag(personId, value);
    }
    setNewValueInput('');
    setSelectedPeople(new Set());
  }

  async function handleRemovePersonFromTag(personId: number, value: string) {
    await removeTagByValue(personId, value);
  }

  function togglePerson(id: number) {
    setSelectedPeople((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const filteredPeople = search.trim()
    ? people.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : people;

  return (
    <div className="cs-card p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3
          className="cs-display"
          style={{ fontSize: '17px', fontWeight: 600, color: 'var(--color-ink)' }}
        >
          Manage Tags
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="cs-mono text-[11px]"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--color-ink-2)',
            cursor: 'pointer',
            textTransform: 'uppercase',
            letterSpacing: '0.18em',
          }}
        >
          Close
        </button>
      </div>

      {/* Existing tags and their people */}
      {distinctValues.length > 0 && (
        <div>
          <div className="cs-eyebrow mb-2">Current tags</div>
          <div className="space-y-2">
            {distinctValues.map((val) => {
              const tagged = taggedPeopleForValue(val);
              const taggedPeople = people.filter((p) => p.id !== undefined && tagged.has(p.id!));
              return (
                <div key={val} className="flex items-start gap-3">
                  <span
                    className="cs-mono flex-shrink-0 mt-0.5"
                    style={{
                      fontSize: '12px',
                      padding: '2px 8px',
                      borderRadius: '3px',
                      background: 'var(--color-paper-2)',
                      color: 'var(--color-ink)',
                    }}
                  >
                    {val}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {taggedPeople.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded"
                        style={{
                          background: 'var(--color-rule)',
                          color: 'var(--color-ink)',
                        }}
                      >
                        {p.name}
                        <button
                          type="button"
                          onClick={() => handleRemovePersonFromTag(p.id!, val)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--color-ink-2)',
                            cursor: 'pointer',
                            padding: 0,
                            lineHeight: 1,
                            fontSize: '13px',
                          }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Assign tag to people */}
      <div className="space-y-3" style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '16px' }}>
        <div className="cs-eyebrow">Assign tag</div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newValueInput}
            onChange={(e) => setNewValueInput(e.target.value)}
            placeholder="Tag…"
            list="tag-manager-suggestions"
            className="cs-mono px-2 py-1 text-[12px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              color: 'var(--color-ink)',
              width: '180px',
            }}
          />
          <datalist id="tag-manager-suggestions">
            {distinctValues.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <span className="text-[12px]" style={{ color: 'var(--color-ink-2)' }}>
            to {selectedPeople.size} {selectedPeople.size === 1 ? 'person' : 'people'}
          </span>
          <button
            type="button"
            onClick={handleAssignTag}
            disabled={!newValueInput.trim() || selectedPeople.size === 0}
            className="cs-mono text-[11px] px-3 py-1"
            style={{
              background: 'var(--color-ink)',
              color: 'var(--color-paper)',
              border: 'none',
              borderRadius: '3px',
              cursor: newValueInput.trim() && selectedPeople.size > 0 ? 'pointer' : 'default',
              opacity: newValueInput.trim() && selectedPeople.size > 0 ? 1 : 0.4,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
            }}
          >
            Assign
          </button>
        </div>

        {/* People picker */}
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people…"
          className="cs-mono px-2 py-1 text-[12px] w-full"
          style={{
            background: 'var(--color-paper)',
            border: '1px solid var(--color-rule)',
            borderRadius: '3px',
            color: 'var(--color-ink)',
          }}
        />
        <div
          className="space-y-px overflow-y-auto"
          style={{ maxHeight: '240px' }}
        >
          {filteredPeople.map((p) => {
            if (p.id === undefined) return null;
            const checked = selectedPeople.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => togglePerson(p.id!)}
                className="flex w-full items-center gap-2 px-2 py-1.5 rounded text-left transition-colors"
                style={{
                  background: checked ? 'var(--color-paper-2)' : 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <span
                  className="flex h-4 w-4 items-center justify-center flex-shrink-0 rounded-sm"
                  style={{
                    border: `1px solid ${checked ? 'var(--color-ink)' : 'var(--color-rule)'}`,
                    background: checked ? 'var(--color-ink)' : 'transparent',
                    color: 'var(--color-paper)',
                    fontSize: '10px',
                    lineHeight: 1,
                  }}
                >
                  {checked && '✓'}
                </span>
                <Avatar name={p.name} photo={p.photo} size="sm" />
                <span className="text-[13px]" style={{ color: 'var(--color-ink)' }}>
                  {p.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
