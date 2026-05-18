import type { Person, Reward, TalentDiscussion, RetentionRisk } from '../../types';
import { calculateVelocity } from '../velocity/calculateVelocity';

export interface CohortStats {
  headcount: number;
  avgTimeInLevelMonths: number | null;
  /** Average ratio of current interval to personal historical pace (e.g. 1.2x). */
  avgVsOwnPace: number | null;
  /** Average ratio of current interval to org average at current level (e.g. 0.9x). */
  avgVsOrgAvg: number | null;
  /** Average reward value across cohort members (1-year window). */
  avgRewardValue1y: number | null;
  /** Average reward value across cohort members (3-year window). */
  avgRewardValue3y: number | null;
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

  // Velocity averages — ratio to own pace and ratio to org average
  const ownPaceRatios: number[] = [];
  const orgAvgRatios: number[] = [];
  for (const p of cohortPeople) {
    const v = calculateVelocity(p, allPeople, allRewards);
    if (v.ratioToOwnPace !== null) ownPaceRatios.push(v.ratioToOwnPace);
    if (v.ratioToOrgAvg !== null) orgAvgRatios.push(v.ratioToOrgAvg);
  }
  const avgVsOwnPace =
    ownPaceRatios.length > 0
      ? Math.round((ownPaceRatios.reduce((a, b) => a + b, 0) / ownPaceRatios.length) * 10) / 10
      : null;
  const avgVsOrgAvg =
    orgAvgRatios.length > 0
      ? Math.round((orgAvgRatios.reduce((a, b) => a + b, 0) / orgAvgRatios.length) * 10) / 10
      : null;

  // Average reward value (1-year and 3-year windows)
  const cutoff1y = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const cutoff3y = Date.now() - 3 * 365 * 24 * 60 * 60 * 1000;
  const idSet = new Set(personIds);
  const rewardValues1y: number[] = [];
  const rewardValues3y: number[] = [];
  for (const r of allRewards) {
    if (!idSet.has(r.personId) || r.value == null) continue;
    const ts = new Date(r.date).getTime();
    if (ts >= cutoff1y) rewardValues1y.push(r.value);
    if (ts >= cutoff3y) rewardValues3y.push(r.value);
  }
  const avgRewardValue1y =
    rewardValues1y.length > 0
      ? Math.round(rewardValues1y.reduce((a, b) => a + b, 0) / rewardValues1y.length)
      : null;
  const avgRewardValue3y =
    rewardValues3y.length > 0
      ? Math.round(rewardValues3y.reduce((a, b) => a + b, 0) / rewardValues3y.length)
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
    avgVsOwnPace,
    avgVsOrgAvg,
    avgRewardValue1y,
    avgRewardValue3y,
    riskMix,
  };
}
