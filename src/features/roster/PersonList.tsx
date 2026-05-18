import { PersonRow } from './PersonRow';
import type { Person, Mood } from '../../types';

export function PersonListBody({
  people,
  latestMoods,
  selectable,
  selected,
  onToggle,
}: {
  people: Person[];
  latestMoods: Map<number, Mood>;
  selectable?: boolean;
  selected?: Set<number>;
  onToggle?: (id: number) => void;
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
          selectable={selectable}
          selected={selected?.has(person.id!)}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
}
