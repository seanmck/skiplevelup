import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';

export function useMoods(personId: number | undefined) {
  return (
    useLiveQuery(
      () =>
        personId
          ? db.moods.where('personId').equals(personId).sortBy('date')
          : [],
      [personId]
    ) ?? []
  );
}

export async function addMood(personId: number, score: number) {
  return db.moods.add({ personId, score, date: new Date() });
}
