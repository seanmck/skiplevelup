import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useTags, useTagKeys } from '../../db/hooks/useTags';
import { useTalentDiscussionsForCycle } from '../../db/hooks/useTalentDiscussionsForCycle';
import { useActiveCycle, listReviewCycleOptions } from '../talent-discussion/useActiveCycle';
import { TalentDiscussionTabs } from '../talent-discussion/TalentDiscussionTabs';
import {
  buildCohorts,
  buildTagCohorts,
  COHORT_CATEGORIES,
  type CohortCategory,
  type CohortBucket,
} from './cohortDefinitions';
import { CohortTable } from './CohortTable';
import { CustomTagManager } from './CustomTagManager';
import { BucketDrawer, type BucketSelection } from '../team-overview/BucketDrawer';

export function CohortPage() {
  const [category, setCategory] = useState<CohortCategory>('level');
  const [activeBucket, setActiveBucket] = useState<BucketSelection | null>(null);
  const [selectedTagKey, setSelectedTagKey] = useState<string | null>(null);
  const [showTagManager, setShowTagManager] = useState(false);

  const rawPeople = useActivePeople();
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];
  const [cycle, setCycle] = useActiveCycle();
  const tags = useTags();
  const tagKeys = useTagKeys();

  const personIds = useMemo(
    () => rawPeople.map((p) => p.id).filter((id): id is number => id !== undefined),
    [rawPeople],
  );
  const tdMap = useTalentDiscussionsForCycle(personIds, cycle);
  const cycleOptions = listReviewCycleOptions(cycle, { includeFuture: false });

  // Derive effective tag key: if on custom tab and nothing selected, use first available.
  const effectiveTagKey = category === 'custom'
    ? (selectedTagKey ?? (tagKeys.length > 0 ? tagKeys[0] : null))
    : null;

  const buckets: CohortBucket[] = useMemo(() => {
    if (category === 'custom') {
      return effectiveTagKey ? buildTagCohorts(tags, effectiveTagKey) : [];
    }
    return buildCohorts(category, rawPeople, rawPeople);
  }, [category, rawPeople, tags, effectiveTagKey]);

  function handleBucketSelect(next: BucketSelection) {
    setActiveBucket((prev) => (prev?.id === next.id ? null : next));
  }

  const noPeople = rawPeople.length === 0;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <div className="cs-eyebrow">Talent Discussion · {cycle}</div>
            <h1
              className="cs-display mt-1.5"
              style={{
                fontSize: '38px',
                lineHeight: 1.05,
                fontWeight: 600,
                color: 'var(--color-ink)',
              }}
            >
              Cohorts
            </h1>
          </div>

          <label className="flex items-center gap-2">
            <span className="cs-eyebrow">Cycle</span>
            <select
              value={cycle}
              onChange={(e) => setCycle(e.target.value)}
              className="cs-mono px-3 py-2 text-[13px]"
              style={{
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                borderRadius: '3px',
                color: 'var(--color-ink)',
              }}
            >
              {cycleOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <TalentDiscussionTabs />
      </div>

      {noPeople ? (
        <EmptyCohort />
      ) : (
        <>
          {/* Category tabs */}
          <div
            className="flex items-center gap-1 overflow-x-auto pb-px"
            style={{ borderBottom: '1px solid var(--color-rule)' }}
          >
            {COHORT_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setCategory(cat.key);
                  setActiveBucket(null);
                  if (cat.key !== 'custom') setSelectedTagKey(null);
                }}
                className="cs-mono px-4 py-2 text-[12px] transition-colors flex-shrink-0"
                style={{
                  background: 'transparent',
                  border: 'none',
                  borderBottom: category === cat.key ? '2px solid var(--color-ink)' : '2px solid transparent',
                  color: category === cat.key ? 'var(--color-ink)' : 'var(--color-ink-2)',
                  cursor: 'pointer',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Custom tag key sub-selector */}
          {category === 'custom' && (
            <div className="flex items-center gap-3">
              <span className="cs-eyebrow">Tag</span>
              {tagKeys.length === 0 ? (
                <span className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
                  No custom tags yet. Add tags from a person's profile or use Manage Tags below.
                </span>
              ) : (
                <select
                  value={effectiveTagKey ?? ''}
                  onChange={(e) => {
                    setSelectedTagKey(e.target.value || null);
                    setActiveBucket(null);
                  }}
                  className="cs-mono px-3 py-1.5 text-[12px]"
                  style={{
                    background: 'var(--color-paper)',
                    border: '1px solid var(--color-rule)',
                    borderRadius: '3px',
                    color: 'var(--color-ink)',
                    minWidth: '180px',
                  }}
                >
                  {tagKeys.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setShowTagManager((v) => !v)}
                className="cs-mono text-[11px] px-3 py-1"
                style={{
                  background: showTagManager ? 'var(--color-ink)' : 'transparent',
                  color: showTagManager ? 'var(--color-paper)' : 'var(--color-ink)',
                  border: '1px solid var(--color-ink)',
                  borderRadius: '3px',
                  cursor: 'pointer',
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                }}
              >
                {showTagManager ? 'Hide Manager' : 'Manage Tags'}
              </button>
            </div>
          )}

          {/* Tag manager panel */}
          {category === 'custom' && showTagManager && (
            <CustomTagManager onClose={() => setShowTagManager(false)} />
          )}

          {/* Cohort comparison table */}
          <CohortTable
            buckets={buckets}
            allPeople={rawPeople}
            allRewards={allRewards}
            tdMap={tdMap}
            activeBucketId={activeBucket?.id ?? null}
            onSelect={handleBucketSelect}
          />

          {/* Velocity legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="cs-eyebrow">Velocity ratios</span>
            <span className="cs-mono" style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>
              &lt;1.0x = ahead of pace
            </span>
            <span className="cs-mono" style={{ fontSize: '11px', color: 'var(--color-cedar)' }}>
              1.1–1.5x = approaching
            </span>
            <span className="cs-mono" style={{ fontSize: '11px', color: 'var(--color-signal)' }}>
              &gt;1.5x = behind
            </span>
          </div>

          <div
            className="cs-mono"
            style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
          >
            Cohort as of {todayLabel()} · {cycle}
          </div>
        </>
      )}

      <BucketDrawer
        selection={activeBucket}
        onClose={() => setActiveBucket(null)}
        allPeople={rawPeople}
        tdMap={tdMap}
      />
    </div>
  );
}

function EmptyCohort() {
  return (
    <div
      className="cs-card flex flex-col items-center justify-center text-center px-6 py-12"
      style={{ minHeight: '320px', color: 'var(--color-ink-2)' }}
    >
      <div className="cs-eyebrow">Empty cohort</div>
      <p className="mt-3" style={{ fontSize: '14px' }}>
        Add people in the Roster — Cohorts becomes available once a team is loaded.
      </p>
    </div>
  );
}

function todayLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
