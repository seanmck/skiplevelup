# Capture Single-Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 5-step capture wizard with a single screen that has notes prominent and other inputs in collapsible rows.

**Architecture:** Rewrite `CaptureFlow.tsx` to render all sections inline. Trim `useCaptureState` to drop step navigation. Delete the five Step components. Local React state in `CaptureFlow.tsx` tracks which collapsible rows are open (none by default). All persistence behavior in `handleSave` is preserved unchanged.

**Tech Stack:** React 19, TypeScript, react-router 7, Tailwind 4, Dexie. No test framework is configured in this repo (`package.json` has no `test` script). Verification is via `npm run build` (which runs `tsc -b`) for type/compile checks, `npm run lint`, and manual browser testing on `npm run dev`.

**Reference spec:** `docs/superpowers/specs/2026-05-02-capture-single-screen-design.md`

---

## File Structure

**Modified:**
- `src/features/capture/CaptureFlow.tsx` — rewritten to render single screen with collapsible sections inline.
- `src/features/capture/hooks/useCaptureState.ts` — drop `step`, `totalSteps`, `next`, `back`.

**Deleted:**
- `src/features/capture/MoodStep.tsx`
- `src/features/capture/NotesStep.tsx`
- `src/features/capture/FollowUpsStep.tsx`
- `src/features/capture/ThemesStep.tsx`
- `src/features/capture/ReviewStep.tsx`

Decision: keep all section markup inline in `CaptureFlow.tsx` to start. If the file exceeds ~250 lines after the rewrite, extract small section components and a shared `CollapsibleRow` wrapper. Don't extract preemptively.

---

## Task 1: Trim `useCaptureState` to remove step navigation

**Files:**
- Modify: `src/features/capture/hooks/useCaptureState.ts`

- [ ] **Step 1: Replace the hook with the trimmed version**

Open `src/features/capture/hooks/useCaptureState.ts` and replace the entire file contents with:

```ts
import { useState } from 'react';
import type { Theme, FollowUpOwner } from '../../../types';

export interface CaptureFollowUp {
  text: string;
  owner: FollowUpOwner;
}

export interface CaptureData {
  meetingDate: string; // yyyy-mm-dd
  mood: number | null;
  notes: string;
  personalContext: string;
  followUps: CaptureFollowUp[];
  themes: Theme[];
  winText: string;
}

function todayString(): string {
  return new Date().toISOString().split('T')[0];
}

const INITIAL_DATA: CaptureData = {
  meetingDate: todayString(),
  mood: null,
  notes: '',
  personalContext: '',
  followUps: [],
  themes: [],
  winText: '',
};

export function useCaptureState() {
  const [data, setData] = useState<CaptureData>(INITIAL_DATA);

  function updateData(partial: Partial<CaptureData>) {
    setData((d) => ({ ...d, ...partial }));
  }

  function reset() {
    setData(INITIAL_DATA);
  }

  return { data, updateData, reset };
}
```

This drops `step`, `totalSteps`, `next`, `back` from the returned object. `CaptureData`, `CaptureFollowUp`, and the `INITIAL_DATA` value are preserved exactly.

- [ ] **Step 2: Do not commit yet**

Type errors will exist in `CaptureFlow.tsx` until Task 2 lands. Continue to Task 2 before running `npm run build`.

---

## Task 2: Rewrite `CaptureFlow.tsx` as a single screen

**Files:**
- Modify: `src/features/capture/CaptureFlow.tsx` (full replacement)

- [ ] **Step 1: Replace the entire file**

Open `src/features/capture/CaptureFlow.tsx` and replace its entire contents with:

```tsx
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

  const [openRows, setOpenRows] = useState<Set<RowKey>>(new Set());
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
```

Notes for the implementer:
- `usePerson` and `updatePerson` are both exported from `src/db/hooks/usePeople.ts` (the original file imported `updatePerson` separately). Importing both from the same module keeps the import list minimal.
- `MOOD_CONFIG` is exported from `src/shared/MoodBadge.tsx`. `ALL_THEMES` and `FollowUpOwner` / `Theme` come from `src/types/index.ts`.
- The follow-up input state and the open-rows state live in `CaptureFlow` directly. They were previously in `FollowUpsStep`'s local state.
- `autoFocus` is on the notes textarea so the typical "type and save" flow needs zero clicks.

- [ ] **Step 2: Verify imports resolve and the file compiles**

Run:

```bash
npm run build
```

Expected: build succeeds. The build runs `tsc -b` first; any unresolved imports or type errors will fail there.

If the build fails because of a stale import to one of the deleted Step components, that's expected only if Task 3 ran out of order — return to Task 3.

If you see `Module '"../../db/hooks/usePeople"' has no exported member 'updatePerson'`, that's a real signal: re-check the file. Looking at the existing code, `CaptureFlow.tsx` already imports `updatePerson` from that path, so it must exist. Confirm with:

```bash
grep -n "export" src/db/hooks/usePeople.ts | head
```

Expected: includes a line exporting `updatePerson`.

- [ ] **Step 3: Do not commit yet**

The deleted Step files are still on disk. Continue to Task 3.

---

## Task 3: Delete the obsolete Step components

**Files:**
- Delete: `src/features/capture/MoodStep.tsx`
- Delete: `src/features/capture/NotesStep.tsx`
- Delete: `src/features/capture/FollowUpsStep.tsx`
- Delete: `src/features/capture/ThemesStep.tsx`
- Delete: `src/features/capture/ReviewStep.tsx`

