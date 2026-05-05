import type { TimeBucket } from './aggregations';
import { ChartCard } from './ChartCard';

interface Props {
  buckets: TimeBucket[];
  excluded: number;
}

export function TimeInLevelChart({ buckets, excluded }: Props) {
  const max = Math.max(...buckets.map((b) => b.count), 1);
  const total = buckets.reduce((s, b) => s + b.count, 0);

  return (
    <ChartCard
      eyebrow="Tenure"
      title="Time in current level"
      footnote={
        excluded > 0
          ? `${excluded} excluded — no level start date.`
          : undefined
      }
    >
      {total === 0 ? (
        <Empty>No tenure data.</Empty>
      ) : (
        <div className="space-y-2.5">
          {buckets.map((b) => {
            const pct = (b.count / max) * 100;
            const fill = b.isStalled
              ? 'var(--color-signal)'
              : 'var(--color-ink)';
            return (
              <div key={b.label} className="grid grid-cols-[68px_1fr_28px] items-center gap-3">
                <span
                  className="cs-mono text-right"
                  style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
                >
                  {b.label}
                </span>
                <div
                  className="relative"
                  style={{
                    height: '14px',
                    background: 'var(--color-rule-2)',
                    borderRadius: '2px',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${b.count > 0 ? Math.max(pct, 3) : 0}%`,
                      background: fill,
                      borderRadius: '2px',
                      opacity: b.isStalled ? 0.85 : 1,
                    }}
                  />
                </div>
                <span
                  className="cs-mono"
                  style={{ fontSize: '11px', color: 'var(--color-ink)' }}
                >
                  {b.count}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </ChartCard>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-center italic"
      style={{
        minHeight: '140px',
        fontSize: '13px',
        color: 'var(--color-ink-2)',
      }}
    >
      {children}
    </div>
  );
}
