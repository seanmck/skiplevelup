import type { Person, TalentDiscussion } from '../../types';

export type Segment =
  | 'tops'
  | 'bottoms'
  | 'stars'
  | 'promos'
  | 'attrition'
  | 'other'
  | 'notDiscussed';

export const SEGMENT_ORDER: Segment[] = [
  'tops',
  'bottoms',
  'stars',
  'other',
  'promos',
  'attrition',
  'notDiscussed',
];

export const SEGMENT_LABEL: Record<Segment, string> = {
  tops: 'Tops',
  bottoms: 'Bottoms',
  stars: 'Stars',
  promos: 'Promos',
  attrition: 'Attrition Risks',
  other: 'Other',
  notDiscussed: 'Not yet discussed',
};

export interface SegmentMembership {
  tops: boolean;
  bottoms: boolean;
  stars: boolean;
  promos: boolean;
  attrition: boolean;
  other: boolean;
  notDiscussed: boolean;
}

export function classifyPerson(
  person: Person,
  td: TalentDiscussion | undefined,
): SegmentMembership {
  const cat = td?.talentCategory;
  const risk = td?.retentionRisk;
  return {
    tops: cat === 'top',
    bottoms: cat === 'bottom',
    stars: cat === 'special',
    promos: !!person.promoTimeline,
    attrition: risk === 'high' || risk === 'medium',
    other: cat !== 'top' && cat !== 'bottom' && cat !== 'special',
    notDiscussed: !td,
  };
}

export function countsBySegment(
  people: Person[],
  tdMap: Map<number, TalentDiscussion>,
): Record<Segment, number> {
  const c: Record<Segment, number> = {
    tops: 0, bottoms: 0, stars: 0, promos: 0, attrition: 0, other: 0, notDiscussed: 0,
  };
  for (const p of people) {
    if (p.id === undefined) continue;
    const mem = classifyPerson(p, tdMap.get(p.id));
    (Object.keys(mem) as Segment[]).forEach((s) => {
      if (mem[s]) c[s] += 1;
    });
  }
  return c;
}

export function peopleInSegment(
  segment: Segment,
  people: Person[],
  tdMap: Map<number, TalentDiscussion>,
): Person[] {
  return people.filter((p) => p.id !== undefined && classifyPerson(p, tdMap.get(p.id))[segment]);
}

export function extractLevelNum(level: string | undefined): number {
  if (!level) return 0;
  const m = level.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

/**
 * Format a level for display. Bare-numeric levels like "60" get an "L"
 * prefix so they read clearly as a level and not as an arbitrary number;
 * levels that already start with a letter (e.g. "L60", "IC5", "M6") pass
 * through unchanged. Empty/missing levels render as "Unleveled".
 *
 * Used both for display and as the grouping key in the agenda, so two
 * inconsistent inputs ("60" and "L60") collapse into one group.
 */
export function levelLabel(level: string | undefined): string {
  if (!level || level.length === 0) return 'Unleveled';
  return /^\d/.test(level) ? `L${level}` : level;
}

/**
 * Sort people for display in the agenda. Promos segment sorts by promo
 * timeline (ascending) primary, then by level. All others sort by level
 * (asc/desc) primary, then alphabetical.
 */
export function sortPeopleForAgenda(
  people: Person[],
  segment: Segment,
  levelDir: 'asc' | 'desc',
): Person[] {
  const dirMul = levelDir === 'asc' ? 1 : -1;
  const sorted = [...people];
  if (segment === 'promos') {
    sorted.sort((a, b) => {
      const at = a.promoTimeline ?? '';
      const bt = b.promoTimeline ?? '';
      if (at !== bt) return at.localeCompare(bt);
      const ln = (extractLevelNum(a.level) - extractLevelNum(b.level)) * dirMul;
      if (ln !== 0) return ln;
      return a.name.localeCompare(b.name);
    });
  } else {
    sorted.sort((a, b) => {
      const ln = (extractLevelNum(a.level) - extractLevelNum(b.level)) * dirMul;
      if (ln !== 0) return ln;
      return a.name.localeCompare(b.name);
    });
  }
  return sorted;
}

/**
 * Group people by level label, preserving the input order inside each group.
 */
export function groupByLevel(people: Person[]): { level: string; people: Person[] }[] {
  const groups = new Map<string, Person[]>();
  for (const p of people) {
    const key = levelLabel(p.level);
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }
  return Array.from(groups.entries()).map(([level, group]) => ({ level, people: group }));
}
