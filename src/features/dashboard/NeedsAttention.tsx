import { Link } from 'react-router';
import type { Person, Mood } from '../../types';
import { MoodDot } from '../../shared/MoodBadge';
import { Avatar } from '../../shared/Avatar';
import type { VelocityResult } from '../velocity/calculateVelocity';
import { useManagerDataSettings } from '../../shared/ManagerDataContext';

function daysSinceMet(date: Date | null | undefined): number | null {
  if (!date) return null;
  return Math.floor(
    (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)
  );
}

export function NeedsAttention({
  people,
  latestMoods,
  velocities,
}: {
  people: Person[];
  latestMoods: Map<number, Mood>;
  velocities?: Map<number, VelocityResult>;
}) {
  const { hideManagerData, managerIds } = useManagerDataSettings();

  if (people.length === 0) return null;

  return (
    <div>
      <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Needs Attention
        <span className="ml-1 normal-case tracking-normal text-warm-gray/60">
          ({people.length})
        </span>
      </h2>
      <div className="space-y-1">
          {people.map((person) => {
            const mood = latestMoods.get(person.id!);
            const days = daysSinceMet(person.lastMeeting);
            const isLowMood = mood && mood.score <= 1;
            const isOverdue = days !== null && days > 180;
            const v = velocities?.get(person.id!);
            const isManagerRedacted = hideManagerData && managerIds.has(person.id!);
            const isStalled = !isManagerRedacted && v?.classification === 'stalled';
            const isApproaching = !isManagerRedacted && v?.classification === 'approaching';

            return (
              <Link
                key={person.id}
                to={`/person/${person.id}`}
                className="flex items-center gap-3 rounded-lg border-l-2 border-terracotta bg-cream-card px-4 py-3 hover:bg-cream transition-colors"
              >
                <Avatar name={person.name} photo={person.photo} size="md" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-walnut truncate">
                      {person.name}
                    </span>
                    {mood && <MoodDot score={mood.score} />}
                  </div>
                  <p className="text-xs text-warm-gray truncate">
                    {person.role}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                  {isLowMood && (
                    <span className="text-xs text-terracotta">
                      Low mood
                    </span>
                  )}
                  {isOverdue && (
                    <span className="font-mono text-xs text-terracotta">
                      {days}d since met
                    </span>
                  )}
                  {isStalled && (
                    <span className="text-xs text-terracotta">
                      Stalled at {v?.currentLevel}
                    </span>
                  )}
                  {isApproaching && !isStalled && (
                    <span className="text-xs text-amber-signal">
                      Approaching promo window
                    </span>
                  )}
                  {!isLowMood && !isOverdue && !isStalled && !isApproaching && days !== null && (
                    <span className="font-mono text-xs text-warm-gray">
                      {days}d ago
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
    </div>
  );
}
