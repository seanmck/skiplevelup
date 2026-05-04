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
import { useIsRedacted } from '../../shared/ManagerDataContext';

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
  const redacted = useIsRedacted(person.id);

  return (
    <div className="space-y-8">
      {person.managerNote && <ManagerContext note={person.managerNote} />}

      {!redacted && <VelocityAlert person={person} />}

      <PersonalGlance person={person} />

      <EngagementTrend moods={moods} />

      <ThemesCovered themes={themes} />

      <RecentWins wins={wins} />

      <PrioritiesAndDev person={person} latestReview={redacted ? null : latestReview} />

      <OpenFollowUps
        followUps={followUps}
        onToggle={onToggleFollowUp}
        onAdd={onAddFollowUp}
      />

      <MoodLogger personId={person.id!} />
    </div>
  );
}
