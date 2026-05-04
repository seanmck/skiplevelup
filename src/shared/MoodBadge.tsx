const MOOD_CONFIG: Record<number, { dot: string; label: string }> = {
  1: { dot: 'bg-terracotta', label: 'Low' },
  2: { dot: 'bg-gold', label: 'Medium' },
  3: { dot: 'bg-sage', label: 'High' },
  // Legacy mappings for old 5-point data
  4: { dot: 'bg-sage', label: 'High' },
  5: { dot: 'bg-sage', label: 'High' },
};

export function MoodBadge({ score, size = 'sm' }: { score: number; size?: 'sm' | 'lg' }) {
  const config = MOOD_CONFIG[score] ?? MOOD_CONFIG[2];
  const dotSize = size === 'lg' ? 'h-3 w-3' : 'h-2 w-2';
  const textSize = size === 'lg' ? 'text-base' : 'text-sm';
  return (
    <span className={`inline-flex items-center gap-2 ${textSize}`}>
      <span className={`${dotSize} rounded-full ${config.dot}`} />
      <span className="text-walnut">{config.label}</span>
    </span>
  );
}

export function MoodDot({ score }: { score: number }) {
  const config = MOOD_CONFIG[score] ?? MOOD_CONFIG[2];
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${config.dot}`}
      title={config.label}
    />
  );
}

export { MOOD_CONFIG };
