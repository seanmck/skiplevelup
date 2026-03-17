import { Link } from 'react-router';
import type { Person, Mood } from '../../types';
import { Sparkline } from '../../shared/Sparkline';
import { MoodDot } from '../../shared/MoodBadge';
import { Avatar } from '../../shared/Avatar';

function formatMeetingDate(date: Date): string {
  const d = new Date(date);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';

  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function UpcomingThisWeek({
  people,
  latestMoods,
  recentMoods,
}: {
  people: Person[];
  latestMoods: Map<number, Mood>;
  recentMoods: Map<number, Mood[]>;
}) {
  if (people.length === 0) return null;

  return (
    <div>
      <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Upcoming This Week
        <span className="ml-1 normal-case tracking-normal text-warm-gray/60">
          ({people.length})
        </span>
      </h2>
      <div className="space-y-1">
          {people.map((person) => {
            const mood = latestMoods.get(person.id!);
            const moods = recentMoods.get(person.id!) ?? [];

            return (
              <Link
                key={person.id}
                to={`/person/${person.id}`}
                className="flex items-center gap-3 rounded-lg bg-cream-card px-4 py-3 hover:bg-cream transition-colors"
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
                    {person.role} &middot; {person.team}
                  </p>
                </div>
                {moods.length > 1 && (
                  <div className="hidden sm:block flex-shrink-0">
                    <Sparkline moods={moods} />
                  </div>
                )}
                <span className="flex-shrink-0 font-mono text-xs text-gold">
                  {formatMeetingDate(person.nextMeeting!)}
                </span>
              </Link>
            );
          })}
        </div>
    </div>
  );
}
