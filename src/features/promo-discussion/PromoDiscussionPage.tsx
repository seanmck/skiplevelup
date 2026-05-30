import { useState, useCallback, useMemo } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import {
  usePromoRubricAssessments,
  upsertPromoRubricAssessment,
} from '../../db/hooks/usePromoRubricAssessments';
import { Avatar } from '../../shared/Avatar';
import { parsePromoTimeline, formatFyLabel } from '../promos/promoTimeline';
import { levelLabel, extractLevelNum } from '../talent-discussion/segments';
import {
  RUBRIC_CATEGORIES,
  CATEGORY_IDS,
  type RubricCategoryId,
} from '../../shared/rubricCategories';
import type { Person, RubricRating, PromoRubricAssessment } from '../../types';

const TEXT_FIELD_FOR: Record<RubricCategoryId, keyof PromoRubricAssessment> = {
  strategic: 'strategicText',
  customer: 'customerText',
  outcomes: 'outcomesText',
  agency: 'agencyText',
};

/* ── Helpers ── */

const PROMO_MONTHS = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)

function getPromoQuarters(): { label: string; value: string }[] {
  const now = new Date();
  const quarters: { label: string; value: string }[] = [];
  let y = now.getFullYear();
  let startIdx = PROMO_MONTHS.findIndex((m) => m >= now.getMonth());
  if (startIdx === -1) {
    startIdx = 0;
    y++;
  }
  let idx = startIdx;
  let year = y;
  for (let i = 0; i < 6; i++) {
    const m = PROMO_MONTHS[idx];
    const fy = formatFyLabel(year, m)!;
    const d = new Date(year, m, 1);
    const monthLabel = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    quarters.push({ label: `${fy} · ${monthLabel}`, value: fy });
    idx++;
    if (idx >= PROMO_MONTHS.length) { idx = 0; year++; }
  }
  return quarters;
}

function nextLevelLabel(level: string | undefined): string | null {
  if (!level) return null;
  const m = level.match(/^([A-Za-z]*)(\d+)$/);
  if (!m) return null;
  const prefix = m[1] || 'L';
  return `${prefix}${parseInt(m[2], 10) + 1}`;
}

function summaryFor(assessment: PromoRubricAssessment | undefined) {
  let solidCount = 0;
  let exceedingCount = 0;
  let unrated = 0;
  for (const cid of CATEGORY_IDS) {
    const r = assessment?.[cid];
    if (r === 'exceeding') exceedingCount++;
    else if (r === 'solid') solidCount++;
    else unrated++;
  }
  return { solidCount, exceedingCount, unrated };
}

/* ── Rubric Pips (small colored squares) ── */

function RubricPips({
  assessment,
  size = 7,
}: {
  assessment: PromoRubricAssessment | undefined;
  size?: number;
}) {
  return (
    <div className="flex items-center" style={{ gap: '3px' }}>
      {RUBRIC_CATEGORIES.map((cat) => {
        const v = assessment?.[cat.id];
        const hasText = !!(assessment?.[TEXT_FIELD_FOR[cat.id]]);
        return (
          <div
            key={cat.id}
            title={`${cat.short}: ${v || (hasText ? 'has input' : 'unrated')}`}
            style={{
              width: `${size}px`,
              height: `${size}px`,
              borderRadius: '1.5px',
              background:
                v === 'exceeding'
                  ? 'var(--color-moss)'
                  : v === 'solid'
                    ? 'var(--color-ink)'
                    : hasText
                      ? 'var(--color-cedar)'
                      : 'var(--color-rule)',
              opacity: v || hasText ? 1 : 0.5,
            }}
          />
        );
      })}
    </div>
  );
}

/* ── Sidebar Candidate Row ── */

