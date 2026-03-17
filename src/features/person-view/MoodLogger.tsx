import { MOOD_CONFIG } from '../../shared/MoodBadge';
import { addMood } from '../../db/hooks/useMoods';

export function MoodLogger({ personId }: { personId: number }) {
  async function handleMoodClick(score: number) {
    await addMood(personId, score);
  }

  return (
    <div>
      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Quick Mood Log
      </h3>
      <div className="flex gap-3">
        {[1, 2, 3, 4, 5].map((score) => {
          const config = MOOD_CONFIG[score];
          return (
            <button
              key={score}
              onClick={() => handleMoodClick(score)}
              className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-cream-card transition-all hover:border-gold hover:shadow-[0_1px_3px_rgba(44,36,24,0.06)]"
              title={config?.label}
            >
              <span className={`h-3.5 w-3.5 rounded-full ${config?.dot}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
