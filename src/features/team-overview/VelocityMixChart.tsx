import type { VelocityBucket } from './aggregations';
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
}

const VELOCITY_COLORS: Record<string, string> = {
  accelerating: 'var(--color-moss)',
  'new-in-level': 'var(--color-sky)',
  approaching: 'var(--color-cedar)',
  stalled: 'var(--color-signal)',
  plateaued: 'var(--color-mist)',
  unknown: 'var(--color-mist)',
};

export function VelocityMixChart({ buckets }: Props) {
  const total = buckets.reduce((s, b) => s + b.count, 0);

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
              return (
                <div
                  key={b.classification}
                  title={`${b.label}: ${b.count} — ${tooltipFor(b.classification)}`}
                  style={{
                    width: `${pct}%`,
                    background: VELOCITY_COLORS[b.classification],
                  }}
                />
              );
            })}
          </div>

          {/* Legend rows with counts */}
          <ul className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2">
            {buckets.map((b) => {
              const pct = total > 0 ? Math.round((b.count / total) * 100) : 0;
              return (
                <li
                  key={b.classification}
                  className="flex items-center justify-between gap-2"
                  title={tooltipFor(b.classification)}
                >
                  <span className="flex items-center gap-2 min-w-0 cursor-help">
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
                        textDecoration: 'underline',
                        textDecorationStyle: 'dotted',
                        textUnderlineOffset: '3px',
                        textDecorationColor: 'var(--color-rule)',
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
