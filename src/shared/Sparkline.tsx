import type { Mood } from '../types';

const SCORE_COLORS: Record<number, string> = {
  1: '#B85A46',
  2: '#C4A87C',
  3: '#7B8F6E',
  // Legacy
  4: '#7B8F6E',
  5: '#7B8F6E',
};

function normalizeScore(score: number): number {
  if (score <= 1) return 1;
  if (score >= 4) return 3;
  if (score === 2) return 1;
  return score; // 3
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function Sparkline({ moods }: { moods: Mood[] }) {
  if (moods.length === 0) return null;

  const recent = moods.slice(-8);
  const maxHeight = 72;

  return (
    <div className="flex items-end gap-3">
      {recent.map((mood, i) => {
        const normalized = normalizeScore(mood.score);
        return (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <div
              className="w-7 rounded-t"
              style={{
                height: `${(normalized / 3) * maxHeight}px`,
                backgroundColor: SCORE_COLORS[mood.score] ?? '#C4A87C',
              }}
              title={`${normalized}/3`}
            />
            <span className="font-mono text-[10px] text-warm-gray">
              {formatDate(mood.date)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
