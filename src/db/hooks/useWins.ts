import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';

export function useWins(personId: number | undefined) {
  return (
    useLiveQuery(
      () =>
        personId
          ? db.wins.where('personId').equals(personId).reverse().sortBy('date')
          : [],
      [personId]
    ) ?? []
  );
}

export async function addWin(personId: number, text: string) {
  return db.wins.add({ personId, text, date: new Date() });
}
