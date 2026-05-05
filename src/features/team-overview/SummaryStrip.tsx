import type { CohortAggregations } from './aggregations';

interface Props {
  agg: CohortAggregations;
}

interface Tile {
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

export function SummaryStrip({ agg }: Props) {
  const tiles: Tile[] = [
    {
      label: 'People',
      value: String(agg.total),
    },
    {
      label: 'Tops',
      value: fmtCountPct(agg.topsCount, agg.total),
      tone: agg.topsCount > 0 ? 'moss' : undefined,
    },
    {
      label: 'Bottoms',
      value: fmtCountPct(agg.bottomsCount, agg.total),
      tone: agg.bottomsCount > 0 ? 'signal' : undefined,
    },
    {
      label: 'High retention risk',
      value: fmtCountPct(agg.highRiskCount, agg.total),
      alert: agg.highRiskCount > 0,
    },
    {
      label: 'Stalled',
      value: String(agg.stalledCount),
      alert: agg.stalledCount > 0,
    },
    {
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
        return (
          <div
            key={t.label}
            className="cs-card px-4 py-3"
            style={{ background: 'var(--color-paper)' }}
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
          </div>
        );
      })}
    </div>
  );
}
