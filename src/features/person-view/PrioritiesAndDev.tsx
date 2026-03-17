import type { Person, Review } from '../../types';

export function PrioritiesAndDev({
  person,
  latestReview,
}: {
  person: Person;
  latestReview: Review | null | undefined;
}) {
  const hasPriorities = person.priorities && person.priorities.length > 0;
  const hasReview = latestReview?.devAreas || latestReview?.goals;

  if (!hasPriorities && !hasReview) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div>
        <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Current Priorities
        </h3>
        {hasPriorities ? (
          <ul className="space-y-2">
            {person.priorities!.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-walnut">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gold" />
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-warm-gray">No priorities set</p>
        )}
      </div>
      <div>
        <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Development Areas
          {latestReview && (
            <span className="ml-1 normal-case tracking-normal text-warm-gray/60">
              (from{' '}
              {new Date(latestReview.date).toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              })}{' '}
              review)
            </span>
          )}
        </h3>
        {hasReview ? (
          <div className="space-y-2.5 text-sm text-walnut">
            {latestReview!.devAreas && (
              <div>
                <span className="font-semibold text-warm-gray">Areas: </span>
                {latestReview!.devAreas}
              </div>
            )}
            {latestReview!.goals && (
              <div>
                <span className="font-semibold text-warm-gray">Goals: </span>
                {latestReview!.goals}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm italic text-warm-gray">No review data</p>
        )}
      </div>
    </div>
  );
}
