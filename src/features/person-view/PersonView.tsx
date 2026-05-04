import { useState } from 'react';
import { useParams, Link } from 'react-router';
import { usePersonData } from './hooks/usePersonData';
import { PersonHeader } from './PersonHeader';
import { PrepTab } from './PrepTab';
import { ProfileTab } from './ProfileTab';
import { HistoryTab } from './HistoryTab';
import { DepartureFlow } from './DepartureFlow';
import { updatePerson } from '../../db/hooks/usePeople';

type Tab = 'prep' | 'profile' | 'history';

export function PersonView() {
  const { id } = useParams<{ id: string }>();
  const personId = id ? Number(id) : undefined;
  const [tab, setTab] = useState<Tab>('prep');
  const [showDeparture, setShowDeparture] = useState(false);
  const {
    person,
    moods,
    notes,
    wins,
    themes,
    followUps,
    toggleFollowUp,
    addFollowUp,
    latestReview,
    manager,
  } = usePersonData(personId);

  if (!person) {
    return (
      <div className="p-12 text-center text-warm-gray">
        Person not found.{' '}
        <Link to="/" className="text-gold hover:text-walnut transition-colors">
          Back to roster
        </Link>
      </div>
    );
  }

  const isDeparted = !!person.departed;

  return (
    <div className="space-y-8">
      {isDeparted && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-cream-card px-5 py-3">
          <div>
            <span className="text-sm font-medium text-warm-gray">Former team member</span>
            {person.departedDate && (
              <span className="ml-2 font-mono text-xs text-warm-gray/60">
                Left {new Date(person.departedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            )}
            {person.departedDestination && (
              <span className="ml-2 text-xs text-warm-gray/60">
                → {person.departedDestination}
              </span>
            )}
          </div>
          <button
            onClick={() => updatePerson(person.id!, { departed: false, departedDate: undefined })}
            className="rounded border border-border bg-cream px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
          >
            Restore to Team
          </button>
        </div>
      )}

      <PersonHeader person={person} managerName={manager?.name} />

      <div className="border-b border-border">
        <nav className="flex items-center gap-8">
          <button
            onClick={() => setTab('prep')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'prep'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Prep
          </button>
          <button
            onClick={() => setTab('profile')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'profile'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Profile
          </button>
          <button
            onClick={() => setTab('history')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'history'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            History
          </button>
          {!isDeparted && (
            <div className="ml-auto flex items-center gap-4 pb-2.5">
              <Link
                to={`/person/${person.id}/capture`}
                className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90 transition-colors"
              >
                Capture
              </Link>
              <button
                onClick={() => setShowDeparture(true)}
                className="text-xs text-warm-gray/50 hover:text-terracotta transition-colors"
              >
                Remove from Team
              </button>
            </div>
          )}
        </nav>
      </div>

      {tab === 'prep' && (
        <PrepTab
          person={person}
          moods={moods}
          wins={wins}
          themes={themes}
          followUps={followUps}
          latestReview={latestReview}
          onToggleFollowUp={toggleFollowUp}
          onAddFollowUp={addFollowUp}
        />
      )}

      {tab === 'profile' && <ProfileTab person={person} />}

      {tab === 'history' && (
        <HistoryTab
          personId={person.id!}
          person={person}
          notes={notes}
          wins={wins}
          moods={[...moods].reverse()}
        />
      )}

      {showDeparture && (
        <DepartureFlow
          personId={person.id!}
          personName={person.name}
          onClose={() => setShowDeparture(false)}
        />
      )}
    </div>
  );
}
