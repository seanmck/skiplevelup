import { MOOD_CONFIG } from '../../shared/MoodBadge';

export function MoodStep({
  value,
  onSelect,
}: {
  value: number | null;
  onSelect: (score: number) => void;
}) {
  return (
    <div className="text-center">
      <h2 className="mb-2 text-xl font-bold text-walnut">
        How were they feeling?
      </h2>
      <p className="mb-8 text-sm text-warm-gray">
        Rate their overall mood and energy during the meeting
      </p>
      <div className="flex justify-center gap-5">
        {[1, 2, 3, 4, 5].map((score) => {
          const config = MOOD_CONFIG[score];
          return (
            <button
              key={score}
              onClick={() => onSelect(score)}
              className={`flex h-20 w-20 flex-col items-center justify-center rounded-lg border transition-all hover:scale-105 ${
                value === score
                  ? 'border-gold bg-cream-card shadow-[0_1px_3px_rgba(44,36,24,0.06)]'
                  : 'border-border hover:border-gold/60'
              }`}
            >
              <span className={`h-5 w-5 rounded-full ${config?.dot}`} />
              <span className="mt-2 text-[11px] text-warm-gray">
                {config?.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
