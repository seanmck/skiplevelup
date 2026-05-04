import type { Mood } from '../../types';
import { MOOD_CONFIG } from '../../shared/MoodBadge';

const BAR_COLORS: Record<number, string> = {
  1: '#B85A46',
  2: '#C4A87C',
  3: '#7B8F6E',
};

function normalizeScore(score: number): number {
  if (score <= 1) return 1;
  if (score >= 4) return 3;
  if (score === 2) return 1;
  return 2; // score 3
}

export function EngagementDistribution({
  latestMoods,
}: {
  latestMoods: Map<number, Mood>;
}) {
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  for (const mood of latestMoods.values()) {
    const normalized = normalizeScore(mood.score);
    counts[normalized] = (counts[normalized] ?? 0) + 1;
  }

  const maxCount = Math.max(...Object.values(counts), 1);
  const total = latestMoods.size;

  if (total === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-cream-card p-6 shadow-[0_1px_3px_rgba(44,36,24,0.06)]">
      <h2 className="mb-4 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Engagement Distribution
        <span className="ml-1 normal-case tracking-normal text-warm-gray/60">
          ({total} with mood data)
        </span>
      </h2>
      <div className="flex items-end gap-6">
          {[1, 2, 3].map((score) => {
            const count = counts[score];
            const heightPct = maxCount > 0 ? (count / maxCount) * 100 : 0;
            return (
              <div key={score} className="flex flex-1 flex-col items-center gap-2">
                <span className="font-mono text-sm text-walnut">{count}</span>
                <div className="w-full" style={{ height: '120px' }}>
                  <div className="flex h-full items-end">
                    <div
                      className="w-full rounded-t"
                      style={{
                        height: `${Math.max(heightPct, 4)}%`,
                        backgroundColor: BAR_COLORS[score],
                      }}
                    />
                  </div>
                </div>
                <span className="text-xs text-warm-gray">
                  {MOOD_CONFIG[score]?.label}
                </span>
              </div>
            );
          })}
        </div>
    </div>
  );
}
