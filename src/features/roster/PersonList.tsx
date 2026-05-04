import { PersonRow } from './PersonRow';
import type { Person, Mood } from '../../types';

export function PersonListBody({
  people,
  latestMoods,
}: {
  people: Person[];
  latestMoods: Map<number, Mood>;
}) {
  if (people.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
        No one here yet. Add people or import a CSV to get started.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {people.map((person) => (
        <PersonRow
          key={person.id}
          person={person}
          latestMood={latestMoods.get(person.id!)}
        />
      ))}
    </div>
  );
}
