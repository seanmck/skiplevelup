import { useId, useState } from 'react';
import type { Person, RetentionRisk } from '../../types';
import { updatePerson, useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { calculateVelocity, classificationLabel, classificationBgColor, classificationTooltip } from '../velocity/calculateVelocity';
import { useIsRedacted } from '../../shared/ManagerDataContext';
import { RedactedSection } from '../../shared/RedactedSection';
import { formatFyLabel, parsePromoTimeline } from '../promos/promoTimeline';
import { PersonTags } from './PersonTags';

function EditableField({
  label,
  value,
  onSave,
  multiline,
  suggestions,
}: {
  label: string;
  value: string;
  onSave: (val: string) => void;
  multiline?: boolean;
  suggestions?: string[];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const listId = useId();

  function handleSave() {
    onSave(draft);
    setEditing(false);
  }

  function handleCancel() {
    setDraft(value);
    setEditing(false);
  }

  if (editing) {
    return (
      <div>
        <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          {label}
        </label>
        {multiline ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            autoFocus
          />
        ) : (
          <>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              list={suggestions ? listId : undefined}
              className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
              autoFocus
            />
            {suggestions && (
              <datalist id={listId}>
                {suggestions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            )}
          </>
        )}
        <div className="mt-2 flex gap-2">
          <button
            onClick={handleSave}
            className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90"
          >
            Save
          </button>
          <button
            onClick={handleCancel}
            className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        {label}
      </label>
      <div
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className="min-h-[2rem] cursor-pointer rounded border border-transparent px-3 py-2 text-sm transition-colors hover:border-border hover:bg-cream-card"
      >
        {value ? (
          <span className="text-walnut">{value}</span>
        ) : (
          <span className="italic text-warm-gray/40">Click to add...</span>
        )}
      </div>
    </div>
  );
}

function EditableManager({
  currentManagerId,
  candidates,
  onSave,
}: {
  currentManagerId: number | undefined;
  candidates: Person[];
  onSave: (next: number | undefined) => void;
}) {
  const [editing, setEditing] = useState(false);
  const current = candidates.find((p) => p.id === currentManagerId);

  function handleChange(value: string) {
    const next = value === '' ? undefined : Number(value);
    onSave(next);
    setEditing(false);
  }

  if (editing) {
    return (
      <div>
        <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Manager
        </label>
        <select
          value={currentManagerId ?? ''}
          onChange={(e) => handleChange(e.target.value)}
          className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none"
          autoFocus
        >
          <option value="">No manager</option>
          {candidates.map((p) => (
            <option key={p.id} value={p.id}>{p.name}{p.role ? ` — ${p.role}` : ''}</option>
          ))}
        </select>
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => setEditing(false)}
            className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Manager
      </label>
      <div
        onClick={() => setEditing(true)}
        className="min-h-[2rem] cursor-pointer rounded border border-transparent px-3 py-2 text-sm transition-colors hover:border-border hover:bg-cream-card"
      >
        {current ? (
          <span className="text-walnut">
            {current.name}
            {current.role && <span className="text-warm-gray"> · {current.role}</span>}
          </span>
        ) : (
          <span className="italic text-warm-gray/40">Click to set...</span>
        )}
      </div>
    </div>
  );
}

function EditablePriorities({
  priorities,
  onSave,
}: {
  priorities: string[];
  onSave: (val: string[]) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(priorities.join('\n'));

  function handleSave() {
    const items = draft
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    onSave(items);
    setEditing(false);
  }

  if (editing) {
    return (
      <div>
        <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Priorities
        </label>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={4}
          placeholder="One priority per line..."
          className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          autoFocus
        />
        <div className="mt-2 flex gap-2">
          <button
            onClick={handleSave}
            className="rounded bg-walnut px-3 py-1 text-xs font-medium text-cream hover:bg-walnut/90"
          >
            Save
          </button>
          <button
            onClick={() => {
              setDraft(priorities.join('\n'));
              setEditing(false);
            }}
            className="rounded border border-border px-3 py-1 text-xs font-medium text-walnut hover:border-gold"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Priorities
      </label>
      <div
        onClick={() => {
          setDraft(priorities.join('\n'));
          setEditing(true);
        }}
        className="min-h-[2rem] cursor-pointer rounded border border-transparent px-3 py-2 text-sm transition-colors hover:border-border hover:bg-cream-card"
      >
        {priorities.length > 0 ? (
          <ul className="space-y-1">
            {priorities.map((p, i) => (
              <li key={i} className="flex items-start gap-2 text-walnut">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gold" />
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <span className="italic text-warm-gray/40">Click to add...</span>
        )}
      </div>
    </div>
  );
}

export function ProfileTab({ person }: { person: Person }) {
  const personId = person.id!;
  const redacted = useIsRedacted(personId);
  const allPeople = useActivePeople();
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];
  const velocity = calculateVelocity(person, allPeople, allRewards);

  // Anyone but this person can be a manager. Sorted alphabetically for the picker.
  const managerCandidates = allPeople
    .filter((p) => p.id !== personId)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const teamSuggestions = Array.from(
    new Set(
      allPeople
        .map((p) => p.team?.trim())
        .filter((t): t is string => !!t),
    ),
  ).sort((a, b) => a.localeCompare(b));

  function save(field: keyof Person, value: string | string[]) {
    updatePerson(personId, { [field]: value });
  }

  return (
    <div className="space-y-8">
      {/* Personal Context */}
      <section>
        <h3 className="mb-4 text-sm font-semibold text-walnut">Personal Context</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <EditableField
            label="Location"
            value={person.location ?? ''}
            onSave={(v) => save('location', v)}
          />
          <EditableField
            label="Family"
            value={person.family ?? ''}
            onSave={(v) => save('family', v)}
          />
          <EditableField
            label="Hobbies & Interests"
            value={person.hobbies ?? ''}
            onSave={(v) => save('hobbies', v)}
          />
          <EditableField
            label="Notes & Reminders"
            value={person.personalNotes ?? ''}
            onSave={(v) => save('personalNotes', v)}
            multiline
          />
        </div>
      </section>

      {/* Role & Identity */}
      <section>
        <h3 className="mb-4 text-sm font-semibold text-walnut">Role & Identity</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <EditableField
            label="Role / Job Title"
            value={person.role ?? ''}
            onSave={(v) => save('role', v)}
          />
          <EditableField
            label="Team"
            value={person.team ?? ''}
            onSave={(v) => save('team', v)}
            suggestions={teamSuggestions}
          />
          <EditableField
            label="Alias"
            value={person.alias ?? ''}
            onSave={(v) => save('alias', v)}
          />
          <EditableField
            label="Email"
            value={person.email ?? ''}
            onSave={(v) => save('email', v)}
          />
          <EditableManager
            currentManagerId={person.managerId}
            candidates={managerCandidates}
            onSave={(next) =>
              updatePerson(personId, { managerId: next })
            }
          />
          <EditableField
            label="Manager Note"
            value={person.managerNote ?? ''}
            onSave={(v) => save('managerNote', v)}
            multiline
          />
        </div>
      </section>

      {/* Priorities */}
      <section>
        <EditablePriorities
          priorities={person.priorities ?? []}
          onSave={(v) => save('priorities', v)}
        />
      </section>

      {/* Level & Tenure Stats */}
      <RedactedSection isRedacted={redacted} label="Level & Tenure">
        <section>
          <div className="mb-4 flex items-center gap-3">
            <h3 className="text-sm font-semibold text-walnut">Level & Tenure</h3>
            {velocity.classification && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide cursor-help ${classificationBgColor(velocity.classification)}`}
                title={classificationTooltip(velocity.classification)}
              >
                {classificationLabel(velocity.classification)}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <EditableTextStat
              label="Current Level"
              value={person.level ?? ''}
              placeholder="e.g., 63"
              onSave={(value) =>
                updatePerson(personId, { level: value || undefined })
              }
            />
            <EditableMonthsStat
              label="Time in Level"
              date={person.levelSince}
              onSave={(date) => updatePerson(personId, { levelSince: date })}
              alert={person.levelSince ? monthsSince(person.levelSince) >= 24 : false}
            />
            <StatBlock
              label="Org Tenure"
              value={person.since ? formatDuration(person.since) : '—'}
            />
            <RetentionRiskSelect
              value={person.retentionRisk}
              onChange={(v) => updatePerson(personId, { retentionRisk: v })}
            />
            <PromoTimelineStat
              label="Projected Promo"
              value={person.promoTimeline ?? ''}
              onSave={(v) => updatePerson(personId, { promoTimeline: v || undefined })}
            />
          </div>
        </section>
      </RedactedSection>

      {/* Custom Tags */}
      <PersonTags personId={personId} />

    </div>
  );
}

const RISK_STYLES: Record<string, string> = {
  high: 'text-terracotta',
  medium: 'text-amber-signal',
  low: 'text-sage',
};

function RetentionRiskSelect({
  value,
  onChange,
}: {
  value?: RetentionRisk;
  onChange: (v: RetentionRisk | undefined) => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-cream-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Retention Risk
      </p>
      <select
        value={value ?? ''}
        onChange={(e) =>
          onChange(e.target.value ? (e.target.value as RetentionRisk) : undefined)
        }
        className={`mt-1 w-full rounded border border-border bg-cream px-2 py-1 font-mono text-lg font-medium focus:border-gold focus:outline-none ${
          value ? RISK_STYLES[value] : 'text-walnut'
        }`}
      >
        <option value="">—</option>
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
      </select>
    </div>
  );
}

function PromoTimelineStat({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (val: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function commit() {
    const trimmed = draft.trim();
    if (trimmed !== value) onSave(trimmed);
    setEditing(false);
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { e.preventDefault(); setDraft(value); setEditing(false); }
  }

  // Render legacy yyyy-MM data as its FY label so the stat reads consistently
  // with the talent-discussion view; FY-format strings pass through unchanged.
  function formatDisplay(v: string): string {
    if (!v) return '';
    const parsed = parsePromoTimeline(v);
    if (!parsed) return v;
    return formatFyLabel(parsed.year, parsed.month) ?? v;
  }

  return (
    <div className="rounded-lg border border-border bg-cream-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        {label}
      </p>
      {editing ? (
        <div className="mt-1">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKey}
            onBlur={commit}
            placeholder="FY27Q1"
            className="w-full rounded border border-border bg-cream px-2 py-1 font-mono text-sm text-walnut placeholder:text-warm-gray/40 focus:border-gold focus:outline-none"
            autoFocus
          />
        </div>
      ) : (
        <p
          onClick={() => { setDraft(value); setEditing(true); }}
          className="mt-1 cursor-pointer font-mono text-lg font-medium text-walnut"
        >
          {formatDisplay(value) || <span className="text-warm-gray/40">—</span>}
        </p>
      )}
    </div>
  );
}

function StatBlock({
  label,
  value,
  alert,
}: {
  label: string;
  value: string;
  alert?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-cream-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        {label}
      </p>
      <p className={`mt-1 font-mono text-lg font-medium ${alert ? 'text-amber-signal' : 'text-walnut'}`}>
        {value}
      </p>
    </div>
  );
}

function EditableTextStat({
  label,
  value,
  placeholder,
  onSave,
}: {
  label: string;
  value: string;
  placeholder: string;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function commit() {
    const trimmed = draft.trim();
    if (trimmed !== value) onSave(trimmed);
    setEditing(false);
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(value);
      setEditing(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-cream-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        {label}
      </p>
      {editing ? (
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={commit}
          placeholder={placeholder}
          className="mt-1 w-full rounded border border-border bg-cream px-2 py-1 font-mono text-sm text-walnut placeholder:text-warm-gray/40 focus:border-gold focus:outline-none"
          autoFocus
        />
      ) : (
        <p
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
          className="mt-1 cursor-pointer font-mono text-lg font-medium text-walnut"
        >
          {value || <span className="text-warm-gray/40">—</span>}
        </p>
      )}
    </div>
  );
}

function EditableMonthsStat({
  label,
  date,
  alert,
  onSave,
}: {
  label: string;
  date?: Date;
  alert?: boolean;
  onSave: (date: Date | undefined) => void;
}) {
  const value = date ? monthsSince(date) : undefined;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value?.toString() ?? '');

  function commit() {
    const trimmed = draft.trim();
    if (!trimmed) {
      if (date) onSave(undefined);
      setEditing(false);
      return;
    }

    const months = Number(trimmed);
    if (!Number.isInteger(months) || months < 0) return;
    if (months !== value) onSave(monthsAgo(months));
    setEditing(false);
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(value?.toString() ?? '');
      setEditing(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-cream-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        {label}
      </p>
      {editing ? (
        <div className="mt-1 flex items-center gap-1">
          <input
            type="number"
            min="0"
            step="1"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKey}
            onBlur={commit}
            placeholder="Months"
            className="w-full rounded border border-border bg-cream px-2 py-1 font-mono text-sm text-walnut placeholder:text-warm-gray/40 focus:border-gold focus:outline-none"
            autoFocus
          />
          <span className="text-xs text-warm-gray">mo</span>
        </div>
      ) : (
        <p
          onClick={() => {
            setDraft(value?.toString() ?? '');
            setEditing(true);
          }}
          className={`mt-1 cursor-pointer font-mono text-lg font-medium ${alert ? 'text-amber-signal' : 'text-walnut'}`}
        >
          {date ? formatDuration(date) : <span className="text-warm-gray/40">—</span>}
        </p>
      )}
    </div>
  );
}

function monthsSince(date: Date): number {
  const start = new Date(date);
  const now = new Date();
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 +
    now.getMonth() -
    start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  return Math.max(0, months);
}

function monthsAgo(months: number): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - months, 1);
}

function formatDuration(date: Date): string {
  const months = monthsSince(date);
  if (months < 12) return `${months}mo`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${years}y ${rem}mo` : `${years}y`;
}
