export interface ImpactLevel {
  value: number;
  /** Absent on the legacy scale, whose levels are shown as bare numbers. */
  label?: string;
}

export const IMPACT_SCALE: ImpactLevel[] = [
  { value: 0, label: 'Unsatisfactory' },
  { value: 70, label: 'Needs Improvement' },
  { value: 100, label: 'Successful' },
  { value: 140, label: 'Outstanding' },
  { value: 200, label: 'Transformational' },
];

/** Scale used for annual rewards through FY25. */
export const LEGACY_IMPACT_SCALE: ImpactLevel[] = [
  0, 60, 80, 100, 120, 140, 160, 180, 200,
].map((value) => ({ value }));

/** First year whose annual rewards use the 5-point scale. */
const FIRST_5_POINT_YEAR = 2026;

/** The Impact scale in force for a rewards year (FY26 = 2026). */
export function impactScaleFor(year: number): ImpactLevel[] {
  return year < FIRST_5_POINT_YEAR ? LEGACY_IMPACT_SCALE : IMPACT_SCALE;
}

export function impactLabel(value: number | undefined, year: number): string | undefined {
  if (value == null) return undefined;
  return impactScaleFor(year).find((i) => i.value === value)?.label;
}

/**
 * Parses an Impact cell: a number on the given year's scale (optionally with %)
 * or, where the scale has them, a label.
 * Returns undefined for a blank cell and null for an unrecognised value.
 */
export function parseImpact(raw: string, year: number): number | null | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const scale = impactScaleFor(year);

  const numeric = trimmed.replace(/%$/, '').trim();
  if (/^\d+(\.\d+)?$/.test(numeric)) {
    const n = Number(numeric);
    return scale.some((i) => i.value === n) ? n : null;
  }

  const lower = trimmed.toLowerCase().replace(/\s+/g, ' ');
  return scale.find((i) => i.label?.toLowerCase() === lower)?.value ?? null;
}
