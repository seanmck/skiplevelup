import { Link } from 'react-router';
import { useDepartedPeople } from '../../db/hooks/usePeople';
import { updatePerson } from '../../db/hooks/usePeople';
import { Avatar } from '../../shared/Avatar';

function formatDate(date: Date | undefined): string {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function FormerList() {
  const people = useDepartedPeople();

  const sorted = [...people].sort((a, b) => {
    const da = a.departedDate ? new Date(a.departedDate).getTime() : 0;
    const db2 = b.departedDate ? new Date(b.departedDate).getTime() : 0;
    return db2 - da;
  });

  async function handleRestore(id: number) {
    await updatePerson(id, {
      departed: false,
      departedDate: undefined,
    });
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Former Team Members</h1>
        <p className="mt-1 text-sm text-warm-gray">{people.length} people</p>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
          No former team members.
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((person) => (
            <div
              key={person.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-cream-card px-5 py-4"
            >
              <Link
                to={`/person/${person.id}`}
                className="flex flex-1 items-center gap-4 min-w-0"
              >
                <Avatar name={person.name} photo={person.photo} />
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-walnut truncate block">
                    {person.name}
                  </span>
                  <p className="text-xs text-warm-gray truncate">
                    {person.role}{person.team && ` · ${person.team}`}
                  </p>
                </div>
                <div className="flex-shrink-0 text-right">
                  {person.departedDate && (
                    <p className="font-mono text-xs text-warm-gray">
                      Left {formatDate(person.departedDate)}
                    </p>
                  )}
                  {person.departedDestination && (
                    <p className="text-xs text-warm-gray/60">
                      → {person.departedDestination}
                    </p>
                  )}
                </div>
              </Link>
              <button
                onClick={() => handleRestore(person.id!)}
                className="flex-shrink-0 rounded border border-border bg-cream px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
              >
                Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
