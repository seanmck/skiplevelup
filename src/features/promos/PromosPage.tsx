import { useState } from 'react';
import { Link } from 'react-router';
import { useActivePeople } from '../../db/hooks/usePeople';
import { updatePerson } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { Avatar } from '../../shared/Avatar';
import type { Person, Reward } from '../../types';
import { ReviewTab } from './ReviewTab';
import { useManagerDataSettings } from '../../shared/ManagerDataContext';
import { formatFyLabel, parsePromoTimeline } from './promoTimeline';

interface MonthBucket {
  label: string;
  year: number;
  month: number;
  value: string; // yyyy-MM
  people: { person: Person; detail?: string }[];
}

const PROMO_MONTHS = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)

function nextLevelLabel(level: string | undefined | null): string | null {
  if (!level) return null;
  const m = level.match(/^([A-Za-z]*)(\d+)$/);
  if (!m) return null;
  const prefix = m[1] || 'L';
  const num = parseInt(m[2], 10);
  return `${prefix}${num + 1}`;
}

function getMonthBuckets(monthsBack: number, monthsForward: number): MonthBucket[] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + monthsForward, 1);
  const buckets: MonthBucket[] = [];

  let y = start.getFullYear();
  let m = PROMO_MONTHS.find((pm) => pm >= start.getMonth()) ?? PROMO_MONTHS[0];
  if (m < start.getMonth()) { y++; m = PROMO_MONTHS[0]; }

  while (true) {
    const d = new Date(y, m, 1);
    if (d > end) break;
    buckets.push({
      label: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      year: y,
      month: m,
      value: `${y}-${String(m + 1).padStart(2, '0')}`,
      people: [],
    });
    const idx = PROMO_MONTHS.indexOf(m);
    if (idx < PROMO_MONTHS.length - 1) {
      m = PROMO_MONTHS[idx + 1];
    } else {
      m = PROMO_MONTHS[0];
      y++;
    }
  }

  return buckets;
}

function CompletedTimeline({ rewards, people }: { rewards: Reward[]; people: Person[] }) {
  const buckets = getMonthBuckets(18, 0).reverse();
  const peopleById = new Map(people.map((p) => [p.id!, p]));
  const promoRewards = rewards.filter((r) => r.type === 'promotion');

  for (const bucket of buckets) {
    bucket.people = promoRewards
      .filter((r) => {
        const d = new Date(r.date);
        return d.getFullYear() === bucket.year && d.getMonth() === bucket.month;
      })
      .map((r) => ({
        person: peopleById.get(r.personId)!,
        detail: r.note ? `→ ${r.note}` : undefined,
      }))
      .filter((r) => r.person);
  }

  return (
    <section>
      <h2 className="mb-4 text-sm font-semibold text-walnut">Completed Promotions</h2>
      <p className="mb-5 text-xs text-warm-gray">Last 18 months</p>
      <div className="space-y-0.5">
        {buckets.map((bucket) => (
          <MonthRow key={bucket.value} bucket={bucket} />
        ))}
      </div>
      {buckets.every((b) => b.people.length === 0) && (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm italic text-warm-gray">
          No promotions in the last 18 months.
        </div>
      )}
    </section>
  );
}

function ProjectedTimeline({ people }: { people: Person[] }) {
  const buckets = getMonthBuckets(0, 18)
    .filter((b) => {
      const now = new Date();
      // Remove months that have already started
      return b.year > now.getFullYear() || (b.year === now.getFullYear() && b.month > now.getMonth());
    })
    .map((b) => {
      const fy = formatFyLabel(b.year, b.month);
      return fy ? { ...b, value: fy, label: fy } : b;
    });
  const [dragOverValue, setDragOverValue] = useState<string | null>(null);

  for (const bucket of buckets) {
    bucket.people = people
      .filter((p) => {
        const parsed = parsePromoTimeline(p.promoTimeline);
        return parsed?.year === bucket.year && parsed?.month === bucket.month;
      })
      .map((p) => {
        const next = nextLevelLabel(p.level);
        return {
          person: p,
          detail: next ? `to ${next}` : undefined,
        };
      });
  }

  function handleDrop(targetValue: string, e: React.DragEvent) {
    e.preventDefault();
    setDragOverValue(null);
    const personId = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (!isNaN(personId)) {
      updatePerson(personId, { promoTimeline: targetValue });
    }
  }

  return (
    <section>
      <h2 className="mb-4 text-sm font-semibold text-walnut">Projected Promotions</h2>
      <p className="mb-5 text-xs text-warm-gray">Next 18 months — drag to reschedule</p>
      <div className="space-y-0.5">
        {buckets.map((bucket) => (
          <DraggableMonthRow
            key={bucket.value}
            bucket={bucket}
            isDropTarget={dragOverValue === bucket.value}
            onDragOver={(e) => { e.preventDefault(); setDragOverValue(bucket.value); }}
            onDragLeave={() => setDragOverValue(null)}
            onDrop={(e) => handleDrop(bucket.value, e)}
          />
        ))}
      </div>
      {buckets.every((b) => b.people.length === 0) && (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm italic text-warm-gray">
          No projected promotions. Set projected promo dates on the Profile tab.
        </div>
      )}
    </section>
  );
}

