import type { LevelBucket } from './aggregations';
import { ChartCard } from './ChartCard';

interface Props {
  buckets: LevelBucket[];
}

const CHART_HEIGHT = 220;
const BAR_MIN_HEIGHT = 2;

export function LevelDistributionChart({ buckets }: Props) {
  if (buckets.length === 0) {
    return (
      <ChartCard eyebrow="Level" title="Level distribution">
        <Empty>No level data yet.</Empty>
      </ChartCard>
    );
  }

  const max = Math.max(...buckets.map((b) => b.total), 1);

  return (
    <ChartCard eyebrow="Level" title="Level distribution">
      <div className="relative">
        <div
          className="absolute left-0 top-0 bottom-7 flex flex-col justify-between cs-mono"
          style={{ fontSize: '10px', color: 'var(--color-ink-2)', width: '24px' }}
        >
          <span>{max}</span>
          <span>0</span>
        </div>

        <div className="ml-7 relative" style={{ height: `${CHART_HEIGHT}px` }}>
          <div className="flex h-full gap-2 items-stretch">
            {buckets.map((b) => {
              const pct = (b.total / max) * 100;
              return (
                <div
                  key={b.level}
                  className="flex flex-1 flex-col justify-end min-w-0"
                >
                  <div
                    style={{
                      height: `${b.total > 0 ? Math.max(pct, BAR_MIN_HEIGHT) : 0}%`,
                      background: 'var(--color-ink)',
                    }}
                    title={`${b.level}: ${b.total}`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="ml-7 flex gap-2 mt-2">
          {buckets.map((b) => (
            <div
              key={b.level}
              className="flex-1 flex flex-col items-center min-w-0"
            >
              <span
                className="cs-mono"
                style={{ fontSize: '10px', color: 'var(--color-ink)' }}
              >
                {b.total}
              </span>
              <span
                className="cs-mono mt-0.5 truncate w-full text-center"
                style={{ fontSize: '10px', color: 'var(--color-ink-2)' }}
                title={b.level}
              >
                {b.level}
              </span>
            </div>
          ))}
        </div>
      </div>
    </ChartCard>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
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
