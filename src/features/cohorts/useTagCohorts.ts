import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';

import type { Tag } from '../../types';

export interface TagCohortBucket {
  key: string;
  label: string;
  personIds: number[];
}

/**
 * Group tags by a given tag key into cohort-style buckets.
 */
export function useTagCohorts(tagKey: string | null): TagCohortBucket[] {
  const allTags: Tag[] = useLiveQuery(() => db.tags.toArray()) ?? [];
  const stableTags = allTags;

  return useMemo(() => {
    if (!tagKey) return [];
    const map = new Map<string, number[]>();
    for (const t of stableTags) {
      if (t.key !== tagKey) continue;
      const ids = map.get(t.value) ?? [];
      ids.push(t.personId);
      map.set(t.value, ids);
    }
    return Array.from(map.entries())
      .map(([value, personIds]) => ({
        key: `tag:${tagKey}:${value}`,
        label: value,
        personIds,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [stableTags, tagKey]);
}
