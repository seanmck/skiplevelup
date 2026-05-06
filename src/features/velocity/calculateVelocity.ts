import type { Person, LevelHistoryEntry, VelocityClassification, Reward } from '../../types';

export interface VelocityResult {
  avgPaceMonths: number | null;
  currentIntervalMonths: number | null;
  ratioToOwnPace: number | null;
  orgAvgMonths: number | null;
  orgAvgCount: number;
  ratioToOrgAvg: number | null;
  classification: VelocityClassification | null;
  history: LevelHistoryEntry[];
  currentLevel: string | null;
}

/**
 * Infer the level before a promotion target by decrementing the trailing number.
 * e.g. "L63" → "L62", "IC5" → "IC4", "65" → "64". Returns null if the pattern doesn't match.
 */
function inferPriorLevel(level: string): string | null {
  const match = level.match(/^(\D*)(\d+)$/);
  if (!match) return null;
  const num = parseInt(match[2], 10);
  if (num <= 0) return null;
  return `${match[1]}${num - 1}`;
}

// L64+ are acceptable terminal levels — staying there indefinitely shouldn't
// flag as "stalled".
const TERMINAL_LEVEL_THRESHOLD = 64;
function isTerminalLevel(level: string | null): boolean {
  if (!level) return false;
  // Match the first digit run so bare-numeric levels ("65") and prefixed
  // forms ("L65", "IC5") both extract the full level number.
  const match = level.match(/\d+/);
  if (!match) return false;
  return parseInt(match[0], 10) >= TERMINAL_LEVEL_THRESHOLD;
}

function monthsBetween(a: Date, b: Date): number {
  const da = new Date(a);
  const db = new Date(b);
  return Math.max(0, Math.round(
    (db.getTime() - da.getTime()) / (1000 * 60 * 60 * 24 * 30)
  ));
}

/**
 * Build levelHistory for a person from their promotion rewards + current level.
 * Each promotion reward marks the start of a new level.
 * The person's `since` or `createdAt` anchors the first entry.
 */
function buildLevelHistory(person: Person, personRewards: Reward[]): LevelHistoryEntry[] {
  const promos = personRewards
    .filter((r) => r.type === 'promotion' && r.note) // note contains the new level
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (promos.length === 0) {
    // No promotion history — just current level
    if (!person.level || !person.levelSince) return [];
    return [{
      level: person.level,
      startDate: person.levelSince,
      endDate: null,
      event: 'hire',
    }];
  }

  const entries: LevelHistoryEntry[] = [];

  // First entry: whatever they were before the first promo
  // Use person.since or createdAt as the start, and the first promo's note tells us
  // they moved TO that level, so their previous level is unknown unless we infer it.
  // We know the first promo date = end of their pre-promo level.
  const firstPromoDate = new Date(promos[0].date);
  const orgStart = person.since ?? person.createdAt;

  // If we have a start date before the first promo, add a pre-promo entry
  if (orgStart && new Date(orgStart).getTime() < firstPromoDate.getTime()) {
    entries.push({
      level: '(prior)',
      startDate: new Date(orgStart),
      endDate: firstPromoDate,
      event: 'hire',
    });
  }

  // Each promo starts a new level period
  for (let i = 0; i < promos.length; i++) {
    const promo = promos[i];
    const startDate = new Date(promo.date);
    const endDate = i < promos.length - 1 ? new Date(promos[i + 1].date) : null;

    entries.push({
      level: promo.note!, // note contains the new level (e.g., "L63")
      startDate,
      endDate,
      event: 'promotion',
    });
  }

  return entries;
}

