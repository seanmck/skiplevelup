import type { Person } from '../../types';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { calculateVelocity } from './calculateVelocity';

export function VelocityAlert({ person }: { person: Person }) {
  const allPeople = useActivePeople();
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];
  const result = calculateVelocity(person, allPeople, allRewards);

  if (!result.classification) return null;
  if (result.classification !== 'approaching' && result.classification !== 'stalled') return null;

  const isStalled = result.classification === 'stalled';
  const borderColor = isStalled ? 'border-terracotta/30' : 'border-amber-signal/30';
  const bgColor = isStalled ? 'bg-terracotta/5' : 'bg-amber-signal/5';

  const orgPart = result.orgAvgMonths
    ? ` — ${isStalled ? 'past' : 'approaching'} org avg (${result.orgAvgMonths}mo)`
    : '';

  return (
    <div className={`flex items-center gap-2 rounded-lg border ${borderColor} ${bgColor} px-4 py-3`}>
      <span className="text-sm">&#9888;</span>
      <p className="text-sm text-walnut">
        {result.currentLevel} for {result.currentIntervalMonths}mo{orgPart}
      </p>
    </div>
  );
}
