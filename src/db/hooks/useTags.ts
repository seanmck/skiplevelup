import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { Tag } from '../../types';

/** All tags across all people. */
export function useTags() {
  return useLiveQuery(() => db.tags.toArray()) ?? [];
}

/** Tags for a specific person. */
export function usePersonTags(personId: number | undefined) {
  return useLiveQuery(
    () => (personId ? db.tags.where('personId').equals(personId).toArray() : []),
    [personId],
  ) ?? [];
}

/** Distinct tag values across the whole dataset. */
export function useDistinctTagValues(): string[] {
  const tags = useTags();
  const values = new Set(tags.map((t) => t.value));
  return Array.from(values).sort();
}

export async function addTag(personId: number, value: string) {
  const existing = await db.tags
    .where('personId')
    .equals(personId)
    .and((t) => t.value === value)
    .first();
  if (existing) return existing.id;
  return db.tags.add({ personId, value });
}

export async function removeTag(id: number) {
  return db.tags.delete(id);
}

export async function removeTagByValue(personId: number, value: string) {
  return db.tags
    .where('personId')
    .equals(personId)
    .and((t) => t.value === value)
    .delete();
}

export async function bulkAddTags(entries: Omit<Tag, 'id'>[]) {
  return db.tags.bulkAdd(entries as Tag[]);
}
