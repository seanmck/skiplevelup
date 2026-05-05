import type { RawRow } from './parseCsv';
import { parsePromoDate } from './parsePromoDate';

export interface MappedPromoRow {
  alias: string;
  name: string;
  dateRaw: string;
  date: Date | null;
  level: string;
}

export function mapPromoRow(row: RawRow): MappedPromoRow | null {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    normalized[k.toLowerCase().trim()] = v;
  }

  const alias = (normalized['alias'] || '').trim();
  const name = (normalized['employee name'] || normalized['name'] || '').trim();
  const dateRaw = (
    normalized['date of promotion'] ||
    normalized['promotion date'] ||
    normalized['date'] ||
    ''
  ).trim();
  const level = (normalized['new level'] || normalized['level'] || '').trim();

  if (!alias && !name) return null;
  if (!level) return null;

  return {
    alias,
    name,
    dateRaw,
    date: parsePromoDate(dateRaw),
    level,
  };
}
