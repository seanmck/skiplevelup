export interface ImpactLevel {
  value: number;
  label: string;
}

export const IMPACT_SCALE: ImpactLevel[] = [
  { value: 0, label: 'Unsatisfactory' },
  { value: 70, label: 'Needs Improvement' },
  { value: 100, label: 'Successful' },
  { value: 140, label: 'Outstanding' },
  { value: 200, label: 'Transformational' },
];

export function impactLabel(value: number | undefined): string | undefined {
  if (value == null) return undefined;
  return IMPACT_SCALE.find((i) => i.value === value)?.label;
}

/**
 * Parses an Impact cell: a scale number (optionally with %) or a label.
 * Returns undefined for a blank cell and null for an unrecognised value.
 */
export function parseImpact(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const numeric = trimmed.replace(/%$/, '').trim();
  if (/^\d+(\.\d+)?$/.test(numeric)) {
    const n = Number(numeric);
    return IMPACT_SCALE.some((i) => i.value === n) ? n : null;
  }

  const lower = trimmed.toLowerCase().replace(/\s+/g, ' ');
  return IMPACT_SCALE.find((i) => i.label.toLowerCase() === lower)?.value ?? null;
}
