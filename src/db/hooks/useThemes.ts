import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../database';
import type { Theme } from '../../types';

export function useThemeCoverage(personId: number | undefined) {
  return (
    useLiveQuery(
      () =>
        personId
          ? db.themeCoverage
              .where('personId')
              .equals(personId)
              .reverse()
              .sortBy('date')
          : [],
      [personId]
    ) ?? []
  );
}

export async function addThemeCoverage(personId: number, theme: Theme) {
  return db.themeCoverage.add({ personId, theme, date: new Date() });
}

export async function addThemeCoverageBulk(
  personId: number,
  themes: Theme[]
) {
  const date = new Date();
  return db.themeCoverage.bulkAdd(
    themes.map((theme) => ({ personId, theme, date }))
  );
}
