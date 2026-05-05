import type { Person } from '../../types';
import type { RawRow } from './parseCsv';

function monthsAgoToDate(monthsStr: string): Date | undefined {
  const months = parseInt(monthsStr, 10);
  if (isNaN(months)) return undefined;
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  d.setDate(1);
  return d;
}

export interface MappedPerson {
  person: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>;
  managerName: string;
}

export function mapRow(row: RawRow): MappedPerson | null {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[key.toLowerCase().trim()] = value;
  }

  const name = normalized['employee name'];
  if (!name) return null;

  return {
    person: {
      name,
      alias: normalized['alias'] || undefined,
      role: normalized['address book title'] || 'Unknown',
      team: '',
      level: normalized['current level'] || undefined,
      careerStage: normalized['career stage'] || undefined,
      since: monthsAgoToDate(normalized['months at ms'] || ''),
      levelSince: monthsAgoToDate(normalized['months in level'] || ''),
    },
    managerName: normalized['direct manager'] || '',
  };
}
