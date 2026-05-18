import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../shared/Avatar';
import { useLatestTalentDiscussions } from '../../db/hooks/useReviewData';
import { calculateVelocity, classificationColor, type VelocityResult } from '../velocity/calculateVelocity';
import type { Person, Reward } from '../../types';
import { formatFyLabel, parsePromoTimeline } from './promoTimeline';

const PROMO_MONTHS = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)

const RISK_COLORS: Record<string, string> = {
  high: 'text-terracotta',
  medium: 'text-amber-signal',
  low: 'text-sage',
};

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div>
      <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">{label}</span>
      <p className="mt-0.5 text-sm text-walnut whitespace-pre-wrap">{value}</p>
    </div>
  );
}

function getUpcomingQuarters(): { label: string; value: string }[] {
  const now = new Date();
  const quarters: { label: string; value: string }[] = [];
  let y = now.getFullYear();
  let startIdx = PROMO_MONTHS.findIndex((m) => m >= now.getMonth());
  if (startIdx === -1) {
    startIdx = 0;
    y++;
  }

  let idx = startIdx;
  let year = y;
  for (let i = 0; i < 6; i++) {
    const m = PROMO_MONTHS[idx];
    const fy = formatFyLabel(year, m)!;
    const d = new Date(year, m, 1);
    const monthLabel = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    quarters.push({
      label: `${fy} · ${monthLabel}`,
      value: fy,
    });
    idx++;
    if (idx >= PROMO_MONTHS.length) {
      idx = 0;
      year++;
    }
  }
  return quarters;
}

const THREE_YEARS_MS = 3 * 365.25 * 24 * 60 * 60 * 1000;
function avgRewardLevel(rewards: Reward[], personId: number): number | null {
  const cutoff = Date.now() - THREE_YEARS_MS;
  const recent = rewards.filter(
    (r) => r.personId === personId && r.value !== undefined && new Date(r.date).getTime() >= cutoff,
  );
  if (recent.length === 0) return null;
  return Math.round(recent.reduce((sum, r) => sum + r.value!, 0) / recent.length);
}

type SortField = 'name' | 'level' | 'timeInLevel' | 'vsOwnPace' | 'vsOrg' | 'rewards';
type SortDir = 'asc' | 'desc';

