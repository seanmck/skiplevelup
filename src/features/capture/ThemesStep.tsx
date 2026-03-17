import type { Theme } from '../../types';
import { ALL_THEMES } from '../../types';
import { ThemeTag } from '../../shared/ThemeTag';

export function ThemesStep({
  selectedThemes,
  winText,
  onThemesChange,
  onWinTextChange,
}: {
  selectedThemes: Theme[];
  winText: string;
  onThemesChange: (themes: Theme[]) => void;
  onWinTextChange: (text: string) => void;
}) {
  function toggleTheme(theme: Theme) {
    if (selectedThemes.includes(theme)) {
      onThemesChange(selectedThemes.filter((t) => t !== theme));
    } else {
      onThemesChange([...selectedThemes, theme]);
    }
  }

  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-walnut">
        Themes Covered
      </h2>
      <p className="mb-5 text-sm text-warm-gray">
        Which topics came up during the meeting?
      </p>

      <div className="mb-8 flex flex-wrap gap-2">
        {ALL_THEMES.map((theme) => (
          <ThemeTag
            key={theme}
            theme={theme}
            selected={selectedThemes.includes(theme)}
            onClick={() => toggleTheme(theme)}
          />
        ))}
      </div>

      <div className="border-l-2 border-sage bg-cream-card rounded-r-lg py-4 pl-5 pr-6">
        <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-sage">
          Capture a win (optional)
        </label>
        <p className="mb-3 text-xs italic text-warm-gray">
          Did they mention an accomplishment or success?
        </p>
        <input
          type="text"
          value={winText}
          onChange={(e) => onWinTextChange(e.target.value)}
          placeholder="e.g., Shipped the new dashboard ahead of schedule"
          className="w-full rounded border border-border bg-cream px-3 py-2.5 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-sage focus:outline-none"
        />
      </div>
    </div>
  );
}
