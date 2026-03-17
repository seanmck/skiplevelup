import { useState } from 'react';
import { Link } from 'react-router';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Person, Mood } from '../../types';
import { MoodDot } from '../../shared/MoodBadge';
import { Avatar } from '../../shared/Avatar';

function daysSince(date: Date | null | undefined): number | null {
  if (!date) return null;
  return Math.floor(
    (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)
  );
}

type SortField = 'days' | 'name';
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
      const daysA = a.lastMeeting ? daysSince(a.lastMeeting)! : 9999;
      const daysB = b.lastMeeting ? daysSince(b.lastMeeting)! : 9999;
      cmp = daysA - daysB;
    }
    return dir === 'asc' ? cmp : -cmp;
  });
}

export function OverdueList() {
  const people = useActivePeople();
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];
  const [sortField, setSortField] = useState<SortField>('days');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const latestMoods = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = latestMoods.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      latestMoods.set(mood.personId, mood);
    }
  }

  const overdue = people.filter((p) => {
    if (p.nextMeeting) return false;
    if (!p.lastMeeting) return true;
    return daysSince(p.lastMeeting)! > 180;
  });

  const sorted = sortPeople(overdue, sortField, sortDir);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
  }

  const arrow = (field: SortField) => {
    if (sortField !== field) return '';
    return sortDir === 'asc' ? ' \u2191' : ' \u2193';
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Overdue</h1>
        <p className="mt-1 text-sm text-warm-gray">
          {overdue.length} people overdue or never met
        </p>
      </div>

      {overdue.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
          You're all caught up. No one is overdue.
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
              onClick={() => handleSort('days')}
              className={`rounded px-2 py-1 transition-colors ${
                sortField === 'days'
                  ? 'bg-cream-card text-walnut'
                  : 'hover:text-walnut'
              }`}
            >
              Last Met{arrow('days')}
            </button>
          </div>
          <div className="space-y-1">
            {sorted.map((person) => (
              <OverdueRow
                key={person.id}
                person={person}
                mood={latestMoods.get(person.id!)}
                daysOverdue={daysSince(person.lastMeeting)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function OverdueRow({
  person,
  mood,
  daysOverdue,
}: {
  person: Person;
  mood?: Mood;
  daysOverdue: number | null;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border-l-2 border-terracotta bg-cream-card px-4 py-3 hover:bg-cream transition-colors">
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
        <span className="flex-shrink-0 font-mono text-sm text-terracotta">
          {daysOverdue !== null ? `${daysOverdue}d ago` : 'Never'}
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
}
