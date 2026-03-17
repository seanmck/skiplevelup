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

function get(row: Record<string, string>, key: string): string {
  return row[key]?.trim() || '';
}

export function mapTalentRow(row: RawRow): MappedTalentRow | null {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[key.toLowerCase().trim()] = value;
  }

  const employeeName = get(normalized, 'employee name');
  if (!employeeName) return null;

  const email = get(normalized, 'email') || undefined;
  const retentionRisk = mapRetentionRisk(get(normalized, 'retention risk (h/m/l)') || get(normalized, 'retention risk'));
  const talentCategory = mapTalentCategory(get(normalized, 'tops/bottoms (t/b/*)'));

  return {
    employeeName,
    email,
    retentionRisk,
    discussion: {
      retentionRisk,
      talentCategory,
      promoTimeline: get(normalized, 'promo timeline') || undefined,
      goodJob: get(normalized, 'good job') || undefined,
      connected: get(normalized, 'connected') || undefined,
      strengths: get(normalized, 'strengths') || undefined,
      developmentOpportunities: get(normalized, 'development opportunities') || undefined,
      circlesOfImpact: get(normalized, 'circles of impact') || undefined,
      processOfLanding: get(normalized, 'the process of landing') || undefined,
    },
  };
}
