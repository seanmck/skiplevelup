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

const VELOCITY_LABELS: Record<string, string> = {
  accelerating: 'On track',
  'new-in-level': 'New',
  approaching: 'Approaching',
  stalled: 'Stalled',
  plateaued: 'Plateaued',
  unknown: '—',
};

const VELOCITY_COLORS: Record<string, string> = {
  accelerating: 'var(--color-moss)',
  'new-in-level': 'var(--color-ink-2)',
  approaching: 'var(--color-cedar)',
  stalled: 'var(--color-signal)',
  plateaued: 'var(--color-ink-2)',
  unknown: 'var(--color-rule)',
};

function dominantVelocity(mix: Record<string, number>): { label: string; color: string } {
  let best = 'unknown';
  let bestCount = 0;
  for (const [key, count] of Object.entries(mix)) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return { label: VELOCITY_LABELS[best] ?? '—', color: VELOCITY_COLORS[best] ?? 'var(--color-ink-2)' };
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

export function CohortTable({ buckets, allPeople, allRewards, tdMap, activeBucketId, onSelect }: Props) {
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
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '80px' }}>Count</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '100px' }}>Avg TiL</th>
            <th className="cs-eyebrow px-4 py-3" style={{ width: '110px' }}>Velocity</th>
            <th className="cs-eyebrow px-4 py-3 text-right" style={{ width: '110px' }}>Rewards 12mo</th>
            <th className="cs-eyebrow px-4 py-3" style={{ width: '140px' }}>Risk</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ bucket, stats }) => {
            const isActive = activeBucketId === bucket.key;
            const vel = dominantVelocity(stats.velocityMix);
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
                <td className="px-4 py-3">
                  <span
                    className="cs-mono"
                    style={{ fontSize: '11px', color: vel.color }}
                  >
                    {vel.label}
                  </span>
                </td>
                <td
                  className="cs-mono px-4 py-3 text-right"
                  style={{ fontSize: '13px', color: 'var(--color-ink)', fontFeatureSettings: "'tnum'" }}
                >
                  {stats.avgRewards12mo.count > 0 ? stats.avgRewards12mo.count : '—'}
                </td>
                <td className="px-4 py-3">
                  <RiskChips mix={stats.riskMix} total={stats.headcount} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
