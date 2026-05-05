import type { RetentionRisk, TalentCategory, TalentDiscussion } from '../../types';
import type { RawRow } from '../import/parseCsv';

export interface MappedTalentRow {
  employeeName: string;
  email?: string;
  retentionRisk?: RetentionRisk;
  discussion: Omit<TalentDiscussion, 'id' | 'personId' | 'date'>;
}

function mapRetentionRisk(val: string): RetentionRisk | undefined {
  const v = val.trim().toUpperCase();
  if (v === 'H') return 'high';
  if (v === 'M') return 'medium';
  if (v === 'L') return 'low';
  return undefined;
}

function mapTalentCategory(val: string): TalentCategory | undefined {
  const v = val.trim().toUpperCase();
  if (v === 'T') return 'top';
  if (v === 'B') return 'bottom';
  if (v === '*') return 'special';
  return undefined;
}

/**
 * Normalize a header for matching: lowercase, strip newlines, collapse
 * whitespace. This lets multi-line Excel headers and verbose column names
 * still match a small set of identifying patterns.
 */
function normalizeKey(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Find the first cell whose normalized header contains any of the given
 * patterns. Patterns are checked in order, so list more specific ones first
 * if there's risk of overlap.
 */
function findValue(
  normalized: Map<string, string>,
  patterns: string[],
): string {
  for (const pattern of patterns) {
    const p = pattern.toLowerCase();
    for (const [key, value] of normalized) {
      if (key.includes(p)) {
        const v = value?.trim() ?? '';
        if (v) return v;
      }
    }
  }
  return '';
}

export function mapTalentRow(row: RawRow): MappedTalentRow | null {
  const normalized = new Map<string, string>();
  for (const [key, value] of Object.entries(row)) {
    normalized.set(normalizeKey(key), value);
  }

  const employeeName = findValue(normalized, ['employee name', 'name']);
  if (!employeeName) return null;

  const email = findValue(normalized, ['email']) || undefined;

  // "Retention Risk" first (the cycle-snapshot column), falling back to "LiL"
  // (the live likelihood-to-leave). Both encode H/M/L.
  const retentionRisk =
    mapRetentionRisk(findValue(normalized, ['retention risk', 'lil']));

  const talentCategory = mapTalentCategory(
    findValue(normalized, ['tops/bottoms', 'top/bottom', 'category (t/b']),
  );

  return {
    employeeName,
    email,
    retentionRisk,
    discussion: {
      retentionRisk,
      talentCategory,
      promoTimeline: findValue(normalized, ['promo timeline']) || undefined,
      goodJob: findValue(normalized, ['good job']) || undefined,
      connected: findValue(normalized, ['connected']) || undefined,
      strengths: findValue(normalized, ['strengths']) || undefined,
      developmentOpportunities:
        findValue(normalized, ['development opportunities', 'development']) ||
        undefined,
      circlesOfImpact:
        findValue(normalized, [
          'circles of impact',
          'circle of impact',
          'ic =',
          'supporting others',
        ]) || undefined,
      processOfLanding:
        findValue(normalized, ['process of landing']) || undefined,
    },
  };
}
