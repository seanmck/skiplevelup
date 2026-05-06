import { Fragment, type ReactNode } from 'react';
import type { Segment } from './segments';
import { SEGMENT_LABEL, SEGMENT_ORDER } from './segments';
import { listReviewCycleOptions } from './useActiveCycle';

// Segments where a visual separator should appear before the chip, splitting
// the strip into talent-category, promos, attrition, and not-yet-discussed groups.
const DIVIDER_BEFORE: Set<Segment> = new Set(['promos', 'attrition', 'notDiscussed']);

interface Props {
  cycle: string;
  onCycleChange: (next: string) => void;
  counts: Record<Segment, number>;
  activeSegment: Segment;
  onSegmentChange: (next: Segment) => void;
  tabs?: ReactNode;
}

const SEGMENT_TONE: Record<Segment, string> = {
  tops: 'cs-chip-moss',
  bottoms: 'cs-chip-signal',
  stars: 'cs-chip-cedar',
  promos: 'cs-chip',
  attrition: 'cs-chip-signal',
  other: 'cs-chip',
  notDiscussed: 'cs-chip-mist',
};

export function CalibrationHeader({
  cycle,
  onCycleChange,
  counts,
  activeSegment,
  onSegmentChange,
  tabs,
}: Props) {
  const cycleOptions = listReviewCycleOptions(cycle);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-6 flex-wrap">
        <div>
          <div className="cs-eyebrow">Talent Discussion · {cycle}</div>
          <h1
            className="cs-display mt-1.5"
            style={{ fontSize: '38px', lineHeight: 1.05, fontWeight: 600, color: 'var(--color-ink)' }}
          >
            Meeting Mode
          </h1>
        </div>

        <label className="flex items-center gap-2">
          <span className="cs-eyebrow">Cycle</span>
          <select
            value={cycle}
            onChange={(e) => onCycleChange(e.target.value)}
            className="cs-mono px-3 py-2 text-[13px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              color: 'var(--color-ink)',
            }}
          >
            {cycleOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>

      {tabs}

      <div className="flex items-center gap-2 flex-wrap">
        {SEGMENT_ORDER.map((seg) => {
          const isActive = seg === activeSegment;
          const cls = isActive ? 'cs-chip cs-chip-active' : `cs-chip ${SEGMENT_TONE[seg]}`;
          return (
            <Fragment key={seg}>
              {DIVIDER_BEFORE.has(seg) && (
                <span
                  aria-hidden
                  style={{
                    width: '1px',
                    alignSelf: 'stretch',
                    background: 'var(--color-rule)',
                    margin: '0 4px',
                  }}
                />
              )}
              <button
                onClick={() => onSegmentChange(seg)}
                className={cls}
                style={{ cursor: 'pointer' }}
              >
                <span>{SEGMENT_LABEL[seg]}</span>
                <span className="cs-mono" style={{ fontSize: '11px', opacity: 0.85 }}>
                  {counts[seg]}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
