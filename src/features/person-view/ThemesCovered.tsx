import type { ThemeCoverage, Theme } from '../../types';
import { ALL_THEMES } from '../../types';
import { ThemeTag } from '../../shared/ThemeTag';
export function ThemesCovered({ themes }: { themes: ThemeCoverage[] }) {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const recentThemes = new Set(
    themes
      .filter((t) => new Date(t.date) >= ninetyDaysAgo)
      .map((t) => t.theme)
  );

  const covered = ALL_THEMES.filter((t) => recentThemes.has(t));
  const notCovered = ALL_THEMES.filter((t) => !recentThemes.has(t));

  if (themes.length === 0) {
    return null;
  }

  return (
    <div>
      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Themes Covered{' '}
        <span className="normal-case tracking-normal text-warm-gray/60">(last 90 days)</span>
      </h3>
      <div className="mb-4 flex flex-wrap gap-2">
        {covered.map((theme) => (
          <ThemeTag key={theme} theme={theme} />
        ))}
      </div>
      {notCovered.length > 0 && (
        <>
          <h4 className="mb-2 text-[11px] uppercase tracking-[0.5px] text-warm-gray/60">
            Not recently covered
          </h4>
          <div className="flex flex-wrap gap-2">
            {notCovered.map((theme) => (
              <span
                key={theme}
                className="rounded border border-border/60 px-3 py-1 text-[11px] uppercase tracking-wide text-warm-gray/50"
              >
                {formatTheme(theme)}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function formatTheme(theme: Theme): string {
  return theme
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
