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

/** Distinct tag keys across the whole dataset. */
export function useTagKeys(): string[] {
  const tags = useTags();
  const keys = new Set(tags.map((t) => t.key));
  return Array.from(keys).sort();
}

export async function addTag(personId: number, key: string, value: string) {
  const existing = await db.tags
    .where('[key+value]')
    .equals([key, value])
    .and((t) => t.personId === personId)
    .first();
  if (existing) return existing.id;
  return db.tags.add({ personId, key, value });
}

export async function removeTag(id: number) {
  return db.tags.delete(id);
}

export async function removeTagByKeyValue(personId: number, key: string, value: string) {
  return db.tags
    .where('[key+value]')
    .equals([key, value])
    .and((t) => t.personId === personId)
    .delete();
}

export async function bulkAddTags(entries: Omit<Tag, 'id'>[]) {
  return db.tags.bulkAdd(entries as Tag[]);
}

/** Remove all tags with a given key (used when deleting a tag category). */
export async function removeTagsByKey(key: string) {
  const toDelete = await db.tags.filter((t) => t.key === key).toArray();
  const ids = toDelete.map((t) => t.id).filter((id): id is number => id !== undefined);
  return db.tags.bulkDelete(ids);
}
