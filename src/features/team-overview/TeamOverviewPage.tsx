import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useTalentDiscussionsForCycle } from '../../db/hooks/useTalentDiscussionsForCycle';
import { useActiveCycle, listReviewCycleOptions } from '../talent-discussion/useActiveCycle';
import { TalentDiscussionTabs } from '../talent-discussion/TalentDiscussionTabs';
import { useManagerDataSettings } from '../../shared/ManagerDataContext';
import { computeAggregations } from './aggregations';
import { SummaryStrip } from './SummaryStrip';
import { LevelDistributionChart } from './LevelDistributionChart';
import { LevelByRiskChart } from './LevelByRiskChart';
import { TimeInLevelChart } from './TimeInLevelChart';
import { TenureChart } from './TenureChart';
import { VelocityMixChart } from './VelocityMixChart';
import { LocationChart } from './LocationChart';
import { BucketDrawer, type BucketSelection } from './BucketDrawer';

export function TeamOverviewPage() {
  const rawPeople = useActivePeople();
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];
  const [cycle, setCycle] = useActiveCycle();
  const [managerFilter, setManagerFilter] = useState<number | null>(null);
  const { hideManagerData, managerIds } = useManagerDataSettings();

  // Manager Review mode strips out anyone referenced as a manager — the
  // overview is for the population being reviewed, not the reviewers.
  const allPeople = useMemo(
    () =>
      hideManagerData
        ? rawPeople.filter((p) => p.id === undefined || !managerIds.has(p.id))
        : rawPeople,
    [rawPeople, hideManagerData, managerIds],
  );

  const personIds = useMemo(
    () => allPeople.map((p) => p.id).filter((id): id is number => id !== undefined),
    [allPeople],
  );
  const tdMap = useTalentDiscussionsForCycle(personIds, cycle);

  // Use the unfiltered set for label resolution so that manager names still
  // appear in the slicer even when Manager Review hides them from the cohort.
  const peopleById = useMemo(() => {
    const m = new Map<number, { id: number; name: string }>();
    for (const p of rawPeople) {
      if (p.id !== undefined) m.set(p.id, { id: p.id, name: p.name });
    }
    return m;
  }, [rawPeople]);

  // Managers = anyone referenced as a managerId. Sorted by name.
  const managerOptions = useMemo(() => {
    const ids = new Set<number>();
    for (const p of allPeople) {
      if (p.managerId !== undefined) ids.add(p.managerId);
    }
    return Array.from(ids)
      .map((id) => peopleById.get(id))
      .filter((m): m is { id: number; name: string } => m !== undefined)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allPeople, peopleById]);

  // Apply manager slicer.
  const cohort = useMemo(() => {
    if (managerFilter === null) return allPeople;
    return allPeople.filter((p) => p.managerId === managerFilter);
  }, [allPeople, managerFilter]);

  const agg = useMemo(
    () => computeAggregations(cohort, tdMap, allRewards),
    [cohort, tdMap, allRewards],
  );

  const cycleOptions = listReviewCycleOptions(cycle, { includeFuture: false });

  // If a manager is selected but no longer has any reports loaded, drop the filter silently.
  const filterStillApplies =
    managerFilter === null || managerOptions.some((m) => m.id === managerFilter);
  const effectiveManagerFilter = filterStillApplies ? managerFilter : null;

  const noPeopleAtAll = allPeople.length === 0;

  const [activeBucket, setActiveBucket] = useState<BucketSelection | null>(null);

  // When the cohort changes (manager slicer flips, cycle changes), the cached
  // bucket personIds become stale — close the drawer so the user re-selects.
  useEffect(() => {
    setActiveBucket(null);
  }, [effectiveManagerFilter, cycle]);

  function handleBucketSelect(next: BucketSelection) {
    setActiveBucket((prev) => (prev?.id === next.id ? null : next));
  }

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
              Team at a Glance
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

      {noPeopleAtAll ? (
        <EmptyCohort />
      ) : (
        <>
          {/* Slicer */}
          <div className="flex items-center gap-3">
            <span className="cs-eyebrow">View</span>
            <select
              value={effectiveManagerFilter ?? ''}
              onChange={(e) =>
                setManagerFilter(e.target.value === '' ? null : Number(e.target.value))
              }
              className="cs-mono px-3 py-1.5 text-[12px]"
              style={{
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                borderRadius: '3px',
                color: 'var(--color-ink)',
                minWidth: '220px',
              }}
            >
              <option value="">All managers</option>
              {managerOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            {effectiveManagerFilter !== null && (
              <button
                type="button"
                onClick={() => setManagerFilter(null)}
                className="cs-mono"
                style={{
                  fontSize: '11px',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: 'var(--color-ink-2)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 6px',
                }}
              >
                Clear
              </button>
            )}
          </div>

          {agg.total === 0 ? (
            <SlicedToZero />
          ) : (
            <>
              <SummaryStrip
                agg={agg}
                activeBucketId={activeBucket?.id ?? null}
                onSelect={handleBucketSelect}
              />

              <div className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  <LevelDistributionChart
                    buckets={agg.levelBuckets}
                    activeBucketId={activeBucket?.id ?? null}
                    onSelect={handleBucketSelect}
                  />
                  <LevelByRiskChart
                    buckets={agg.levelBuckets}
                    activeBucketId={activeBucket?.id ?? null}
                    onSelect={handleBucketSelect}
                  />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <TimeInLevelChart
                    buckets={agg.timeInLevel.buckets}
                    excluded={agg.timeInLevel.excludedNoStartDate}
                    activeBucketId={activeBucket?.id ?? null}
                    onSelect={handleBucketSelect}
                  />
                  <TenureChart
                    buckets={agg.tenure.buckets}
                    excluded={agg.tenure.excludedNoStartDate}
                    activeBucketId={activeBucket?.id ?? null}
                    onSelect={handleBucketSelect}
                  />
                </div>

                <VelocityMixChart
                  buckets={agg.velocityMix.buckets}
                  activeBucketId={activeBucket?.id ?? null}
                  onSelect={handleBucketSelect}
                />

                <LocationChart
                  buckets={agg.locations.buckets}
                  excluded={agg.locations.excludedNoLocation}
                  activeBucketId={activeBucket?.id ?? null}
                  onSelect={handleBucketSelect}
                />
              </div>

              <div
                className="cs-mono"
                style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
              >
                Cohort as of {todayLabel()} · {cycle}
              </div>
            </>
          )}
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
        Add people in the Roster — Team at a Glance becomes available once a team is loaded.
      </p>
    </div>
  );
}

function SlicedToZero() {
  return (
    <div
      className="cs-card flex flex-col items-center justify-center text-center px-6 py-10"
      style={{ minHeight: '180px', color: 'var(--color-ink-2)' }}
    >
      <p style={{ fontSize: '13px', fontStyle: 'italic' }}>
        No people for this manager.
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
