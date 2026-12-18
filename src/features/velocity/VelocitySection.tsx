import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Person } from '../../types';
import {
  calculateVelocity,
  classificationLabel,
  classificationBgColor,
  classificationTooltip,
  velocityNarrative,
  type VelocityResult,
} from './calculateVelocity';

function monthsBetween(a: Date, b: Date): number {
  return Math.max(0, Math.round(
    (new Date(b).getTime() - new Date(a).getTime()) / (1000 * 60 * 60 * 24 * 30)
  ));
}

function extractLevelNum(level: string): number {
  const m = level.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

const PROMO_PILL_W = 36;
const LABEL_GAP = 4;
const DURATION_CHAR_W = 5.4; // 9px IBM Plex Mono

/**
 * Place a segment's duration label. Normally it is centered above the line, but
 * the promo pill occupies the same band at the segment's start, so on short
 * stays the label has to move: past the pill on the open segment (nothing
 * follows it), or below the line on closed ones (the next step follows it).
 */
function durationLabelPosition(
  seg: { x1: number; y1: number; x2: number; label: string; dashed: boolean },
  hasPromoPill: boolean,
): { x: number; y: number } {
  const mid = (seg.x1 + seg.x2) / 2;
  const halfLabel = (seg.label.length * DURATION_CHAR_W) / 2;
  const above = seg.y1 - 8;
  const clearOfPill = seg.x1 + PROMO_PILL_W / 2 + LABEL_GAP + halfLabel;

  if (!hasPromoPill || mid >= clearOfPill) return { x: mid, y: above };
  if (seg.dashed) return { x: clearOfPill, y: above };
  // Below the line, keep clear of the vertical riser at the segment's start.
  return { x: Math.max(mid, seg.x1 + LABEL_GAP + halfLabel), y: seg.y1 + 13 };
}

function VelocityChart({ result }: { result: VelocityResult }) {
  const history = result.history;
  if (history.length === 0) return null;

  const W = 600;
  const H = 240;
  const PAD = { top: 20, right: 40, bottom: 40, left: 50 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  // Collect unique levels and sort
  const levels = [...new Set(history.map((e) => e.level))].sort(
    (a, b) => extractLevelNum(a) - extractLevelNum(b)
  );
  // Add next level for future projection
  const currentNum = extractLevelNum(levels[levels.length - 1]);
  const nextLevel = `L${currentNum + 1}`;

  const allLevels = [...levels];
  if (!allLevels.includes(nextLevel)) allLevels.push(nextLevel);

  // Y scale: level index
  function y(level: string): number {
    const idx = allLevels.indexOf(level);
    if (idx === -1) return PAD.top + plotH;
    return PAD.top + plotH - (idx / Math.max(allLevels.length - 1, 1)) * plotH;
  }

  // X scale: time
  const now = new Date();
  const allDates = history.map((e) => new Date(e.startDate).getTime());
  history.forEach((e) => { if (e.endDate) allDates.push(new Date(e.endDate).getTime()); });
  allDates.push(now.getTime());

  const rawMin = Math.min(...allDates);
  const rawMax = Math.max(...allDates);
  const range = rawMax - rawMin || 1;
  const pad = range * 0.08;
  const minDate = rawMin - pad;
  const maxDate = rawMax + pad;
  const dateRange = maxDate - minDate;

  function x(date: Date): number {
    return PAD.left + ((new Date(date).getTime() - minDate) / dateRange) * plotW;
  }

  function formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }

  // Build segments
  const segments: { x1: number; y1: number; x2: number; y2: number; label: string; dashed: boolean; labelX: number; labelY: number }[] = [];
  const promoMarkers: { cx: number; level: string }[] = [];

  const sorted = [...history].sort(
    (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
  );

  for (let i = 0; i < sorted.length; i++) {
    const entry = sorted[i];
    const endDate = entry.endDate ? new Date(entry.endDate) : now;
    const isDashed = entry.endDate === null;
    const duration = monthsBetween(entry.startDate, endDate);

    const seg = {
      x1: x(new Date(entry.startDate)),
      y1: y(entry.level),
      x2: x(endDate),
      y2: y(entry.level),
      label: duration > 0 ? `${duration}mo` : '',
      dashed: isDashed,
    };
    const labelPos = durationLabelPosition(seg, i > 0 && entry.event === 'promotion');
    segments.push({ ...seg, labelX: labelPos.x, labelY: labelPos.y });

    // Vertical connector to next level
    if (i < sorted.length - 1) {
      const next = sorted[i + 1];
      segments.push({
        x1: x(endDate),
        y1: y(entry.level),
        x2: x(new Date(next.startDate)),
        y2: y(next.level),
        label: '',
        dashed: false,
        labelX: 0,
        labelY: 0,
      });

      if (next.event === 'promotion') {
        promoMarkers.push({ cx: x(new Date(next.startDate)), level: next.level });
      }
    }
  }

  // Org average marker on the open segment
  const currentEntry = sorted.find((e) => e.endDate === null);
  let orgMarkerX: number | null = null;
  if (currentEntry && result.orgAvgMonths) {
    const markerDate = new Date(new Date(currentEntry.startDate).getTime() + result.orgAvgMonths * 30 * 24 * 60 * 60 * 1000);
    orgMarkerX = x(markerDate);
  }

  // If the most recent promotion marker sits essentially on top of "now"
  // (freshly promoted, or a future-dated approval), the separate "Now" dot and
  // label collide with the promo pill and its date label — producing an
  // unreadable overlap. Drop the redundant "Now" glyphs and let the promo
  // marker stand in as the current position.
  const NOW_MERGE_PX = 22;
  const promoOnNow = promoMarkers.some((m) => Math.abs(m.cx - x(now)) <= NOW_MERGE_PX);

  return (
    <div className="mb-4 overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[600px]" style={{ minWidth: '400px' }}>
        {/* Y-axis level labels */}
        {allLevels.map((level) => (
          <text
            key={level}
            x={PAD.left - 8}
            y={y(level) + 3}
            textAnchor="end"
            className="fill-warm-gray"
            style={{ fontSize: '10px', fontFamily: 'IBM Plex Mono, monospace' }}
          >
            {level}
          </text>
        ))}

        {/* Horizontal grid lines */}
        {allLevels.map((level) => (
          <line
            key={`g-${level}`}
            x1={PAD.left}
            y1={y(level)}
            x2={W - PAD.right}
            y2={y(level)}
            stroke="#D4C9B8"
            strokeWidth="0.5"
            strokeDasharray="3,3"
          />
        ))}

        {/* Segments */}
        {segments.map((seg, i) => (
          <g key={`seg-${i}`}>
            <line
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={seg.dashed ? '#C4A87C' : '#2C2418'}
              strokeWidth="2"
              strokeDasharray={seg.dashed ? '6,4' : undefined}
            />
            {seg.label && (
              <text
                x={seg.labelX}
                y={seg.labelY}
                textAnchor="middle"
                className="fill-walnut"
                style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace' }}
              >
                {seg.label}
              </text>
            )}
          </g>
        ))}

        {/* Promotion markers */}
        {promoMarkers.map((m, i) => (
          <g key={`pm-${i}`}>
            <line
              x1={m.cx}
              y1={PAD.top}
              x2={m.cx}
              y2={PAD.top + plotH}
              stroke="#8B6E8F"
              strokeWidth="1"
              strokeDasharray="4,3"
              opacity="0.5"
            />
            <rect
              x={m.cx - PROMO_PILL_W / 2}
              y={y(m.level) - 20}
              width={PROMO_PILL_W}
              height="14"
              rx="3"
              fill="#8B6E8F"
              opacity="0.15"
            />
            <text
              x={m.cx}
              y={y(m.level) - 10}
              textAnchor="middle"
              fill="#8B6E8F"
              style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 500 }}
            >
              → {m.level}
            </text>
          </g>
        ))}

        {/* Org average marker */}
        {orgMarkerX !== null && (
          <g>
            <line
              x1={orgMarkerX}
              y1={y(result.currentLevel!) - 6}
              x2={orgMarkerX}
              y2={y(result.currentLevel!) + 6}
              stroke="#8A7D6B"
              strokeWidth="1.5"
            />
            <text
              x={orgMarkerX}
              y={y(result.currentLevel!) + 18}
              textAnchor="middle"
              className="fill-warm-gray"
              style={{ fontSize: '8px', fontFamily: 'IBM Plex Mono, monospace' }}
            >
              org avg: {result.orgAvgMonths}mo
            </text>
          </g>
        )}

        {/* Now marker (hidden when it coincides with the latest promo marker) */}
        {!promoOnNow && (
          <circle
            cx={x(now)}
            cy={y(result.currentLevel!)}
            r="4"
            fill="#C4A87C"
            stroke="#EFEBE3"
            strokeWidth="1.5"
          />
        )}

        {/* Future level (hollow) */}
        {result.currentLevel && (
          <g>
            <circle
              cx={x(now) + 20}
              cy={y(nextLevel)}
              r="4"
              fill="none"
              stroke="#8B6E8F"
              strokeWidth="1.5"
            />
            <text
              x={x(now) + 30}
              y={y(nextLevel) + 3}
              className="fill-plum"
              style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace' }}
            >
              {nextLevel}?
            </text>
          </g>
        )}

        {/* X-axis date labels for key transitions */}
        {sorted.map((entry, i) => (
          <text
            key={`xl-${i}`}
            x={x(new Date(entry.startDate))}
            y={H - PAD.bottom + 14}
            textAnchor="middle"
            className="fill-warm-gray"
            style={{ fontSize: '8px', fontFamily: 'IBM Plex Mono, monospace' }}
          >
            {formatDate(new Date(entry.startDate))}
          </text>
        ))}
        {!promoOnNow && (
          <text
            x={x(now)}
            y={H - PAD.bottom + 14}
            textAnchor="middle"
            className="fill-gold"
            style={{ fontSize: '8px', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 500 }}
          >
            Now
          </text>
        )}
      </svg>
    </div>
  );
}

