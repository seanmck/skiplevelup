import type { Person, Tag } from '../../types';
import { extractLevelNum, levelLabel } from '../talent-discussion/segments';

export type CohortCategory = 'level' | 'level-group' | 'tenure' | 'manager' | 'custom';

export interface CohortBucket {
  key: string;
  label: string;
  personIds: number[];
}

export const COHORT_CATEGORIES: { key: CohortCategory; label: string }[] = [
  { key: 'level', label: 'Stock Level' },
  { key: 'level-group', label: 'Level Group' },
  { key: 'tenure', label: 'Tenure' },
  { key: 'manager', label: 'Manager' },
  { key: 'custom', label: 'Custom Tags' },
];

// --- Level Group definitions ---
interface LevelGroupDef {
  label: string;
  minLevel: number;
  maxLevel: number;
}

const LEVEL_GROUPS: LevelGroupDef[] = [
  { label: 'PM1 (L59–L60)', minLevel: 59, maxLevel: 60 },
  { label: 'PM2 (L61–L62)', minLevel: 61, maxLevel: 62 },
  { label: 'Senior PM (L63–L64)', minLevel: 63, maxLevel: 64 },
  { label: 'Principal PM (L65–L67)', minLevel: 65, maxLevel: 67 },
];

// --- Tenure bucket definitions ---
interface TenureBucketDef {
  label: string;
  minMonths: number;
  maxMonths: number | null;
}

const TENURE_BUCKETS: TenureBucketDef[] = [
  { label: '< 1 year', minMonths: 0, maxMonths: 11 },
  { label: '1–2 years', minMonths: 12, maxMonths: 23 },
  { label: '3–5 years', minMonths: 24, maxMonths: 59 },
  { label: '5–7 years', minMonths: 60, maxMonths: 83 },
  { label: '7–10 years', minMonths: 84, maxMonths: 119 },
  { label: '10+ years', minMonths: 120, maxMonths: null },
];

function monthsSince(date: Date): number {
  const ms = Date.now() - new Date(date).getTime();
  return Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24 * 30)));
}

// --- Builders ---

function buildLevelCohorts(people: Person[]): CohortBucket[] {
  const map = new Map<string, number[]>();
  const numMap = new Map<string, number>();

  for (const p of people) {
    if (p.id === undefined) continue;
    const label = levelLabel(p.level);
    const num = extractLevelNum(p.level);
    const ids = map.get(label) ?? [];
    ids.push(p.id);
    map.set(label, ids);
    numMap.set(label, num);
  }

  return Array.from(map.entries())
    .map(([label, personIds]) => ({
      key: `level:${label}`,
      label,
      personIds,
      _num: numMap.get(label) ?? 0,
    }))
    .sort((a, b) => {
      if (a._num === 0 && b._num !== 0) return 1;
      if (b._num === 0 && a._num !== 0) return -1;
      return a._num - b._num;
    })
    .map(({ key, label, personIds }) => ({ key, label, personIds }));
}

function buildLevelGroupCohorts(people: Person[]): CohortBucket[] {
  const buckets: CohortBucket[] = LEVEL_GROUPS.map((g) => ({
    key: `lg:${g.label}`,
    label: g.label,
    personIds: [],
  }));

  for (const p of people) {
    if (p.id === undefined) continue;
    const num = extractLevelNum(p.level);
    if (num === 0) continue;
    const idx = LEVEL_GROUPS.findIndex((g) => num >= g.minLevel && num <= g.maxLevel);
    if (idx >= 0) {
      buckets[idx].personIds.push(p.id);
    }
  }

  return buckets;
}

function buildTenureCohorts(people: Person[]): CohortBucket[] {
  const buckets: CohortBucket[] = TENURE_BUCKETS.map((b) => ({
    key: `tenure:${b.label}`,
    label: b.label,
    personIds: [],
  }));

  for (const p of people) {
    if (p.id === undefined || !p.since) continue;
    const months = monthsSince(p.since);
    const idx = TENURE_BUCKETS.findIndex(
      (b) => months >= b.minMonths && (b.maxMonths === null || months <= b.maxMonths),
    );
    if (idx >= 0) {
      buckets[idx].personIds.push(p.id);
    }
  }

  return buckets;
}

function buildManagerCohorts(
  people: Person[],
  allPeople: Person[],
): CohortBucket[] {
  const peopleById = new Map<number, Person>();
  for (const p of allPeople) {
    if (p.id !== undefined) peopleById.set(p.id, p);
  }

  const map = new Map<number, number[]>();
  for (const p of people) {
    if (p.id === undefined || p.managerId === undefined) continue;
    const ids = map.get(p.managerId) ?? [];
    ids.push(p.id);
    map.set(p.managerId, ids);
  }

  return Array.from(map.entries())
    .map(([managerId, personIds]) => {
      const manager = peopleById.get(managerId);
      return {
        key: `mgr:${managerId}`,
        label: manager?.name ?? `Manager #${managerId}`,
        personIds,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function buildTagCohorts(tags: Tag[], tagKey: string): CohortBucket[] {
  const map = new Map<string, number[]>();

  for (const t of tags) {
    if (t.key !== tagKey) continue;
    const ids = map.get(t.value) ?? [];
    ids.push(t.personId);
    map.set(t.value, ids);
  }

  return Array.from(map.entries())
    .map(([value, personIds]) => ({
      key: `tag:${tagKey}:${value}`,
      label: value,
      personIds,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Build cohort buckets for a given category. */
export function buildCohorts(
  category: CohortCategory,
  people: Person[],
  allPeople: Person[],
): CohortBucket[] {
  switch (category) {
    case 'level':
      return buildLevelCohorts(people);
    case 'level-group':
      return buildLevelGroupCohorts(people);
    case 'tenure':
      return buildTenureCohorts(people);
    case 'manager':
      return buildManagerCohorts(people, allPeople);
    case 'custom':
      return []; // handled separately via buildTagCohorts
  }
}