function SidebarCandidate({
  person,
  assessment,
  active,
  onClick,
}: {
  person: Person;
  assessment: PromoRubricAssessment | undefined;
  active: boolean;
  onClick: () => void;
}) {
  const summary = summaryFor(assessment);
  const target = nextLevelLabel(person.level);

  return (
    <button
      onClick={onClick}
      className="w-full text-left flex items-center cursor-pointer transition-colors"
      style={{
        padding: '10px 14px 10px 16px',
        gap: '10px',
        background: active ? 'var(--color-paper-2)' : 'transparent',
        borderLeft: `3px solid ${active ? 'var(--color-ink)' : 'transparent'}`,
        border: 'none',
        borderBottom: '1px solid var(--color-rule-2)',
      }}
    >
      <Avatar name={person.name} photo={person.photo} size="sm" />
      <div className="flex-1 min-w-0">
        <div
          className="text-[13px] leading-tight whitespace-nowrap overflow-hidden text-ellipsis"
          style={{ fontWeight: active ? 500 : 400, color: 'var(--color-ink)' }}
        >
          {person.name}
        </div>
        <div className="flex items-center mt-0.5" style={{ gap: '8px' }}>
          <span className="cs-mono text-[10px]" style={{ color: 'var(--color-ink-2)' }}>
            {levelLabel(person.level)} → {target ?? '?'}
          </span>
          <RubricPips assessment={assessment} size={5} />
        </div>
      </div>
      {summary.exceedingCount > 0 && (
        <span
          className="cs-mono text-[10px] font-semibold"
          style={{
            color: 'var(--color-moss)',
            background: 'rgba(63,93,74,0.1)',
            padding: '2px 5px',
            borderRadius: '2px',
          }}
        >
          {summary.exceedingCount}E
        </span>
      )}
    </button>
  );
}

/* ── Rubric Row with expandable definitions ── */

