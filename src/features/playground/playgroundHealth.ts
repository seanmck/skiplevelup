import { useCallback, useEffect, useState } from 'react';
import type { PlaygroundNode } from '../../types';
import { LEVEL_GROUPS } from '../cohorts/cohortDefinitions';
import { extractLevelNum } from '../talent-discussion/segments';

/* ═══════════════════════════════════════════════
   Org health for a playground scenario: span of control for every manager,
   and level mix for first-line managers (M1s). Pure computation, plus the
   user-adjustable limits.
   ═══════════════════════════════════════════════ */

/* ── Limits ── */

export interface HealthLimits {
  /** Fewer direct reports than this is flagged. */
  minSpan: number;
  /** More direct reports than this is flagged. */
  maxSpan: number;
  /** Percent (51–100): an M1 team with more than this on one side of the level split is flagged. */
  mixThreshold: number;
}

export const DEFAULT_HEALTH_LIMITS: HealthLimits = { minSpan: 5, maxSpan: 10, mixThreshold: 70 };

const LIMITS_KEY = 'playground.healthLimits';
const LIMITS_EVENT = 'playground-health-limits';

/** Why a set of limits is invalid, or null if it's fine. */
export function validateHealthLimits(l: HealthLimits): string | null {
  if (![l.minSpan, l.maxSpan, l.mixThreshold].every(Number.isInteger)) return 'Use whole numbers.';
  if (l.minSpan < 1) return 'Minimum span must be at least 1.';
  if (l.maxSpan <= l.minSpan) return 'Maximum span must be greater than the minimum.';
  if (l.mixThreshold < 51 || l.mixThreshold > 100) return 'Level-mix threshold must be between 51 and 100%.';
  return null;
}

export function loadHealthLimits(): HealthLimits {
  try {
    const raw = localStorage.getItem(LIMITS_KEY);
    if (!raw) return DEFAULT_HEALTH_LIMITS;
    const parsed = { ...DEFAULT_HEALTH_LIMITS, ...JSON.parse(raw) } as HealthLimits;
    return validateHealthLimits(parsed) ? DEFAULT_HEALTH_LIMITS : parsed;
  } catch {
    return DEFAULT_HEALTH_LIMITS;
  }
}

export function saveHealthLimits(limits: HealthLimits | null) {
  if (limits) localStorage.setItem(LIMITS_KEY, JSON.stringify(limits));
  else localStorage.removeItem(LIMITS_KEY);
  window.dispatchEvent(new Event(LIMITS_EVENT));
}

