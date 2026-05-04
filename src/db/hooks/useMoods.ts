import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { Mood } from '../../types';

export function useLatestMoods(): Map<number, Mood> {
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];
  const map = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = map.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      map.set(mood.personId, mood);
    }
  }
  return map;
}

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
