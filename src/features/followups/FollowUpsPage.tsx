import { useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { useActivePeople } from '../../db/hooks/usePeople';
import { Avatar } from '../../shared/Avatar';
import type { FollowUp, Person } from '../../types';

type FilterOwner = 'all' | 'you' | 'them';
type SortField = 'person' | 'date' | 'owner';
type SortDir = 'asc' | 'desc';

export function FollowUpsPage() {
  const people = useActivePeople();
  const allFollowUps = useLiveQuery(() => db.followUps.toArray()) ?? [];
  const [showDone, setShowDone] = useState(false);
  const [filterOwner, setFilterOwner] = useState<FilterOwner>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const peopleById = new Map<number, Person>(people.map((p) => [p.id!, p]));

  const filtered = allFollowUps
    .filter((f) => {
      if (!showDone && f.done) return false;
      if (filterOwner !== 'all' && f.owner !== filterOwner) return false;
      // Only show follow-ups for active people
      if (!peopleById.has(f.personId)) return false;
      return true;
    })
    .sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'person': {
          const nameA = peopleById.get(a.personId)?.name ?? '';
          const nameB = peopleById.get(b.personId)?.name ?? '';
          cmp = nameA.localeCompare(nameB);
          break;
        }
        case 'date':
          cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
          break;
        case 'owner':
          cmp = a.owner.localeCompare(b.owner);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

  const openCount = allFollowUps.filter((f) => !f.done && peopleById.has(f.personId)).length;
  const doneCount = allFollowUps.filter((f) => f.done && peopleById.has(f.personId)).length;

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'person' || field === 'owner' ? 'asc' : 'desc');
    }
  }

  const arrow = (field: SortField) => {
    if (sortField !== field) return '';
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  };

  async function toggleFollowUp(id: number) {
    const item = await db.followUps.get(id);
    if (item) {
      await db.followUps.update(id, { done: !item.done });
    }
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Follow-ups</h1>
        <p className="mt-1 text-sm text-warm-gray">
          {openCount} open{doneCount > 0 && ` · ${doneCount} completed`}
        </p>
      </div>

      {/* Filters */}
      <div className="mb-6 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <label className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Owner</label>
          <select
            value={filterOwner}
            onChange={(e) => setFilterOwner(e.target.value as FilterOwner)}
            className="rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none"
          >
            <option value="all">All</option>
            <option value="you">You</option>
            <option value="them">Them</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm text-walnut">
          <input
            type="checkbox"
            checked={showDone}
            onChange={(e) => setShowDone(e.target.checked)}
            className="accent-walnut"
          />
          Show completed
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm italic text-warm-gray">
          {openCount === 0 ? 'No open follow-ups. Nice work!' : 'No follow-ups match the current filters.'}
        </div>
      ) : (
        <div className="overflow-auto rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-cream-card">
              <tr>
                <th className="w-10 px-3 py-2">
                  <span className="sr-only">Done</span>
                </th>
                <th
                  onClick={() => handleSort('person')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Person{arrow('person')}
                </th>
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
                  Follow-up
                </th>
                <th
                  onClick={() => handleSort('owner')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Owner{arrow('owner')}
                </th>
                <th
                  onClick={() => handleSort('date')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Created{arrow('date')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <FollowUpRow
                  key={f.id}
                  followUp={f}
                  person={peopleById.get(f.personId)}
                  onToggle={toggleFollowUp}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FollowUpRow({
  followUp,
  person,
  onToggle,
}: {
  followUp: FollowUp;
  person?: Person;
  onToggle: (id: number) => void;
}) {
  return (
    <tr className={`border-t border-border/60 hover:bg-cream-card/50 ${followUp.done ? 'opacity-50' : ''}`}>
      <td className="px-3 py-2">
        <input
          type="checkbox"
          checked={followUp.done}
          onChange={() => onToggle(followUp.id!)}
          className="accent-walnut"
        />
      </td>
      <td className="px-3 py-2">
        {person ? (
          <Link to={`/person/${person.id}`} className="flex items-center gap-2">
            <Avatar name={person.name} photo={person.photo} size="sm" />
            <span className="font-medium text-walnut hover:text-gold transition-colors">{person.name}</span>
          </Link>
        ) : (
          <span className="text-warm-gray">—</span>
        )}
      </td>
      <td className={`px-3 py-2 ${followUp.done ? 'text-warm-gray/50 line-through' : 'text-walnut'}`}>
        {followUp.text}
      </td>
      <td className="px-3 py-2">
        <span
          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
            followUp.owner === 'you'
              ? 'border-gold/40 text-gold'
              : 'border-border text-warm-gray'
          }`}
        >
          {followUp.owner === 'you' ? 'You' : 'Them'}
        </span>
      </td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">
        {new Date(followUp.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
      </td>
    </tr>
  );
}
