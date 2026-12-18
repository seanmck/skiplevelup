import { db } from '../../db/database';
import type { Person, Review, Reward, TalentDiscussion } from '../../types';
import type { BackupData } from './backup';

const PERSON_ALLOWED_FIELDS = [
  'id',
  'name',
  'alias',
  'email',
  'role',
  'team',
  'level',
  'careerStage',
  'levelSince',
  'since',
  'photo',
  'location',
  'retentionRisk',
  'managerId',
  'relationshipType',
  'promoTimeline',
  'departed',
  'departedDate',
  'departedDestination',
  'createdAt',
  'updatedAt',
] as const;

export function collectOrgChain(rootId: number, people: Person[]): Person[] {
  const childrenByManager = new Map<number, Person[]>();
  const byId = new Map<number, Person>();
  for (const p of people) {
    if (p.id != null) byId.set(p.id, p);
    if (p.managerId != null) {
      const list = childrenByManager.get(p.managerId);
      if (list) list.push(p);
      else childrenByManager.set(p.managerId, [p]);
    }
  }

  const root = byId.get(rootId);
  if (!root) return [];

  const result: Person[] = [];
  const visited = new Set<number>();
  const queue: Person[] = [root];

  while (queue.length > 0) {
    const person = queue.shift()!;
    if (person.id == null || visited.has(person.id)) continue;
    visited.add(person.id);
    result.push(person);
    const children = childrenByManager.get(person.id);
    if (children) queue.push(...children);
  }

  return result;
}

function stripPerson(person: Person, isDirectReport: boolean): Partial<Person> {
  const source = person as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const field of PERSON_ALLOWED_FIELDS) {
    const value = source[field];
    if (value !== undefined) out[field] = value;
  }
  if (isDirectReport) {
    delete out.managerId;
    out.relationshipType = 'direct';
  } else {
    out.relationshipType = 'skip-level';
  }
  return out as Partial<Person>;
}

export async function buildOrgExport(rootId: number): Promise<BackupData> {
  const [allPeople, allRewards, allTalentDiscussions, allReviews] = await Promise.all([
    db.people.toArray(),
    db.rewards.toArray(),
    db.talentDiscussions.toArray(),
    db.reviews.toArray(),
  ]);

  // The chosen manager is the receiving user — exclude them from the export
  // and re-root their direct reports.
  const reports = collectOrgChain(rootId, allPeople).filter((p) => p.id !== rootId);
  const includedIds = new Set<number>();
  for (const p of reports) {
    if (p.id != null) includedIds.add(p.id);
  }

  const strippedPeople = reports.map((p) => stripPerson(p, p.managerId === rootId));
  const filteredRewards: Reward[] = allRewards.filter(
    (r) => includedIds.has(r.personId),
  );
  const filteredTalentDiscussions: TalentDiscussion[] = allTalentDiscussions.filter(
    (t) => includedIds.has(t.personId),
  );
  const filteredReviews: Review[] = allReviews.filter((r) => includedIds.has(r.personId));

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    people: strippedPeople,
    notes: [],
    moods: [],
    followUps: [],
    wins: [],
    rewards: filteredRewards,
    reviews: filteredReviews,
    themeCoverage: [],
    talentDiscussions: filteredTalentDiscussions,
  };
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    || 'manager';
}

export function downloadOrgExport(data: BackupData, rootName: string) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skiplevelup-org-${slugify(rootName)}-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
