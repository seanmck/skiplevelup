import type { VelocityBucket } from './aggregations';
import type { BucketSelection } from './BucketDrawer';
import { ChartCard } from './ChartCard';
import { classificationTooltip } from '../velocity/calculateVelocity';

const UNKNOWN_TOOLTIP =
  'No classification available — typically because the person has no level start date, or because no promotion history exists in the team to compute a comparison from.';

function tooltipFor(classification: VelocityBucket['classification']): string {
  return classification === 'unknown'
    ? UNKNOWN_TOOLTIP
    : classificationTooltip(classification);
}

interface Props {
  buckets: VelocityBucket[];
  activeBucketId: string | null;
  onSelect: (selection: BucketSelection) => void;
}

function bucketId(classification: string): string {
  return `velocity:${classification}`;
}

const VELOCITY_COLORS: Record<string, string> = {
  accelerating: 'var(--color-moss)',
  'new-in-level': 'var(--color-sky)',
  approaching: 'var(--color-cedar)',
  stalled: 'var(--color-signal)',
  plateaued: 'var(--color-mist)',
  unknown: 'var(--color-mist)',
};

export function VelocityMixChart({ buckets, activeBucketId, onSelect }: Props) {
  const total = buckets.reduce((s, b) => s + b.count, 0);

  function selectBucket(b: VelocityBucket) {
    onSelect({
      id: bucketId(b.classification),
      category: 'Velocity',
      label: b.label,
      personIds: b.personIds,
    });
  }

  return (
    <ChartCard eyebrow="Career velocity" title="Promotion pace mix">
      {total === 0 ? (
        <Empty>No velocity data.</Empty>
      ) : (
        <div>
          {/* Stacked bar */}
          <div
            className="flex w-full overflow-hidden"
            style={{
              height: '20px',
              borderRadius: '2px',
              border: '1px solid var(--color-rule)',
            }}
          >
            {buckets.map((b) => {
              if (b.count === 0) return null;
              const pct = (b.count / total) * 100;
              const isActive = activeBucketId === bucketId(b.classification);
              return (
                <button
                  key={b.classification}
                  type="button"
                  onClick={() => selectBucket(b)}
                  title={`${b.label}: ${b.count} — ${tooltipFor(b.classification)}`}
                  className="transition-opacity hover:opacity-80"
                  style={{
                    width: `${pct}%`,
                    background: VELOCITY_COLORS[b.classification],
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    outline: isActive ? '2px solid var(--color-ink)' : 'none',
                    outlineOffset: '-2px',
                    position: isActive ? 'relative' : undefined,
                    zIndex: isActive ? 1 : undefined,
                  }}
                />
              );
            })}
          </div>

          {/* Legend rows with counts */}
          <ul className="mt-4 grid grid-cols-2 gap-x-5 gap-y-1">
            {buckets.map((b) => {
              const pct = total > 0 ? Math.round((b.count / total) * 100) : 0;
              const isActive = activeBucketId === bucketId(b.classification);
              const disabled = b.count === 0;
              return (
                <li key={b.classification}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => selectBucket(b)}
                    className="w-full flex items-center justify-between gap-2 px-1.5 py-1 rounded-[2px] transition-colors"
                    style={{
                      background: isActive ? 'var(--color-paper-2)' : 'transparent',
                      border: 'none',
                      cursor: disabled ? 'default' : 'pointer',
                      opacity: disabled ? 0.55 : 1,
                    }}
                    title={tooltipFor(b.classification)}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          background: VELOCITY_COLORS[b.classification],
                          flexShrink: 0,
                        }}
                      />
                      <span
                        className="truncate"
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-ink)',
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        {b.label}
                      </span>
                    </span>
                    <span
                      className="cs-mono"
                      style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
                    >
                      {b.count} ({pct}%)
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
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