function StatsRow({ result }: { result: VelocityResult }) {
  function ratioColor(ratio: number | null, thresholds: { amber: number; red: number }): string {
    if (ratio === null) return 'text-walnut';
    if (ratio >= thresholds.red) return 'text-terracotta';
    if (ratio >= thresholds.amber) return 'text-amber-signal';
    return 'text-walnut';
  }

  return (
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      <div className="rounded-lg border border-border bg-cream-card p-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Avg Pace</p>
        <p className="mt-1 font-mono text-lg font-medium text-walnut">
          {result.avgPaceMonths !== null ? `${result.avgPaceMonths}mo` : '—'}
        </p>
      </div>
      <div className="rounded-lg border border-border bg-cream-card p-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Current Interval</p>
        <p className={`mt-1 font-mono text-lg font-medium ${
          result.classification === 'stalled' ? 'text-terracotta' :
          result.classification === 'approaching' ? 'text-amber-signal' : 'text-walnut'
        }`}>
          {result.currentIntervalMonths !== null ? `${result.currentIntervalMonths}mo` : '—'}
        </p>
      </div>
      <div className="rounded-lg border border-border bg-cream-card p-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">vs Own Pace</p>
        <p className={`mt-1 font-mono text-lg font-medium ${ratioColor(result.ratioToOwnPace, { amber: 1.1, red: 1.5 })}`}>
          {result.ratioToOwnPace !== null ? `${result.ratioToOwnPace}x` : '—'}
        </p>
      </div>
      <div className="rounded-lg border border-border bg-cream-card p-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">vs Org Avg</p>
        <p className={`mt-1 font-mono text-lg font-medium ${
          result.orgAvgMonths === null ? 'text-warm-gray' :
          ratioColor(result.ratioToOrgAvg, { amber: 0.8, red: 1.5 })
        }`}>
          {result.ratioToOrgAvg !== null
            ? `${result.ratioToOrgAvg}x`
            : '—'}
        </p>
        {result.orgAvgCount < 3 && (
          <p className="mt-0.5 text-[10px] text-warm-gray/60">Insufficient data</p>
        )}
      </div>
    </div>
  );
}

export function VelocitySection({ person }: { person: Person }) {
  const allPeople = useActivePeople();
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];
  const result = calculateVelocity(person, allPeople, allRewards);

  if (result.history.length === 0 || !result.classification) return null;

  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Promotion Velocity
        </h3>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide cursor-help ${classificationBgColor(result.classification)}`}
          title={classificationTooltip(result.classification)}
        >
          {classificationLabel(result.classification)}
        </span>
      </div>

      <VelocityChart result={result} />
      <StatsRow result={result} />

      {velocityNarrative(result) && (
        <p className="text-sm italic text-warm-gray">
          {velocityNarrative(result)}
        </p>
      )}
    </section>
  );
}
