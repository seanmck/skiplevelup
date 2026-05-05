import type { LocationBucket } from './aggregations';
import type { BucketSelection } from './BucketDrawer';
import { ChartCard } from './ChartCard';

interface Props {
  buckets: LocationBucket[];
  excluded: number;
  activeBucketId: string | null;
  onSelect: (selection: BucketSelection) => void;
}

export function LocationChart({ buckets, excluded, activeBucketId, onSelect }: Props) {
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
        <div className="space-y-1">
          {buckets.map((b) => {
            const pct = (b.count / max) * 100;
            const id = `location:${b.label}`;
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
                    category: 'Location',
                    label: b.label,
                    personIds: b.personIds,
                  })
                }
                className="w-full grid grid-cols-[160px_1fr_36px] items-center gap-3 px-1.5 py-1 rounded-[2px] transition-colors"
                style={{
                  background: isActive ? 'var(--color-paper-2)' : 'transparent',
                  border: 'none',
                  cursor: disabled ? 'default' : 'pointer',
                  outline: 'none',
                  textAlign: 'left',
                }}
              >
                <span
                  className="truncate"
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-ink)',
                    fontWeight: isActive ? 600 : 400,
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
