import { useMemo } from 'react';
import type { Person, TalentDiscussion } from '../../types';
import { Avatar } from '../../shared/Avatar';
import {
  type Segment,
  SEGMENT_LABEL,
  groupByLevel,
  sortPeopleForAgenda,
} from './segments';

interface Props {
  segment: Segment;
  people: Person[];
  allPeople: Person[];
  tdMap: Map<number, TalentDiscussion>;
  selectedPersonId: number | null;
  onSelect: (personId: number) => void;
  levelDir: 'asc' | 'desc';
  onLevelDirChange: (next: 'asc' | 'desc') => void;
  managerFilter: number | null;
  onManagerFilterChange: (next: number | null) => void;
  timelineFilter: string | null;
  onTimelineFilterChange: (next: string | null) => void;
}

// "2026-03" → "Mar 2026". Falls through unchanged for legacy/free-form values.
function formatTimelineLabel(value: string): string {
  const m = value.match(/^(\d{4})-(\d{1,2})$/);
  if (!m) return value;
  const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

const RISK_TONE: Record<string, string> = {
  high: 'cs-chip-signal',
  medium: 'cs-chip-cedar',
};

export function MeetingAgenda({
  segment,
  people,
  allPeople,
  tdMap,
  selectedPersonId,
  onSelect,
  levelDir,
  onLevelDirChange,
  managerFilter,
  onManagerFilterChange,
  timelineFilter,
  onTimelineFilterChange,
}: Props) {
  const peopleById = useMemo(() => {
    const m = new Map<number, Person>();
    for (const p of allPeople) {
      if (p.id !== undefined) m.set(p.id, p);
    }
    return m;
  }, [allPeople]);

  const managersInSegment = useMemo(() => {
    const ids = new Set<number>();
    for (const p of people) {
      if (p.managerId !== undefined) ids.add(p.managerId);
    }
    const list: { id: number; name: string }[] = [];
    for (const id of ids) {
      const m = peopleById.get(id);
      if (m) list.push({ id, name: m.name });
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [people, peopleById]);

  // Distinct promo timelines among people in this segment, sorted chronologically
  // (YYYY-MM values first, free-form/legacy strings appended).
  const timelinesInSegment = useMemo(() => {
    if (segment !== 'promos') return [];
    const set = new Set<string>();
    for (const p of people) {
      if (p.promoTimeline) set.add(p.promoTimeline);
    }
    return Array.from(set).sort((a, b) => {
      const aIso = /^\d{4}-\d{1,2}$/.test(a);
      const bIso = /^\d{4}-\d{1,2}$/.test(b);
      if (aIso && bIso) return a.localeCompare(b);
      if (aIso) return -1;
      if (bIso) return 1;
      return a.localeCompare(b);
    });
  }, [segment, people]);

  const filtered = useMemo(() => {
    let list = people;
    if (managerFilter !== null) list = list.filter((p) => p.managerId === managerFilter);
    if (timelineFilter !== null) list = list.filter((p) => p.promoTimeline === timelineFilter);
    return list;
  }, [people, managerFilter, timelineFilter]);

  const groups = useMemo(() => {
    const sorted = sortPeopleForAgenda(filtered, segment, levelDir);
    return groupByLevel(sorted);
  }, [filtered, segment, levelDir]);

  return (
    <aside className="cs-card flex flex-col" style={{ minHeight: '600px' }}>
      <div className="px-4 pt-4 pb-3 space-y-3">
        <div className="cs-eyebrow">Agenda · {SEGMENT_LABEL[segment]}</div>
        <div className="flex flex-wrap gap-2">
          <select
            value={levelDir}
            onChange={(e) => onLevelDirChange(e.target.value as 'asc' | 'desc')}
            className="cs-mono px-2 py-1.5 text-[11px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '2px',
              color: 'var(--color-ink)',
            }}
          >
            <option value="asc">Level ascending</option>
            <option value="desc">Level descending</option>
          </select>
          <select
            value={managerFilter ?? ''}
            onChange={(e) =>
              onManagerFilterChange(e.target.value === '' ? null : Number(e.target.value))
            }
            className="cs-mono px-2 py-1.5 text-[11px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '2px',
              color: 'var(--color-ink)',
            }}
          >
            <option value="">All managers</option>
            {managersInSegment.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          {segment === 'promos' && timelinesInSegment.length > 0 && (
            <select
              value={timelineFilter ?? ''}
              onChange={(e) =>
                onTimelineFilterChange(e.target.value === '' ? null : e.target.value)
              }
              className="cs-mono px-2 py-1.5 text-[11px]"
              style={{
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                borderRadius: '2px',
                color: 'var(--color-ink)',
              }}
            >
              <option value="">All timelines</option>
              {timelinesInSegment.map((t) => (
                <option key={t} value={t}>{formatTimelineLabel(t)}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3" style={{ borderTop: '1px solid var(--color-rule-2)' }}>
        {groups.length === 0 ? (
          <p className="px-4 py-8 text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
            No people in this segment yet.
            {segment !== 'notDiscussed' && (
              <> Try changing the segment, or check <em>Not yet discussed</em>.</>
            )}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.level} className="mt-3">
              <div className="px-2 mb-1.5 flex items-baseline justify-between">
                <span
                  className="cs-mono"
                  style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-ink)' }}
                >
                  {group.level}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>
                  {group.people.length === 1 ? '1 person' : `${group.people.length} people`}
                </span>
              </div>
              <ul className="space-y-px">
                {group.people.map((p) => {
                  const id = p.id!;
                  const td = tdMap.get(id);
                  const risk = td?.retentionRisk;
                  const manager = p.managerId !== undefined ? peopleById.get(p.managerId) : undefined;
                  const isSelected = id === selectedPersonId;
                  return (
                    <li key={id}>
                      <button
                        onClick={() => onSelect(id)}
                        className="w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-[2px] transition-colors"
                        style={{
                          background: isSelected ? 'var(--color-paper-2)' : 'transparent',
                          borderLeft: isSelected ? '2px solid var(--color-moss)' : '2px solid transparent',
                        }}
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
                            {manager ? manager.name : 'No manager'}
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
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
