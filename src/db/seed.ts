import { db } from './database';

const SEED_KEY = 'skiplevelup-seeded';

export async function seedDatabase() {
  // One-time cleanup: if seed data was previously loaded, wipe it
  if (localStorage.getItem(SEED_KEY)) {
    await db.transaction(
      'rw',
      [db.people, db.notes, db.moods, db.followUps, db.wins, db.rewards, db.reviews, db.themeCoverage],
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
        ]);
      }
    );
    localStorage.removeItem(SEED_KEY);
  }
}
