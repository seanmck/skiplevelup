import { db } from './database';

interface ParsedLevel {
  label: string;
  rank: number;
}

function parseLevel(level: string | undefined): ParsedLevel | null {
  if (!level) return null;

  const trimmed = level.trim();
  const match = trimmed.match(/^([A-Za-z]*)(\d+)$/);
  if (!match) return null;

  return {
    label: match[1] ? trimmed : `L${match[2]}`,
    rank: parseInt(match[2], 10),
  };
}

export async function syncPersonLevelFromPromotions(
  personId: number,
  asOf = new Date(),
): Promise<void> {
  const person = await db.people.get(personId);
  if (!person) return;

  const currentRank = parseLevel(person.level)?.rank ?? Number.NEGATIVE_INFINITY;
  const effectiveThrough = new Date(
    asOf.getFullYear(),
    asOf.getMonth(),
    asOf.getDate(),
    23,
    59,
    59,
    999,
  );
  const promotions = await db.rewards
    .where('personId')
    .equals(personId)
    .filter((reward) => (
      reward.type === 'promotion' &&
      !!reward.note &&
      new Date(reward.date).getTime() <= effectiveThrough.getTime()
    ))
    .toArray();

  const highestPromotion = promotions
    .map((promotion) => ({
      promotion,
      level: parseLevel(promotion.note),
    }))
    .filter((entry): entry is typeof entry & { level: ParsedLevel } => (
      entry.level !== null && entry.level.rank > currentRank
    ))
    .sort((a, b) => (
      b.level.rank - a.level.rank ||
      new Date(b.promotion.date).getTime() - new Date(a.promotion.date).getTime()
    ))[0];

  if (!highestPromotion) return;

  await db.people.update(personId, {
    level: highestPromotion.level.label,
    levelSince: new Date(highestPromotion.promotion.date),
    updatedAt: asOf,
  });
}

export async function syncAllPersonLevelsFromPromotions(asOf = new Date()): Promise<void> {
  const personIds = await db.people.toCollection().primaryKeys();
  await Promise.all(
    personIds.map((personId) => syncPersonLevelFromPromotions(personId, asOf)),
  );
}
