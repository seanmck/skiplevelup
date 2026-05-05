import type {
  Person,
  Reward,
  RetentionRisk,
  TalentDiscussion,
  VelocityClassification,
} from '../../types';
import { calculateVelocity } from '../velocity/calculateVelocity';
import { extractLevelNum, levelLabel } from '../talent-discussion/segments';

const RISK_ORDER: RetentionRisk[] = ['high', 'medium', 'low'];
export const RISK_LABEL: Record<RetentionRisk, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const VELOCITY_LABEL: Record<VelocityClassification, string> = {
  accelerating: 'On track',
  'new-in-level': 'New in level',
  approaching: 'Approaching',
  stalled: 'Stalled',
  plateaued: 'Possibly plateaued',
};

export const VELOCITY_ORDER: VelocityClassification[] = [
  'accelerating',
  'new-in-level',
  'approaching',
  'stalled',
  'plateaued',
];

export interface LevelBucket {
  level: string;
  levelNum: number;
  total: number;
  byRisk: Record<RetentionRisk | 'unknown', number>;
}

export interface TimeBucket {
  label: string;
  minMonths: number;
  maxMonths: number | null;
  count: number;
  isStalled: boolean;
}

export interface LocationBucket {
  label: string;
  count: number;
}

export interface VelocityBucket {
  classification: VelocityClassification | 'unknown';
  label: string;
  count: number;
}

export interface CohortAggregations {
  total: number;
  highRiskCount: number;
  stalledCount: number;
  locationCount: number;
  topsCount: number;
  bottomsCount: number;
  promotedLast12Count: number;
  levelBuckets: LevelBucket[];
  timeInLevel: {
    buckets: TimeBucket[];
    excludedNoStartDate: number;
  };
  tenure: {
    buckets: TimeBucket[];
    excludedNoStartDate: number;
  };
  locations: {
    buckets: LocationBucket[];
    excludedNoLocation: number;
  };
  velocityMix: {
    buckets: VelocityBucket[];
  };
}

const TIME_BUCKETS: { label: string; min: number; max: number | null }[] = [
  { label: '0–12 mo', min: 0, max: 12 },
  { label: '13–24 mo', min: 13, max: 24 },
  { label: '25–36 mo', min: 25, max: 36 },
  { label: '37–48 mo', min: 37, max: 48 },
  { label: '49+ mo', min: 49, max: null },
];

const TENURE_BUCKETS: { label: string; min: number; max: number | null }[] = [
  { label: '< 1 yr', min: 0, max: 11 },
  { label: '1–3 yr', min: 12, max: 35 },
  { label: '3–5 yr', min: 36, max: 59 },
  { label: '5–10 yr', min: 60, max: 119 },
  { label: '10+ yr', min: 120, max: null },
];

const STALLED_THRESHOLD_MONTHS = 36;
const LOCATION_TOP_N = 10;

function effectiveRisk(
  person: Person,
  td: TalentDiscussion | undefined,
): RetentionRisk | 'unknown' {
  if (td?.retentionRisk) return td.retentionRisk;
  if (person.retentionRisk) return person.retentionRisk;
  return 'unknown';
}

function monthsSince(date: Date): number {
  const ms = Date.now() - new Date(date).getTime();
  return Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24 * 30)));
}

