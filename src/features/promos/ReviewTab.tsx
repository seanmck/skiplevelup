import { useState, useMemo, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../shared/Avatar';
import { db } from '../../db/database';
import { syncPersonLevelFromPromotions } from '../../db/promotionLevels';
import { useLatestTalentDiscussions } from '../../db/hooks/useReviewData';
import { calculateVelocity, classificationColor, type VelocityResult } from '../velocity/calculateVelocity';
import {
  usePromoRubricAssessments,
  upsertPromoRubricAssessment,
} from '../../db/hooks/usePromoRubricAssessments';
import {
  RUBRIC_CATEGORIES,
  type RubricCategoryId,
} from '../../shared/rubricCategories';
import type { Person, Reward, RubricRating, PromoRubricAssessment } from '../../types';
import { formatFyLabel, parsePromoTimeline } from './promoTimeline';

const PROMO_MONTHS = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)

const TEXT_FIELD_FOR: Record<RubricCategoryId, keyof PromoRubricAssessment> = {
  strategic: 'strategicText',
  customer: 'customerText',
  outcomes: 'outcomesText',
  agency: 'agencyText',
};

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

function nextLevelLabel(level: string | undefined | null): string | null {
  if (!level) return null;
  const match = level.match(/^([A-Za-z]*)(\d+)$/);
  if (!match) return null;
  const prefix = match[1] || 'L';
  return `${prefix}${parseInt(match[2], 10) + 1}`;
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
  const rubricMap = usePromoRubricAssessments(candidateIds, selectedQuarter);
  const [drawerPersonId, setDrawerPersonId] = useState<number | null>(null);

  const velocities = useMemo(() => {
    const map = new Map<number, VelocityResult>();
    for (const p of candidates) {
      map.set(p.id!, calculateVelocity(p, people, rewards));
    }
    return map;
  }, [candidates, people, rewards]);

  const [now] = useState(() => Date.now());
  const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30;

  // Parse selected quarter into a target date
  const targetDate = useMemo(() => {
    const parsed = parsePromoTimeline(selectedQuarter);
    if (!parsed) return new Date();
    return new Date(parsed.year, parsed.month, 1, 12);
  }, [selectedQuarter]);

  async function ensurePromotionReward(person: Person): Promise<number | undefined> {
    const targetLevel = nextLevelLabel(person.level);
    if (!person.id || !targetLevel) return undefined;

    return db.transaction('rw', db.rewards, db.people, async () => {
      const existing = await db.rewards
        .where('personId')
        .equals(person.id!)
        .filter((reward) => (
          reward.type === 'promotion' &&
          reward.note?.toLowerCase() === targetLevel.toLowerCase()
        ))
        .first();

      if (existing) return undefined;

      const rewardId = await db.rewards.add({
        personId: person.id!,
        type: 'promotion',
        date: targetDate,
        note: targetLevel,
      });
      const now = new Date();
      await syncPersonLevelFromPromotions(person.id!, now);
      await db.people.update(person.id!, { updatedAt: now });
      return rewardId;
    });
  }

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

  const sorted = [...candidates].sort((a, b) => {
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
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const visibleIds = sorted.map((p) => p.id!);
      const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => prev.has(id));
      if (allVisibleSelected) {
        const next = new Set(prev);
        for (const id of visibleIds) next.delete(id);
        return next;
      }
      return new Set([...prev, ...visibleIds]);
    });
  }

  const selectedPeople = useMemo(
    () => candidates.filter((p) => selectedIds.has(p.id!)),
    [candidates, selectedIds],
  );

  const approvedCount = useMemo(
    () => candidates.filter((p) => rubricMap.get(p.id!)?.approved).length,
    [candidates, rubricMap],
  );

  const allVisibleSelected = sorted.length > 0 && sorted.every((p) => selectedIds.has(p.id!));
  const selectedApprovedCount = selectedPeople.filter((p) => rubricMap.get(p.id!)?.approved).length;
  const hasSelection = selectedPeople.length > 0;

  async function setApprovalForPeople(selected: Person[], approved: boolean) {
    await Promise.all(
      selected.map(async (person) => {
        if (approved) {
          const rewardId = await ensurePromotionReward(person);
          await upsertPromoRubricAssessment(person.id!, selectedQuarter, {
            approved,
            ...(rewardId === undefined ? {} : { promoRewardId: rewardId }),
          });
          return;
        }

        const assessment = rubricMap.get(person.id!);
        if (assessment?.promoRewardId) {
          await db.rewards.delete(assessment.promoRewardId);
        }
        await upsertPromoRubricAssessment(person.id!, selectedQuarter, {
          approved,
          promoRewardId: undefined,
        });
      }),
    );
  }

  function handleBulkApproval(approved: boolean) {
    void setApprovalForPeople(selectedPeople, approved);
  }

  function handleRowApproval(person: Person, approved: boolean) {
    void setApprovalForPeople([person], approved);
  }

  function handleQuarterChange(value: string) {
    setSelectedQuarter(value);
    setSelectedIds(new Set());
    setComparing(false);
    setDrawerPersonId(null);
  }

  // ── Drawer helpers ──

  const drawerIdx = drawerPersonId !== null ? sorted.findIndex((p) => p.id === drawerPersonId) : -1;
  const drawerPerson = drawerIdx >= 0 ? sorted[drawerIdx] : null;
  const drawerAssessment = drawerPersonId !== null ? rubricMap.get(drawerPersonId) : undefined;

  const closeDrawer = useCallback(() => setDrawerPersonId(null), []);

  function goDrawerPrev() {
    if (drawerIdx > 0) setDrawerPersonId(sorted[drawerIdx - 1].id!);
  }
  function goDrawerNext() {
    if (drawerIdx < sorted.length - 1) setDrawerPersonId(sorted[drawerIdx + 1].id!);
  }

  const setRating = useCallback(
    (catId: RubricCategoryId, val: RubricRating | undefined) => {
      if (drawerPersonId === null) return;
      void upsertPromoRubricAssessment(drawerPersonId, selectedQuarter, { [catId]: val });
    },
    [drawerPersonId, selectedQuarter],
  );

  const setNote = useCallback(
    (note: string) => {
      if (drawerPersonId === null) return;
      void upsertPromoRubricAssessment(drawerPersonId, selectedQuarter, { note });
    },
    [drawerPersonId, selectedQuarter],
  );

  // Close drawer on Escape
  useEffect(() => {
    if (drawerPersonId === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setDrawerPersonId(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerPersonId]);

  if (comparing) {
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

      {candidates.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded border border-border bg-cream-card px-4 py-3">
          <button
            type="button"
            onClick={toggleAllVisible}
            className="rounded border border-border bg-cream px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
          >
            {allVisibleSelected ? 'Deselect all' : 'Select all'}
          </button>
          <span className="font-mono text-xs text-warm-gray">
            {selectedPeople.length} selected · {approvedCount}/{candidates.length} approved
          </span>
          <span className="flex-1" />
          {hasSelection && (
            <>
              <button
                type="button"
                onClick={() => handleBulkApproval(true)}
                disabled={selectedApprovedCount === selectedPeople.length}
                className="rounded bg-moss px-4 py-1.5 text-xs font-medium text-cream transition-colors hover:bg-moss/90 disabled:cursor-default disabled:opacity-40"
              >
                Mark approved
              </button>
              <button
                type="button"
                onClick={() => handleBulkApproval(false)}
                disabled={selectedApprovedCount === 0}
                className="rounded border border-border bg-cream px-4 py-1.5 text-xs font-medium text-walnut transition-colors hover:border-gold disabled:cursor-default disabled:opacity-40"
              >
                Clear approval
              </button>
            </>
          )}
          {selectedPeople.length >= 2 && selectedPeople.length <= 3 && (
            <button
              type="button"
              onClick={() => {
                setDrawerPersonId(null);
                setComparing(true);
              }}
              className="rounded bg-walnut px-4 py-1.5 text-xs font-medium text-cream hover:bg-walnut/90 transition-colors"
            >
              Compare Selected ({selectedPeople.length})
            </button>
          )}
        </div>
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
                <th className="px-3 py-2 text-center text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray w-20">
                  Rubric
                </th>
                <th className="px-3 py-2 text-center text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray w-28">
                  Approval
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((person) => {
                const id = person.id!;
                const isSelected = selectedIds.has(id);
                const isDrawerActive = drawerPersonId === id;
                const til = timeInLevel(person);
                const ratio = projectedRatio(person);
                const ownPaceRatio = projectedOwnPaceRatio(person);
                const vel = velocities.get(id);
                const avg = avgRewardLevel(rewards, id);
                const assessment = rubricMap.get(id);
                const approved = !!assessment?.approved;
                return (
                  <tr
                    key={id}
                    onClick={() => setDrawerPersonId(isDrawerActive ? null : id)}
                    className={`border-t border-border/60 cursor-pointer transition-colors ${
                      isDrawerActive ? 'bg-cream-card' : 'hover:bg-cream-card/50'
                    }`}
                    style={isDrawerActive ? { borderLeft: '3px solid var(--color-ink)' } : undefined}
                  >
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelection(id)}
                        onClick={(e) => e.stopPropagation()}
                        className="accent-walnut"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Avatar name={person.name} photo={person.photo} size="sm" />
                        <span className={`font-medium text-walnut ${isDrawerActive ? '' : 'hover:text-gold'} transition-colors`}>
                          {person.name}
                        </span>
                      </div>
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
                    <td className="px-3 py-2">
                      <RubricPips assessment={assessment} />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRowApproval(person, !approved);
                        }}
                        className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                          approved
                            ? 'bg-moss/15 text-moss hover:bg-moss/25'
                            : 'bg-cream-card text-warm-gray hover:bg-moss/10 hover:text-moss'
                        }`}
                      >
                        {approved ? 'Approved' : 'Pending'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Rubric drawer */}
      {drawerPerson && !comparing && (
        <RubricDrawer
          person={drawerPerson}
          assessment={drawerAssessment}
          timeInLevel={timeInLevel(drawerPerson)}
          avgReward={avgRewardLevel(rewards, drawerPerson.id!)}
          ownPaceRatio={projectedOwnPaceRatio(drawerPerson)}
          orgRatio={projectedRatio(drawerPerson)}
          onRate={setRating}
          onSetNote={setNote}
          onClose={closeDrawer}
          onPrev={drawerIdx > 0 ? goDrawerPrev : undefined}
          onNext={drawerIdx < sorted.length - 1 ? goDrawerNext : undefined}
        />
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
  const [now] = useState(() => Date.now());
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

/* ── Rubric Pips (4 colored squares in the table) ── */

function RubricPips({ assessment }: { assessment: PromoRubricAssessment | undefined }) {
  return (
    <div className="flex items-center justify-center" style={{ gap: '3px' }}>
      {RUBRIC_CATEGORIES.map((cat) => {
        const v = assessment?.[cat.id];
        const hasText = !!(assessment?.[TEXT_FIELD_FOR[cat.id]] as string | undefined)?.trim();
        return (
          <div
            key={cat.id}
            title={`${cat.short}: ${v || (hasText ? 'has input' : 'unrated')}`}
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '2px',
              background:
                v === 'exceeding'
                  ? 'var(--color-moss)'
                  : v === 'solid'
                    ? 'var(--color-ink)'
                    : hasText
                      ? 'var(--color-cedar)'
                      : 'var(--color-rule)',
              opacity: v || hasText ? 1 : 0.4,
            }}
          />
        );
      })}
    </div>
  );
}

/* ── Rubric Block (one category in the drawer) ── */

function RubricBlock({
  cat,
  value,
  managerText,
  onRate,
}: {
  cat: (typeof RUBRIC_CATEGORIES)[number];
  value: RubricRating | undefined;
  managerText: string | undefined;
  onRate: (catId: RubricCategoryId, val: RubricRating | undefined) => void;
}) {
  const [showDef, setShowDef] = useState(false);
  const isEmpty = !managerText?.trim();

  return (
    <div style={{ borderBottom: '1px solid var(--color-rule-2)', padding: '16px 0' }}>
      {/* Category header + S/E toggle */}
      <div className="flex items-center justify-between gap-2.5" style={{ marginBottom: '8px' }}>
        <div className="flex items-center gap-1.5 relative">
          <span className="text-[14px] font-medium" style={{ color: 'var(--color-ink)' }}>
            {cat.name}
          </span>
          <button
            onClick={() => setShowDef(!showDef)}
            className="cs-mono flex items-center justify-center shrink-0"
            title="Show rubric definition"
            style={{
              width: '18px',
              height: '18px',
              borderRadius: '9px',
              border: '1px solid var(--color-rule)',
              background: showDef ? 'var(--color-ink)' : 'transparent',
              color: showDef ? 'var(--color-paper)' : 'var(--color-ink-2)',
              fontSize: '10px',
              fontWeight: 600,
              cursor: 'pointer',
              lineHeight: 1,
              padding: 0,
              transition: 'all 0.15s',
            }}
          >
            i
          </button>

          {/* Definition popover */}
          {showDef && (
            <>
              <div
                onClick={() => setShowDef(false)}
                style={{ position: 'fixed', inset: 0, zIndex: 60 }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  marginTop: '6px',
                  width: 'min(460px, calc(100vw - 80px))',
                  padding: '14px 16px',
                  background: 'var(--color-paper)',
                  border: '1px solid var(--color-rule)',
                  borderRadius: '4px',
                  boxShadow: '0 8px 24px rgba(31,42,36,0.12)',
                  zIndex: 61,
                }}
              >
                <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  {([
                    { key: 'solid' as const, label: 'Solid at level', desc: cat.solid },
                    { key: 'exceeding' as const, label: 'Exceeding at level', desc: cat.exceeding },
                  ]).map((def) => (
                    <div key={def.key}>
                      <div
                        className="cs-mono"
                        style={{
                          fontSize: '9px',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          letterSpacing: '0.12em',
                          marginBottom: '4px',
                          color:
                            value === def.key
                              ? def.key === 'exceeding' ? 'var(--color-moss)' : 'var(--color-ink)'
                              : 'var(--color-ink-2)',
                        }}
                      >
                        {def.label}
                      </div>
                      <p
                        className="m-0"
                        style={{
                          fontSize: '11.5px',
                          lineHeight: 1.45,
                          color: value === def.key ? 'var(--color-ink)' : 'var(--color-ink-2)',
                        }}
                      >
                        {def.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        <div
          className="flex overflow-hidden shrink-0"
          style={{ border: '1px solid var(--color-rule)', borderRadius: '3px' }}
        >
          {([
            { key: 'solid' as const, label: 'S' },
            { key: 'exceeding' as const, label: 'E' },
          ]).map((opt) => {
            const active = value === opt.key;
            const isE = opt.key === 'exceeding';
            return (
              <button
                key={opt.key}
                onClick={() => onRate(cat.id, active ? undefined : opt.key)}
                className="cs-mono flex items-center justify-center cursor-pointer"
                style={{
                  width: '34px',
                  height: '28px',
                  border: 'none',
                  borderRight: opt.key === 'solid' ? '1px solid var(--color-rule)' : 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                  background: active
                    ? isE ? 'var(--color-moss)' : 'var(--color-ink)'
                    : 'var(--color-paper)',
                  color: active ? 'var(--color-paper)' : 'var(--color-ink-2)',
                  transition: 'all 0.15s',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rating label */}
      {value && (
        <span
          className="cs-mono inline-block"
          style={{
            fontSize: '10px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            marginBottom: '6px',
            color: value === 'exceeding' ? 'var(--color-moss)' : 'var(--color-ink-2)',
          }}
        >
          {value === 'exceeding' ? 'Exceeding at level' : 'Solid at level'}
        </span>
      )}

      {/* Manager input — primary content */}
      <div
        style={{
          padding: '10px 14px',
          background: isEmpty ? 'transparent' : 'var(--color-paper-2)',
          border: `1px solid ${isEmpty ? 'var(--color-rule-2)' : 'var(--color-rule)'}`,
          borderLeft: `3px solid ${
            value === 'exceeding' ? 'var(--color-moss)'
              : value === 'solid' ? 'var(--color-ink)'
              : 'var(--color-rule-2)'
          }`,
          borderRadius: '3px',
        }}
      >
        {isEmpty ? (
          <p className="text-[13px] m-0" style={{ color: 'var(--color-ink-2)', fontStyle: 'italic', lineHeight: 1.5 }}>
            No manager input yet
          </p>
        ) : (
          <p className="text-[13px] m-0" style={{ color: 'var(--color-ink)', lineHeight: 1.55 }}>
            {managerText}
          </p>
        )}
      </div>
    </div>
  );
}

/* ── Drawer Note (editable on blur) ── */

function DrawerNote({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function start() {
    setDraft(value);
    setEditing(true);
  }

  function commit() {
    const trimmed = draft.trim();
    if (trimmed !== value) onSave(trimmed);
    setEditing(false);
  }

  return (
    <div style={{ padding: '16px 0' }}>
      <div className="cs-eyebrow" style={{ marginBottom: '8px' }}>Notes</div>
      {editing ? (
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          rows={3}
          className="w-full rounded border border-border bg-cream-card p-3 text-[13px] text-walnut focus:border-gold focus:outline-none"
          style={{ lineHeight: 1.5, resize: 'vertical' }}
        />
      ) : (
        <div
          onClick={start}
          className="cursor-pointer rounded"
          style={{
            padding: '10px 14px',
            background: value ? 'var(--color-paper-2)' : 'transparent',
            border: `1px solid ${value ? 'var(--color-rule)' : 'var(--color-rule-2)'}`,
            borderRadius: '3px',
            minHeight: '44px',
          }}
        >
          {value ? (
            <p className="text-[13px] m-0" style={{ color: 'var(--color-ink)', lineHeight: 1.55 }}>{value}</p>
          ) : (
            <p className="text-[13px] m-0" style={{ color: 'var(--color-ink-2)', fontStyle: 'italic', lineHeight: 1.5 }}>
              Click to add notes…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Rubric Drawer (side panel opened from table row click) ── */

function RubricDrawer({
  person,
  assessment,
  timeInLevel: til,
  avgReward,
  ownPaceRatio,
  orgRatio,
  onRate,
  onSetNote,
  onClose,
  onPrev,
  onNext,
}: {
  person: Person;
  assessment: PromoRubricAssessment | undefined;
  timeInLevel: number | null;
  avgReward: number | null;
  ownPaceRatio: number | null;
  orgRatio: number | null;
  onRate: (catId: RubricCategoryId, val: RubricRating | undefined) => void;
  onSetNote: (note: string) => void;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const exceedingCount = RUBRIC_CATEGORIES.filter((c) => assessment?.[c.id] === 'exceeding').length;
  const solidCount = RUBRIC_CATEGORIES.filter((c) => assessment?.[c.id] === 'solid').length;
  const unrated = RUBRIC_CATEGORIES.length - exceedingCount - solidCount;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(31,42,36,0.12)',
          zIndex: 40,
        }}
      />
      {/* Drawer panel */}
      <aside
        role="dialog"
        aria-modal="true"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'max(520px, 50vw)',
          background: 'var(--color-paper)',
          borderLeft: '1px solid var(--color-rule)',
          boxShadow: '-10px 0 30px rgba(31,42,36,0.08)',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          className="shrink-0"
          style={{ padding: '20px 24px 16px', borderBottom: '1px solid var(--color-rule-2)' }}
        >
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3.5">
              <Avatar name={person.name} photo={person.photo} />
              <div>
                <h3
                  className="cs-display"
                  style={{ fontSize: '21px', fontWeight: 600, lineHeight: 1.05, margin: 0 }}
                >
                  {person.name}
                </h3>
                <div className="cs-mono" style={{ fontSize: '11px', color: 'var(--color-ink-2)', marginTop: '3px' }}>
                  {person.level || '—'} · {til !== null ? `${til}mo in level` : '—'}
                </div>
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={onPrev}
                disabled={!onPrev}
                className="cs-mono"
                style={{
                  padding: '4px 9px',
                  fontSize: '11px',
                  background: 'var(--color-paper)',
                  border: '1px solid var(--color-rule)',
                  borderRadius: '3px',
                  color: 'var(--color-ink-2)',
                  cursor: onPrev ? 'pointer' : 'default',
                  opacity: onPrev ? 1 : 0.35,
                }}
              >
                ←
              </button>
              <button
                onClick={onNext}
                disabled={!onNext}
                className="cs-mono"
                style={{
                  padding: '4px 9px',
                  fontSize: '11px',
                  background: 'var(--color-ink)',
                  border: '1px solid var(--color-ink)',
                  borderRadius: '3px',
                  color: 'var(--color-paper)',
                  cursor: onNext ? 'pointer' : 'default',
                  opacity: onNext ? 1 : 0.35,
                }}
              >
                →
              </button>
              <button
                onClick={onClose}
                className="cs-mono"
                style={{
                  padding: '4px 9px',
                  fontSize: '11px',
                  background: 'transparent',
                  border: '1px solid var(--color-rule)',
                  borderRadius: '3px',
                  color: 'var(--color-ink-2)',
                  cursor: 'pointer',
                  marginLeft: '4px',
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Summary strip */}
          <div
            className="flex items-center gap-3.5"
            style={{
              marginTop: '14px',
              padding: '8px 12px',
              background: 'var(--color-paper-2)',
              borderRadius: '3px',
              border: '1px solid var(--color-rule-2)',
            }}
          >
            <RubricPips assessment={assessment} />
            <span style={{ width: '1px', height: '14px', background: 'var(--color-rule)' }} />
            <span className="cs-mono text-[11px] font-semibold" style={{ color: 'var(--color-moss)' }}>
              {exceedingCount} Exceeding
            </span>
            <span className="cs-mono text-[11px]">{solidCount} Solid</span>
            {unrated > 0 && (
              <span className="cs-mono text-[11px]" style={{ color: 'var(--color-signal)' }}>
                {unrated} Unrated
              </span>
            )}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto" style={{ padding: '4px 24px 24px' }}>
          {/* Rubric category blocks */}
          {RUBRIC_CATEGORIES.map((cat) => (
            <RubricBlock
              key={cat.id}
              cat={cat}
              value={assessment?.[cat.id]}
              managerText={assessment?.[TEXT_FIELD_FOR[cat.id]] as string | undefined}
              onRate={onRate}
            />
          ))}

          {/* Notes */}
          <DrawerNote
            key={person.id}
            value={assessment?.note ?? ''}
            onSave={onSetNote}
          />

          {/* Signals summary */}
          <div style={{ paddingTop: '8px' }}>
            <div className="cs-eyebrow" style={{ marginBottom: '10px' }}>Signals</div>
            <div className="grid grid-cols-4 gap-2">
              {([
                ['Time in level', til !== null ? `${til}mo` : '—'],
                ['Avg reward', avgReward !== null ? String(avgReward) : '—'],
                ['vs. Own pace', ownPaceRatio !== null ? `${ownPaceRatio}x` : '—'],
                ['vs. Org avg', orgRatio !== null ? `${orgRatio}x` : '—'],
              ] as const).map(([label, val]) => (
                <div
                  key={label}
                  style={{
                    padding: '8px 10px',
                    background: 'var(--color-paper-2)',
                    border: '1px solid var(--color-rule-2)',
                    borderRadius: '3px',
                  }}
                >
                  <div className="cs-eyebrow" style={{ marginBottom: '2px', fontSize: '9px' }}>
                    {label}
                  </div>
                  <div className="cs-mono" style={{ fontSize: '13px', fontWeight: 500 }}>
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
