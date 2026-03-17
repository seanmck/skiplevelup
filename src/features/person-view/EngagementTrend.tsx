import type { Mood } from '../../types';
import { Sparkline } from '../../shared/Sparkline';
import { MoodBadge } from '../../shared/MoodBadge';
export function EngagementTrend({ moods }: { moods: Mood[] }) {
  if (moods.length === 0) {
    return null;
  }

  const latest = moods[moods.length - 1];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Engagement Trend
        </h3>
        {latest && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-warm-gray">Latest:</span>
            <MoodBadge score={latest.score} />
          </div>
        )}
      </div>
      <Sparkline moods={moods} />
    </div>
  );
}
