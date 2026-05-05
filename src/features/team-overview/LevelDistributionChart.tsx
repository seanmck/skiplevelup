import type { LevelBucket } from './aggregations';
import type { BucketSelection } from './BucketDrawer';
import { ChartCard } from './ChartCard';
import { niceScale, makeTicks } from './chartScale';

interface Props {
  buckets: LevelBucket[];
  activeBucketId: string | null;
  onSelect: (selection: BucketSelection) => void;
}

const CHART_HEIGHT = 220;
const BAR_MIN_HEIGHT = 2;

function bucketId(level: string): string {
  return `level:${level}`;
}

export function LevelDistributionChart({ buckets, activeBucketId, onSelect }: Props) {
  if (buckets.length === 0) {
    return (
      <ChartCard eyebrow="Level" title="Level distribution">
        <Empty>No level data yet.</Empty>
      </ChartCard>
    );
  }

  const rawMax = Math.max(...buckets.map((b) => b.total), 1);
  const { max } = niceScale(rawMax);
  const ticks = makeTicks(max);

  return (
    <ChartCard eyebrow="Level" title="Level distribution">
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
              const pct = (b.total / max) * 100;
              const id = bucketId(b.level);
              const isActive = activeBucketId === id;
              const disabled = b.total === 0;
              return (
                <button
                  key={b.level}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onSelect({
                      id,
                      category: 'Level',
                      label: b.level,
                      personIds: b.personIds,
                    })
                  }
                  className="flex flex-1 flex-col justify-end min-w-0 group"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: disabled ? 'default' : 'pointer',
                  }}
                  title={`${b.level}: ${b.total}`}
                >
                  <div
                    className="transition-opacity group-hover:opacity-80"
                    style={{
                      height: `${b.total > 0 ? Math.max(pct, BAR_MIN_HEIGHT) : 0}%`,
                      background: 'var(--color-ink)',
                      outline: isActive ? '2px solid var(--color-ink)' : 'none',
                      outlineOffset: '2px',
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="ml-7 flex gap-2 mt-2">
          {buckets.map((b) => {
            const isActive = activeBucketId === bucketId(b.level);
            return (
              <div
                key={b.level}
                className="flex-1 flex flex-col items-center min-w-0"
              >
                <span
                  className="cs-mono truncate w-full text-center"
                  style={{
                    fontSize: '10px',
                    color: 'var(--color-ink)',
                    fontWeight: isActive ? 600 : 400,
                  }}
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
            );
          })}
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
