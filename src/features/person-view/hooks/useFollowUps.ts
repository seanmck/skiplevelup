import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../db/database';
import type { FollowUpOwner } from '../../../types';

export function useFollowUps(personId: number | undefined) {
  const followUps =
    useLiveQuery(
      () =>
        personId
          ? db.followUps
              .where('personId')
              .equals(personId)
              .reverse()
              .sortBy('date')
          : [],
      [personId]
    ) ?? [];

  async function toggleFollowUp(id: number) {
    const item = await db.followUps.get(id);
    if (item) {
      await db.followUps.update(id, { done: !item.done });
    }
  }

  async function addFollowUp(text: string, owner: FollowUpOwner, cycle?: string) {
    if (!personId) return;
    await db.followUps.add({
      personId,
      text,
      done: false,
      owner,
      date: new Date(),
      cycle,
    });
  }

  return { followUps, toggleFollowUp, addFollowUp };
}
