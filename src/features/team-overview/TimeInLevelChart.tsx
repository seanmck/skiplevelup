import type { TimeBucket } from './aggregations';
import type { BucketSelection } from './BucketDrawer';
import { ChartCard } from './ChartCard';

interface Props {
  buckets: TimeBucket[];
  excluded: number;
  activeBucketId: string | null;
  onSelect: (selection: BucketSelection) => void;
}

export function TimeInLevelChart({ buckets, excluded, activeBucketId, onSelect }: Props) {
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
        <div className="space-y-1">
          {buckets.map((b) => {
            const pct = (b.count / max) * 100;
            const fill = b.isStalled
              ? 'var(--color-signal)'
              : 'var(--color-ink)';
            const id = `time-in-level:${b.label}`;
            const isActive = activeBucketId === id;
            const disabled = b.count === 0;
            return (
              <button
                key={b.label}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onSelect({
                    id,
                    category: 'Time in level',
                    label: b.label,
                    personIds: b.personIds,
                  })
                }
                className="w-full grid grid-cols-[68px_1fr_28px] items-center gap-3 px-1.5 py-1 rounded-[2px] transition-colors"
                style={{
                  background: isActive ? 'var(--color-paper-2)' : 'transparent',
                  border: 'none',
                  cursor: disabled ? 'default' : 'pointer',
                  outline: 'none',
                }}
              >
                <span
                  className="cs-mono text-right"
                  style={{
                    fontSize: '11px',
                    color: 'var(--color-ink-2)',
                    fontWeight: isActive ? 600 : 400,
                  }}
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
                  className="cs-mono text-left"
                  style={{ fontSize: '11px', color: 'var(--color-ink)' }}
                >
                  {b.count}
                </span>
              </button>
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
