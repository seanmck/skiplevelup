import type { Mood } from '../types';

const SCORE_COLORS: Record<number, string> = {
  1: '#B85A46',
  2: '#BA860B',
  3: '#C4A87C',
  4: '#7B8F6E',
  5: '#7B8F6E',
};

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
      {recent.map((mood, i) => (
        <div key={i} className="flex flex-col items-center gap-1.5">
          <div
            className="w-7 rounded-t"
            style={{
              height: `${(mood.score / 5) * maxHeight}px`,
              backgroundColor: SCORE_COLORS[mood.score] ?? '#C4A87C',
            }}
            title={`${mood.score}/5`}
          />
          <span className="font-mono text-[10px] text-warm-gray">
            {formatDate(mood.date)}
          </span>
        </div>
      ))}
    </div>
  );
}