function MonthRow({ bucket }: { bucket: MonthBucket }) {
  const now = new Date();
  const isCurrent = now.getFullYear() === bucket.year && now.getMonth() === bucket.month;

  return (
    <div className={`flex gap-4 rounded-lg px-4 py-2.5 ${isCurrent ? 'bg-gold/10 border border-gold/30' : ''}`}>
      <div className="w-20 flex-shrink-0 pt-0.5">
        <span className={`font-mono text-xs font-medium ${isCurrent ? 'text-gold' : 'text-warm-gray'}`}>
          {bucket.label}
        </span>
      </div>
      <div className="flex-1">
        {bucket.people.length === 0 ? (
          <span className="text-xs text-warm-gray/20">—</span>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bucket.people.map((item, i) => (
              <PersonCard key={i} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableMonthRow({
  bucket,
  isDropTarget,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  bucket: MonthBucket;
  isDropTarget: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}) {
  const now = new Date();
  const isCurrent = now.getFullYear() === bucket.year && now.getMonth() === bucket.month;

  return (
    <div
      className={`flex gap-4 rounded-lg px-4 py-2.5 transition-colors ${
        isDropTarget
          ? 'bg-gold/15 border border-gold/50'
          : isCurrent
            ? 'bg-gold/10 border border-gold/30'
            : 'border border-transparent'
      }`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="w-20 flex-shrink-0 pt-0.5">
        <span className={`font-mono text-xs font-medium ${isCurrent || isDropTarget ? 'text-gold' : 'text-warm-gray'}`}>
          {bucket.label}
        </span>
      </div>
      <div className="flex-1 min-h-[28px]">
        {bucket.people.length === 0 ? (
          <span className="text-xs text-warm-gray/20">—</span>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bucket.people.map((item, i) => (
              <DraggablePersonCard key={i} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PersonCard({ item }: { item: { person: Person; detail?: string } }) {
  return (
    <Link
      to={`/person/${item.person.id}`}
      className="flex items-center gap-2 rounded-lg bg-cream-card border border-border px-3 py-1.5 hover:border-gold transition-colors"
    >
      <Avatar name={item.person.name} photo={item.person.photo} size="sm" />
      <span className="text-sm font-medium text-walnut">{item.person.name}</span>
      {item.detail && (
        <span className="font-mono text-[10px] text-warm-gray">{item.detail}</span>
      )}
    </Link>
  );
}

function DraggablePersonCard({ item }: { item: { person: Person; detail?: string } }) {
  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.setData('text/plain', String(item.person.id));
    e.dataTransfer.effectAllowed = 'move';
  }

  return (
    <Link
      to={`/person/${item.person.id}`}
      draggable
      onDragStart={handleDragStart}
      onClick={(e) => {
        // Don't navigate if we just finished a drag
        if (e.defaultPrevented) return;
      }}
      className="flex items-center gap-2 rounded-lg bg-cream-card border border-border px-3 py-1.5 hover:border-gold cursor-grab active:cursor-grabbing transition-colors"
    >
      <Avatar name={item.person.name} photo={item.person.photo} size="sm" />
      <span className="text-sm font-medium text-walnut">{item.person.name}</span>
      {item.detail && (
        <span className="font-mono text-[10px] text-warm-gray">{item.detail}</span>
      )}
    </Link>
  );
}

// ── Levels Tab ──

interface PromoRecord {
  person: Person;
  level: string;
  date: Date;
  monthsSincePrev: number | null;
  manager?: Person;
}

function buildPromoRecords(
  rewards: Reward[],
  people: Person[]
): { records: PromoRecord[]; dataStart: Date | null } {
  const peopleById = new Map(people.map((p) => [p.id!, p]));
  const promos = rewards
    .filter((r) => r.type === 'promotion' && r.note)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const dataStart = promos.length > 0 ? new Date(promos[0].date) : null;

  const byPerson = new Map<number, Reward[]>();
  for (const r of promos) {
    const list = byPerson.get(r.personId) ?? [];
    list.push(r);
    byPerson.set(r.personId, list);
  }

  const records: PromoRecord[] = [];
  for (const r of promos) {
    const person = peopleById.get(r.personId);
    if (!person) continue;

    const personPromos = byPerson.get(r.personId)!;
    const idx = personPromos.indexOf(r);
    let monthsSincePrev: number | null = null;

    if (idx > 0) {
      const prev = personPromos[idx - 1];
      monthsSincePrev = Math.round(
        (new Date(r.date).getTime() - new Date(prev.date).getTime()) / (1000 * 60 * 60 * 24 * 30)
      );
    } else if (person.since && dataStart) {
      // Only use hire date as the "previous level" anchor when the person was hired
      // within our reward-data window. Earlier hires likely had promos before our
      // data starts; falling back to `since` would measure the data window rather
      // than real time-at-previous-level.
      const sinceDate = new Date(person.since);
      if (sinceDate.getTime() >= dataStart.getTime()) {
        monthsSincePrev = Math.round(
          (new Date(r.date).getTime() - sinceDate.getTime()) / (1000 * 60 * 60 * 24 * 30)
        );
      }
    }

    const manager = person.managerId ? peopleById.get(person.managerId) : undefined;

    records.push({
      person,
      level: r.note!,
      date: new Date(r.date),
      monthsSincePrev,
      manager,
    });
  }

  return { records, dataStart };
}

interface LevelAggregate {
  level: string;
  n: number;
  min: number | null;
  max: number | null;
  median: number | null;
  mean: number | null;
  stddev: number | null;
}

function levelNum(level: string): number {
  return parseInt(level.replace(/\D/g, ''), 10) || 0;
}

function computeLevelAggregates(records: PromoRecord[]): LevelAggregate[] {
  const byLevel = new Map<string, PromoRecord[]>();
  for (const r of records) {
    const list = byLevel.get(r.level) ?? [];
    list.push(r);
    byLevel.set(r.level, list);
  }

  const aggregates: LevelAggregate[] = [];
  for (const [level, recs] of byLevel) {
    const durations = recs
      .map((r) => r.monthsSincePrev)
      .filter((m): m is number => m !== null);
    const n = recs.length;
    let min: number | null = null;
    let max: number | null = null;
    let median: number | null = null;
    let mean: number | null = null;
    let stddev: number | null = null;

    if (durations.length > 0) {
      min = Math.min(...durations);
      max = Math.max(...durations);
      const meanRaw = durations.reduce((a, b) => a + b, 0) / durations.length;
      mean = Math.round(meanRaw);
      const sorted = [...durations].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      median = sorted.length % 2 !== 0
        ? sorted[mid]
        : Math.round((sorted[mid - 1] + sorted[mid]) / 2);

      if (durations.length >= 2) {
        const variance = durations.reduce((acc, x) => acc + (x - meanRaw) ** 2, 0) / (durations.length - 1);
        stddev = Math.round(Math.sqrt(variance) * 10) / 10;
      }
    }

    aggregates.push({ level, n, min, max, median, mean, stddev });
  }

  aggregates.sort((a, b) => levelNum(a.level) - levelNum(b.level));
  return aggregates;
}

type DetailSortField = 'name' | 'team' | 'manager' | 'months' | 'date';
type SortDir = 'asc' | 'desc';

function LevelsTab({ rewards, people }: { rewards: Reward[]; people: Person[] }) {
  const { records: allRecords, dataStart } = buildPromoRecords(rewards, people);
  const aggregates = computeLevelAggregates(allRecords);

  const excludedCount = allRecords.filter((r) => r.monthsSincePrev === null).length;

  // Default selection: level with the most promos (ties broken by highest level number)
  const defaultLevel = (() => {
    if (aggregates.length === 0) return '';
    let best = aggregates[0];
    for (const a of aggregates) {
      if (a.n > best.n || (a.n === best.n && levelNum(a.level) > levelNum(best.level))) {
        best = a;
      }
    }
    return best.level;
  })();

  const [selectedLevel, setSelectedLevel] = useState<string | null>(defaultLevel);
  const [sortField, setSortField] = useState<DetailSortField>('months');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [filterText, setFilterText] = useState('');

  if (aggregates.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
        No promotion data yet. Add promotions in the Rewards section of the History tab.
      </div>
    );
  }

  const activeLevel = selectedLevel && aggregates.some((a) => a.level === selectedLevel)
    ? selectedLevel
    : null;

  const globalMax = Math.max(0, ...aggregates.map((a) => a.max ?? 0));
  const scaleMax = globalMax * 1.05;

  const tickInterval = scaleMax > 72 ? 24 : 12;
  const ticks: number[] = [];
  for (let t = tickInterval; t <= scaleMax; t += tickInterval) ticks.push(t);

  const detailRecords = activeLevel
    ? allRecords.filter((r) => r.level === activeLevel)
    : [];
  const tableData = detailRecords
    .filter((r) => {
      if (!filterText) return true;
      const q = filterText.toLowerCase();
      return (
        r.person.name.toLowerCase().includes(q) ||
        (r.person.team ?? '').toLowerCase().includes(q) ||
        (r.manager?.name ?? '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name': cmp = a.person.name.localeCompare(b.person.name); break;
        case 'team': cmp = (a.person.team ?? '').localeCompare(b.person.team ?? ''); break;
        case 'manager': cmp = (a.manager?.name ?? '').localeCompare(b.manager?.name ?? ''); break;
        case 'months': cmp = (a.monthsSincePrev ?? 999) - (b.monthsSincePrev ?? 999); break;
        case 'date': cmp = a.date.getTime() - b.date.getTime(); break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

  function handleSort(field: DetailSortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' || field === 'team' || field === 'manager' ? 'asc' : 'desc');
    }
  }

  const arrow = (field: DetailSortField) => {
    if (sortField !== field) return '';
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  };

  return (
    <section className="space-y-8">
      {/* Levels overview */}
      <div>
        <h2 className="cs-display text-lg text-walnut">Time at previous level</h2>
        <p className="text-xs text-warm-gray">
          Months between consecutive promotions, by target level.
        </p>
        {dataStart && (
          <p className="mb-4 text-xs text-warm-gray/70">
            Reward data starts {dataStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}.
            {excludedCount > 0 && (
              <>
                {' '}
                {excludedCount} {excludedCount === 1 ? 'promo is' : 'promos are'} excluded from
                stats — first-on-record promos for people hired before the data window.
              </>
            )}
          </p>
        )}
        {!dataStart && <div className="mb-4" />}
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full">
            <thead className="bg-cream-card">
              <tr>
                <th className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Level</th>
                <th className="px-2 py-2.5 text-right text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">n</th>
                <th className="px-2 py-2.5 text-right text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Min</th>
                <th className="px-2 py-2.5 text-right text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Median</th>
                <th className="px-2 py-2.5 text-right text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Mean</th>
                <th className="px-2 py-2.5 text-right text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Max</th>
                <th className="px-2 py-2.5 text-right text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">StdDev</th>
              </tr>
            </thead>
            <tbody>
              {aggregates.map((a) => {
                const isSelected = a.level === activeLevel;
                return (
                  <tr
                    key={a.level}
                    onClick={() => setSelectedLevel((cur) => (cur === a.level ? null : a.level))}
                    className={`cursor-pointer border-t border-border/60 border-l-[3px] transition-colors ${
                      isSelected
                        ? 'bg-cream-card border-l-walnut'
                        : 'border-l-transparent hover:bg-cream-card/50'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <span className="cs-display text-2xl text-walnut">{a.level}</span>
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-sm text-warm-gray">{a.n}</td>
                    <td className="px-2 py-3 text-right font-mono text-sm text-sage">
                      {a.min !== null ? a.min : '—'}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-sm font-semibold text-walnut">
                      {a.median !== null ? a.median : '—'}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-sm text-warm-gray">
                      {a.mean !== null ? a.mean : '—'}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-sm text-terracotta">
                      {a.max !== null ? a.max : '—'}
                    </td>
                    <td className="px-2 py-3 text-right font-mono text-sm text-warm-gray">
                      {a.stddev !== null ? a.stddev.toFixed(1) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail table */}
      {activeLevel && (
      <div>
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <h2 className="cs-display text-lg text-walnut">Promotions to {activeLevel}</h2>
            <p className="text-xs text-warm-gray">
              {detailRecords.length} historical {detailRecords.length === 1 ? 'promo' : 'promos'}
            </p>
          </div>
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter..."
            className="w-48 rounded border border-border bg-cream px-3 py-1.5 text-xs text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          />
        </div>
        <LevelDistribution records={detailRecords} scaleMax={scaleMax} ticks={ticks} />
        <div className="overflow-auto rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-cream-card">
              <tr>
                <th onClick={() => handleSort('name')} className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut">
                  Name{arrow('name')}
                </th>
                <th onClick={() => handleSort('team')} className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut">
                  Team{arrow('team')}
                </th>
                <th onClick={() => handleSort('manager')} className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut">
                  Manager{arrow('manager')}
                </th>
                <th onClick={() => handleSort('months')} className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut">
                  Months{arrow('months')}
                </th>
                <th onClick={() => handleSort('date')} className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut">
                  Date{arrow('date')}
                </th>
              </tr>
            </thead>
            <tbody>
              {tableData.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-xs italic text-warm-gray">
                    {filterText ? 'No matches.' : 'No promotions to this level yet.'}
                  </td>
                </tr>
              ) : (
                tableData.map((r, i) => (
                  <tr key={i} className="border-t border-border/60 hover:bg-cream-card/50">
                    <td className="px-3 py-2">
                      <Link to={`/person/${r.person.id}`} className="font-medium text-walnut hover:text-gold transition-colors">
                        {r.person.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-warm-gray">{r.person.team || '—'}</td>
                    <td className="px-3 py-2 text-warm-gray">
                      {r.manager ? (
                        <Link to={`/person/${r.manager.id}`} className="hover:text-walnut transition-colors">
                          {r.manager.name}
                        </Link>
                      ) : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-walnut">
                      {r.monthsSincePrev !== null ? `${r.monthsSincePrev}mo` : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-warm-gray">
                      {r.date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </section>
  );
}

function LevelDistribution({
  records,
  scaleMax,
  ticks,
}: {
  records: PromoRecord[];
  scaleMax: number;
  ticks: number[];
}) {
  const measured = records.filter((r) => r.monthsSincePrev !== null);
  if (measured.length === 0 || scaleMax === 0) return null;

  return (
    <div className="mb-4 rounded-lg border border-border bg-cream-card/50 px-6 pt-6 pb-3">
      <div className="relative h-10 w-full">
        {/* axis line */}
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
        {/* tick guides */}
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-warm-gray/25"
            style={{ left: `${(t / scaleMax) * 100}%` }}
          />
        ))}
        {/* promo dots */}
        {measured.map((r, i) => {
          const pct = (r.monthsSincePrev! / scaleMax) * 100;
          return (
            <Link
              key={i}
              to={`/person/${r.person.id}`}
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cream bg-walnut/70 transition-colors hover:bg-gold"
              style={{ left: `${pct}%` }}
              title={`${r.person.name} · ${r.monthsSincePrev}mo`}
            />
          );
        })}
      </div>
      <div className="relative mt-1 h-3 w-full">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute top-0 -translate-x-1/2 font-mono text-[10px] text-warm-gray/70"
            style={{ left: `${(t / scaleMax) * 100}%` }}
          >
            {t}
          </span>
        ))}
        <span className="absolute right-0 top-0 font-mono text-[10px] text-warm-gray/70">mo</span>
      </div>
    </div>
  );
}

type PromoTab = 'projected' | 'completed' | 'levels' | 'review';

export function PromosPage() {
  const [tab, setTab] = useState<PromoTab>('projected');
  const allPeople = useActivePeople();
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];
  const { hideManagerData, managerIds } = useManagerDataSettings();

  const people = hideManagerData
    ? allPeople.filter((p) => !managerIds.has(p.id!))
    : allPeople;
  const rewards = hideManagerData
    ? allRewards.filter((r) => !managerIds.has(r.personId))
    : allRewards;

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-bold text-walnut">Promotions</h1>
        <Link
          to="/promos/discussion"
          className="cs-mono flex items-center gap-2 text-[11px] uppercase"
          style={{
            letterSpacing: '0.1em',
            padding: '7px 14px',
            background: 'var(--color-ink)',
            color: 'var(--color-paper)',
            borderRadius: '3px',
            textDecoration: 'none',
            border: '1px solid var(--color-ink)',
          }}
        >
          Promo Discussion →
        </Link>
      </div>

      <div className="mb-8 border-b border-border">
        <nav className="flex gap-8">
          <button
            onClick={() => setTab('projected')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'projected'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Projected
          </button>
          <button
            onClick={() => setTab('completed')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'completed'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Completed
          </button>
          <button
            onClick={() => setTab('levels')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'levels'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Levels
          </button>
          <button
            onClick={() => setTab('review')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'review'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Review
          </button>
        </nav>
      </div>

      {tab === 'projected' && <ProjectedTimeline people={people} />}
      {tab === 'completed' && <CompletedTimeline rewards={rewards} people={people} />}
      {tab === 'levels' && <LevelsTab rewards={rewards} people={people} />}
      {tab === 'review' && <ReviewTab people={people} rewards={rewards} />}
    </div>
  );
}