- [ ] **Step 1: Confirm nothing else imports them**

Run:

```bash
grep -rn "from '\./MoodStep'\|from '\./NotesStep'\|from '\./FollowUpsStep'\|from '\./ThemesStep'\|from '\./ReviewStep'\|from '\.\./capture/MoodStep'\|from '\.\./capture/NotesStep'\|from '\.\./capture/FollowUpsStep'\|from '\.\./capture/ThemesStep'\|from '\.\./capture/ReviewStep'" src
```

Expected: no output. The only previous importer was `CaptureFlow.tsx`, which Task 2 already updated.

If anything is found, stop and investigate before deleting.

- [ ] **Step 2: Delete the five files**

Run:

```bash
git rm src/features/capture/MoodStep.tsx \
       src/features/capture/NotesStep.tsx \
       src/features/capture/FollowUpsStep.tsx \
       src/features/capture/ThemesStep.tsx \
       src/features/capture/ReviewStep.tsx
```

Expected: git stages five deletions.

- [ ] **Step 3: Run the full type check and lint**

Run:

```bash
npm run build && npm run lint
```

Expected: both succeed. Build runs `tsc -b` then Vite. Lint runs ESLint over the project.

If `tsc` complains about unused imports in `CaptureFlow.tsx`, remove the unused import and re-run. If lint complains about unused variables you introduced, fix them.

---

## Task 4: Manual browser verification

**Files:** none modified.

This project has no automated tests configured. Manual verification covers the regression surface.

- [ ] **Step 1: Start the dev server**

Run:

```bash
npm run dev
```

Expected: Vite prints a local URL (typically `http://localhost:5173`).

- [ ] **Step 2: Navigate to a person's capture page**

In the browser, open the app, click any person from the roster, then click whatever control launches the capture flow (the existing route is `/person/:id/capture` — confirm by checking `src/app/routes.tsx` if needed).

Expected: a single page renders with: back link + meeting date at top, "Capture meeting" heading, a large notes textarea (focused by default), four collapsed rows (Mood, Follow-ups, Themes & wins, Personal context), and a Save Capture button at the bottom right.

There should be **no** Step indicator, **no** progress bar, and **no** Back/Next buttons.

- [ ] **Step 3: Type-and-save golden path**

Type something into the notes textarea, then click "Save Capture" without expanding any row.

Expected: navigation goes back to `/person/:id`. On the person page, the new note appears in the history with today's meeting date.

- [ ] **Step 4: Mood row**

Return to capture. Click the "Mood" row header.

Expected: the row expands and shows three pills (Low, Medium, High) with colored dots. Clicking a pill marks it selected (gold border, cream-card background). Clicking again on a different pill switches selection. The row header summary updates to the selected label (e.g., `— High`). Closing and reopening the row preserves the selection.

Type a note and save.

Expected: on the person page, both the note and a mood entry are recorded for the meeting date.

- [ ] **Step 5: Follow-ups row**

Return to capture. Open the "Follow-ups" row. Type a follow-up, toggle the You/Them owner, click Add (or press Enter). Add a second follow-up with the other owner. Remove one with the × button.

Expected: list updates correctly, header summary shows `1 item`. Save and confirm the follow-up is persisted on the person page.

- [ ] **Step 6: Themes & wins row**

Return to capture. Open "Themes & wins". Toggle two themes. Type a win.

Expected: header summary shows `2 themes • win`. Save and confirm both are persisted.

- [ ] **Step 7: Personal context row**

Return to capture. Open "Personal context", type a sentence.

Expected: header summary shows the truncated text. Save and confirm `personalNotes` on the person record was appended (not overwritten) — type a second capture with new personal context to verify the existing notes plus newline plus new context are preserved.

- [ ] **Step 8: Empty save**

Return to capture. Click Save Capture without typing anything.

Expected: navigation succeeds, no errors. `lastMeeting` is updated; no notes/moods/follow-ups/themes/wins are added.

- [ ] **Step 9: Person not found**

Visit `/person/9999999/capture` (a non-existent id).

Expected: the "Person not found" fallback renders with a link back to the roster. No errors in the console.

- [ ] **Step 10: Stop the dev server**

In the terminal running Vite, press Ctrl+C.

---

## Task 5: Commit

**Files:** all changes from Tasks 1–3 staged.

- [ ] **Step 1: Stage modifications**

Run:

```bash
git add src/features/capture/CaptureFlow.tsx \
        src/features/capture/hooks/useCaptureState.ts
git status
```

Expected: `git status` shows the two modifications staged plus the five deletions already staged from Task 3.

- [ ] **Step 2: Commit**

Run:

```bash
git commit -m "$(cat <<'EOF'
Collapse capture flow into a single screen

Notes is now the prominent input on the page; mood, follow-ups,
themes/wins, and personal context live in collapsible rows that stay
closed by default. Drops the 5-step wizard, progress bar, and Review
step. Persistence behavior in handleSave is unchanged.
EOF
)"
```

Expected: a single commit lands with two file modifications and five deletions.

- [ ] **Step 3: Final verification**

Run:

```bash
npm run build && npm run lint
```

Expected: both pass.

---

## Out of Scope (do not implement)

- Persisting which rows are open across navigations.
- Keyboard shortcuts to expand/collapse rows.
- Required-field validation on save.
- Any change to the underlying Dexie schema or hooks.
- Visual changes to the person page or any other screen.