export function calculateVelocity(person: Person, allPeople: Person[], allRewards: Reward[]): VelocityResult {
  const personRewards = allRewards.filter((r) => r.personId === person.id);
  const history = buildLevelHistory(person, personRewards);

  if (history.length === 0) {
    return {
      avgPaceMonths: null,
      currentIntervalMonths: null,
      ratioToOwnPace: null,
      orgAvgMonths: null,
      orgAvgCount: 0,
      ratioToOrgAvg: null,
      classification: null,
      history: [],
      currentLevel: person.level ?? null,
    };
  }

  // Completed transitions: entries with endDate, excluding "(prior)" placeholder
  const completed = history.filter((e) => e.endDate !== null && e.level !== '(prior)');
  const completedDurations = completed.map((e) =>
    monthsBetween(e.startDate, e.endDate!)
  );

  const avgPaceMonths =
    completedDurations.length > 0
      ? Math.round(completedDurations.reduce((a, b) => a + b, 0) / completedDurations.length)
      : null;

  // Current open interval
  const current = history.find((e) => e.endDate === null);
  const currentLevel = current?.level ?? person.level ?? null;
  const currentIntervalMonths = current
    ? monthsBetween(current.startDate, new Date())
    : null;

  // Ratio to own pace
  const ratioToOwnPace =
    avgPaceMonths && avgPaceMonths > 0 && currentIntervalMonths !== null
      ? Math.round((currentIntervalMonths / avgPaceMonths) * 10) / 10
      : null;

  // Org average for current level — how long did people spend at this level
  // before getting promoted away from it?
  // We look at all promotion rewards across the org. For each person who has a
  // promo TO currentLevel, the time they spent at currentLevel is:
  //   - If they have a subsequent promo: date of next promo - date of this promo
  //   - Otherwise: they're still at this level (excluded from average)
  const orgDurations: number[] = [];

  if (currentLevel) {
    for (const p of allPeople) {
      if (p.departed) continue;
      const pRewards = allRewards
        .filter((r) => r.personId === p.id && r.type === 'promotion' && r.note)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      for (let i = 0; i < pRewards.length; i++) {
        if (pRewards[i].note === currentLevel && i < pRewards.length - 1) {
          // This person entered currentLevel at pRewards[i].date and left at pRewards[i+1].date
          const duration = monthsBetween(new Date(pRewards[i].date), new Date(pRewards[i + 1].date));
          orgDurations.push(duration);
        }
      }

      // Also count people who were at currentLevel from hire (no promo TO it)
      // and then got promoted away. Infer their hire level from the first promo target:
      // if first promo is to "L63", they were likely at "L62" before.
      if (pRewards.length > 0 && !pRewards.some((r) => r.note === currentLevel) && p.since) {
        const firstNote = pRewards[0].note!;
        const inferred = inferPriorLevel(firstNote);
        if (inferred === currentLevel) {
          const duration = monthsBetween(new Date(p.since), new Date(pRewards[0].date));
          if (duration > 0) {
            orgDurations.push(duration);
          }
        }
      }
    }
  }

  const orgCount = orgDurations.length;
  const orgAvgMonths = orgCount >= 3
    ? (() => {
        const sorted = [...orgDurations].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
      })()
    : null;
  const ratioToOrgAvg =
    orgAvgMonths && orgAvgMonths > 0 && currentIntervalMonths !== null
      ? Math.round((currentIntervalMonths / orgAvgMonths) * 10) / 10
      : null;

  // Classification (first match wins)
  let classification: VelocityClassification | null = null;

  if (currentIntervalMonths !== null) {
    const hasOwnPace = avgPaceMonths !== null && avgPaceMonths > 0;
    const hasOrgAvg = orgAvgMonths !== null && orgAvgMonths > 0;

    if (
      hasOrgAvg && currentIntervalMonths > 1.5 * orgAvgMonths! &&
      hasOwnPace && currentIntervalMonths > 2 * avgPaceMonths!
    ) {
      classification = 'stalled';
    } else if (
      (hasOwnPace && currentIntervalMonths > avgPaceMonths!) ||
      (hasOrgAvg && currentIntervalMonths > 0.8 * orgAvgMonths!)
    ) {
      classification = 'approaching';
    } else if (
      hasOwnPace && currentIntervalMonths < avgPaceMonths! &&
      hasOrgAvg && currentIntervalMonths < orgAvgMonths!
    ) {
      classification = 'accelerating';
    } else if (
      orgCount < 3 ||
      (hasOrgAvg && currentIntervalMonths < 0.5 * orgAvgMonths!)
    ) {
      classification = 'new-in-level';
    } else {
      classification = 'new-in-level';
    }

    // Absolute-time guard: when comparison data is missing or sparse, the
    // classifier above can fall back to "new-in-level" even for someone who's
    // been at level for years. Override based on time-in-level so the label
    // doesn't lie. Genuinely new (< 18mo) keeps the "new" label.
    if (classification === 'new-in-level') {
      if (currentIntervalMonths > 36) classification = 'stalled';
      else if (currentIntervalMonths > 18) classification = 'approaching';
    }

    // L64+ are acceptable terminal levels — reframe "stalled" as "plateaued"
    // to reflect that staying there isn't necessarily a problem.
    if (classification === 'stalled' && isTerminalLevel(currentLevel)) {
      classification = 'plateaued';
    }
  }

  return {
    avgPaceMonths,
    currentIntervalMonths,
    ratioToOwnPace,
    orgAvgMonths,
    orgAvgCount: orgCount,
    ratioToOrgAvg,
    classification,
    history,
    currentLevel,
  };
}

