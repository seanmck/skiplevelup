import { useState } from 'react';
import { usePersonTags, useTagKeys, addTag, removeTag } from '../../db/hooks/useTags';

interface Props {
  personId: number;
}

export function PersonTags({ personId }: Props) {
  const tags = usePersonTags(personId);
  const allTagKeys = useTagKeys();

  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [adding, setAdding] = useState(false);

  async function handleAdd() {
    const key = newKey.trim();
    const value = newValue.trim();
    if (!key || !value) return;
    await addTag(personId, key, value);
    setNewKey('');
    setNewValue('');
    setAdding(false);
  }

  async function handleRemove(tagId: number) {
    await removeTag(tagId);
  }

  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <h3 className="text-sm font-semibold text-walnut">Custom Tags</h3>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut transition-colors"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
          >
            + Add tag
          </button>
        )}
      </div>

      {tags.length === 0 && !adding && (
        <p className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
          No tags yet.
        </p>
      )}

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {tags.map((t) => (
            <span
              key={t.id}
              className="inline-flex items-center gap-1 text-[12px] px-2 py-0.5 rounded"
              style={{
                background: 'var(--color-paper-2)',
                color: 'var(--color-ink)',
                border: '1px solid var(--color-rule)',
              }}
            >
              <span className="cs-mono" style={{ fontSize: '10px', color: 'var(--color-ink-2)' }}>
                {t.key}:
              </span>
              {t.value}
              <button
                type="button"
                onClick={() => t.id !== undefined && handleRemove(t.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--color-ink-2)',
                  cursor: 'pointer',
                  padding: 0,
                  lineHeight: 1,
                  fontSize: '14px',
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {adding && (
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="Key"
            list="tag-key-suggestions"
            className="rounded border border-border bg-cream px-2 py-1 text-sm text-walnut focus:border-gold focus:outline-none"
            style={{ width: '120px' }}
            autoFocus
          />
          <datalist id="tag-key-suggestions">
            {allTagKeys.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          <input
            type="text"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Value"
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            className="rounded border border-border bg-cream px-2 py-1 text-sm text-walnut focus:border-gold focus:outline-none"
            style={{ width: '160px' }}
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!newKey.trim() || !newValue.trim()}
            className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90"
            style={{ opacity: newKey.trim() && newValue.trim() ? 1 : 0.4 }}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => { setAdding(false); setNewKey(''); setNewValue(''); }}
            className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold"
          >
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
