import { useState } from 'react';
import { usePersonTags, useDistinctTagValues, addTag, removeTag } from '../../db/hooks/useTags';

interface Props {
  personId: number;
}

export function PersonTags({ personId }: Props) {
  const tags = usePersonTags(personId);
  const allValues = useDistinctTagValues();

  const [newValue, setNewValue] = useState('');
  const [adding, setAdding] = useState(false);

  async function handleAdd() {
    const value = newValue.trim();
    if (!value) return;
    await addTag(personId, value);
    setNewValue('');
    setAdding(false);
  }

  async function handleRemove(tagId: number) {
    await removeTag(tagId);
  }

  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <h3 className="text-sm font-semibold text-walnut">Tags</h3>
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
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Tag…"
            list="tag-suggestions"
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            className="rounded border border-border bg-cream px-2 py-1 text-sm text-walnut focus:border-gold focus:outline-none"
            style={{ width: '180px' }}
            autoFocus
          />
          <datalist id="tag-suggestions">
            {allValues.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!newValue.trim()}
            className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90"
            style={{ opacity: newValue.trim() ? 1 : 0.4 }}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => { setAdding(false); setNewValue(''); }}
            className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold"
          >
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
