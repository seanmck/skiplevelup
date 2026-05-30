import type { RubricRating } from '../../types';
import type { RubricCategoryId } from '../../shared/rubricCategories';

export interface RawRow {
  [key: string]: string;
}

export interface MappedRubricRow {
  employeeName: string;
  descriptions: Partial<Record<RubricCategoryId, string>>;
  /** If a cell is clearly just "Solid"/"Exceeding"/"S"/"E", capture the rating too. */
  ratings: Partial<Record<RubricCategoryId, RubricRating>>;
}

function normalizeKey(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

function findValue(
  normalized: Map<string, string>,
  patterns: string[],
): string {
  for (const pattern of patterns) {
    const p = pattern.toLowerCase();
    for (const [key, value] of normalized) {
      if (key.includes(p)) {
        return value?.trim() ?? '';
      }
    }
  }
  return '';
}

function parseRating(val: string): RubricRating | undefined {
  const v = val.trim().toLowerCase();
  if (v === 'exceeding' || v === 'e' || v === 'exceeding at level') return 'exceeding';
  if (v === 'solid' || v === 's' || v === 'solid at level') return 'solid';
  return undefined;
}

/** Column-matching patterns for each rubric category, most specific first. */
const COLUMN_PATTERNS: Record<RubricCategoryId, string[]> = {
  strategic: ['strategic thinking', 'strategic'],
  customer: ['customer understanding', 'customer insight', 'customer'],
  outcomes: ['landing over launching', 'outcome rigor', 'outcomes'],
  agency: ['agency and influence', 'agency & influence', 'agency'],
};

export function mapRubricRow(row: RawRow): MappedRubricRow | null {
  const normalized = new Map<string, string>();
  for (const [key, value] of Object.entries(row)) {
    normalized.set(normalizeKey(key), value);
  }

  const employeeName = findValue(normalized, ['employee', 'name']);
  if (!employeeName) return null;

  const descriptions: Partial<Record<RubricCategoryId, string>> = {};
  const ratings: Partial<Record<RubricCategoryId, RubricRating>> = {};
  for (const [catId, patterns] of Object.entries(COLUMN_PATTERNS) as [RubricCategoryId, string[]][]) {
    const raw = findValue(normalized, patterns);
    if (!raw) continue;

    // If the cell is just a short rating keyword, capture it as a rating
    const rating = parseRating(raw);
    if (rating) {
      ratings[catId] = rating;
    } else {
      // Freeform text description from the manager
      descriptions[catId] = raw;
    }
  }

  return { employeeName, descriptions, ratings };
}
