import type { RawRow } from './parseCsv';
import { parseImpact } from '../../shared/impactScale';

export interface MappedRewardsRow {
  employee: string;
  currentLevel: string;
  impactRaw: string;
  /** undefined = blank, null = unrecognised */
  impact: number | null | undefined;
  promoRaw: string;
  /** null = non-numeric */
  promoted: boolean | null;
}

/** Next level up: same prefix (or "L" for bare digits), number + 1. */
export function nextLevel(level: string): string | null {
  const match = level.trim().match(/^([A-Za-z]*)(\d+)$/);
  if (!match) return null;
  const prefix = match[1] ? match[1].toUpperCase() : 'L';
  return `${prefix}${parseInt(match[2], 10) + 1}`;
}

/** True when the promotion increase is a non-zero amount; blank counts as zero. */
export function parsePromoIncrease(raw: string): boolean | null {
  const cleaned = raw.replace(/[$,%\s]/g, '');
  if (!cleaned || cleaned === '-') return false;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned) !== 0;
}

function pick(normalized: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    const v = normalized[k];
    if (v != null && v.trim()) return v.trim();
  }
  return '';
}

export function mapRewardsRow(row: RawRow, fiscalYear: number): MappedRewardsRow | null {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    normalized[k.toLowerCase().trim()] = v;
  }

  const employee = pick(normalized, ['employee', 'employee name', 'name', 'alias']);
  if (!employee) return null;

  const impactRaw = pick(normalized, ['rating', 'impact', 'impact rating']);
  const promoRaw = pick(normalized, ['promotion increase', 'promo increase', 'promotion']);

  return {
    employee,
    currentLevel: pick(normalized, ['current level', 'level at rewards', 'level']),
    impactRaw,
    impact: parseImpact(impactRaw, fiscalYear),
    promoRaw,
    promoted: parsePromoIncrease(promoRaw),
  };
}
