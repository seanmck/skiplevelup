import type { Person, Reward, TalentDiscussion, RetentionRisk, VelocityClassification } from '../../types';
import { calculateVelocity } from '../velocity/calculateVelocity';

export interface CohortStats {
  headcount: number;
  avgTimeInLevelMonths: number | null;
  velocityMix: Record<VelocityClassification | 'unknown', number>;
  avgRewards12mo: { count: number; avgValue: number | null };
  riskMix: Record<RetentionRisk | 'unknown', number>;
}

function monthsSince(date: Date): number {
  const ms = Date.now() - new Date(date).getTime();
  return Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24 * 30)));
}

/**
 * Compute aggregate stats for a cohort bucket (set of personIds).
 */
export function computeCohortStats(
  personIds: number[],
  allPeople: Person[],
  allRewards: Reward[],
  tdMap: Map<number, TalentDiscussion>,
): CohortStats {
  const peopleById = new Map<number, Person>();
  for (const p of allPeople) {
    if (p.id !== undefined) peopleById.set(p.id, p);
  }

  const cohortPeople = personIds
    .map((id) => peopleById.get(id))
    .filter((p): p is Person => p !== undefined);

  const headcount = cohortPeople.length;

  // Avg time in level
  const tilMonths: number[] = [];
  for (const p of cohortPeople) {
    if (p.levelSince) {
      tilMonths.push(monthsSince(p.levelSince));
    }
  }
  const avgTimeInLevelMonths =
    tilMonths.length > 0
      ? Math.round(tilMonths.reduce((a, b) => a + b, 0) / tilMonths.length)
      : null;

  // Velocity mix
  const velocityMix: Record<VelocityClassification | 'unknown', number> = {
    accelerating: 0,
    'new-in-level': 0,
    approaching: 0,
    stalled: 0,
    plateaued: 0,
    unknown: 0,
  };
  for (const p of cohortPeople) {
    const v = calculateVelocity(p, allPeople, allRewards);
    const c = v.classification ?? 'unknown';
    velocityMix[c] += 1;
  }

  // Avg rewards in last 12 months
  const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const idSet = new Set(personIds);
  const recentRewards = allRewards.filter(
    (r) => idSet.has(r.personId) && new Date(r.date).getTime() >= cutoff,
  );
  const rewardCount = recentRewards.length;
  const rewardValues = recentRewards.filter((r) => r.value != null).map((r) => r.value!);
  const avgRewardValue =
    rewardValues.length > 0
      ? Math.round(rewardValues.reduce((a, b) => a + b, 0) / rewardValues.length)
      : null;

  // Retention risk mix
  const riskMix: Record<RetentionRisk | 'unknown', number> = {
    high: 0,
    medium: 0,
    low: 0,
    unknown: 0,
  };
  for (const p of cohortPeople) {
    if (p.id === undefined) continue;
    const td = tdMap.get(p.id);
    const risk = td?.retentionRisk ?? p.retentionRisk ?? 'unknown';
    riskMix[risk] += 1;
  }

  return {
    headcount,
    avgTimeInLevelMonths,
    velocityMix,
    avgRewards12mo: { count: rewardCount, avgValue: avgRewardValue },
    riskMix,
  };
}
