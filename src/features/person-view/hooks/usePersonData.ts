import { usePerson } from '../../../db/hooks/usePeople';
import { useMoods } from '../../../db/hooks/useMoods';
import { useNotes } from '../../../db/hooks/useNotes';
import { useWins } from '../../../db/hooks/useWins';
import { useThemeCoverage } from '../../../db/hooks/useThemes';
import { useFollowUps } from './useFollowUps';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../db/database';
import type { Review } from '../../../types';

export function usePersonData(personId: number | undefined) {
  const person = usePerson(personId);
  const moods = useMoods(personId);
  const notes = useNotes(personId);
  const wins = useWins(personId);
  const themes = useThemeCoverage(personId);
  const { followUps, toggleFollowUp, addFollowUp } = useFollowUps(personId);

  const latestReview = useLiveQuery(
    () => {
      if (!personId) return undefined;
      return db.reviews
        .where('personId')
        .equals(personId)
        .reverse()
        .sortBy('date')
        .then((reviews): Review | undefined => reviews[0]);
    },
    [personId]
  );

  const manager = useLiveQuery(
    () =>
      person?.managerId ? db.people.get(person.managerId) : undefined,
    [person?.managerId]
  );

  return {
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
  };
}
