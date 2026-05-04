import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { TalentDiscussion } from '../../types';

/**
 * Fetch the latest TalentDiscussion record for each given personId that
 * belongs to the given cycle. Returns a map keyed by personId.
 */
export function useTalentDiscussionsForCycle(
  personIds: number[],
  cycle: string,
): Map<number, TalentDiscussion> {
  const key = `${cycle}::${personIds.join(',')}`;
  return (
    useLiveQuery(async () => {
      const map = new Map<number, TalentDiscussion>();
      if (personIds.length === 0 || !cycle) return map;
      const all = await db.talentDiscussions
        .where('personId')
        .anyOf(personIds)
        .toArray();
      for (const td of all) {
        if (td.cycle !== cycle) continue;
        const existing = map.get(td.personId);
        if (!existing || new Date(td.date).getTime() > new Date(existing.date).getTime()) {
          map.set(td.personId, td);
        }
      }
      return map;
    }, [key]) ?? new Map<number, TalentDiscussion>()
  );
}

/**
 * Upsert this cycle's TalentDiscussion record for a person. If a record for
 * (personId, cycle) already exists, merge the patch into it; otherwise create
 * a new one dated now. Returns the merged record plus a `created` flag so
 * callers (e.g. the import flow) can report new-vs-updated counts.
 *
 * Note: the patch is forwarded to Dexie verbatim. If you pass `{ field:
 * undefined }`, Dexie will clear that field. If you want blank cells to be
 * ignored (i.e. preserve whatever's already there), filter undefined keys out
 * of the patch before calling.
 */
export async function upsertCycleTalentDiscussion(
  personId: number,
  cycle: string,
  patch: Partial<Omit<TalentDiscussion, 'id' | 'personId' | 'cycle'>>,
): Promise<{ record: TalentDiscussion; created: boolean }> {
  const existing = await db.talentDiscussions
    .where('personId')
    .equals(personId)
    .and((td) => td.cycle === cycle)
    .first();

  if (existing && existing.id !== undefined) {
    await db.talentDiscussions.update(existing.id, patch);
    return { record: { ...existing, ...patch }, created: false };
  }

  const next: TalentDiscussion = {
    personId,
    cycle,
    date: new Date(),
    ...patch,
  };
  const id = await db.talentDiscussions.add(next);
  return { record: { ...next, id }, created: true };
}
