import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { PromoRubricAssessment, RubricRating } from '../../types';

/**
 * Fetch promo rubric assessments for the given person IDs in a specific cycle.
 * Returns a map keyed by personId.
 */
export function usePromoRubricAssessments(
  personIds: number[],
  cycle: string,
): Map<number, PromoRubricAssessment> {
  const key = `${cycle}::${personIds.join(',')}`;
  return (
    useLiveQuery(async () => {
      const map = new Map<number, PromoRubricAssessment>();
      if (personIds.length === 0 || !cycle) return map;
      const all = await db.promoRubricAssessments
        .where('personId')
        .anyOf(personIds)
        .toArray();
      for (const ra of all) {
        if (ra.cycle !== cycle) continue;
        map.set(ra.personId, ra);
      }
      return map;
    }, [key]) ?? new Map<number, PromoRubricAssessment>()
  );
}

type RubricCategoryId = 'strategic' | 'customer' | 'outcomes' | 'agency';
type RubricTextId = 'strategicText' | 'customerText' | 'outcomesText' | 'agencyText';

/**
 * Upsert a rubric assessment for the given person+cycle. Merges the patch
 * into the existing record or creates a new one.
 */
export async function upsertPromoRubricAssessment(
  personId: number,
  cycle: string,
  patch: Partial<Record<RubricCategoryId, RubricRating | undefined>> &
    Partial<Record<RubricTextId, string>> &
    { note?: string; approved?: boolean; promoRewardId?: number },
): Promise<void> {
  const existing = await db.promoRubricAssessments
    .where('[personId+cycle]')
    .equals([personId, cycle])
    .first();

  if (existing && existing.id !== undefined) {
    await db.promoRubricAssessments.update(existing.id, {
      ...patch,
      updatedAt: new Date(),
    });
  } else {
    await db.promoRubricAssessments.add({
      personId,
      cycle,
      ...patch,
      updatedAt: new Date(),
    });
  }
}
