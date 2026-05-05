import type { LevelBucket } from './aggregations';
import { ChartCard } from './ChartCard';
import { niceScale, makeTicks } from './chartScale';

interface Props {
  buckets: LevelBucket[];
}

const RISK_COLORS = {
  high: 'var(--color-signal)',
  medium: 'var(--color-cedar)',
  low: 'var(--color-moss)',
  unknown: 'var(--color-mist)',
} as const;

const SEGMENT_ORDER: ('low' | 'medium' | 'high' | 'unknown')[] = [
  'low',
  'medium',
  'high',
  'unknown',
];

const CHART_HEIGHT = 220;
const BAR_MIN_HEIGHT = 2;

export function LevelByRiskChart({ buckets }: Props) {
  if (buckets.length === 0) {
    return (
      <ChartCard eyebrow="Risk" title="Retention risk by level">
        <EmptyState>No level data yet.</EmptyState>
      </ChartCard>
    );
  }

  const rawMax = Math.max(...buckets.map((b) => b.total), 1);
  const { max } = niceScale(rawMax);
  const ticks = makeTicks(max);

  return (
    <ChartCard
      eyebrow="Risk"
      title="Retention risk by level"
      legend={[
        { label: 'Low', color: RISK_COLORS.low },
        { label: 'Medium', color: RISK_COLORS.medium },
        { label: 'High', color: RISK_COLORS.high },
        { label: 'Unknown', color: RISK_COLORS.unknown },
      ]}
    >
      <div className="relative">
        <div
          className="absolute left-0 top-0 bottom-7 flex flex-col justify-between cs-mono"
          style={{ fontSize: '10px', color: 'var(--color-ink-2)', width: '24px' }}
        >
          {ticks.map((t, i) => (
            <span key={i} style={{ textAlign: 'right' }}>{Number.isInteger(t) ? t : t.toFixed(1)}</span>
          ))}
        </div>

        <div className="ml-7 relative" style={{ height: `${CHART_HEIGHT}px` }}>
          <div className="flex h-full gap-2 items-stretch">
            {buckets.map((b) => {
              const totalPct = (b.total / max) * 100;
              return (
                <div
                  key={b.level}
                  className="flex flex-1 flex-col justify-end min-w-0"
                >
                  <div
                    className="flex flex-col-reverse"
                    style={{
                      height: `${b.total > 0 ? Math.max(totalPct, BAR_MIN_HEIGHT) : 0}%`,
                    }}
                    title={`${b.level}: ${b.total}`}
                  >
                    {SEGMENT_ORDER.map((seg) => {
                      const count = b.byRisk[seg];
                      if (count === 0 || b.total === 0) return null;
                      const segPct = (count / b.total) * 100;
                      return (
                        <div
                          key={seg}
                          style={{
                            height: `${segPct}%`,
                            background: RISK_COLORS[seg],
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* x-axis labels */}
        <div className="ml-7 flex gap-2 mt-2">
          {buckets.map((b) => (
            <div
              key={b.level}
              className="flex-1 flex flex-col items-center min-w-0"
            >
              <span
                className="cs-mono truncate w-full text-center"
                style={{ fontSize: '10px', color: 'var(--color-ink)' }}
                title={b.level}
              >
                {b.level}
              </span>
              <span
                className="cs-mono mt-0.5"
                style={{ fontSize: '10px', color: 'var(--color-ink-2)' }}
              >
                ({b.total})
              </span>
            </div>
          ))}
        </div>

      </div>
    </ChartCard>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-center italic"
      style={{
        minHeight: '180px',
        fontSize: '13px',
        color: 'var(--color-ink-2)',
      }}
    >
      {children}
    </div>
  );
}