export function classificationLabel(c: VelocityClassification): string {
  switch (c) {
    case 'accelerating': return 'On track';
    case 'new-in-level': return 'New in level';
    case 'approaching': return 'Approaching window';
    case 'stalled': return 'Stalled';
    case 'plateaued': return 'Possibly plateaued';
  }
}

export function classificationTooltip(c: VelocityClassification): string {
  switch (c) {
    case 'accelerating': return 'Still inside their own historical pace and inside the org average at this level — no concerns yet, but not necessarily a fast-mover.';
    case 'new-in-level': return 'Less than 18 months at level, or under half the org average for this level.';
    case 'approaching': return 'Past their own pace, past 80% of the org average for this level, or 18–36 months at level when comparison data is unavailable.';
    case 'stalled': return 'Current interval exceeds 1.5x the org average AND 2x their own historical pace, or over 36 months at level when comparison data is unavailable. Worth a conversation.';
    case 'plateaued': return 'Same time-in-level signal as Stalled, but at L64+ this is an acceptable terminal level — they may simply have plateaued rather than be stuck.';
  }
}

export function classificationColor(c: VelocityClassification): string {
  switch (c) {
    case 'accelerating': return 'text-sage';
    case 'new-in-level': return 'text-warm-gray';
    case 'approaching': return 'text-amber-signal';
    case 'stalled': return 'text-terracotta';
    case 'plateaued': return 'text-warm-gray';
  }
}

export function classificationBgColor(c: VelocityClassification): string {
  switch (c) {
    case 'accelerating': return 'bg-sage/15 text-sage';
    case 'new-in-level': return 'bg-border/40 text-warm-gray';
    case 'approaching': return 'bg-amber-signal/15 text-amber-signal';
    case 'stalled': return 'bg-terracotta/15 text-terracotta';
    case 'plateaued': return 'bg-border/40 text-warm-gray';
  }
}

export function velocityNarrative(result: VelocityResult): string {
  if (!result.currentLevel || result.currentIntervalMonths === null) return '';

  const fragments: string[] = [];

  if (result.ratioToOwnPace !== null) {
    if (result.ratioToOwnPace > 3) {
      fragments.push(`Completely stalled since last promotion.`);
    } else if (result.ratioToOwnPace > 1.5) {
      fragments.push(`Significantly slower than their historical pace of ${result.avgPaceMonths}mo.`);
    } else if (result.ratioToOwnPace > 1.1) {
      fragments.push(`Slightly behind their usual pace of ${result.avgPaceMonths}mo.`);
    } else {
      fragments.push(`Tracking at or above their historical pace of ${result.avgPaceMonths}mo.`);
    }
  } else {
    fragments.push(`First level transition — no historical pace to compare.`);
  }

  if (result.orgAvgMonths !== null && result.ratioToOrgAvg !== null) {
    const orgStr = `${result.orgAvgMonths}mo at ${result.currentLevel}`;
    if (result.ratioToOrgAvg > 1.5) {
      fragments.push(`Well past the org average of ${orgStr}.`);
    } else if (result.ratioToOrgAvg > 1.0) {
      fragments.push(`Past the org average of ${orgStr}.`);
    } else if (result.ratioToOrgAvg > 0.8) {
      fragments.push(`Approaching the org average of ${orgStr}.`);
    } else {
      fragments.push(`Below the org average of ${orgStr}.`);
    }
  }

  return `${result.currentLevel} for ${result.currentIntervalMonths}mo. ${fragments.join(' ')}`;
}
