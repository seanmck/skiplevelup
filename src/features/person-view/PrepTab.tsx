import { Link } from 'react-router';
import type { Person, Mood, Win, ThemeCoverage, Review, FollowUp } from '../../types';
import type { FollowUpOwner } from '../../types';
import { ManagerContext } from './ManagerContext';
import { PersonalGlance } from './PersonalGlance';
import { EngagementTrend } from './EngagementTrend';
import { ThemesCovered } from './ThemesCovered';
import { RecentWins } from './RecentWins';
import { PrioritiesAndDev } from './PrioritiesAndDev';
import { OpenFollowUps } from './OpenFollowUps';
import { MoodLogger } from './MoodLogger';
import { VelocityAlert } from '../velocity/VelocityAlert';

interface PrepTabProps {
  person: Person;
  moods: Mood[];
  wins: Win[];
  themes: ThemeCoverage[];
  followUps: FollowUp[];
  latestReview: Review | null | undefined;
  onToggleFollowUp: (id: number) => void;
  onAddFollowUp: (text: string, owner: FollowUpOwner) => void;
}

export function PrepTab({
  person,
  moods,
  wins,
  themes,
  followUps,
  latestReview,
  onToggleFollowUp,
  onAddFollowUp,
}: PrepTabProps) {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div />
        <div className="flex gap-3">
          <Link
            to={`/person/${person.id}/capture`}
            className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Start Capture
          </Link>
          <button
            disabled
            className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-warm-gray/50 cursor-not-allowed"
            title="Coming soon"
          >
            Generate Conversation Prompts
          </button>
        </div>
      </div>

      {person.managerNote && <ManagerContext note={person.managerNote} />}

      <VelocityAlert person={person} />

      <PersonalGlance person={person} />

      <EngagementTrend moods={moods} />

      <ThemesCovered themes={themes} />

      <RecentWins wins={wins} />

      <PrioritiesAndDev person={person} latestReview={latestReview} />

      <OpenFollowUps
        followUps={followUps}
        onToggle={onToggleFollowUp}
        onAdd={onAddFollowUp}
      />

      <MoodLogger personId={person.id!} />
    </div>
  );
}
