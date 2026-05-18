import { useMemo } from 'react';
import type { CohortBucket } from './cohortDefinitions';
import type { CohortStats } from './computeCohortStats';
import type { Person, Reward, TalentDiscussion } from '../../types';
import { computeCohortStats } from './computeCohortStats';
import type { BucketSelection } from '../team-overview/BucketDrawer';

interface Props {
  buckets: CohortBucket[];
  allPeople: Person[];
  allRewards: Reward[];
  tdMap: Map<number, TalentDiscussion>;
  activeBucketId: string | null;
  onSelect: (selection: BucketSelection) => void;
}

interface RowData {
  bucket: CohortBucket;
  stats: CohortStats;
}

function ratioColor(ratio: number | null, thresholds: { amber: number; red: number }): string {
  if (ratio === null) return 'var(--color-ink-2)';
  if (ratio >= thresholds.red) return 'var(--color-signal)';
  if (ratio >= thresholds.amber) return 'var(--color-cedar)';
  return 'var(--color-ink)';
}

function RiskChips({ mix, total }: { mix: Record<string, number>; total: number }) {
  if (total === 0) return <span style={{ color: 'var(--color-ink-2)' }}>—</span>;
  const highPct = Math.round((mix.high / total) * 100);
  const medPct = Math.round((mix.medium / total) * 100);
  if (highPct === 0 && medPct === 0) {
    return <span style={{ color: 'var(--color-moss)', fontSize: '11px' }}>All low</span>;
  }
  return (
    <span className="flex items-center gap-1.5">
      {highPct > 0 && (
        <span
          className="cs-mono"
          style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '2px', background: 'var(--color-signal)', color: 'var(--color-paper)' }}
        >
          {highPct}% high
        </span>
      )}
      {medPct > 0 && (
        <span
          className="cs-mono"
          style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '2px', background: 'var(--color-cedar)', color: 'var(--color-paper)' }}
        >
          {medPct}% med
        </span>
      )}
    </span>
  );
}

function StatCells({ stats }: { stats: CohortStats }) {
  return (
    <>
      <td
        className="cs-mono px-4 py-3 text-right"
        style={{ fontSize: '13px', color: 'var(--color-ink)', fontFeatureSettings: "'tnum'" }}
      >
        {stats.headcount}
      </td>
      <td
        className="cs-mono px-4 py-3 text-right"
        style={{ fontSize: '13px', color: 'var(--color-ink)', fontFeatureSettings: "'tnum'" }}
      >
        {stats.avgTimeInLevelMonths !== null ? `${stats.avgTimeInLevelMonths} mo` : '—'}
      </td>
      <td
        className="cs-mono px-4 py-3 text-right"
        style={{
          fontSize: '13px',
          fontFeatureSettings: "'tnum'",
          color: ratioColor(stats.avgVsOwnPace, { amber: 1.1, red: 1.5 }),
        }}
      >
        {stats.avgVsOwnPace !== null ? `${stats.avgVsOwnPace}x` : '—'}
      </td>
      <td
        className="cs-mono px-4 py-3 text-right"
        style={{
          fontSize: '13px',
          fontFeatureSettings: "'tnum'",
          color: ratioColor(stats.avgVsOrgAvg, { amber: 0.8, red: 1.5 }),
        }}
      >
        {stats.avgVsOrgAvg !== null ? `${stats.avgVsOrgAvg}x` : '—'}
      </td>
      <td
        className="cs-mono px-4 py-3 text-right"
        style={{ fontSize: '13px', color: 'var(--color-ink)', fontFeatureSettings: "'tnum'" }}
      >
        {stats.avgRewardValue1y !== null ? stats.avgRewardValue1y : '—'}
      </td>
      <td
        className="cs-mono px-4 py-3 text-right"
        style={{ fontSize: '13px', color: 'var(--color-ink)', fontFeatureSettings: "'tnum'" }}
      >
        {stats.avgRewardValue3y !== null ? stats.avgRewardValue3y : '—'}
      </td>
      <td className="px-4 py-3">
        <RiskChips mix={stats.riskMix} total={stats.headcount} />
      </td>
    </>
  );
}

export function CohortTable({ buckets, allPeople, allRewards, tdMap, activeBucketId, onSelect }: Props) {
  // Org-wide baseline stats
  const allPersonIds = useMemo(
    () => allPeople.map((p) => p.id).filter((id): id is number => id !== undefined),
    [allPeople],
  );
  const orgStats = useMemo(
    () => computeCohortStats(allPersonIds, allPeople, allRewards, tdMap),
    [allPersonIds, allPeople, allRewards, tdMap],
  );

  const rows: RowData[] = useMemo(
    () =>
      buckets.map((bucket) => ({
        bucket,
        stats: computeCohortStats(bucket.personIds, allPeople, allRewards, tdMap),
      })),
    [buckets, allPeople, allRewards, tdMap],
  );

  if (rows.length === 0) {
    return (
      <div
        className="cs-card flex items-center justify-center px-6 py-10"
        style={{ color: 'var(--color-ink-2)' }}
      >
        <p style={{ fontSize: '13px', fontStyle: 'italic' }}>No cohort buckets for this category.</p>
      </div>
    );
  }

  return (
    <div className="cs-card overflow-hidden">
      <table className="w-full text-left" style={{ borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid var(--color-rule)' }}>
            <th className="cs-eyebrow px-4 py-3">Cohort</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '70px' }}>Count</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '90px' }}>Avg TiL</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '90px' }}>vs Own Pace</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '90px' }}>vs Org Avg</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '95px' }}>Avg Reward 1y</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '95px' }}>Avg Reward 3y</th>
            <th className="cs-eyebrow px-4 py-3" style={{ width: '140px' }}>Risk</th>
          </tr>
          {/* Org baseline row */}
          <tr style={{ borderBottom: '2px solid var(--color-rule)', background: 'var(--color-paper-2)' }}>
            <td className="px-4 py-2.5">
              <span
                className="cs-mono text-[11px]"
                style={{ color: 'var(--color-ink-2)', letterSpacing: '0.12em', textTransform: 'uppercase' }}
              >
                All ({orgStats.headcount})
              </span>
            </td>
            <StatCells stats={orgStats} />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ bucket, stats }) => {
            const isActive = activeBucketId === bucket.key;
            return (
              <tr
                key={bucket.key}
                onClick={() =>
                  onSelect({
                    id: bucket.key,
                    category: 'Cohort',
                    label: bucket.label,
                    personIds: bucket.personIds,
                  })
                }
                className="transition-colors cursor-pointer"
                style={{
                  borderBottom: '1px solid var(--color-rule)',
                  background: isActive ? 'var(--color-paper-2)' : undefined,
                }}
                onMouseEnter={(e) => {
                  if (!isActive) (e.currentTarget as HTMLElement).style.background = 'var(--color-paper-2)';
                }}
                onMouseLeave={(e) => {
                  if (!isActive) (e.currentTarget as HTMLElement).style.background = '';
                }}
              >
                <td className="px-4 py-3">
                  <span
                    className="text-[13px] font-medium"
                    style={{ color: 'var(--color-ink)' }}
                  >
                    {bucket.label}
                  </span>
                </td>
                <StatCells stats={stats} />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
