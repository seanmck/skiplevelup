import { useMemo } from 'react';
import { Link } from 'react-router';
import type { Person, TalentDiscussion } from '../../types';
import { Avatar } from '../../shared/Avatar';
import { Drawer } from '../../shared/Drawer';
import { levelLabel } from '../talent-discussion/segments';

export interface BucketSelection {
  /** Stable id for change detection (e.g. "velocity:stalled"). */
  id: string;
  /** Eyebrow group, e.g. "Velocity". */
  category: string;
  /** Specific bucket label, e.g. "Stalled". */
  label: string;
  personIds: number[];
}

interface Props {
  selection: BucketSelection | null;
  onClose: () => void;
  allPeople: Person[];
  tdMap: Map<number, TalentDiscussion>;
}

const RISK_TONE: Record<string, string> = {
  high: 'cs-chip-signal',
  medium: 'cs-chip-cedar',
};

export function BucketDrawer({ selection, onClose, allPeople, tdMap }: Props) {
  const peopleById = useMemo(() => {
    const m = new Map<number, Person>();
    for (const p of allPeople) {
      if (p.id !== undefined) m.set(p.id, p);
    }
    return m;
  }, [allPeople]);

  const sorted = useMemo(() => {
    if (!selection) return [];
    const list = selection.personIds
      .map((id) => peopleById.get(id))
      .filter((p): p is Person => p !== undefined);
    list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [selection, peopleById]);

  const count = selection?.personIds.length ?? 0;

  return (
    <Drawer
      open={!!selection}
      onClose={onClose}
      eyebrow={selection ? `${selection.category} · ${count} ${count === 1 ? 'person' : 'people'}` : ''}
      title={selection?.label ?? ''}
    >
      {sorted.length === 0 ? (
        <div className="px-5 py-8 text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
          No people in this bucket.
        </div>
      ) : (
        <ul className="px-2 py-2 space-y-px">
          {sorted.map((p) => {
            const id = p.id!;
            const td = tdMap.get(id);
            const risk = td?.retentionRisk ?? p.retentionRisk;
            const manager = p.managerId !== undefined ? peopleById.get(p.managerId) : undefined;
            return (
              <li key={id}>
                <Link
                  to={`/person/${id}`}
                  onClick={onClose}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-[2px] transition-colors hover:bg-[var(--color-paper-2)]"
                  style={{ textDecoration: 'none' }}
                >
                  <Avatar name={p.name} photo={p.photo} size="md" />
                  <span className="flex-1 min-w-0">
                    <span
                      className="block text-[13px] font-medium truncate"
                      style={{ color: 'var(--color-ink)' }}
                    >
                      {p.name}
                    </span>
                    <span
                      className="block text-[11px] truncate"
                      style={{ color: 'var(--color-ink-2)' }}
                    >
                      {[p.level ? levelLabel(p.level) : null, manager?.name ?? 'No manager']
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  {risk === 'high' && (
                    <span className={`cs-chip ${RISK_TONE.high}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                      High
                    </span>
                  )}
                  {risk === 'medium' && (
                    <span className={`cs-chip ${RISK_TONE.medium}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                      Med
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
