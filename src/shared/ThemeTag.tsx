import type { Theme } from '../types';

const THEME_STYLES: Record<string, { bg: string; text: string }> = {
  'career-growth': { bg: 'bg-plum/15', text: 'text-plum' },
  'blockers': { bg: 'bg-terracotta/15', text: 'text-terracotta' },
  'wellbeing': { bg: 'bg-sage/15', text: 'text-sage' },
  'team-dynamics': { bg: 'bg-gold/15', text: 'text-walnut' },
  'recognition': { bg: 'bg-amber-signal/15', text: 'text-amber-signal' },
  'development': { bg: 'bg-plum/15', text: 'text-plum' },
  'onboarding': { bg: 'bg-sage/15', text: 'text-sage' },
  'engagement': { bg: 'bg-gold/15', text: 'text-walnut' },
  'cross-functional': { bg: 'bg-amber-signal/15', text: 'text-amber-signal' },
  'retention': { bg: 'bg-terracotta/15', text: 'text-terracotta' },
  'workload-capacity': { bg: 'bg-amber-signal/15', text: 'text-amber-signal' },
  'feedback-performance': { bg: 'bg-plum/15', text: 'text-plum' },
  'innovation-ideas': { bg: 'bg-sage/15', text: 'text-sage' },
  'manager-relationship': { bg: 'bg-gold/15', text: 'text-walnut' },
  'role-clarity': { bg: 'bg-terracotta/15', text: 'text-terracotta' },
};

const DEFAULT_STYLE = { bg: 'bg-border/40', text: 'text-warm-gray' };

function formatTheme(theme: string): string {
  return theme
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function ThemeTag({
  theme,
  selected,
  onClick,
}: {
  theme: Theme;
  selected?: boolean;
  onClick?: () => void;
}) {
  const style = THEME_STYLES[theme] ?? DEFAULT_STYLE;
  const interactive = onClick
    ? `cursor-pointer transition-all ${selected ? 'ring-1 ring-gold ring-offset-1 ring-offset-cream opacity-100' : 'opacity-60 hover:opacity-100'}`
    : '';

  return (
    <span
      className={`inline-flex items-center rounded px-3 py-1 text-[11px] font-medium tracking-wide uppercase ${style.bg} ${style.text} ${interactive}`}
      onClick={onClick}
    >
      {formatTheme(theme)}
    </span>
  );
}
