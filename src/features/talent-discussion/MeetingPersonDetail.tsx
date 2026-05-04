import { useMemo, useState } from 'react';
import type { Person, Reward, RetentionRisk, TalentCategory, TalentDiscussion } from '../../types';
import { db } from '../../db/database';
import { calculateVelocity, classificationLabel, classificationColor } from '../velocity/calculateVelocity';
import { upsertCycleTalentDiscussion } from '../../db/hooks/useTalentDiscussionsForCycle';
import { Avatar } from '../../shared/Avatar';
import { levelLabel } from './segments';
import { OutcomesPanel } from './OutcomesPanel';
import { SectionHeading } from './SectionHeading';

interface Props {
  person: Person;
  allPeople: Person[];
  allRewards: Reward[];
  td: TalentDiscussion | undefined;
  cycle: string;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

const RISK_TONE: Record<RetentionRisk, string> = {
  high: 'cs-chip-signal',
  medium: 'cs-chip-cedar',
  low: 'cs-chip-moss',
};

const CATEGORY_TONE: Record<TalentCategory, string> = {
  top: 'cs-chip-moss',
  bottom: 'cs-chip-signal',
  special: 'cs-chip-cedar',
};

const CATEGORY_LABEL: Record<TalentCategory, string> = {
  top: 'Top',
  bottom: 'Bottom',
  special: 'Star',
};

function formatTimeInLevel(levelSince: Date | undefined, level: string | undefined): string | null {
  if (!levelSince) return null;
  const now = Date.now();
  const ms = now - new Date(levelSince).getTime();
  if (ms < 0) return null;
  const totalMonths = Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24 * 30)));
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years}y`);
  parts.push(`${months}mo`);
  return level ? `${parts.join(' ')} at ${levelLabel(level)}` : parts.join(' ');
}

function daysSince(date: Date | null | undefined): number | null {
  if (!date) return null;
  const ms = Date.now() - new Date(date).getTime();
  if (ms < 0) return 0;
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function MetaLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span className="cs-eyebrow" style={{ minWidth: '64px' }}>{label}</span>
      <span className="text-[13px]" style={{ color: 'var(--color-ink)', lineHeight: 1.45 }}>
        {value}
      </span>
    </div>
  );
}

function EditableChipSelect({
  label,
  value,
  options,
  toneFor,
  formatLabel,
  onSave,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  toneFor: (v: string) => string;
  formatLabel: (v: string) => string;
  onSave: (next: string) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);

  async function handleChange(next: string) {
    if (next !== value) await onSave(next);
    setEditing(false);
  }

  return (
    <div>
      <div className="cs-eyebrow mb-1">{label}</div>
      {editing ? (
        <select
          autoFocus
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={() => setEditing(false)}
          className="cs-mono text-[12px] px-2 py-1.5"
          style={{
            background: 'var(--color-paper)',
            border: '1px solid var(--color-rule)',
            borderRadius: '2px',
            color: 'var(--color-ink)',
          }}
        >
          <option value="">—</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="cursor-pointer transition-opacity hover:opacity-70"
          style={{ background: 'transparent', border: 'none', padding: 0, textAlign: 'left' }}
        >
          {value ? (
            <span className={`cs-chip ${toneFor(value)}`}>{formatLabel(value)}</span>
          ) : (
            <span className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>—</span>
          )}
        </button>
      )}
    </div>
  );
}

function EditableChipText({
  label,
  value,
  placeholder,
  onSave,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onSave: (next: string) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  async function commit() {
    const trimmed = draft.trim();
    if (trimmed !== value) await onSave(trimmed);
    setEditing(false);
  }
  function start() {
    setDraft(value);
    setEditing(true);
  }
  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { e.preventDefault(); setDraft(value); setEditing(false); }
  }

  return (
    <div>
      <div className="cs-eyebrow mb-1">{label}</div>
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={commit}
          placeholder={placeholder}
          className="cs-mono text-[12px] px-2 py-1.5"
          style={{
            background: 'var(--color-paper)',
            border: '1px solid var(--color-rule)',
            borderRadius: '2px',
            color: 'var(--color-ink)',
            width: '120px',
          }}
        />
      ) : (
        <button
          type="button"
          onClick={start}
          className="cursor-pointer transition-opacity hover:opacity-70"
          style={{ background: 'transparent', border: 'none', padding: 0, textAlign: 'left' }}
        >
          {value ? (
            <span className="cs-chip cs-chip-cedar">{value}</span>
          ) : (
            <span className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>—</span>
          )}
        </button>
      )}
    </div>
  );
}

function EditableNarrative({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string | undefined;
  onSave: (next: string) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');

  function start() {
    setDraft(value ?? '');
    setEditing(true);
  }
  async function handleSave() {
    await onSave(draft.trim());
    setEditing(false);
  }
  function handleCancel() {
    setDraft(value ?? '');
    setEditing(false);
  }
  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Escape') { e.preventDefault(); handleCancel(); }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); handleSave(); }
  }

  return (
    <div>
      <div
        className="cs-display mb-1.5"
        style={{
          fontSize: '15px',
          lineHeight: 1.3,
          fontWeight: 500,
          color: 'var(--color-ink)',
        }}
      >
        {label}
      </div>
      {editing ? (
        <>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKey}
            rows={4}
            autoFocus
            className="w-full text-[14px] px-3 py-2"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              color: 'var(--color-ink)',
              lineHeight: 1.55,
              fontFamily: 'inherit',
            }}
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="cs-mono px-3 py-1.5 text-[10px]"
              style={{
                background: 'var(--color-moss)',
                color: 'var(--color-paper)',
                border: '1px solid var(--color-moss)',
                borderRadius: '2px',
                cursor: 'pointer',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}
            >
              Save
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="cs-mono px-3 py-1.5 text-[10px]"
              style={{
                background: 'var(--color-paper)',
                color: 'var(--color-ink-2)',
                border: '1px solid var(--color-rule)',
                borderRadius: '2px',
                cursor: 'pointer',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div
          onClick={start}
          className="cursor-pointer rounded-[3px] -mx-2 px-2 py-1 transition-colors"
          style={{ background: 'transparent' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-paper-2)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          {value && value.trim().length > 0 ? (
            <p className="text-[14px] whitespace-pre-wrap" style={{ color: 'var(--color-ink)', lineHeight: 1.55 }}>
              {value}
            </p>
          ) : (
            <p className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
              Click to add…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function MeetingPersonDetail({
  person,
  allPeople,
  allRewards,
  td,
  cycle,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: Props) {
  const personId = person.id!;
  const manager = useMemo(
    () => (person.managerId !== undefined
      ? allPeople.find((p) => p.id === person.managerId)
      : undefined),
    [person.managerId, allPeople],
  );

  const personRewards = useMemo(
    () => allRewards
      .filter((r) => r.personId === personId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [allRewards, personId],
  );
  const lastReward = personRewards[0];

  const velocity = useMemo(
    () => calculateVelocity(person, allPeople, allRewards),
    [person, allPeople, allRewards],
  );

  const daysSince1on1 = daysSince(person.lastMeeting);
  const showStale1on1 = daysSince1on1 !== null && daysSince1on1 > 90;

  async function setCategory(value: string) {
    const next = value === '' ? undefined : (value as TalentCategory);
    await upsertCycleTalentDiscussion(personId, cycle, {
      talentCategory: next,
      date: new Date(),
    });
  }

  async function setRisk(value: string) {
    const next = value === '' ? undefined : (value as RetentionRisk);
    await upsertCycleTalentDiscussion(personId, cycle, {
      retentionRisk: next,
      date: new Date(),
    });
    await db.people.update(personId, {
      retentionRisk: next,
      updatedAt: new Date(),
    });
  }

  async function setPromo(value: string) {
    const trimmed = value.trim();
    const next = trimmed === '' ? undefined : trimmed;
    await upsertCycleTalentDiscussion(personId, cycle, {
      promoTimeline: next,
      date: new Date(),
    });
    await db.people.update(personId, {
      promoTimeline: next,
      updatedAt: new Date(),
    });
  }

  type NarrativeKey =
    | 'goodJob' | 'connected' | 'strengths'
    | 'developmentOpportunities' | 'circlesOfImpact' | 'processOfLanding';

  async function setNarrative(field: NarrativeKey, value: string) {
    await upsertCycleTalentDiscussion(personId, cycle, {
      [field]: value === '' ? undefined : value,
      date: new Date(),
    });
  }

  const cat = td?.talentCategory ?? '';
  const risk = td?.retentionRisk ?? '';
  const promo = td?.promoTimeline ?? person.promoTimeline ?? '';

  return (
    <div className="cs-card flex flex-col" style={{ minHeight: '600px' }}>
      {/* Identity strip */}
      <div
        className="px-7 pt-6 pb-5 flex items-start gap-5"
        style={{ borderBottom: '1px solid var(--color-rule-2)' }}
      >
        <Avatar name={person.name} photo={person.photo} size="stretch" />
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <h2
            className="cs-display"
            style={{ fontSize: '28px', lineHeight: 1.05, fontWeight: 600, color: 'var(--color-ink)' }}
          >
            {person.name}
            {person.departed && (
              <span className="cs-chip cs-chip-signal ml-3" style={{ fontSize: '10px', verticalAlign: 'middle' }}>
                Departed
              </span>
            )}
          </h2>
          <MetaLine label="Level" value={person.level ? levelLabel(person.level) : '—'} />
          <MetaLine label="Role" value={[person.role, person.team].filter(Boolean).join(' · ') || '—'} />
          <MetaLine label="Manager" value={manager?.name ?? 'No manager'} />
          <MetaLine label="In level" value={formatTimeInLevel(person.levelSince, person.level) ?? '—'} />
        </div>
        <div className="flex gap-2">
          <button
            onClick={onPrev}
            disabled={!hasPrev}
            className="cs-mono px-3 py-2 text-[11px]"
            style={{
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              color: hasPrev ? 'var(--color-ink)' : 'var(--color-ink-2)',
              opacity: hasPrev ? 1 : 0.4,
              cursor: hasPrev ? 'pointer' : 'not-allowed',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            ← Prev
          </button>
          <button
            onClick={onNext}
            disabled={!hasNext}
            className="cs-mono px-3 py-2 text-[11px]"
            style={{
              background: 'var(--color-ink)',
              border: '1px solid var(--color-ink)',
              borderRadius: '3px',
              color: 'var(--color-paper)',
              opacity: hasNext ? 1 : 0.4,
              cursor: hasNext ? 'pointer' : 'not-allowed',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            Next →
          </button>
        </div>
      </div>

      <div className="px-7 py-6 space-y-7">
        {/* Manager's input */}
        <section>
          <SectionHeading>
            Manager&apos;s input{manager ? ` · ${manager.name}` : ''}
          </SectionHeading>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            <EditableChipSelect
              label="Category"
              value={cat}
              options={[
                { value: 'top', label: 'Top' },
                { value: 'bottom', label: 'Bottom' },
                { value: 'special', label: 'Star' },
              ]}
              toneFor={(v) => CATEGORY_TONE[v as TalentCategory] ?? 'cs-chip'}
              formatLabel={(v) => CATEGORY_LABEL[v as TalentCategory] ?? v}
              onSave={setCategory}
            />
            <EditableChipSelect
              label="Retention risk"
              value={risk}
              options={[
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' },
              ]}
              toneFor={(v) => RISK_TONE[v as RetentionRisk] ?? 'cs-chip'}
              formatLabel={(v) => v[0].toUpperCase() + v.slice(1)}
              onSave={setRisk}
            />
            <EditableChipText
              label="Promo timeline"
              value={promo}
              placeholder="FY26Q4"
              onSave={setPromo}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <EditableNarrative
              label="Do they have a great job?"
              value={td?.goodJob}
              onSave={(v) => setNarrative('goodJob', v)}
            />
            <EditableNarrative
              label="How are they connected to the team?"
              value={td?.connected}
              onSave={(v) => setNarrative('connected', v)}
            />
            <EditableNarrative
              label="Strengths"
              value={td?.strengths}
              onSave={(v) => setNarrative('strengths', v)}
            />
            <EditableNarrative
              label="Development opportunities"
              value={td?.developmentOpportunities}
              onSave={(v) => setNarrative('developmentOpportunities', v)}
            />
            <EditableNarrative
              label="Circles of impact"
              value={td?.circlesOfImpact}
              onSave={(v) => setNarrative('circlesOfImpact', v)}
            />
            <EditableNarrative
              label="Process / approach to landing impact"
              value={td?.processOfLanding}
              onSave={(v) => setNarrative('processOfLanding', v)}
            />
          </div>
        </section>

        {/* Signals */}
        <section>
          <SectionHeading>Signals</SectionHeading>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              className="cs-card p-4"
              style={{ background: 'var(--color-paper-2)' }}
            >
              <div className="cs-eyebrow mb-2">Velocity</div>
              {velocity.classification ? (
                <>
                  <div className="flex items-center gap-2">
                    <span
                      className="cs-chip"
                      style={{
                        borderColor: 'var(--color-ink)',
                        background: 'var(--color-paper)',
                      }}
                    >
                      <span className={classificationColor(velocity.classification)}>
                        {classificationLabel(velocity.classification)}
                      </span>
                    </span>
                  </div>
                  <p className="cs-mono mt-2" style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>
                    {velocity.currentIntervalMonths !== null
                      ? `${velocity.currentIntervalMonths}mo in level`
                      : '— in level'}
                    {velocity.orgAvgMonths !== null
                      ? ` · org avg ${velocity.orgAvgMonths}mo`
                      : ''}
                  </p>
                </>
              ) : (
                <p className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>
                  Not enough history.
                </p>
              )}
            </div>

            <div
              className="cs-card p-4"
              style={{ background: 'var(--color-paper-2)' }}
            >
              <div className="cs-eyebrow mb-2">Last reward</div>
              {lastReward ? (
                <>
                  <p className="text-[14px]" style={{ color: 'var(--color-ink)' }}>
                    {lastReward.type.replace(/-/g, ' ')}
                  </p>
                  <p className="cs-mono mt-1" style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>
                    {new Date(lastReward.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                  </p>
                </>
              ) : (
                <p className="text-[13px] italic" style={{ color: 'var(--color-ink-2)' }}>—</p>
              )}
            </div>

            {showStale1on1 && (
              <div
                className="cs-card p-4"
                style={{ background: 'var(--color-paper-2)' }}
              >
                <div className="cs-eyebrow mb-2">Last 1:1</div>
                <p
                  className="cs-mono"
                  style={{ fontSize: '14px', color: 'var(--color-signal)' }}
                >
                  {daysSince1on1}d ago
                </p>
                <p className="cs-mono mt-1" style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}>
                  Stale — verify the read
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Outcomes */}
        <OutcomesPanel personId={personId} cycle={cycle} />
      </div>
    </div>
  );
}
