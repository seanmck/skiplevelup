import { Link } from 'react-router';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Mood } from '../../types';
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

export function UpcomingList() {
  const people = useActivePeople();
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];

  const latestMoods = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = latestMoods.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      latestMoods.set(mood.personId, mood);
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = people
    .filter((p) => {
      if (!p.nextMeeting) return false;
      const meetDate = new Date(p.nextMeeting);
      meetDate.setHours(0, 0, 0, 0);
      return meetDate >= today;
    })
    .sort(
      (a, b) =>
        new Date(a.nextMeeting!).getTime() - new Date(b.nextMeeting!).getTime()
    );

  return (
    <div>
      <p className="mb-4 text-sm text-warm-gray">{upcoming.length} meetings scheduled</p>

      {upcoming.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
          No upcoming meetings. Set a next meeting date on any person's profile.
        </div>
      ) : (
        <div className="space-y-1">
          {upcoming.map((person) => {
            const mood = latestMoods.get(person.id!);
            return (
              <div
                key={person.id}
                className="flex items-center gap-3 rounded-lg bg-cream-card px-4 py-3 hover:bg-cream transition-colors"
              >
                <Link
                  to={`/person/${person.id}`}
                  className="flex flex-1 items-center gap-3 min-w-0"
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
                      {person.role}{person.team && ` · ${person.team}`}
                    </p>
                  </div>
                  <span className="flex-shrink-0 font-mono text-sm text-gold">
                    {formatMeetingDate(person.nextMeeting!)}
                  </span>
                </Link>
                <Link
                  to={`/person/${person.id}/capture`}
                  className="flex-shrink-0 rounded border border-border bg-cream px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
                >
                  Capture
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
