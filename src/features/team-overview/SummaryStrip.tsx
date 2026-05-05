import type { CohortAggregations, SummaryMetric } from './aggregations';
import type { BucketSelection } from './BucketDrawer';

interface Props {
  agg: CohortAggregations;
  activeBucketId: string | null;
  onSelect: (selection: BucketSelection) => void;
}

interface Tile {
  metric: SummaryMetric;
  label: string;
  value: string;
  hint?: string;
  alert?: boolean;
  tone?: 'moss' | 'signal';
}

function fmtCountPct(count: number, total: number): string {
  if (count === 0) return '0';
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return `${count} (${pct}%)`;
}

export function SummaryStrip({ agg, activeBucketId, onSelect }: Props) {
  const tiles: Tile[] = [
    {
      metric: 'total',
      label: 'People',
      value: String(agg.total),
    },
    {
      metric: 'tops',
      label: 'Tops',
      value: fmtCountPct(agg.topsCount, agg.total),
      tone: agg.topsCount > 0 ? 'moss' : undefined,
    },
    {
      metric: 'bottoms',
      label: 'Bottoms',
      value: fmtCountPct(agg.bottomsCount, agg.total),
      tone: agg.bottomsCount > 0 ? 'signal' : undefined,
    },
    {
      metric: 'high-risk',
      label: 'High retention risk',
      value: fmtCountPct(agg.highRiskCount, agg.total),
      alert: agg.highRiskCount > 0,
    },
    {
      metric: 'stalled',
      label: 'Stalled',
      value: String(agg.stalledCount),
      alert: agg.stalledCount > 0,
    },
    {
      metric: 'promoted-12mo',
      label: 'Promoted (12mo)',
      value: fmtCountPct(agg.promotedLast12Count, agg.total),
      tone: agg.promotedLast12Count > 0 ? 'moss' : undefined,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((t) => {
        const color = t.alert
          ? 'var(--color-signal)'
          : t.tone === 'moss'
            ? 'var(--color-moss)'
            : t.tone === 'signal'
              ? 'var(--color-signal)'
              : 'var(--color-ink)';
        const id = `summary:${t.metric}`;
        const personIds = agg.summaryPeople[t.metric];
        const isActive = activeBucketId === id;
        const disabled = personIds.length === 0;
        return (
          <button
            type="button"
            key={t.label}
            disabled={disabled}
            onClick={() =>
              onSelect({
                id,
                category: 'Summary',
                label: t.label,
                personIds,
              })
            }
            className="cs-card px-4 py-3 text-left transition-all"
            style={{
              background: 'var(--color-paper)',
              borderColor: isActive ? 'var(--color-ink)' : undefined,
              boxShadow: isActive ? 'inset 0 0 0 1px var(--color-ink)' : undefined,
              cursor: disabled ? 'default' : 'pointer',
              opacity: disabled ? 0.55 : 1,
            }}
          >
            <div className="cs-eyebrow">{t.label}</div>
            <div
              className="cs-display mt-2"
              style={{
                fontSize: '28px',
                lineHeight: 1.05,
                fontWeight: 600,
                color,
                fontFeatureSettings: "'tnum'",
              }}
            >
              {t.value}
            </div>
          </button>
        );
      })}
    </div>
  );
}
