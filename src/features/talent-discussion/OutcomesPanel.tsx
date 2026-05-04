import { useMemo, useState } from 'react';
import { db } from '../../db/database';
import { useFollowUps } from '../person-view/hooks/useFollowUps';
import { SectionHeading } from './SectionHeading';
import type { FollowUpOwner } from '../../types';

interface Props {
  personId: number;
  cycle: string;
}

export function OutcomesPanel({ personId, cycle }: Props) {
  const { followUps, toggleFollowUp, addFollowUp } = useFollowUps(personId);

  const cycleFollowUps = useMemo(
    () => followUps.filter((f) => f.cycle === cycle),
    [followUps, cycle],
  );

  const [text, setText] = useState('');
  const [owner, setOwner] = useState<FollowUpOwner>('you');

  async function handleAdd() {
    const trimmed = text.trim();
    if (!trimmed) return;
    await addFollowUp(trimmed, owner, cycle);
    setText('');
  }

  async function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      await handleAdd();
    }
  }

  async function handleDelete(id: number) {
    await db.followUps.delete(id);
  }

  return (
    <section>
      <SectionHeading>Outcomes · {cycle}</SectionHeading>

      {cycleFollowUps.length === 0 ? (
        <p className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
          No outcomes captured yet.
        </p>
      ) : (
        <ul className="space-y-px" style={{ background: 'var(--color-rule-2)' }}>
          {cycleFollowUps.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-3 px-3 py-2"
              style={{ background: 'var(--color-paper)' }}
            >
              <button
                onClick={() => f.id !== undefined && toggleFollowUp(f.id)}
                className={`cs-follow-box${f.done ? ' done' : ''}`}
                aria-label={f.done ? 'Mark not done' : 'Mark done'}
              />
              <span
                className="flex-1 text-[13px]"
                style={{
                  color: f.done ? 'var(--color-ink-2)' : 'var(--color-ink)',
                  textDecoration: f.done ? 'line-through' : 'none',
                }}
              >
                {f.text}
              </span>
              <span
                className={`cs-chip ${f.owner === 'you' ? 'cs-chip-cedar' : 'cs-chip-mist'}`}
                style={{ fontSize: '10px', padding: '1px 6px' }}
              >
                {f.owner === 'you' ? 'You' : 'Them'}
              </span>
              <span className="cs-mono" style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>
                {new Date(f.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
              <button
                onClick={() => f.id !== undefined && handleDelete(f.id)}
                className="cs-mono"
                style={{ fontSize: '14px', color: 'var(--color-ink-2)', padding: '0 4px', cursor: 'pointer' }}
                aria-label="Delete outcome"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Add an outcome…"
          className="flex-1 min-w-[240px] text-[13px] px-3 py-2"
          style={{
            background: 'var(--color-paper)',
            border: '1px solid var(--color-rule)',
            borderRadius: '3px',
            color: 'var(--color-ink)',
          }}
        />
        <div
          className="inline-flex"
          style={{ border: '1px solid var(--color-rule)', borderRadius: '3px', overflow: 'hidden' }}
        >
          {(['you', 'them'] as FollowUpOwner[]).map((o) => (
            <button
              key={o}
              onClick={() => setOwner(o)}
              className="cs-mono px-3 py-2 text-[11px]"
              style={{
                background: owner === o ? 'var(--color-ink)' : 'var(--color-paper)',
                color: owner === o ? 'var(--color-paper)' : 'var(--color-ink-2)',
                cursor: 'pointer',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}
            >
              {o === 'you' ? 'You' : 'Them'}
            </button>
          ))}
        </div>
        <button
          onClick={handleAdd}
          disabled={!text.trim()}
          className="cs-mono px-3 py-2 text-[11px]"
          style={{
            background: 'var(--color-moss)',
            color: 'var(--color-paper)',
            border: '1px solid var(--color-moss)',
            borderRadius: '3px',
            cursor: text.trim() ? 'pointer' : 'not-allowed',
            opacity: text.trim() ? 1 : 0.5,
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
          }}
        >
          Add
        </button>
      </div>
    </section>
  );
}
