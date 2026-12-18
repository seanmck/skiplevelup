import { BANDS, NO_LEVEL, type BandCounts } from './playgroundHealth';

/** Light → dark across the bands (PM1 lightest), so seniority reads left to right. */
const BAND_COLORS = ['#C9D3C4', '#8FA39A', '#5E7A68', '#2F4A3A'];
const NO_LEVEL_BG = 'repeating-linear-gradient(45deg, #DCD4BE 0 3px, #F1ECDC 3px 6px)';

function swatch(i: number): string {
  return i === NO_LEVEL ? NO_LEVEL_BG : BAND_COLORS[i] ?? '#999';
}

/** A stacked bar of people per level band, with an optional legend of counts. */
export function LevelMixBar({ counts, width = 160, legend = true }: {
  counts: BandCounts;
  width?: number;
  legend?: boolean;
}) {
  const total = counts.reduce((a, b) => a + b, 0);
  const names = [...BANDS.map((b) => b.name), 'No level'];
  const title = names.map((n, i) => `${n}: ${counts[i]}`).join(' · ');

  return (
    <span className="inline-flex items-center gap-3">
      <span
        className="inline-flex overflow-hidden rounded-sm"
        style={{ width, height: 10, background: 'var(--color-paper-2)' }}
        title={title}
      >
        {total > 0 && counts.map((c, i) => c > 0 && (
          <span key={i} style={{ width: `${(c / total) * 100}%`, background: swatch(i) }} />
        ))}
      </span>
      {legend && (
        <span className="cs-mono inline-flex flex-wrap items-center gap-x-2.5 text-[10px] text-ink-2">
          {names.map((n, i) => (i === NO_LEVEL && counts[i] === 0) ? null : (
            <span key={n} className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block h-2 w-2" style={{ background: swatch(i) }} />
              {n} {counts[i]}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
