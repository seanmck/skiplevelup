import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { usePerson, updatePerson } from '../../db/hooks/usePeople';
import { useCaptureState } from './hooks/useCaptureState';
import type { FollowUpOwner, Theme } from '../../types';
import { ALL_THEMES } from '../../types';
import { ThemeTag } from '../../shared/ThemeTag';
import { MOOD_CONFIG } from '../../shared/MoodBadge';
import { db } from '../../db/database';

type RowKey = 'mood' | 'followUps' | 'themes' | 'personal';

const MOOD_ORDER: number[] = [1, 2, 3];

export function CaptureFlow() {
  const { id } = useParams<{ id: string }>();
  const personId = id ? Number(id) : undefined;
  const person = usePerson(personId);
  const navigate = useNavigate();
  const { data, updateData } = useCaptureState();

  const [openRows, setOpenRows] = useState<Set<RowKey>>(
    new Set(['mood', 'followUps', 'themes', 'personal'])
  );
  const [followUpText, setFollowUpText] = useState('');
  const [followUpOwner, setFollowUpOwner] = useState<FollowUpOwner>('you');

  if (!person) {
    return (
      <div className="p-12 text-center text-warm-gray">
        Person not found.{' '}
        <Link to="/" className="text-gold hover:text-walnut transition-colors">
          Back to roster
        </Link>
      </div>
    );
  }

  function toggleRow(key: RowKey) {
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleTheme(theme: Theme) {
    if (data.themes.includes(theme)) {
      updateData({ themes: data.themes.filter((t) => t !== theme) });
    } else {
      updateData({ themes: [...data.themes, theme] });
    }
  }

  function addFollowUp() {
    const text = followUpText.trim();
    if (!text) return;
    updateData({
      followUps: [...data.followUps, { text, owner: followUpOwner }],
    });
    setFollowUpText('');
  }

  function removeFollowUp(index: number) {
    updateData({ followUps: data.followUps.filter((_, i) => i !== index) });
  }

  async function handleSave() {
    if (!personId) return;

    const meetingDate = new Date(data.meetingDate + 'T12:00:00');

    if (data.mood) {
      await db.moods.add({ personId, score: data.mood, date: meetingDate });
    }

    if (data.notes.trim()) {
      await db.notes.add({ personId, text: data.notes.trim(), date: meetingDate });
    }

    if (data.followUps.length > 0) {
      await db.followUps.bulkAdd(
        data.followUps.map((f) => ({
          personId,
          text: f.text,
          done: false,
          owner: f.owner,
          date: meetingDate,
        }))
      );
    }

    if (data.themes.length > 0) {
      await db.themeCoverage.bulkAdd(
        data.themes.map((theme) => ({ personId, theme, date: meetingDate }))
      );
    }

    if (data.winText.trim()) {
      await db.wins.add({ personId, text: data.winText.trim(), date: meetingDate });
    }

    if (data.personalContext.trim()) {
      const currentNotes = person!.personalNotes || '';
      const separator = currentNotes ? '\n' : '';
      await updatePerson(personId, {
        personalNotes: currentNotes + separator + data.personalContext.trim(),
      });
    }

    await updatePerson(personId, { lastMeeting: meetingDate });

    navigate(`/person/${personId}`);
  }

  const moodSummary = data.mood ? MOOD_CONFIG[data.mood]?.label ?? 'Set' : 'none';
  const followUpSummary =
    data.followUps.length > 0 ? `${data.followUps.length} item${data.followUps.length === 1 ? '' : 's'}` : 'none';
  const themesSummary = (() => {
    const parts: string[] = [];
    if (data.themes.length > 0) {
      parts.push(`${data.themes.length} theme${data.themes.length === 1 ? '' : 's'}`);
    }
    if (data.winText.trim()) parts.push('win');
    return parts.length > 0 ? parts.join(' • ') : 'none';
  })();
  const personalSummary = data.personalContext.trim()
    ? truncate(data.personalContext.trim(), 40)
    : 'none';

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to={`/person/${personId}`}
          className="text-sm text-warm-gray hover:text-walnut transition-colors"
        >
          &larr; Back to {person.name}
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
            Meeting date
          </span>
          <input
            type="date"
            value={data.meetingDate}
            onChange={(e) => updateData({ meetingDate: e.target.value })}
            className="rounded border border-border bg-cream-card px-2.5 py-1 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
          />
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-xl font-bold text-walnut">Capture meeting</h2>
        <p className="text-sm text-warm-gray">Jot the notes. Add tags below if you want.</p>
      </div>

      <textarea
        value={data.notes}
        onChange={(e) => updateData({ notes: e.target.value })}
        placeholder="What was discussed? Key takeaways, decisions, concerns..."
        className="mb-6 w-full rounded-lg border border-border bg-cream p-4 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
        rows={8}
        autoFocus
      />

      <CollapsibleRow
        title="Mood"
        summary={moodSummary}
        open={openRows.has('mood')}
        onToggle={() => toggleRow('mood')}
      >
        <div className="flex flex-wrap gap-2">
          {MOOD_ORDER.map((score) => {
            const config = MOOD_CONFIG[score];
            const selected = data.mood === score;
            return (
              <button
                key={score}
                onClick={() => updateData({ mood: score })}
                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                  selected
                    ? 'border-gold bg-cream-card text-walnut'
                    : 'border-border bg-cream text-warm-gray hover:border-gold/60'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${config?.dot}`} />
                <span>{config?.label}</span>
              </button>
            );
          })}
        </div>
      </CollapsibleRow>

      <CollapsibleRow
        title="Follow-ups"
        summary={followUpSummary}
        open={openRows.has('followUps')}
        onToggle={() => toggleRow('followUps')}
      >
        <div className="mb-3 flex gap-2">
          <input
            type="text"
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addFollowUp()}
            placeholder="Add a follow-up item..."
            className="flex-1 rounded-lg border border-border bg-cream px-4 py-2.5 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          />
          <div className="flex overflow-hidden rounded-lg border border-border">
            <button
              onClick={() => setFollowUpOwner('you')}
              className={`px-3 py-2.5 text-sm ${
                followUpOwner === 'you'
                  ? 'bg-gold/15 text-walnut'
                  : 'bg-cream text-warm-gray hover:bg-cream-card'
              }`}
            >
              You
            </button>
            <button
              onClick={() => setFollowUpOwner('them')}
              className={`px-3 py-2.5 text-sm ${
                followUpOwner === 'them'
                  ? 'bg-cream-card text-walnut'
                  : 'bg-cream text-warm-gray hover:bg-cream-card'
              }`}
            >
              Them
            </button>
          </div>
          <button
            onClick={addFollowUp}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90"
          >
            Add
          </button>
        </div>
        {data.followUps.length > 0 && (
          <ul className="space-y-2">
            {data.followUps.map((item, i) => (
              <li
                key={i}
                className="flex items-center gap-3 rounded-lg border border-border bg-cream-card px-4 py-3 text-sm"
              >
                <span className="flex-1 text-walnut">{item.text}</span>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                    item.owner === 'you'
                      ? 'border-gold/40 text-gold'
                      : 'border-border text-warm-gray'
                  }`}
                >
                  {item.owner === 'you' ? 'You' : 'Them'}
                </span>
                <button
                  onClick={() => removeFollowUp(i)}
                  className="text-warm-gray/40 transition-colors hover:text-terracotta"
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleRow>

      <CollapsibleRow
        title="Themes & wins"
        summary={themesSummary}
        open={openRows.has('themes')}
        onToggle={() => toggleRow('themes')}
      >
        <div className="mb-5 flex flex-wrap gap-2">
          {ALL_THEMES.map((theme) => (
            <ThemeTag
              key={theme}
              theme={theme}
              selected={data.themes.includes(theme)}
              onClick={() => toggleTheme(theme)}
            />
          ))}
        </div>
        <div className="rounded-r-lg border-l-2 border-sage bg-cream-card py-4 pl-5 pr-6">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-sage">
            Capture a win (optional)
          </label>
          <p className="mb-3 text-xs italic text-warm-gray">
            Did they mention an accomplishment or success?
          </p>
          <input
            type="text"
            value={data.winText}
            onChange={(e) => updateData({ winText: e.target.value })}
            placeholder="e.g., Shipped the new dashboard ahead of schedule"
            className="w-full rounded border border-border bg-cream px-3 py-2.5 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-sage focus:outline-none"
          />
        </div>
      </CollapsibleRow>

      <CollapsibleRow
        title="Personal context"
        summary={personalSummary}
        open={openRows.has('personal')}
        onToggle={() => toggleRow('personal')}
      >
        <div className="rounded-r-lg border-l-2 border-gold bg-cream-card py-4 pl-5 pr-6">
          <p className="mb-3 text-xs italic text-warm-gray">
            Any personal updates to remember (family, hobbies, life events)
          </p>
          <textarea
            value={data.personalContext}
            onChange={(e) => updateData({ personalContext: e.target.value })}
            placeholder="e.g., Mentioned daughter's soccer tournament next week..."
            className="w-full rounded border border-border bg-cream p-3 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            rows={3}
          />
        </div>
      </CollapsibleRow>

      <div className="mt-8 flex justify-end">
        <button
          onClick={handleSave}
          className="rounded-lg bg-sage px-5 py-2.5 text-sm font-medium text-cream transition-colors hover:bg-sage/90"
        >
          Save Capture
        </button>
      </div>
    </div>
  );
}

function CollapsibleRow({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-border">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between py-3.5 text-left"
      >
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-walnut">{title}</span>
          <span className="text-xs text-warm-gray">— {summary}</span>
        </div>
        <span
          className={`text-gold transition-transform duration-150 ${open ? 'rotate-90' : ''}`}
        >
          ›
        </span>
      </button>
      {open && <div className="pb-5 pl-1 pr-1">{children}</div>}
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1) + '…';
}
