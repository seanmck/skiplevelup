import type { LocationBucket } from './aggregations';
import { ChartCard } from './ChartCard';

interface Props {
  buckets: LocationBucket[];
  excluded: number;
}

export function LocationChart({ buckets, excluded }: Props) {
  const max = Math.max(...buckets.map((b) => b.count), 1);
  const total = buckets.reduce((s, b) => s + b.count, 0);

  return (
    <ChartCard
      eyebrow="Geography"
      title="Where the team sits"
      footnote={
        excluded > 0
          ? `${excluded} excluded — no location.`
          : undefined
      }
    >
      {total === 0 ? (
        <Empty>No location data.</Empty>
      ) : (
        <div className="space-y-2">
          {buckets.map((b) => {
            const pct = (b.count / max) * 100;
            return (
              <div
                key={b.label}
                className="grid grid-cols-[160px_1fr_36px] items-center gap-3"
              >
                <span
                  className="truncate"
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-ink)',
                  }}
                  title={b.label}
                >
                  {b.label}
                </span>
                <div
                  className="relative"
                  style={{
                    height: '12px',
                    background: 'var(--color-rule-2)',
                    borderRadius: '2px',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.max(pct, 3)}%`,
                      background: 'var(--color-ink)',
                      borderRadius: '2px',
                    }}
                  />
                </div>
                <span
                  className="cs-mono text-right"
                  style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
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