function RubricRow({
  category,
  value,
  managerText,
  onRate,
  isLast,
}: {
  category: (typeof RUBRIC_CATEGORIES)[number];
  value: RubricRating | undefined;
  managerText: string | undefined;
  onRate: (catId: RubricCategoryId, val: RubricRating | undefined) => void;
  isLast: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        borderBottom: isLast ? 'none' : '1px solid var(--color-rule-2)',
        background: value === 'exceeding' ? 'rgba(63,93,74,0.04)' : 'transparent',
        transition: 'background 0.15s',
      }}
    >
      {/* Main row */}
      <div
        className="grid items-center"
        style={{
          padding: '14px 18px',
          gridTemplateColumns: '1fr auto auto',
          gap: '12px',
        }}
      >
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center cursor-pointer"
            style={{ background: 'none', border: 'none', padding: 0, gap: '7px' }}
          >
            <span className="cs-mono text-[11px]" style={{ color: 'var(--color-ink-2)', width: '12px' }}>
              {expanded ? '▾' : '▸'}
            </span>
            <span className="text-[14px] font-medium" style={{ color: 'var(--color-ink)' }}>
              {category.name}
            </span>
          </button>
          {!expanded && managerText && (
            <div
              className="text-[12px]"
              style={{
                marginLeft: '19px',
                marginTop: '3px',
                color: 'var(--color-ink-2)',
                lineHeight: 1.4,
              }}
            >
              {managerText.length > 80 ? managerText.slice(0, 80) + '…' : managerText}
            </div>
          )}
          {!expanded && !managerText && value && (
            <div
              className="text-[12px]"
              style={{
                marginLeft: '19px',
                marginTop: '3px',
                color: 'var(--color-ink-2)',
                lineHeight: 1.4,
              }}
            >
              {(value === 'exceeding' ? category.exceeding : category.solid).slice(0, 70)}…
            </div>
          )}
        </div>

        {/* Rating label */}
        <div className="flex items-center" style={{ gap: '6px' }}>
          {value && (
            <span
              className="cs-mono text-[10px] font-medium"
              style={{
                color: value === 'exceeding' ? 'var(--color-moss)' : 'var(--color-ink-2)',
              }}
            >
              {value === 'exceeding' ? 'Exceeding' : 'Solid'}
            </span>
          )}
        </div>

        {/* S / E toggle */}
        <div
          className="flex overflow-hidden"
          style={{ border: '1px solid var(--color-rule)', borderRadius: '3px' }}
        >
          {([
            { key: 'solid' as const, label: 'S' },
            { key: 'exceeding' as const, label: 'E' },
          ]).map((opt) => {
            const active = value === opt.key;
            const isExc = opt.key === 'exceeding';
            return (
              <button
                key={opt.key}
                onClick={() => onRate(category.id, active ? undefined : opt.key)}
                className="cs-mono flex items-center justify-center text-[12px] font-semibold cursor-pointer"
                style={{
                  width: '34px',
                  height: '28px',
                  border: 'none',
                  borderRight: opt.key === 'solid' ? '1px solid var(--color-rule)' : 'none',
                  background: active
                    ? isExc
                      ? 'var(--color-moss)'
                      : 'var(--color-ink)'
                    : 'var(--color-paper)',
                  color: active ? 'var(--color-paper)' : 'var(--color-ink-2)',
                  transition: 'background 0.15s, color 0.15s',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div style={{ padding: '0 18px 16px 37px' }}>
          {/* Manager's input (imported text) */}
          {managerText && (
            <div
              style={{
                marginBottom: '12px',
                padding: '10px 14px',
                background: 'rgba(63,93,74,0.04)',
                border: '1px solid var(--color-rule-2)',
                borderLeft: '3px solid var(--color-moss)',
                borderRadius: '3px',
              }}
            >
              <div
                className="cs-mono text-[10px] font-semibold uppercase"
                style={{
                  letterSpacing: '0.14em',
                  marginBottom: '5px',
                  color: 'var(--color-moss)',
                }}
              >
                Manager's Input
              </div>
              <p
                className="text-[12.5px] m-0"
                style={{ lineHeight: 1.55, color: 'var(--color-ink)' }}
              >
                {managerText}
              </p>
            </div>
          )}

          {/* S/E level definitions */}
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {([
              { key: 'solid' as const, label: 'Solid at level', desc: category.solid },
              { key: 'exceeding' as const, label: 'Exceeding at level', desc: category.exceeding },
            ]).map((def) => {
              const isActive = value === def.key;
              const isExc = def.key === 'exceeding';
              return (
                <div
                  key={def.key}
                  onClick={() => onRate(category.id, isActive ? undefined : def.key)}
                  className="cursor-pointer"
                  style={{
                    padding: '12px 14px',
                    background: isActive
                      ? isExc
                        ? 'rgba(63,93,74,0.08)'
                        : 'rgba(31,42,36,0.05)'
                      : 'var(--color-paper-2)',
                    border: `1px solid ${isActive ? (isExc ? 'var(--color-moss)' : 'var(--color-ink)') : 'var(--color-rule-2)'}`,
                    borderTop: `3px solid ${isActive ? (isExc ? 'var(--color-moss)' : 'var(--color-ink)') : 'var(--color-rule-2)'}`,
                    borderRadius: '3px',
                    transition: 'border-color 0.15s, background 0.15s',
                  }}
                >
                  <div
                    className="cs-mono text-[10px] font-semibold uppercase"
                    style={{
                      letterSpacing: '0.14em',
                      marginBottom: '6px',
                      color: isActive
                        ? isExc
                          ? 'var(--color-moss)'
                          : 'var(--color-ink)'
                        : 'var(--color-ink-2)',
                    }}
                  >
                    {def.label}
                  </div>
                  <p
                    className="text-[12.5px] m-0"
                    style={{
                      lineHeight: 1.5,
                      color: isActive ? 'var(--color-ink)' : 'var(--color-ink-2)',
                    }}
                  >
                    {def.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Manager Note (editable on blur) ── */

function ManagerNote({
  value,
  onSave,
}: {
  value: string;
  onSave: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function start() {
    setDraft(value);
    setEditing(true);
  }

  function commit() {
    const trimmed = draft.trim();
    if (trimmed !== value) onSave(trimmed);
    setEditing(false);
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(value);
      setEditing(false);
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      commit();
    }
  }

  return (
    <div style={{ padding: '14px 26px 24px' }}>
      <div className="cs-eyebrow" style={{ marginBottom: '6px' }}>
        Manager&apos;s note
      </div>
      {editing ? (
        <div
          style={{
            padding: '12px 16px',
            background: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)',
            borderLeft: '3px solid var(--color-rule)',
            borderRadius: '3px',
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKey}
            onBlur={commit}
            rows={3}
            autoFocus
            className="w-full text-[14px]"
            style={{
              color: 'var(--color-ink)',
              lineHeight: 1.55,
              fontFamily: 'inherit',
              outline: 'none',
              resize: 'vertical',
              background: 'transparent',
              border: 'none',
              padding: 0,
            }}
          />
        </div>
      ) : (
        <div
          onClick={start}
          className="cursor-pointer transition-opacity hover:opacity-80"
          style={{
            padding: '12px 16px',
            background: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)',
            borderLeft: '3px solid var(--color-rule)',
            borderRadius: '3px',
          }}
        >
          {value ? (
            <p className="text-[14px] m-0 whitespace-pre-wrap" style={{ color: 'var(--color-ink)', lineHeight: 1.55 }}>
              {value}
            </p>
          ) : (
            <p className="text-[13px] italic m-0" style={{ color: 'var(--color-ink-2)' }}>
              Click to add a note…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Main Page Component (Layout D) ── */

export function PromoDiscussionPanel() {
  const allPeople = useActivePeople();
  const quarters = useMemo(() => getPromoQuarters(), []);
  const [selectedQuarter, setSelectedQuarter] = useState(quarters[0]?.value ?? '');
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);

  // Filter candidates: people whose promoTimeline parses to the selected quarter
  const candidates = useMemo(() => {
    const target = parsePromoTimeline(selectedQuarter);
    if (!target) return [];
    return allPeople
      .filter((p) => {
        const parsed = parsePromoTimeline(p.promoTimeline);
        return parsed?.year === target.year && parsed?.month === target.month;
      })
      .sort((a, b) => {
        // Sort by target level (ascending), then name
        const aLevel = extractLevelNum(a.level);
        const bLevel = extractLevelNum(b.level);
        if (aLevel !== bLevel) return aLevel - bLevel;
        return a.name.localeCompare(b.name);
      });
  }, [allPeople, selectedQuarter]);

  const candidateIds = useMemo(() => candidates.map((p) => p.id!), [candidates]);
  const rubricMap = usePromoRubricAssessments(candidateIds, selectedQuarter);

  // Group candidates by target level
  const groups = useMemo(() => {
    const map = new Map<string, Person[]>();
    for (const p of candidates) {
      const target = nextLevelLabel(p.level) ?? 'Unknown';
      const list = map.get(target) ?? [];
      list.push(p);
      map.set(target, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([level, people]) => ({ level, people }));
  }, [candidates]);

  // Effective selection
  const effectivePersonId = useMemo(() => {
    if (candidates.length === 0) return null;
    if (selectedPersonId !== null && candidates.some((p) => p.id === selectedPersonId)) {
      return selectedPersonId;
    }
    return candidates[0].id ?? null;
  }, [candidates, selectedPersonId]);

  const selectedPerson = useMemo(
    () => candidates.find((p) => p.id === effectivePersonId),
    [candidates, effectivePersonId],
  );

  const manager = useMemo(
    () =>
      selectedPerson?.managerId !== undefined
        ? allPeople.find((p) => p.id === selectedPerson.managerId)
        : undefined,
    [selectedPerson, allPeople],
  );

  const currentAssessment = effectivePersonId !== null ? rubricMap.get(effectivePersonId) : undefined;
  const summary = summaryFor(currentAssessment);

  // Prev/next navigation
  const curIdx = candidates.findIndex((p) => p.id === effectivePersonId);
  const hasPrev = curIdx > 0;
  const hasNext = curIdx >= 0 && curIdx < candidates.length - 1;
  function goPrev() {
    if (curIdx > 0) setSelectedPersonId(candidates[curIdx - 1].id!);
  }
  function goNext() {
    if (curIdx < candidates.length - 1) setSelectedPersonId(candidates[curIdx + 1].id!);
  }

  // Rate a category
  const setRating = useCallback(
    (catId: RubricCategoryId, val: RubricRating | undefined) => {
      if (effectivePersonId === null) return;
      upsertPromoRubricAssessment(effectivePersonId, selectedQuarter, {
        [catId]: val,
      });
    },
    [effectivePersonId, selectedQuarter],
  );

  // Save note
  const setNote = useCallback(
    (note: string) => {
      if (effectivePersonId === null) return;
      upsertPromoRubricAssessment(effectivePersonId, selectedQuarter, {
        note: note || undefined,
      });
    },
    [effectivePersonId, selectedQuarter],
  );

  // Completion stats
  const { totalRated, totalCells } = useMemo(() => {
    let rated = 0;
    const total = candidates.length * 4;
    for (const c of candidates) {
      const ra = rubricMap.get(c.id!);
      if (!ra) continue;
      for (const cid of CATEGORY_IDS) {
        if (ra[cid]) rated++;
      }
    }
    return { totalRated: rated, totalCells: total };
  }, [candidates, rubricMap]);

  function handleQuarterChange(value: string) {
    setSelectedQuarter(value);
    setSelectedPersonId(null);
  }

  return (
    <div
      className="cs-card"
      style={{ height: 'calc(100vh - 260px)', minHeight: '500px', display: 'grid', gridTemplateColumns: '280px 1fr', overflow: 'hidden' }}
    >
      {/* LEFT — candidate list */}
      <div
        className="flex flex-col min-h-0"
        style={{ borderRight: '1px solid var(--color-rule-2)' }}
      >
        <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--color-rule-2)' }}>
          <div className="cs-eyebrow">Promo rubric review</div>
          <div
            className="cs-display mt-1"
            style={{ fontSize: '17px', fontWeight: 600, lineHeight: 1.15 }}
          >
            Candidates
          </div>
          <div className="mt-2">
            <select
              value={selectedQuarter}
              onChange={(e) => handleQuarterChange(e.target.value)}
              className="cs-mono text-[11px] w-full"
              style={{
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                borderRadius: '3px',
                padding: '5px 8px',
                color: 'var(--color-ink)',
                cursor: 'pointer',
              }}
            >
              {quarters.map((q) => (
                <option key={q.value} value={q.value}>
                  {q.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cs-mono text-[10px] mt-2" style={{ color: 'var(--color-ink-2)' }}>
            {candidates.length} candidate{candidates.length !== 1 ? 's' : ''}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {groups.length === 0 && (
            <div className="p-6 text-center text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
              No candidates projected for this quarter.
            </div>
          )}
          {groups.map((g) => (
            <div key={g.level}>
              <div
                className="flex items-baseline justify-between"
                style={{
                  padding: '10px 16px 6px',
                  background: 'var(--color-paper-2)',
                  borderBottom: '1px solid var(--color-rule-2)',
                }}
              >
                <span
                  className="cs-mono text-[10px] font-semibold uppercase"
                  style={{ color: 'var(--color-ink-2)', letterSpacing: '0.14em' }}
                >
                  → {g.level}
                </span>
                <span className="cs-mono text-[10px]" style={{ color: 'var(--color-ink-2)' }}>
                  {g.people.length}
                </span>
              </div>
              {g.people.map((p) => (
                <SidebarCandidate
                  key={p.id}
                  person={p}
                  assessment={rubricMap.get(p.id!)}
                  active={p.id === effectivePersonId}
                  onClick={() => setSelectedPersonId(p.id!)}
                />
              ))}
            </div>
          ))}
        </div>

        {/* Completion tracker */}
        {totalCells > 0 && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid var(--color-rule-2)' }}>
            <div className="flex items-baseline justify-between">
              <span className="cs-eyebrow">Completion</span>
              <span className="cs-mono text-[10px]" style={{ color: 'var(--color-ink-2)' }}>
                {totalRated} / {totalCells}
              </span>
            </div>
            <div
              className="flex overflow-hidden mt-1.5"
              style={{ height: '4px', borderRadius: '2px', background: 'var(--color-rule-2)' }}
            >
              <div
                style={{
                  width: `${(totalRated / totalCells) * 100}%`,
                  background: 'var(--color-moss)',
                  transition: 'width 0.3s',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* RIGHT — detail + rubric */}
      {selectedPerson ? (
        <div className="flex flex-col min-h-0">
          {/* Person header */}
          <div style={{ padding: '18px 26px 16px', borderBottom: '1px solid var(--color-rule-2)' }}>
            <div className="flex items-center" style={{ gap: '16px' }}>
              <Avatar name={selectedPerson.name} photo={selectedPerson.photo} size="stretch" />
              <div className="flex-1 min-w-0">
                <h2
                  className="cs-display m-0"
                  style={{ fontSize: '24px', lineHeight: 1.05, fontWeight: 600 }}
                >
                  {selectedPerson.name}
                </h2>
                <div className="cs-mono text-[11px] mt-1" style={{ color: 'var(--color-ink-2)' }}>
                  {levelLabel(selectedPerson.level)} → {nextLevelLabel(selectedPerson.level) ?? '?'}
                  {' · '}
                  {selectedPerson.team}
                  {manager && ` · ${manager.name}`}
                </div>
              </div>
              <div className="flex" style={{ gap: '6px' }}>
                <button
                  onClick={goPrev}
                  disabled={!hasPrev}
                  className="cs-mono text-[11px] uppercase"
                  style={{
                    padding: '5px 10px',
                    letterSpacing: '0.1em',
                    background: 'var(--color-paper)',
                    border: '1px solid var(--color-rule)',
                    borderRadius: '3px',
                    color: 'var(--color-ink-2)',
                    cursor: hasPrev ? 'pointer' : 'default',
                    opacity: hasPrev ? 1 : 0.35,
                  }}
                >
                  ←
                </button>
                <button
                  onClick={goNext}
                  disabled={!hasNext}
                  className="cs-mono text-[11px] uppercase"
                  style={{
                    padding: '5px 10px',
                    letterSpacing: '0.1em',
                    background: 'var(--color-ink)',
                    border: '1px solid var(--color-ink)',
                    borderRadius: '3px',
                    color: 'var(--color-paper)',
                    cursor: hasNext ? 'pointer' : 'default',
                    opacity: hasNext ? 1 : 0.4,
                  }}
                >
                  →
                </button>
              </div>
            </div>

            {/* Summary strip */}
            <div
              className="flex items-center mt-3.5"
              style={{
                gap: '16px',
                padding: '10px 14px',
                background: 'var(--color-paper-2)',
                borderRadius: '3px',
                border: '1px solid var(--color-rule-2)',
              }}
            >
              <RubricPips assessment={currentAssessment} size={10} />
              <span
                style={{ width: '1px', height: '16px', background: 'var(--color-rule)' }}
              />
              <span className="cs-mono text-[12px] font-semibold" style={{ color: 'var(--color-moss)' }}>
                {summary.exceedingCount} Exceeding
              </span>
              <span className="cs-mono text-[12px]" style={{ color: 'var(--color-ink)' }}>
                {summary.solidCount} Solid
              </span>
              {summary.unrated > 0 && (
                <span className="cs-mono text-[12px]" style={{ color: 'var(--color-signal)' }}>
                  {summary.unrated} Unrated
                </span>
              )}
              <span className="flex-1" />
              <span className="cs-mono text-[10px]" style={{ color: 'var(--color-ink-2)' }}>
                ▸ Expand any row for definitions
              </span>
            </div>
          </div>

          {/* Rubric rail + note */}
          <div className="flex-1 overflow-y-auto">
            <div style={{ padding: '18px 26px 8px' }}>
              <div className="cs-eyebrow" style={{ marginBottom: '12px' }}>
                Rubric assessment · {nextLevelLabel(selectedPerson.level) ?? '?'} bar
              </div>
              <div
                style={{
                  border: '1px solid var(--color-rule)',
                  borderRadius: '4px',
                  overflow: 'hidden',
                }}
              >
                {RUBRIC_CATEGORIES.map((cat, ci) => (
                  <RubricRow
                    key={cat.id}
                    category={cat}
                    value={currentAssessment?.[cat.id]}
                    managerText={currentAssessment?.[TEXT_FIELD_FOR[cat.id]] as string | undefined}
                    onRate={setRating}
                    isLast={ci === RUBRIC_CATEGORIES.length - 1}
                  />
                ))}
              </div>
            </div>

            <ManagerNote
              key={effectivePersonId}
              value={currentAssessment?.note ?? ''}
              onSave={setNote}
            />
          </div>
        </div>
      ) : (
        <div
          className="flex items-center justify-center text-[14px] italic"
          style={{ color: 'var(--color-ink-2)' }}
        >
          {candidates.length === 0
            ? 'No candidates for this quarter. Set promo timelines on the Profile tab.'
            : 'Select a candidate from the sidebar.'}
        </div>
      )}
    </div>
  );
}
