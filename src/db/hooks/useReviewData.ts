import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { TalentDiscussion } from '../../types';

export function useLatestTalentDiscussions(personIds: number[]) {
  const key = personIds.join(',');
  return (
    useLiveQuery(
      async () => {
        if (personIds.length === 0) return new Map<number, TalentDiscussion>();
        const all = await db.talentDiscussions
          .where('personId')
          .anyOf(personIds)
          .toArray();
        const map = new Map<number, TalentDiscussion>();
        for (const entry of all) {
          const existing = map.get(entry.personId);
          if (!existing || new Date(entry.date).getTime() > new Date(existing.date).getTime()) {
            map.set(entry.personId, entry);
          }
        }
        return map;
      },
      [key]
    ) ?? new Map<number, TalentDiscussion>()
  );
}