export function ReviewTab({ people, rewards }: { people: Person[]; rewards: Reward[] }) {
  const quarters = useMemo(() => getUpcomingQuarters(), []);
  const [selectedQuarter, setSelectedQuarter] = useState(quarters[0]?.value ?? '');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [comparing, setComparing] = useState(false);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const candidates = useMemo(() => {
    const target = parsePromoTimeline(selectedQuarter);
    if (!target) return [];
    return people.filter((p) => {
      const parsed = parsePromoTimeline(p.promoTimeline);
      return parsed?.year === target.year && parsed?.month === target.month;
    });
  }, [people, selectedQuarter]);

  const candidateIds = useMemo(() => candidates.map((p) => p.id!), [candidates]);
  const talentMap = useLatestTalentDiscussions(candidateIds);

  const velocities = useMemo(() => {
    const map = new Map<number, VelocityResult>();
    for (const p of candidates) {
      map.set(p.id!, calculateVelocity(p, people, rewards));
    }
    return map;
  }, [candidates, people, rewards]);

  const now = Date.now();
  const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30;

  // Parse selected quarter into a target date
  const targetDate = useMemo(() => {
    const parsed = parsePromoTimeline(selectedQuarter);
    if (!parsed) return new Date();
    return new Date(parsed.year, parsed.month, 1);
  }, [selectedQuarter]);

  function timeInLevel(person: Person): number | null {
    if (!person.levelSince) return null;
    return Math.round((now - new Date(person.levelSince).getTime()) / MS_PER_MONTH);
  }

  function levelNum(level: string | null | undefined): number | null {
    if (!level) return null;
    const m = level.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  function orgAvgForPerson(person: Person): number | null {
    const vel = velocities.get(person.id!);
    if (vel?.orgAvgMonths) return vel.orgAvgMonths;
    // Fall back to a peer whose level normalizes to the same number
    const num = levelNum(person.level);
    if (num === null) return null;
    for (const [, v] of velocities) {
      if (v.orgAvgMonths && levelNum(v.currentLevel) === num) return v.orgAvgMonths;
    }
    return null;
  }

  function projectedRatio(person: Person): number | null {
    if (!person.levelSince) return null;
    const orgAvg = orgAvgForPerson(person);
    if (!orgAvg) return null;
    const projectedMonths = Math.round((targetDate.getTime() - new Date(person.levelSince).getTime()) / MS_PER_MONTH);
    return Math.round((projectedMonths / orgAvg) * 10) / 10;
  }

  function projectedOwnPaceRatio(person: Person): number | null {
    if (!person.levelSince) return null;
    const vel = velocities.get(person.id!);
    const ownPace = vel?.avgPaceMonths;
    if (!ownPace) return null;
    const projectedMonths = Math.round((targetDate.getTime() - new Date(person.levelSince).getTime()) / MS_PER_MONTH);
    return Math.round((projectedMonths / ownPace) * 10) / 10;
  }

  function ownPaceColor(ratio: number | null): string {
    if (ratio === null) return 'text-walnut';
    if (ratio >= 1.5) return 'text-terracotta';
    if (ratio >= 1.1) return 'text-amber-signal';
    return 'text-walnut';
  }

  const sorted = useMemo(() => {
    return [...candidates].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name': cmp = a.name.localeCompare(b.name); break;
        case 'level': cmp = (a.level ?? '').localeCompare(b.level ?? ''); break;
        case 'timeInLevel': cmp = (timeInLevel(a) ?? 999) - (timeInLevel(b) ?? 999); break;
        case 'vsOwnPace': cmp = (projectedOwnPaceRatio(a) ?? -1) - (projectedOwnPaceRatio(b) ?? -1); break;
        case 'vsOrg': cmp = (projectedRatio(a) ?? -1) - (projectedRatio(b) ?? -1); break;
        case 'rewards': cmp = (avgRewardLevel(rewards, a.id!) ?? -1) - (avgRewardLevel(rewards, b.id!) ?? -1); break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [candidates, sortField, sortDir, rewards, velocities]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' || field === 'level' ? 'asc' : 'desc');
    }
  }

  const arrow = (field: SortField) => {
    if (sortField !== field) return '';
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  };

  function toggleSelection(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  }

  function handleQuarterChange(value: string) {
    setSelectedQuarter(value);
    setSelectedIds(new Set());
    setComparing(false);
  }

  if (comparing) {
    const selectedPeople = candidates.filter((p) => selectedIds.has(p.id!));
    return (
      <ComparePanel
        people={selectedPeople}
        rewards={rewards}
        talentMap={talentMap}
        onBack={() => setComparing(false)}
      />
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center gap-3">
        <label className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Promo Quarter
        </label>
        <select
          value={selectedQuarter}
          onChange={(e) => handleQuarterChange(e.target.value)}
          className="rounded border border-border bg-cream-card px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
        >
          {quarters.map((q) => (
            <option key={q.value} value={q.value}>{q.label}</option>
          ))}
        </select>
      </div>

      {selectedIds.size >= 2 && (
        <button
          onClick={() => setComparing(true)}
          className="rounded bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
        >
          Compare Selected ({selectedIds.size})
        </button>
      )}

      {candidates.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm italic text-warm-gray">
          No candidates projected for this quarter. Set promo timelines on the Profile tab.
        </div>
      ) : (
        <div className="overflow-auto rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-cream-card">
              <tr>
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray w-10">
                  <span className="sr-only">Select</span>
                </th>
                <th
                  onClick={() => handleSort('name')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Name{arrow('name')}
                </th>
                <th
                  onClick={() => handleSort('level')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Level{arrow('level')}
                </th>
                <th
                  onClick={() => handleSort('timeInLevel')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Time in Level{arrow('timeInLevel')}
                </th>
                <th
                  onClick={() => handleSort('rewards')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  Avg Reward (3y){arrow('rewards')}
                </th>
                <th
                  onClick={() => handleSort('vsOwnPace')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  LiL vs. Own Pace{arrow('vsOwnPace')}
                </th>
                <th
                  onClick={() => handleSort('vsOrg')}
                  className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                >
                  LiL vs. Org Avg{arrow('vsOrg')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((person) => {
                const id = person.id!;
                const isSelected = selectedIds.has(id);
                const isDisabled = !isSelected && selectedIds.size >= 3;
                const til = timeInLevel(person);
                const ratio = projectedRatio(person);
                const ownPaceRatio = projectedOwnPaceRatio(person);
                const vel = velocities.get(id);
                const avg = avgRewardLevel(rewards, id);
                return (
                  <tr key={id} className="border-t border-border/60 hover:bg-cream-card/50">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={isDisabled}
                        onChange={() => toggleSelection(id)}
                        className="accent-walnut"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Link to={`/person/${id}`} className="flex items-center gap-2">
                        <Avatar name={person.name} photo={person.photo} size="sm" />
                        <span className="font-medium text-walnut hover:text-gold transition-colors">{person.name}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-walnut">{person.level || '—'}</td>
                    <td className="px-3 py-2 font-mono text-xs text-walnut">{til !== null ? `${til}mo` : '—'}</td>
                    <td className="px-3 py-2 font-mono text-xs text-walnut">{avg !== null ? avg : '—'}</td>
                    <td className={`px-3 py-2 font-mono text-xs ${ownPaceColor(ownPaceRatio)}`}>
                      {ownPaceRatio !== null ? `${ownPaceRatio}x` : '—'}
                    </td>
                    <td className={`px-3 py-2 font-mono text-xs ${ratio !== null && vel?.classification ? classificationColor(vel.classification) : 'text-walnut'}`}>
                      {ratio !== null ? `${ratio}x` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ComparePanel({
  people,
  rewards,
  talentMap,
  onBack,
}: {
  people: Person[];
  rewards: Reward[];
  talentMap: Map<number, import('../../types').TalentDiscussion>;
  onBack: () => void;
}) {
  const now = Date.now();
  const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30;

  return (
    <section className="space-y-6">
      <button
        onClick={onBack}
        className="text-sm font-medium text-gold hover:text-walnut transition-colors"
      >
        ← Back to table
      </button>

      <div className={`grid gap-4 ${people.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {people.map((person) => {
          const id = person.id!;
          const til = person.levelSince
            ? Math.round((now - new Date(person.levelSince).getTime()) / MS_PER_MONTH)
            : null;
          const personRewards = rewards
            .filter((r) => r.personId === id)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          const avg = avgRewardLevel(rewards, id);
          const td = talentMap.get(id);

          return (
            <div key={id} className="rounded-lg border border-border bg-cream-card p-4 space-y-4">
              {/* Header */}
              <div className="flex items-center gap-3">
                <Avatar name={person.name} photo={person.photo} />
                <div>
                  <Link to={`/person/${id}`} className="font-medium text-walnut hover:text-gold transition-colors">
                    {person.name}
                  </Link>
                  <p className="text-xs text-warm-gray">
                    {person.level && <span className="font-mono">{person.level}</span>}
                    {person.level && person.team && ' · '}
                    {person.team}
                  </p>
                </div>
              </div>

              {/* Time in Level */}
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Time in Level</span>
                <p className="mt-0.5 font-mono text-lg font-medium text-walnut">
                  {til !== null ? `${til}mo` : '—'}
                </p>
              </div>

              {/* Avg Reward Level */}
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">3yr Avg Reward Level</span>
                <p className="mt-0.5 font-mono text-lg font-medium text-walnut">
                  {avg !== null ? avg : '—'}
                </p>
              </div>

              {/* Rewards History */}
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Rewards History</span>
                {personRewards.length === 0 ? (
                  <p className="mt-1 text-xs italic text-warm-gray/60">No rewards</p>
                ) : (
                  <div className="mt-1 space-y-1">
                    {personRewards.map((r, i) => (
                      <div key={i} className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-warm-gray">
                          {new Date(r.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                        </span>
                        <span className="text-xs text-walnut">{r.type}</span>
                        {r.value !== undefined && (
                          <span className="font-mono text-xs text-warm-gray/60">{r.value}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Impact Summary */}
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Impact Summary</span>
                {td ? (
                  <div className="mt-1 space-y-2">
                    {td.retentionRisk && (
                      <p className={`font-mono text-xs font-medium ${RISK_COLORS[td.retentionRisk]}`}>
                        {td.retentionRisk.toUpperCase()} retention risk
                      </p>
                    )}
                    <Field label="Circles of Impact" value={td.circlesOfImpact} />
                    <Field label="Strengths" value={td.strengths} />
                    <Field label="Development Opportunities" value={td.developmentOpportunities} />
                  </div>
                ) : (
                  <div className="mt-1 rounded border border-dashed border-border p-3 text-center text-xs italic text-warm-gray/60">
                    No talent discussion data
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