function normalizeLocation(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function computeAggregations(
  people: Person[],
  tdMap: Map<number, TalentDiscussion>,
  rewards: Reward[],
): CohortAggregations {
  const total = people.length;

  // Level buckets keyed by level label, with risk breakdown.
  const levelMap = new Map<string, LevelBucket>();
  for (const p of people) {
    const label = levelLabel(p.level);
    const num = extractLevelNum(p.level);
    let bucket = levelMap.get(label);
    if (!bucket) {
      bucket = {
        level: label,
        levelNum: num,
        total: 0,
        byRisk: { high: 0, medium: 0, low: 0, unknown: 0 },
      };
      levelMap.set(label, bucket);
    }
    bucket.total += 1;
    const td = p.id !== undefined ? tdMap.get(p.id) : undefined;
    const risk = effectiveRisk(p, td);
    bucket.byRisk[risk] += 1;
  }
  const levelBuckets = Array.from(levelMap.values()).sort((a, b) => {
    // Numeric levels ascending, then "Unleveled" last.
    if (a.levelNum === 0 && b.levelNum !== 0) return 1;
    if (b.levelNum === 0 && a.levelNum !== 0) return -1;
    return a.levelNum - b.levelNum;
  });

  // High-risk total (uses the same effective risk).
  let highRiskCount = 0;
  for (const b of levelBuckets) highRiskCount += b.byRisk.high;

  // Talent category counts from the active-cycle discussions.
  let topsCount = 0;
  let bottomsCount = 0;
  for (const p of people) {
    if (p.id === undefined) continue;
    const td = tdMap.get(p.id);
    if (td?.talentCategory === 'top') topsCount += 1;
    else if (td?.talentCategory === 'bottom') bottomsCount += 1;
  }

  // Distinct people in the cohort with a promotion reward in the last 12mo.
  const cohortIds = new Set(people.map((p) => p.id).filter((id): id is number => id !== undefined));
  const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const promotedIds = new Set<number>();
  for (const r of rewards) {
    if (r.type !== 'promotion') continue;
    if (!cohortIds.has(r.personId)) continue;
    if (new Date(r.date).getTime() < cutoff) continue;
    promotedIds.add(r.personId);
  }
  const promotedLast12Count = promotedIds.size;

  // Time-in-level distribution.
  const timeBuckets: TimeBucket[] = TIME_BUCKETS.map((b) => ({
    label: b.label,
    minMonths: b.min,
    maxMonths: b.max,
    count: 0,
    isStalled: b.min >= STALLED_THRESHOLD_MONTHS,
  }));
  let excludedNoStartDate = 0;
  for (const p of people) {
    if (!p.levelSince) {
      excludedNoStartDate += 1;
      continue;
    }
    const months = monthsSince(p.levelSince);
    const target = timeBuckets.find(
      (b) => months >= b.minMonths && (b.maxMonths === null || months <= b.maxMonths),
    );
    if (target) target.count += 1;
  }

  // Microsoft tenure (time at company) distribution, based on `since` (hire date).
  const tenureBuckets: TimeBucket[] = TENURE_BUCKETS.map((b) => ({
    label: b.label,
    minMonths: b.min,
    maxMonths: b.max,
    count: 0,
    isStalled: false,
  }));
  let tenureExcluded = 0;
  for (const p of people) {
    if (!p.since) {
      tenureExcluded += 1;
      continue;
    }
    const months = monthsSince(p.since);
    const target = tenureBuckets.find(
      (b) => months >= b.minMonths && (b.maxMonths === null || months <= b.maxMonths),
    );
    if (target) target.count += 1;
  }

  // Location distribution.
  const locMap = new Map<string, number>();
  let excludedNoLocation = 0;
  for (const p of people) {
    const loc = normalizeLocation(p.location);
    if (!loc) {
      excludedNoLocation += 1;
      continue;
    }
    locMap.set(loc, (locMap.get(loc) ?? 0) + 1);
  }
  const sortedLocations = Array.from(locMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  let locationBuckets: LocationBucket[];
  if (sortedLocations.length <= LOCATION_TOP_N) {
    locationBuckets = sortedLocations;
  } else {
    const top = sortedLocations.slice(0, LOCATION_TOP_N);
    const tail = sortedLocations.slice(LOCATION_TOP_N);
    const tailCount = tail.reduce((sum, l) => sum + l.count, 0);
    locationBuckets = [
      ...top,
      { label: `Other (${tail.length})`, count: tailCount },
    ];
  }

  // Velocity mix.
  const velCounts: Record<VelocityClassification | 'unknown', number> = {
    accelerating: 0,
    'new-in-level': 0,
    approaching: 0,
    stalled: 0,
    plateaued: 0,
    unknown: 0,
  };
  for (const p of people) {
    const v = calculateVelocity(p, people, rewards);
    const c = v.classification ?? 'unknown';
    velCounts[c] += 1;
  }
  const velocityBuckets: VelocityBucket[] = [
    ...VELOCITY_ORDER.map((c) => ({
      classification: c,
      label: VELOCITY_LABEL[c],
      count: velCounts[c],
    })),
    { classification: 'unknown' as const, label: 'Unknown', count: velCounts.unknown },
  ];

  return {
    total,
    highRiskCount,
    stalledCount: velCounts.stalled,
    locationCount: locMap.size,
    topsCount,
    bottomsCount,
    promotedLast12Count,
    levelBuckets,
    timeInLevel: { buckets: timeBuckets, excludedNoStartDate },
    tenure: { buckets: tenureBuckets, excludedNoStartDate: tenureExcluded },
    locations: { buckets: locationBuckets, excludedNoLocation },
    velocityMix: { buckets: velocityBuckets },
  };
}

export { RISK_ORDER };
