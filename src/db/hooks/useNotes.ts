import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';

export function useNotes(personId: number | undefined) {
  return (
    useLiveQuery(
      () =>
        personId
          ? db.notes.where('personId').equals(personId).reverse().sortBy('date')
          : [],
      [personId]
    ) ?? []
  );
}

export async function addNote(personId: number, text: string) {
  return db.notes.add({ personId, text, date: new Date() });
}