/** The current limits, kept in sync with edits made in Settings. */
export function useHealthLimits(): HealthLimits {
  const [limits, setLimits] = useState(loadHealthLimits);
  const refresh = useCallback(() => setLimits(loadHealthLimits()), []);
  useEffect(() => {
    window.addEventListener(LIMITS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(LIMITS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);
  return limits;
}

/* ── Level bands ── */

export interface Band {
  /** Band name without its range, e.g. "Senior PM". */
  name: string;
  minLevel: number;
  maxLevel: number;
}

export const BANDS: Band[] = LEVEL_GROUPS.map((g) => ({
  name: g.label.replace(/\s*\(.*\)$/, ''),
  minLevel: g.minLevel,
  maxLevel: g.maxLevel,
}));

/** Index into BANDS, or BANDS.length for "No level" (missing or outside every band). */
export function bandIndex(level: string | undefined): number {
  const num = extractLevelNum(level);
  const i = BANDS.findIndex((b) => num >= b.minLevel && num <= b.maxLevel);
  return i === -1 ? BANDS.length : i;
}

export const NO_LEVEL = BANDS.length;

/** The level split for mix flags: bands below this index are "early", the rest "experienced". */
const SPLIT = BANDS.findIndex((b) => b.minLevel >= 63);

/** "PM1–PM2" and "Senior PM and above": the two sides of the split, named by band. */
export const EARLY_LABEL = `${BANDS[0].name}–${BANDS[SPLIT - 1].name}`;
export const EXPERIENCED_LABEL = `${BANDS[SPLIT].name} and above`;

/** Counts per band; the last slot is "No level". */
export type BandCounts = number[];

/* ── Health ── */

export interface MixFlag {
  side: 'early' | 'experienced';
  /** Share of leveled direct reports on that side, 0–100, rounded. */
  pct: number;
}

export interface ManagerHealth {
  span: number;
  spanFlag: 'over' | 'under' | null;
  /** First-line manager: more than half of their direct reports manage no one. */
  isM1: boolean;
  /** For an M1, their direct reports; otherwise everyone under them. */
  mix: BandCounts;
  mixFlag: MixFlag | null;
}

export interface ScenarioHealth {
  /** One entry per node with at least one direct report. */
  managers: Map<number, ManagerHealth>;
  avgSpan: number | null;
  overCount: number;
  underCount: number;
  mixCount: number;
  /** Everyone in the scenario. */
  overall: BandCounts;
}

export function mixFlagText(f: MixFlag): string {
  return `Heavy on ${f.side === 'early' ? EARLY_LABEL : EXPERIENCED_LABEL} (${f.pct}%)`;
}

export function computeHealth(
  nodes: PlaygroundNode[],
  levelOf: (node: PlaygroundNode) => string | undefined,
  limits: HealthLimits,
): ScenarioHealth {
  const ids = new Set(nodes.map((n) => n.id!));
  const children = new Map<number, PlaygroundNode[]>();
  for (const n of nodes) {
    if (n.parentNodeId === null || !ids.has(n.parentNodeId)) continue;
    const list = children.get(n.parentNodeId) ?? [];
    list.push(n);
    children.set(n.parentNodeId, list);
  }

  const band = new Map<number, number>();
  for (const n of nodes) band.set(n.id!, bandIndex(levelOf(n)));
  const empty = () => new Array(BANDS.length + 1).fill(0) as BandCounts;

  // Everyone under each node, counted by band (memoised; the tree has no cycles).
  const subtreeMix = new Map<number, BandCounts>();
  function under(id: number): BandCounts {
    const cached = subtreeMix.get(id);
    if (cached) return cached;
    const c = empty();
    subtreeMix.set(id, c);
    for (const ch of children.get(id) ?? []) {
      c[band.get(ch.id!)!]++;
      under(ch.id!).forEach((v, i) => { c[i] += v; });
    }
    return c;
  }

  const managers = new Map<number, ManagerHealth>();
  let overCount = 0, underCount = 0, mixCount = 0, spanTotal = 0;

  for (const [id, directs] of children) {
    const span = directs.length;
    spanTotal += span;
    const allPlanned = directs.every((d) => d.sourcePersonId === null);
    const spanFlag = span > limits.maxSpan ? 'over'
      : span < limits.minSpan && !allPlanned ? 'under'
      : null;

    const icCount = directs.filter((d) => !children.has(d.id!)).length;
    const isM1 = icCount * 2 > span;

    let mix: BandCounts;
    let mixFlag: MixFlag | null = null;
    if (isM1) {
      mix = empty();
      for (const d of directs) mix[band.get(d.id!)!]++;
      const leveled = span - mix[NO_LEVEL];
      if (leveled >= 3) {
        const early = mix.slice(0, SPLIT).reduce((a, b) => a + b, 0);
        const earlyPct = (early / leveled) * 100;
        const expPct = 100 - earlyPct;
        if (earlyPct > limits.mixThreshold) mixFlag = { side: 'early', pct: Math.round(earlyPct) };
        else if (expPct > limits.mixThreshold) mixFlag = { side: 'experienced', pct: Math.round(expPct) };
      }
    } else {
      mix = under(id);
    }

    if (spanFlag === 'over') overCount++;
    if (spanFlag === 'under') underCount++;
    if (mixFlag) mixCount++;
    managers.set(id, { span, spanFlag, isM1, mix, mixFlag });
  }

  const overall = empty();
  for (const b of band.values()) overall[b]++;

  return {
    managers,
    avgSpan: managers.size ? Math.round((spanTotal / managers.size) * 10) / 10 : null,
    overCount,
    underCount,
    mixCount,
    overall,
  };
}
