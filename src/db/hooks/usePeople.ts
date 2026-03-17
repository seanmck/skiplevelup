import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { Person } from '../../types';

export function usePeople() {
  return useLiveQuery(() => db.people.toArray()) ?? [];
}

export function useActivePeople() {
  return useLiveQuery(() =>
    db.people.filter((p) => !p.departed).toArray()
  ) ?? [];
}

export function useDepartedPeople() {
  return useLiveQuery(() =>
    db.people.filter((p) => !!p.departed).toArray()
  ) ?? [];
}

export function usePerson(id: number | undefined) {
  return useLiveQuery(() => (id ? db.people.get(id) : undefined), [id]);
}

export async function addPerson(
  person: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>
) {
  const now = new Date();
  return db.people.add({ ...person, createdAt: now, updatedAt: now } as Person);
}

export async function updatePerson(id: number, changes: Partial<Person>) {
  return db.people.update(id, { ...changes, updatedAt: new Date() });
}
