import { useState } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useTags, useTagKeys, addTag, removeTagByKeyValue, removeTagsByKey } from '../../db/hooks/useTags';
import { Avatar } from '../../shared/Avatar';

interface Props {
  onClose: () => void;
}

export function CustomTagManager({ onClose }: Props) {
  const people = useActivePeople();
  const tags = useTags();
  const tagKeys = useTagKeys();

  const [activeKey, setActiveKey] = useState<string>(tagKeys[0] ?? '');
  const [newKeyInput, setNewKeyInput] = useState('');
  const [newValueInput, setNewValueInput] = useState('');
  const [selectedPeople, setSelectedPeople] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');

  const valuesForKey = Array.from(
    new Set(tags.filter((t) => t.key === activeKey).map((t) => t.value)),
  ).sort();

  const taggedPeopleForKeyValue = (value: string): Set<number> => {
    const s = new Set<number>();
    for (const t of tags) {
      if (t.key === activeKey && t.value === value) s.add(t.personId);
    }
    return s;
  };

  async function handleCreateKey() {
    const trimmed = newKeyInput.trim();
    if (!trimmed || tagKeys.includes(trimmed)) return;
    setActiveKey(trimmed);
    setNewKeyInput('');
  }

  async function handleAssignTag() {
    if (!activeKey || !newValueInput.trim() || selectedPeople.size === 0) return;
    const value = newValueInput.trim();
    for (const personId of selectedPeople) {
      await addTag(personId, activeKey, value);
    }
    setNewValueInput('');
    setSelectedPeople(new Set());
  }

  async function handleRemovePersonFromTag(personId: number, value: string) {
    await removeTagByKeyValue(personId, activeKey, value);
  }

  async function handleDeleteKey() {
    if (!activeKey) return;
    if (!confirm(`Delete all "${activeKey}" tags? This cannot be undone.`)) return;
    await removeTagsByKey(activeKey);
    setActiveKey(tagKeys.filter((k) => k !== activeKey)[0] ?? '');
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
          Manage Custom Tags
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

      {/* Tag key selector / creator */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="cs-eyebrow">Tag key</span>
        {tagKeys.length > 0 && (
          <select
            value={activeKey}
            onChange={(e) => setActiveKey(e.target.value)}
            className="cs-mono px-3 py-1.5 text-[12px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              color: 'var(--color-ink)',
            }}
          >
            {tagKeys.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newKeyInput}
            onChange={(e) => setNewKeyInput(e.target.value)}
            placeholder="New key…"
            className="cs-mono px-2 py-1 text-[12px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              color: 'var(--color-ink)',
              width: '140px',
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateKey()}
          />
          <button
            type="button"
            onClick={handleCreateKey}
            disabled={!newKeyInput.trim()}
            className="cs-mono text-[11px] px-2 py-1"
            style={{
              background: 'var(--color-ink)',
              color: 'var(--color-paper)',
              border: 'none',
              borderRadius: '3px',
              cursor: newKeyInput.trim() ? 'pointer' : 'default',
              opacity: newKeyInput.trim() ? 1 : 0.4,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
            }}
          >
            Add
          </button>
        </div>
        {activeKey && (
          <button
            type="button"
            onClick={handleDeleteKey}
            className="cs-mono text-[11px]"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-signal)',
              cursor: 'pointer',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
            }}
          >
            Delete key
          </button>
        )}
      </div>

      {/* Existing values for this key */}
      {activeKey && valuesForKey.length > 0 && (
        <div>
          <div className="cs-eyebrow mb-2">Values for "{activeKey}"</div>
          <div className="space-y-2">
            {valuesForKey.map((val) => {
              const tagged = taggedPeopleForKeyValue(val);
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
      {activeKey && (
        <div className="space-y-3" style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '16px' }}>
          <div className="cs-eyebrow">Assign tag</div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newValueInput}
              onChange={(e) => setNewValueInput(e.target.value)}
              placeholder="Tag value…"
              className="cs-mono px-2 py-1 text-[12px]"
              style={{
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                borderRadius: '3px',
                color: 'var(--color-ink)',
                width: '160px',
              }}
            />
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
      )}
    </div>
  );
}
