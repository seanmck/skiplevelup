import type { Person, Reward } from '../../types';
import { nextLevel, type MappedRewardsRow } from './mapRewardsRow';

export type RewardsItem =
  | { kind: 'rating'; person: Person; row: MappedRewardsRow; value: number }
  | { kind: 'promotion'; person: Person; row: MappedRewardsRow; fromLevel: string; toLevel: string };

export interface InvalidRewardsRow {
  row: MappedRewardsRow;
  reason: string;
}

export interface RewardsBuckets {
  ratings: RewardsItem[];
  promotions: RewardsItem[];
  former: RewardsItem[];
  alreadyRecorded: RewardsItem[];
  unknown: MappedRewardsRow[];
  invalid: InvalidRewardsRow[];
}

function invalidReason(row: MappedRewardsRow): string | null {
  if (row.impact === null) return `Unrecognised rating "${row.impactRaw}"`;
  if (row.promoted === null) return `Non-numeric Promotion increase "${row.promoRaw}"`;
  if (row.promoted && !nextLevel(row.currentLevel)) {
    return `Can't work out next level from "${row.currentLevel || '(blank)'}"`;
  }
  return null;
}

export function classifyRewardsRows(
  rows: MappedRewardsRow[],
  people: Person[],
  rewards: Reward[],
  rewardsDate: Date,
): RewardsBuckets {
  const buckets: RewardsBuckets = {
    ratings: [],
    promotions: [],
    former: [],
    alreadyRecorded: [],
    unknown: [],
    invalid: [],
  };

  const byAlias = new Map<string, Person>();
  const byName = new Map<string, Person>();
  for (const p of people) {
    if (p.alias) byAlias.set(p.alias.toLowerCase(), p);
    byName.set(p.name.toLowerCase(), p);
  }

  const year = rewardsDate.getFullYear();
  const ratedThisYear = new Set<number>();
  const promoLevels = new Map<number, Set<string>>();
  for (const r of rewards) {
    if (r.type === 'perf-rating' && new Date(r.date).getFullYear() === year) {
      ratedThisYear.add(r.personId);
    }
    if (r.type === 'promotion' && r.note) {
      const set = promoLevels.get(r.personId) ?? new Set<string>();
      set.add(r.note.toLowerCase());
      promoLevels.set(r.personId, set);
    }
  }

  for (const row of rows) {
    const reason = invalidReason(row);
    if (reason) {
      buckets.invalid.push({ row, reason });
      continue;
    }

    const key = row.employee.toLowerCase();
    const person = byAlias.get(key) ?? byName.get(key);
    if (!person) {
      buckets.unknown.push(row);
      continue;
    }

    const items: { item: RewardsItem; duplicate: boolean }[] = [];
    if (row.impact != null) {
      items.push({
        item: { kind: 'rating', person, row, value: row.impact },
        duplicate: ratedThisYear.has(person.id!),
      });
    }
    if (row.promoted) {
      const toLevel = nextLevel(row.currentLevel)!;
      items.push({
        item: { kind: 'promotion', person, row, fromLevel: row.currentLevel, toLevel },
        duplicate: promoLevels.get(person.id!)?.has(toLevel.toLowerCase()) ?? false,
      });
    }

    for (const { item, duplicate } of items) {
      if (duplicate) buckets.alreadyRecorded.push(item);
      else if (person.departed) buckets.former.push(item);
      else if (item.kind === 'rating') buckets.ratings.push(item);
      else buckets.promotions.push(item);
    }
  }

  return buckets;
}
