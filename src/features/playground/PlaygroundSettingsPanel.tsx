import { useState } from 'react';
import {
  DEFAULT_HEALTH_LIMITS,
  EARLY_LABEL,
  EXPERIENCED_LABEL,
  loadHealthLimits,
  saveHealthLimits,
  validateHealthLimits,
  type HealthLimits,
} from './playgroundHealth';

/** Settings → Playground: the limits the org health check flags against. */
export function PlaygroundSettingsPanel() {
  const [draft, setDraft] = useState(() => {
    const l = loadHealthLimits();
    return { minSpan: String(l.minSpan), maxSpan: String(l.maxSpan), mixThreshold: String(l.mixThreshold) };
  });
  const [saved, setSaved] = useState(false);

  const parsed: HealthLimits = {
    minSpan: Number(draft.minSpan),
    maxSpan: Number(draft.maxSpan),
    mixThreshold: Number(draft.mixThreshold),
  };
  const error = Object.values(draft).some((v) => v.trim() === '') ? 'Fill in every limit.' : validateHealthLimits(parsed);

  function set(field: keyof typeof draft, value: string) {
    setDraft((d) => ({ ...d, [field]: value }));
    setSaved(false);
  }

  function save() {
    if (error) return;
    saveHealthLimits(parsed);
    setSaved(true);
  }

  function reset() {
    saveHealthLimits(null);
    const d = DEFAULT_HEALTH_LIMITS;
    setDraft({ minSpan: String(d.minSpan), maxSpan: String(d.maxSpan), mixThreshold: String(d.mixThreshold) });
    setSaved(true);
  }

  const field = (key: keyof typeof draft, label: string, help: string, suffix?: string) => (
    <label className="block">
      <span className="cs-eyebrow block mb-1.5">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          className="w-24 rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none"
        />
        {suffix && <span className="text-sm text-warm-gray">{suffix}</span>}
      </span>
      <span className="mt-1 block text-[11px] text-warm-gray">{help}</span>
    </label>
  );

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-walnut">Org health limits</h2>
        <p className="mt-1 text-sm text-warm-gray">
          The playground flags managers and teams outside these limits as you rearrange people.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {field('minSpan', 'Minimum span', 'Flag managers with fewer direct reports than this.', 'reports')}
        {field('maxSpan', 'Maximum span', 'Flag managers with more direct reports than this.', 'reports')}
      </div>
      {field(
        'mixThreshold',
        'Level-mix threshold',
        `Flag a first-line manager's team when more than this share of it is ${EARLY_LABEL}, or ${EXPERIENCED_LABEL}.`,
        '%',
      )}

      {error && <p className="text-sm text-signal">{error}</p>}

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={!!error}
          className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors disabled:opacity-50"
        >
          Save
        </button>
        <button onClick={reset} className="text-sm text-warm-gray underline hover:text-walnut">
          Reset to defaults
        </button>
        {saved && !error && <span className="text-sm text-moss">Saved</span>}
      </div>
    </div>
  );
}
