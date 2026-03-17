import type { Person } from '../../types';

export function PersonalGlance({ person }: { person: Person }) {
  const hasPersonalInfo =
    person.family || person.hobbies || person.personalNotes;

  if (!hasPersonalInfo) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border bg-cream-card p-6">
      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Personal Glance
      </h3>
      <div className="space-y-1.5 text-sm text-walnut">
        {person.family && (
          <p>
            <span className="font-semibold text-warm-gray">Family:</span>{' '}
            <span className="italic">{person.family}</span>
          </p>
        )}
        {person.hobbies && (
          <p>
            <span className="font-semibold text-warm-gray">Hobbies:</span>{' '}
            <span className="italic">{person.hobbies}</span>
          </p>
        )}
        {person.personalNotes && (
          <p>
            <span className="font-semibold text-warm-gray">Notes:</span>{' '}
            <span className="italic">{person.personalNotes}</span>
          </p>
        )}
      </div>
    </div>
  );
}
