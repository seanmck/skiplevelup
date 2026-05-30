import { db } from '../../db/database';

export interface BackupData {
  version: 1;
  exportedAt: string;
  people: unknown[];
  notes: unknown[];
  moods: unknown[];
  followUps: unknown[];
  wins: unknown[];
  rewards: unknown[];
  reviews: unknown[];
  themeCoverage: unknown[];
  talentDiscussions?: unknown[];
  promoRubricAssessments?: unknown[];
}

export async function exportBackup(): Promise<BackupData> {
  const [people, notes, moods, followUps, wins, rewards, reviews, themeCoverage, talentDiscussions, promoRubricAssessments] =
    await Promise.all([
      db.people.toArray(),
      db.notes.toArray(),
      db.moods.toArray(),
      db.followUps.toArray(),
      db.wins.toArray(),
      db.rewards.toArray(),
      db.reviews.toArray(),
      db.themeCoverage.toArray(),
      db.talentDiscussions.toArray(),
      db.promoRubricAssessments.toArray(),
    ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    people,
    notes,
    moods,
    followUps,
    wins,
    rewards,
    reviews,
    themeCoverage,
    talentDiscussions,
    promoRubricAssessments,
  };
}

export function downloadBackup(data: BackupData) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skiplevelup-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function restoreBackup(file: File): Promise<number> {
  const text = await file.text();
  const data: BackupData = JSON.parse(text);

  if (!data.version || !data.people) {
    throw new Error('Invalid backup file');
  }

  await db.transaction(
    'rw',
    [db.people, db.notes, db.moods, db.followUps, db.wins, db.rewards, db.reviews, db.themeCoverage, db.talentDiscussions, db.promoRubricAssessments],
    async () => {
      await Promise.all([
        db.people.clear(),
        db.notes.clear(),
        db.moods.clear(),
        db.followUps.clear(),
        db.wins.clear(),
        db.rewards.clear(),
        db.reviews.clear(),
        db.themeCoverage.clear(),
        db.talentDiscussions.clear(),
        db.promoRubricAssessments.clear(),
      ]);

      const parseDates = (arr: any[], dateFields: string[]) =>
        arr.map((item) => {
          const copy = { ...item };
          for (const f of dateFields) {
            if (copy[f]) copy[f] = new Date(copy[f]);
          }
          return copy;
        });

      await Promise.all([
        db.people.bulkAdd(
          parseDates(data.people, [
            'levelSince', 'since', 'lastMeeting', 'nextMeeting',
            'departedDate', 'createdAt', 'updatedAt',
          ])
        ),
        db.notes.bulkAdd(parseDates(data.notes, ['date'])),
        db.moods.bulkAdd(parseDates(data.moods, ['date'])),
        db.followUps.bulkAdd(parseDates(data.followUps, ['date'])),
        db.wins.bulkAdd(parseDates(data.wins, ['date'])),
        db.rewards.bulkAdd(parseDates(data.rewards, ['date'])),
        db.reviews.bulkAdd(parseDates(data.reviews, ['date'])),
        db.themeCoverage.bulkAdd(parseDates(data.themeCoverage, ['date'])),
        db.talentDiscussions.bulkAdd(parseDates(data.talentDiscussions ?? [], ['date'])),
        db.promoRubricAssessments.bulkAdd(parseDates(data.promoRubricAssessments ?? [], ['updatedAt'])),
      ]);
    }
  );

  return data.people.length;
}
