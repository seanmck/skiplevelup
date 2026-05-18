import type { CohortStats } from './computeCohortStats';

interface Props {
  label: string;
  stats: CohortStats;
  isActive: boolean;
  onClick: () => void;
}

const RISK_COLORS: Record<string, string> = {
  high: 'var(--color-signal)',
  medium: 'var(--color-cedar)',
  low: 'var(--color-moss)',
  unknown: 'var(--color-rule)',
};

function RiskBar({ mix, total }: { mix: Record<string, number>; total: number }) {
  if (total === 0) return <span style={{ color: 'var(--color-ink-2)', fontSize: '11px' }}>—</span>;

  const segments = (['high', 'medium', 'low', 'unknown'] as const)
    .filter((k) => mix[k] > 0)
    .map((k) => ({
      key: k,
      pct: (mix[k] / total) * 100,
      color: RISK_COLORS[k],
    }));

  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--color-rule)' }}>
      {segments.map((s) => (
        <div
          key={s.key}
          style={{ width: `${s.pct}%`, background: s.color }}
          title={`${s.key}: ${Math.round(s.pct)}%`}
        />
      ))}
    </div>
  );
}

function ratioColor(ratio: number | null, thresholds: { amber: number; red: number }): string {
  if (ratio === null) return 'var(--color-ink-2)';
  if (ratio >= thresholds.red) return 'var(--color-signal)';
  if (ratio >= thresholds.amber) return 'var(--color-cedar)';
  return 'var(--color-ink)';
}

export function CohortStatsCard({ label, stats, isActive, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cs-card w-full text-left px-5 py-4 transition-all"
      style={{
        background: 'var(--color-paper)',
        borderColor: isActive ? 'var(--color-ink)' : undefined,
        boxShadow: isActive ? 'inset 0 0 0 1px var(--color-ink)' : undefined,
        cursor: 'pointer',
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <h3
          className="cs-display truncate"
          style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-ink)' }}
        >
          {label}
        </h3>
        <span
          className="cs-mono flex-shrink-0"
          style={{ fontSize: '22px', fontWeight: 600, color: 'var(--color-ink)', fontFeatureSettings: "'tnum'" }}
        >
          {stats.headcount}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2">
        <div>
          <div className="cs-eyebrow">Avg time in level</div>
          <div className="cs-mono mt-0.5" style={{ fontSize: '13px', color: 'var(--color-ink)' }}>
            {stats.avgTimeInLevelMonths !== null ? `${stats.avgTimeInLevelMonths} mo` : '—'}
          </div>
        </div>
        <div>
          <div className="cs-eyebrow">Avg reward (1y)</div>
          <div className="cs-mono mt-0.5" style={{ fontSize: '13px', color: 'var(--color-ink)' }}>
            {stats.avgRewardValue1y !== null ? stats.avgRewardValue1y : '—'}
          </div>
        </div>
        <div>
          <div className="cs-eyebrow">Avg reward (3y)</div>
          <div className="cs-mono mt-0.5" style={{ fontSize: '13px', color: 'var(--color-ink)' }}>
            {stats.avgRewardValue3y !== null ? stats.avgRewardValue3y : '—'}
          </div>
        </div>
        <div>
          <div className="cs-eyebrow">vs Own Pace</div>
          <div
            className="cs-mono mt-0.5"
            style={{
              fontSize: '13px',
              color: ratioColor(stats.avgVsOwnPace, { amber: 1.1, red: 1.5 }),
            }}
          >
            {stats.avgVsOwnPace !== null ? `${stats.avgVsOwnPace}x` : '—'}
          </div>
        </div>
        <div>
          <div className="cs-eyebrow">vs Org Avg</div>
          <div
            className="cs-mono mt-0.5"
            style={{
              fontSize: '13px',
              color: ratioColor(stats.avgVsOrgAvg, { amber: 0.8, red: 1.5 }),
            }}
          >
            {stats.avgVsOrgAvg !== null ? `${stats.avgVsOrgAvg}x` : '—'}
          </div>
        </div>
      </div>

      <div className="mt-3">
        <div className="cs-eyebrow mb-1">Retention risk</div>
        <RiskBar mix={stats.riskMix} total={stats.headcount} />
      </div>
    </button>
  );
}
