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

interface MonthBucket {
  label: string;
  year: number;
  month: number;
  value: string; // yyyy-MM
  people: { person: Person; detail?: string }[];
}

const PROMO_MONTHS = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)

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
  const buckets = getMonthBuckets(0, 18).filter((b) => {
    const now = new Date();
    // Remove months that have already started
    return b.year > now.getFullYear() || (b.year === now.getFullYear() && b.month > now.getMonth());
  });
  const [dragOverValue, setDragOverValue] = useState<string | null>(null);

  for (const bucket of buckets) {
    bucket.people = people
      .filter((p) => {
        if (!p.promoTimeline) return false;
        const [y, m] = p.promoTimeline.split('-').map(Number);
        return y === bucket.year && m - 1 === bucket.month;
      })
      .map((p) => ({
        person: p,
        detail: p.level ? `from ${p.level}` : undefined,
      }));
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

// ── Stats Tab ──

interface PromoRecord {
  person: Person;
  level: string;
  date: Date;
  monthsSincePrev: number | null;
  manager?: Person;
}

function buildPromoRecords(rewards: Reward[], people: Person[]): PromoRecord[] {
  const peopleById = new Map(people.map((p) => [p.id!, p]));
  const promos = rewards
    .filter((r) => r.type === 'promotion' && r.note)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Group by person to find previous promo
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
    } else if (person.since) {
      monthsSincePrev = Math.round(
        (new Date(r.date).getTime() - new Date(person.since).getTime()) / (1000 * 60 * 60 * 24 * 30)
      );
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

  return records;
}

type SortField = 'name' | 'team' | 'manager' | 'months' | 'date';
type SortDir = 'asc' | 'desc';

function PromoStats({ rewards, people }: { rewards: Reward[]; people: Person[] }) {
  const allRecords = buildPromoRecords(rewards, people);

  // Get unique levels
  const levels = [...new Set(allRecords.map((r) => r.level))].sort(
    (a, b) => {
      const na = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const nb = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return na - nb;
    }
  );

  const [selectedLevel, setSelectedLevel] = useState(levels[levels.length - 1] ?? '');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [filterText, setFilterText] = useState('');

  const filtered = allRecords.filter((r) => r.level === selectedLevel);

  // Compute stats
  const durations = filtered
    .map((r) => r.monthsSincePrev)
    .filter((m): m is number => m !== null);

  const fastest = durations.length > 0 ? Math.min(...durations) : null;
  const slowest = durations.length > 0 ? Math.max(...durations) : null;
  const mean = durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;
  const median = durations.length > 0
    ? (() => {
        const sorted = [...durations].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
      })()
    : null;

  const fastestRecord = fastest !== null ? filtered.find((r) => r.monthsSincePrev === fastest) : null;
  const slowestRecord = slowest !== null ? filtered.find((r) => r.monthsSincePrev === slowest) : null;

  // Sort & filter table
  const tableData = filtered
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

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' || field === 'team' || field === 'manager' ? 'asc' : 'desc');
    }
  }

  const arrow = (field: SortField) => {
    if (sortField !== field) return '';
    return sortDir === 'asc' ? ' \u2191' : ' \u2193';
  };

  if (levels.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-16 text-center italic text-warm-gray">
        No promotion data yet. Add promotions in the Rewards section of the History tab.
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {/* Level selector */}
      <div className="flex items-center gap-3">
        <label className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Target Level
        </label>
        <select
          value={selectedLevel}
          onChange={(e) => setSelectedLevel(e.target.value)}
          className="rounded border border-border bg-cream-card px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
        >
          {levels.map((l) => (
            <option key={l} value={l}>{l} ({allRecords.filter((r) => r.level === l).length} promos)</option>
          ))}
        </select>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-border bg-cream-card p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Fastest</p>
          <p className="mt-1 font-mono text-lg font-medium text-sage">
            {fastest !== null ? `${fastest}mo` : '—'}
          </p>
          {fastestRecord && (
            <Link to={`/person/${fastestRecord.person.id}`} className="mt-1 block text-xs text-warm-gray hover:text-walnut transition-colors">
              {fastestRecord.person.name}
              <span className="text-warm-gray/60"> · {fastestRecord.date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
            </Link>
          )}
        </div>
        <div className="rounded-lg border border-border bg-cream-card p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Slowest</p>
          <p className="mt-1 font-mono text-lg font-medium text-terracotta">
            {slowest !== null ? `${slowest}mo` : '—'}
          </p>
          {slowestRecord && (
            <Link to={`/person/${slowestRecord.person.id}`} className="mt-1 block text-xs text-warm-gray hover:text-walnut transition-colors">
              {slowestRecord.person.name}
              <span className="text-warm-gray/60"> · {slowestRecord.date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
            </Link>
          )}
        </div>
        <div className="rounded-lg border border-border bg-cream-card p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Mean</p>
          <p className="mt-1 font-mono text-lg font-medium text-walnut">
            {mean !== null ? `${mean}mo` : '—'}
          </p>
          <p className="mt-1 text-xs text-warm-gray/60">{durations.length} data points</p>
        </div>
        <div className="rounded-lg border border-border bg-cream-card p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Median</p>
          <p className="mt-1 font-mono text-lg font-medium text-walnut">
            {median !== null ? `${median}mo` : '—'}
          </p>
        </div>
      </div>

      {/* Table */}
      {filtered.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              All Promotions to {selectedLevel}
              <span className="ml-1 normal-case tracking-normal text-warm-gray/60">({filtered.length})</span>
            </h3>
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter..."
              className="rounded border border-border bg-cream px-3 py-1.5 text-xs text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none w-48"
            />
          </div>
          <div className="overflow-auto rounded border border-border">
            <table className="w-full text-sm">
              <thead className="bg-cream-card">
                <tr>
                  <th
                    onClick={() => handleSort('name')}
                    className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                  >
                    Name{arrow('name')}
                  </th>
                  <th
                    onClick={() => handleSort('team')}
                    className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                  >
                    Team{arrow('team')}
                  </th>
                  <th
                    onClick={() => handleSort('manager')}
                    className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                  >
                    Manager{arrow('manager')}
                  </th>
                  <th
                    onClick={() => handleSort('months')}
                    className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                  >
                    Time{arrow('months')}
                  </th>
                  <th
                    onClick={() => handleSort('date')}
                    className="cursor-pointer px-3 py-2 text-left text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray hover:text-walnut"
                  >
                    Date{arrow('date')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableData.map((r, i) => (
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
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

type PromoTab = 'projected' | 'completed' | 'stats' | 'review';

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
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Promotions</h1>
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
            onClick={() => setTab('stats')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'stats'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Stats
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
      {tab === 'stats' && <PromoStats rewards={rewards} people={people} />}
      {tab === 'review' && <ReviewTab people={people} rewards={rewards} />}
    </div>
  );
}
