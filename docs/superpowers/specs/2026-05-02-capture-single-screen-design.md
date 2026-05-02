# Capture Flow: Single-Screen Redesign

**Date:** 2026-05-02
**Status:** Approved for implementation

## Goal

Replace the 5-step capture wizard with a single screen. The user typically only fills in notes, so clicking through Mood → Notes → Follow-ups → Themes → Review is wasted motion. The other fields are small enough to coexist on one screen as collapsible rows that stay out of the way until needed.

## Current Behavior

`CaptureFlow.tsx` renders one of five step components based on `useCaptureState`'s `step` state:

1. `MoodStep` — three large mood buttons; selecting one auto-advances.
2. `NotesStep` — meeting notes textarea + personal context textarea.
3. `FollowUpsStep` — input + you/them toggle + list of follow-ups.
4. `ThemesStep` — theme chip selector + optional win text input.
5. `ReviewStep` — read-only summary of all fields, then Save.

A progress bar, "Step N of M" label, and Back/Next buttons drive navigation.

## New Behavior

Single page. Notes is the prominent element. The other inputs live in collapsible rows below the notes textarea, all closed by default. Save Capture button is always available; no required fields.

### Layout (top to bottom)

1. **Top bar** — back link to person view (left) + meeting date input (right). Unchanged from current.
2. **Heading** — `Capture meeting` title with a short subtitle.
3. **Notes textarea** — prominent (≈180px min height), `autoFocus`, placeholder unchanged from current `NotesStep`.
4. **Collapsible row: Mood** — header shows label + summary (e.g., `— Positive`, or `none`). Expanded body shows three inline pills (Struggling / Neutral / Positive) styled as compact rounded pills with a colored dot, replacing the current 80px square buttons. Selecting a pill updates state but does NOT auto-advance (no advance to advance to).
5. **Collapsible row: Follow-ups** — header summary `N items` or `none`. Expanded body reuses the existing input + you/them toggle + list markup.
6. **Collapsible row: Themes & wins** — header summary lists count of selected themes + indicator if a win is captured (e.g., `2 themes • win`). Expanded body shows the theme chip selector and the win text input (merging today's `ThemesStep`).
7. **Collapsible row: Personal context** — header summary shows truncated text or `none`. Expanded body shows the personal context textarea from today's `NotesStep` bottom panel.
8. **Save row** — bottom-right `Save Capture` button (sage), always enabled.

### Row interaction

- All four rows collapsed by default on page load.
- Click the row header anywhere to toggle open/closed.
- A chevron on the right rotates 90° when open.
- Open/closed state is local React state in `CaptureFlow.tsx`. Not persisted across navigation.
- The summary text on the right of each header is derived from the current `data` so it always reflects what's been entered.

### What goes away

- `MoodStep`, `NotesStep`, `FollowUpsStep`, `ThemesStep`, `ReviewStep` files (deleted).
- `step`, `totalSteps`, `next`, `back` from `useCaptureState`.
- The progress bar.
- The `Step N of M` label.
- The `Back` and `Next` navigation buttons.
- Auto-advance on mood selection.

### What stays the same

- `useCaptureState`'s `data`, `updateData`, and `reset` (and `CaptureData` / `CaptureFollowUp` types).
- The meeting-date control at the top.
- The back link to the person page.
- `handleSave` logic in `CaptureFlow.tsx` — writes mood, notes, follow-ups, themes, win, personal context, and `lastMeeting` exactly as today.
- Post-save navigation to `/person/:id`.

## Component Structure

```
src/features/capture/
  CaptureFlow.tsx          (rewritten, renders all sections inline)
  hooks/useCaptureState.ts (trimmed: no step/next/back/totalSteps)
  sections/                (new — only if CaptureFlow.tsx gets unwieldy)
    MoodSection.tsx
    FollowUpsSection.tsx
    ThemesAndWinsSection.tsx
    PersonalContextSection.tsx
    CollapsibleRow.tsx     (shared header/chevron/summary container)
```

Decision: start by inlining sections in `CaptureFlow.tsx`. If the file grows past ~250 lines, extract section components and a shared `CollapsibleRow` wrapper. Default to keeping it together.

## State Shape

`useCaptureState` returns:

```ts
{ data: CaptureData, updateData: (partial) => void, reset: () => void }
```

`CaptureFlow.tsx` adds local state for which rows are expanded:

```ts
const [openRows, setOpenRows] = useState<Set<RowKey>>(new Set());
type RowKey = 'mood' | 'followUps' | 'themes' | 'personal';
```

Toggle is `setOpenRows(prev => prev.has(key) ? minus(key) : plus(key))`.

## Visual Style

Match existing tokens (`cream`, `cream-card`, `walnut`, `warm-gray`, `gold`, `border`, `sage`).

- Notes textarea: `border-border bg-cream rounded-lg p-4`, same as today.
- Row separators: `border-t border-border` between rows; padding `py-3.5`.
- Row title: `text-sm font-medium text-walnut`.
- Row summary: `text-xs text-warm-gray ml-2`.
- Chevron: gold `›`, rotates with a 150ms transition.
- Mood pills: rounded-full, `border-border bg-cream` default, `border-gold bg-cream-card text-walnut` when selected. Existing colored mood dots reused via `MOOD_CONFIG`.
- Save button: same sage styling as today.

## Edge Cases

- **Person not found** — same fallback page as today.
- **Empty save** — allowed (Save is always enabled). `handleSave` already no-ops each branch when its field is empty.
- **Mood already selected, user wants to clear** — out of scope; current flow doesn't support clearing either, and not requested.
- **Long notes** — textarea is `resize: vertical`, user can grow it; collapsibles below stay visible.

## Out of Scope

- Persisting which rows are open across captures.
- Keyboard shortcuts to expand/collapse rows.
- Required fields or save validation.
- Visual changes to the person page or any other view.
- Changes to the underlying `db` schema or save logic.
