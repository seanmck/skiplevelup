import { useState } from 'react';
import type { Note, Win, Mood, RewardType, Person } from '../../types';
import { MoodBadge } from '../../shared/MoodBadge';
import { addNote } from '../../db/hooks/useNotes';
import { addWin } from '../../db/hooks/useWins';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { impactLabel, impactScaleFor } from '../../shared/impactScale';
import { placeEventDateLabels } from './rewardsChartLabels';
import { syncPersonLevelFromPromotions } from '../../db/promotionLevels';
import { TalentDiscussionSection } from './TalentDiscussionSection';
import { VelocitySection } from '../velocity/VelocitySection';
import { useIsRedacted } from '../../shared/ManagerDataContext';
import { RedactedSection } from '../../shared/RedactedSection';

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatRewardType(type: string): string {
  return type
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function HistoryTab({
  personId,
  person,
  notes,
  wins,
  moods,
}: {
  personId: number;
  person: Person;
  notes: Note[];
  wins: Win[];
  moods: Mood[];
}) {
  const reviews = useLiveQuery(
    () =>
      db.reviews.where('personId').equals(personId).reverse().sortBy('date'),
    [personId]
  ) ?? [];

  const rewards = useLiveQuery(
    () =>
      db.rewards.where('personId').equals(personId).reverse().sortBy('date'),
    [personId]
  ) ?? [];

  const talentDiscussions = useLiveQuery(
    () =>
      db.talentDiscussions.where('personId').equals(personId).reverse().sortBy('date'),
    [personId]
  ) ?? [];

  const redacted = useIsRedacted(personId);

  return (
    <div className="space-y-8">
      <RedactedSection isRedacted={redacted} label="Promotion Velocity">
        <VelocitySection person={person} />
      </RedactedSection>
      <RedactedSection isRedacted={redacted} label="Rewards History">
        <RewardsSection personId={personId} rewards={rewards} />
      </RedactedSection>
      <NotesSection personId={personId} notes={notes} />
      <WinsSection personId={personId} wins={wins} />
      <EngagementHistory moods={moods} />
      <RedactedSection isRedacted={redacted} label="Connect History">
        <ConnectHistory personId={personId} reviews={reviews} />
      </RedactedSection>
      <RedactedSection isRedacted={redacted} label="Talent Discussion">
        <TalentDiscussionSection personId={personId} entries={talentDiscussions} />
      </RedactedSection>
    </div>
  );
}

// ── Notes ──

function NotesSection({
  personId,
  notes,
}: {
  personId: number;
  notes: Note[];
}) {
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');

  async function handleSave() {
    if (!draft.trim()) return;
    await addNote(personId, draft.trim());
    setDraft('');
    setAdding(false);
  }

  async function handleEdit(id: number) {
    if (!editText.trim()) return;
    await db.notes.update(id, { text: editText.trim() });
    setEditingId(null);
  }

  async function handleDelete(id: number) {
    await db.notes.delete(id);
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Meeting Notes
          <span className="ml-1 normal-case tracking-normal text-warm-gray/60">
            ({notes.length})
          </span>
        </h3>
        <button
          onClick={() => setAdding(!adding)}
          className="text-xs font-medium text-gold hover:text-walnut transition-colors"
        >
          + Add Note
        </button>
      </div>

      {adding && (
        <div className="mb-4">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a note..."
            rows={3}
            className="w-full rounded-lg border border-border bg-cream p-3 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            autoFocus
          />
          <div className="mt-2 flex gap-2">
            <button
              onClick={handleSave}
              className="rounded bg-walnut px-3 py-1.5 text-xs font-medium text-cream hover:bg-walnut/90"
            >
              Save
            </button>
            <button
              onClick={() => { setAdding(false); setDraft(''); }}
              className="rounded border border-border px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {notes.length === 0 ? null : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note.id} className="group rounded-lg border border-border bg-cream-card p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-mono text-[11px] text-warm-gray/60">{formatDate(note.date)}</p>
                {editingId !== note.id && (
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => { setEditingId(note.id!); setEditText(note.text); }} className="text-[11px] text-warm-gray hover:text-walnut transition-colors">Edit</button>
                    <button onClick={() => handleDelete(note.id!)} className="text-[11px] text-warm-gray hover:text-terracotta transition-colors">Delete</button>
                  </div>
                )}
              </div>
              {editingId === note.id ? (
                <>
                  <textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={3} className="w-full rounded border border-border bg-cream p-2 text-sm text-walnut focus:border-gold focus:outline-none" autoFocus />
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => handleEdit(note.id!)} className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
                    <button onClick={() => setEditingId(null)} className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-walnut whitespace-pre-wrap">{note.text}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Wins ──

function WinsSection({
  personId,
  wins,
}: {
  personId: number;
  wins: Win[];
}) {
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');

  async function handleSave() {
    if (!draft.trim()) return;
    await addWin(personId, draft.trim());
    setDraft('');
    setAdding(false);
  }

  async function handleEdit(id: number) {
    if (!editText.trim()) return;
    await db.wins.update(id, { text: editText.trim() });
    setEditingId(null);
  }

  async function handleDelete(id: number) {
    await db.wins.delete(id);
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          All Wins
          <span className="ml-1 normal-case tracking-normal text-warm-gray/60">({wins.length})</span>
        </h3>
        <button onClick={() => setAdding(!adding)} className="text-xs font-medium text-gold hover:text-walnut transition-colors">+ Add Win</button>
      </div>

      {adding && (
        <div className="mb-4 flex gap-2">
          <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSave()} placeholder="Describe the win..." className="flex-1 rounded-lg border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" autoFocus />
          <button onClick={handleSave} className="rounded bg-walnut px-3 py-2 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
          <button onClick={() => { setAdding(false); setDraft(''); }} className="rounded border border-border px-3 py-2 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
        </div>
      )}

      {wins.length === 0 ? null : (
        <div className="space-y-2">
          {wins.map((win) => (
            <div key={win.id} className="group flex items-start gap-3 rounded-lg border border-border bg-cream-card px-4 py-3">
              <span className="mt-0.5 text-sage">&#9733;</span>
              <div className="flex-1">
                {editingId === win.id ? (
                  <>
                    <input type="text" value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleEdit(win.id!)} className="w-full rounded border border-border bg-cream px-2 py-1 text-sm text-walnut focus:border-gold focus:outline-none" autoFocus />
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => handleEdit(win.id!)} className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
                      <button onClick={() => setEditingId(null)} className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-walnut">{win.text}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-warm-gray/60">{formatDate(win.date)}</p>
                  </>
                )}
              </div>
              {editingId !== win.id && (
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  <button onClick={() => { setEditingId(win.id!); setEditText(win.text); }} className="text-[11px] text-warm-gray hover:text-walnut transition-colors">Edit</button>
                  <button onClick={() => handleDelete(win.id!)} className="text-[11px] text-warm-gray hover:text-terracotta transition-colors">Delete</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Engagement History ──

function EngagementHistory({ moods }: { moods: Mood[] }) {
  async function handleDelete(id: number) {
    await db.moods.delete(id);
  }

  return (
    <div>
      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Engagement History
        <span className="ml-1 normal-case tracking-normal text-warm-gray/60">({moods.length})</span>
      </h3>
      {moods.length === 0 ? null : (
        <div className="space-y-1.5">
          {moods.map((mood) => (
            <div key={mood.id} className="group flex items-center gap-3 rounded-lg bg-cream-card px-4 py-2.5">
              <span className="font-mono text-xs text-warm-gray/60 w-28 flex-shrink-0">{formatDate(mood.date)}</span>
              <MoodBadge score={mood.score} />
              <button onClick={() => handleDelete(mood.id!)} className="ml-auto text-[11px] text-warm-gray opacity-0 group-hover:opacity-100 hover:text-terracotta transition-all flex-shrink-0">Delete</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Connect History ──

function currentMonthValue(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function dateToMonthValue(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function connectText(r: { strengths?: string; devAreas?: string; goals?: string }): string {
  return [r.strengths, r.devAreas, r.goals].filter(Boolean).join('\n\n');
}

function ConnectHistory({
  personId,
  reviews,
}: {
  personId: number;
  reviews: { id?: number; date: Date; rating?: string; strengths?: string; devAreas?: string; goals?: string }[];
}) {
  const [adding, setAdding] = useState(false);
  const [month, setMonth] = useState(currentMonthValue);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editMonth, setEditMonth] = useState('');
  const [editText, setEditText] = useState('');

  async function handleSave() {
    if (!text.trim()) return;
    const [y, m] = month.split('-').map(Number);
    await db.reviews.add({ personId, date: new Date(y, m - 1, 15), strengths: text.trim() });
    setText('');
    setAdding(false);
  }

  function startEdit(r: { id?: number; date: Date; strengths?: string; devAreas?: string; goals?: string }) {
    setEditingId(r.id!);
    setEditMonth(dateToMonthValue(r.date));
    setEditText(connectText(r));
  }

  async function handleEditSave() {
    if (!editingId || !editText.trim()) return;
    const [y, m] = editMonth.split('-').map(Number);
    await db.reviews.update(editingId, { date: new Date(y, m - 1, 15), strengths: editText.trim(), devAreas: undefined, goals: undefined });
    setEditingId(null);
  }

  async function handleDelete(id: number) {
    await db.reviews.delete(id);
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Connect History
          <span className="ml-1 normal-case tracking-normal text-warm-gray/60">({reviews.length})</span>
        </h3>
        <button onClick={() => setAdding(!adding)} className="text-xs font-medium text-gold hover:text-walnut transition-colors">+ Add Entry</button>
      </div>

      {adding && (
        <div className="mb-4 rounded-lg border border-border bg-cream-card p-4 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Month</label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded border border-border bg-cream px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Notes</label>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Feedback, discussion points, action items..." className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" autoFocus />
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} className="rounded bg-walnut px-3 py-1.5 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
            <button onClick={() => { setAdding(false); setText(''); }} className="rounded border border-border px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
          </div>
        </div>
      )}

      {reviews.length > 0 ? (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="group rounded-lg border border-border bg-cream-card p-4">
              {editingId === r.id ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Month</label>
                    <input type="month" value={editMonth} onChange={(e) => setEditMonth(e.target.value)} className="rounded border border-border bg-cream px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Notes</label>
                    <textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={4} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none" autoFocus />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleEditSave} className="rounded bg-walnut px-3 py-1.5 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
                    <button onClick={() => setEditingId(null)} className="rounded border border-border px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="font-mono text-xs text-warm-gray/60">
                      {new Date(r.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </p>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => startEdit(r)} className="text-[11px] text-warm-gray hover:text-walnut transition-colors">Edit</button>
                      <button onClick={() => handleDelete(r.id!)} className="text-[11px] text-warm-gray hover:text-terracotta transition-colors">Delete</button>
                    </div>
                  </div>
                  {r.strengths && <p className="text-sm text-walnut whitespace-pre-wrap">{r.strengths}</p>}
                  {r.devAreas && <p className="mt-2 text-sm text-walnut whitespace-pre-wrap">{r.devAreas}</p>}
                  {r.goals && <p className="mt-2 text-sm text-walnut whitespace-pre-wrap">{r.goals}</p>}
                </>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

// ── Rewards ──

const REWARD_COLORS: Record<string, string> = {
  'spot-bonus': 'border-l-amber-signal',
  'perf-rating': 'border-l-gold',
  'equity-refresh': 'border-l-sage',
  'promotion': 'border-l-plum',
  'signing-bonus': 'border-l-gold',
  'special-stock': 'border-l-sage',
};

const REWARD_TYPES: RewardType[] = [
  'perf-rating',
  'promotion',
  'spot-bonus',
  'equity-refresh',
  'signing-bonus',
  'special-stock',
];

const EVENT_SYMBOLS: Record<string, { label: string; color: string }> = {
  'promotion': { label: 'Promo', color: '#8B6E8F' },
  'spot-bonus': { label: 'Spot', color: '#BA860B' },
  'equity-refresh': { label: 'Equity', color: '#7B8F6E' },
  'signing-bonus': { label: 'Sign', color: '#C4A87C' },
  'special-stock': { label: 'Stock', color: '#7B8F6E' },
};

function RewardsChart({
  rewards,
}: {
  rewards: { id?: number; type: string; date: Date; value?: number; note?: string }[];
}) {
  const sorted = [...rewards].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const ratings = sorted.filter((r) => r.type === 'perf-rating' && r.value != null);
  const events = sorted.filter((r) => r.type !== 'perf-rating');

  if (ratings.length === 0 && events.length === 0) return null;

  const W = 600;
  const H = 200;
  const PAD = { top: 20, right: 20, bottom: 50, left: 40 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const allDates = sorted.map((r) => new Date(r.date).getTime());
  const rawMin = Math.min(...allDates);
  const rawMax = Math.max(...allDates);
  const rawRange = rawMax - rawMin || 1;
  const datePad = rawRange * 0.08;
  const minDate = rawMin - datePad;
  const maxDate = rawMax + datePad;
  const dateRange = maxDate - minDate;

  function x(date: Date): number {
    return PAD.left + ((new Date(date).getTime() - minDate) / dateRange) * plotW;
  }

  function y(val: number): number {
    return PAD.top + plotH - (val / 200) * plotH;
  }

  function formatLabel(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }

  const yTicks = [0, 50, 100, 150, 200];
  const toDateLabel = (r: { date: Date }) => ({ x: x(r.date), text: formatLabel(r.date) });
  const eventDateLabels = placeEventDateLabels(
    ratings.map(toDateLabel),
    events.map(toDateLabel),
    { min: PAD.left, max: W - PAD.right, gap: 40 }
  );
  const linePoints = ratings.map((r) => `${x(r.date)},${y(r.value!)}`).join(' ');

  return (
    <div className="mb-4 overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[600px]" style={{ minWidth: '400px' }}>
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} y1={y(tick)} x2={W - PAD.right} y2={y(tick)} stroke="#D4C9B8" strokeWidth="0.5" strokeDasharray={tick === 0 ? undefined : '3,3'} />
            <text x={PAD.left - 6} y={y(tick) + 3} textAnchor="end" className="fill-warm-gray" style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace' }}>{tick}</text>
          </g>
        ))}
        {ratings.length > 1 && <polyline points={linePoints} fill="none" stroke="#C4A87C" strokeWidth="1.5" />}
        {ratings.map((r, i) => (
          <g key={`r-${i}`}>
            <circle cx={x(r.date)} cy={y(r.value!)} r="4" fill="#C4A87C" stroke="#EFEBE3" strokeWidth="1.5" />
            <text x={x(r.date)} y={y(r.value!) - 8} textAnchor="middle" className="fill-walnut" style={{ fontSize: '10px', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 500 }}>{r.value}</text>
            <text x={x(r.date)} y={H - PAD.bottom + 14} textAnchor="middle" className="fill-warm-gray" style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace' }}>{formatLabel(r.date)}</text>
          </g>
        ))}
        {events.map((r, i) => {
          const sym = EVENT_SYMBOLS[r.type];
          if (!sym) return null;
          const cx = x(r.date);
          const label = r.type === 'promotion' && r.note ? `→ ${r.note}` : sym.label;
          const pillW = Math.max(36, label.length * 6 + 12);
          const dateLabel = eventDateLabels[i];
          return (
            <g key={`e-${i}`}>
              <line x1={cx} y1={PAD.top} x2={cx} y2={PAD.top + plotH} stroke={sym.color} strokeWidth="1" strokeDasharray="4,3" opacity="0.5" />
              {dateLabel && (
                <text x={dateLabel.x} y={H - PAD.bottom + 14} textAnchor="middle" className="fill-warm-gray" style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace' }}>{dateLabel.text}</text>
              )}
              <rect x={cx - pillW / 2} y={H - PAD.bottom + 22} width={pillW} height="16" rx="3" fill={sym.color} opacity="0.15" />
              <text x={cx} y={H - PAD.bottom + 33} textAnchor="middle" fill={sym.color} style={{ fontSize: '9px', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 500 }}>{label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function RewardsSection({
  personId,
  rewards,
}: {
  personId: number;
  rewards: { id?: number; type: string; date: Date; value?: number; note?: string }[];
}) {
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState<RewardType>('perf-rating');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');

  const impactScale = impactScaleFor(Number(date.slice(0, 4)));
  // A value picked before the date moved to the other scale no longer counts.
  const impactValue = impactScale.some((i) => String(i.value) === value) ? value : '';

  async function handleSave() {
    const numValue = impactValue ? parseInt(impactValue, 10) : undefined;
    const rewardDate = new Date(date + 'T12:00:00');
    await db.rewards.add({
      personId,
      type,
      date: rewardDate,
      value: type === 'perf-rating' ? numValue : undefined,
      note: note.trim() || undefined,
    });
    if (type === 'promotion') {
      await syncPersonLevelFromPromotions(personId);
    }
    setValue('');
    setNote('');
    setAdding(false);
  }

  async function handleDelete(id: number) {
    await db.rewards.delete(id);
  }

  const sorted = [...rewards].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Rewards History
          <span className="ml-1 normal-case tracking-normal text-warm-gray/60">({rewards.length})</span>
        </h3>
        <button onClick={() => setAdding(!adding)} className="text-xs font-medium text-gold hover:text-walnut transition-colors">+ Add Reward</button>
      </div>

      {adding && (
        <div className="mb-4 rounded-lg border border-border bg-cream-card p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Type</label>
              <select value={type} onChange={(e) => setType(e.target.value as RewardType)} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none">
                {REWARD_TYPES.map((t) => <option key={t} value={t}>{formatRewardType(t)}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded border border-border bg-cream px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none" />
            </div>
          </div>
          {type === 'perf-rating' && (
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Impact</label>
              <select value={impactValue} onChange={(e) => setValue(e.target.value)} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none">
                <option value="">Select…</option>
                {impactScale.map((i) => <option key={i.value} value={i.value}>{i.label ? `${i.label} (${i.value})` : i.value}</option>)}
              </select>
            </div>
          )}
          {type === 'promotion' && (
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">New Level</label>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., L6, M2" className="w-full rounded border border-border bg-cream px-3 py-2 font-mono text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
            </div>
          )}
          {type !== 'promotion' && (
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Note (optional)</label>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSave()} placeholder="e.g., Q4 performance recognition" className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={handleSave} className="rounded bg-walnut px-3 py-1.5 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
            <button onClick={() => setAdding(false)} className="rounded border border-border px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
          </div>
        </div>
      )}

      <RewardsChart rewards={rewards} />

      {sorted.length > 0 ? (
        <div className="space-y-2">
          {sorted.map((r) => {
            const label = r.type === 'perf-rating' ? impactLabel(r.value, new Date(r.date).getFullYear()) : undefined;
            return (
            <div key={r.id} className={`group flex items-center justify-between rounded-r-lg border-l-2 bg-cream-card px-4 py-3 ${REWARD_COLORS[r.type] ?? 'border-l-border'}`}>
              <div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-walnut">{formatRewardType(r.type)}</span>
                  {r.type === 'promotion' && r.note && (
                    <span className="rounded border border-border bg-cream px-2 py-0.5 font-mono text-xs text-walnut">→ {r.note}</span>
                  )}
                  {r.value != null && (
                    <span className="text-sm text-walnut">
                      {label && <>{label} <span className="text-warm-gray">·</span> </>}
                      <span className="font-mono font-medium text-gold">{r.value}</span>
                    </span>
                  )}
                  <span className="font-mono text-xs text-warm-gray">
                    {new Date(r.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {r.type !== 'promotion' && r.note && <p className="mt-1 text-sm text-warm-gray">{r.note}</p>}
              </div>
              <button onClick={() => handleDelete(r.id!)} className="text-[11px] text-warm-gray opacity-0 group-hover:opacity-100 hover:text-terracotta transition-all flex-shrink-0">Delete</button>
            </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
