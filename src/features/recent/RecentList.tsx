import { useState } from 'react';
import { Link } from 'react-router';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Person, Mood } from '../../types';
import { MoodDot } from '../../shared/MoodBadge';
import { Avatar } from '../../shared/Avatar';

function daysSince(date: Date): number {
  return Math.floor(
    (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)
  );
}

function formatLastMet(date: Date): string {
  const days = daysSince(date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

type SortField = 'date' | 'name';
type SortDir = 'asc' | 'desc';

function sortPeople(
  people: Person[],
  field: SortField,
  dir: SortDir
): Person[] {
  return [...people].sort((a, b) => {
    let cmp: number;
    if (field === 'name') {
      cmp = a.name.localeCompare(b.name);
    } else {
      cmp =
        new Date(b.lastMeeting!).getTime() -
        new Date(a.lastMeeting!).getTime();
    }
    return dir === 'asc' ? cmp : -cmp;
  });
}

export function RecentList() {
  const people = useActivePeople();
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const latestMoods = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = latestMoods.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      latestMoods.set(mood.personId, mood);
    }
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const recent = people.filter((p) => {
    if (!p.lastMeeting) return false;
    return new Date(p.lastMeeting) >= thirtyDaysAgo;
  });

  const sorted = sortPeople(recent, sortField, sortDir);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'asc');
    }
  }

  const arrow = (field: SortField) => {
    if (sortField !== field) return '';
    return sortDir === 'asc' ? ' \u2191' : ' \u2193';
  };

  return (
    <div>
      <p className="mb-4 text-sm text-warm-gray">
        {recent.length} check-in{recent.length !== 1 ? 's' : ''} in the last 30
        days
      </p>

      {recent.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
          No check-ins in the last 30 days.
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
            <span>Sort by:</span>
            <button
              onClick={() => handleSort('name')}
              className={`rounded px-2 py-1 transition-colors ${
                sortField === 'name'
                  ? 'bg-cream-card text-walnut'
                  : 'hover:text-walnut'
              }`}
            >
              Name{arrow('name')}
            </button>
            <button
              onClick={() => handleSort('date')}
              className={`rounded px-2 py-1 transition-colors ${
                sortField === 'date'
                  ? 'bg-cream-card text-walnut'
                  : 'hover:text-walnut'
              }`}
            >
              Last Met{arrow('date')}
            </button>
          </div>
          <div className="space-y-1">
            {sorted.map((person) => (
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
                      {latestMoods.get(person.id!) && (
                        <MoodDot
                          score={latestMoods.get(person.id!)!.score}
                        />
                      )}
                    </div>
                    <p className="text-xs text-warm-gray truncate">
                      {person.role}
                      {person.team && ` · ${person.team}`}
                    </p>
                  </div>
                  <span className="flex-shrink-0 font-mono text-sm text-gold">
                    {formatLastMet(person.lastMeeting!)}
                  </span>
                </Link>
                <Link
                  to={`/person/${person.id}`}
                  className="flex-shrink-0 rounded border border-border bg-cream px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
                >
                  View
                </Link>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
