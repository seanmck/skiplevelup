import { useState } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { PersonRow } from './PersonRow';
import { ImportFlow } from '../import/ImportFlow';
import { AddPersonFlow } from './AddPersonFlow';
import type { Mood } from '../../types';

export function PersonList() {
  const people = useActivePeople();
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];
  const [showImport, setShowImport] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const latestMoods = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = latestMoods.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      latestMoods.set(mood.personId, mood);
    }
  }

  return (
    <div>
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-walnut">Team</h1>
          <p className="mt-1 text-sm text-warm-gray">{people.length} people</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAdd(true)}
            className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Add Person
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
          >
            Import CSV
          </button>
        </div>
      </div>
      <div className="space-y-3">
        {people.map((person) => (
          <PersonRow
            key={person.id}
            person={person}
            latestMood={latestMoods.get(person.id!)}
          />
        ))}
      </div>
      {people.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
          No one here yet. Add people or import a CSV to get started.
        </div>
      )}
      {showImport && <ImportFlow onClose={() => setShowImport(false)} />}
      {showAdd && <AddPersonFlow onClose={() => setShowAdd(false)} />}
    </div>
  );
}
