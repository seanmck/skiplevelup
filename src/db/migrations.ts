import { db } from './database';
import { syncPersonLevelFromPromotions } from './promotionLevels';
import type { Person } from '../types';

const MIGRATION_KEY = 'skiplevelup-migrations';

function getMigrationsDone(): Set<string> {
  const raw = localStorage.getItem(MIGRATION_KEY);
  return new Set(raw ? JSON.parse(raw) : []);
}

function markDone(name: string) {
  const done = getMigrationsDone();
  done.add(name);
  localStorage.setItem(MIGRATION_KEY, JSON.stringify([...done]));
}

// FY/Quarter to yyyy-MM format
// Fiscal year starts July 1. Q1=Sep, Q2=Dec, Q3=Mar, Q4=Jun
function fyQuarterToMonth(promo: string): string | null {
  // Match patterns like "FY26 Q2", "FY26Q2", "FY2026 Q2"
  const match = promo.match(/FY(\d{2,4})\s*Q(\d)/i);
  if (!match) return null;

  let fy = parseInt(match[1], 10);
  if (fy < 100) fy += 2000;
  const q = parseInt(match[2], 10);

  // FY starts July 1 of previous calendar year
  // Q1=Sep(cal year fy-1), Q2=Dec(cal year fy-1), Q3=Mar(cal year fy), Q4=Jun(cal year fy)
  const quarterMonths: Record<number, { calYear: number; month: number }> = {
    1: { calYear: fy - 1, month: 9 },   // September
    2: { calYear: fy - 1, month: 12 },  // December
    3: { calYear: fy, month: 3 },       // March
    4: { calYear: fy, month: 6 },       // June
  };

  const mapping = quarterMonths[q];
  if (!mapping) return null;

  return `${mapping.calYear}-${String(mapping.month).padStart(2, '0')}`;
}

function monthValueToDate(monthValue: string): Date | null {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  return new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, 1, 12);
}

function nextLevelLabel(level: string | undefined | null): string | null {
  if (!level) return null;
  const match = level.match(/^([A-Za-z]*)(\d+)$/);
  if (!match) return null;
  const prefix = match[1] || 'L';
  return `${prefix}${parseInt(match[2], 10) + 1}`;
}

async function createPromoRewardIfMissing(person: Person, cycle: string): Promise<number | undefined> {
  if (!person.id) return undefined;

  const targetLevel = nextLevelLabel(person.level);
  const monthValue = fyQuarterToMonth(cycle);
  const rewardDate = monthValue ? monthValueToDate(monthValue) : null;
  if (!targetLevel || !rewardDate) return undefined;

  const existing = await db.rewards
    .where('personId')
    .equals(person.id)
    .filter((reward) => (
      reward.type === 'promotion' &&
      reward.note?.toLowerCase() === targetLevel.toLowerCase()
    ))
    .first();

  if (existing) return undefined;

  const rewardId = await db.rewards.add({
    personId: person.id,
    type: 'promotion',
    date: rewardDate,
    note: targetLevel,
  });
  const now = new Date();
  await syncPersonLevelFromPromotions(person.id, now);
  await db.people.update(person.id, { updatedAt: now });
  return rewardId;
}

export async function runMigrations() {
  const done = getMigrationsDone();

  if (!done.has('backfill-promo-timeline')) {
    const people = await db.people.toArray();
    const allDiscussions = await db.talentDiscussions.toArray();

    for (const person of people) {
      if (person.promoTimeline) continue; // already set

      // Find most recent talent discussion for this person
      const discussions = allDiscussions
        .filter((d) => d.personId === person.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      const latest = discussions[0];
      if (latest?.promoTimeline) {
        const monthValue = fyQuarterToMonth(latest.promoTimeline);
        if (monthValue && person.id) {
          await db.people.update(person.id, {
            promoTimeline: monthValue,
            updatedAt: new Date(),
          });
        }
      }
    }

    markDone('backfill-promo-timeline');
  }

  if (!done.has('backfill-approved-promo-rewards')) {
    const peopleById = new Map((await db.people.toArray()).map((person) => [person.id, person]));
    const assessments = await db.promoRubricAssessments
      .filter((assessment) => !!assessment.approved && !assessment.promoRewardId)
      .toArray();

    for (const assessment of assessments) {
      const person = peopleById.get(assessment.personId);
      if (!person || assessment.id === undefined) continue;

      const rewardId = await createPromoRewardIfMissing(person, assessment.cycle);
      if (rewardId !== undefined) {
        await db.promoRubricAssessments.update(assessment.id, {
          promoRewardId: rewardId,
          updatedAt: new Date(),
        });
      }
    }

    markDone('backfill-approved-promo-rewards');
  }
}
