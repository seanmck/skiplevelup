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
 * Group all tags into cohort-style buckets (one per distinct tag value).
 */
export function useTagCohorts(): TagCohortBucket[] {
  const allTags: Tag[] = useLiveQuery(() => db.tags.toArray()) ?? [];
  const stableTags = allTags;

  return useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const t of stableTags) {
      const ids = map.get(t.value) ?? new Set();
      ids.add(t.personId);
      map.set(t.value, ids);
    }
    return Array.from(map.entries())
      .map(([value, personIdSet]) => ({
        key: `tag:${value}`,
        label: value,
        personIds: Array.from(personIdSet),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [stableTags]);
}
