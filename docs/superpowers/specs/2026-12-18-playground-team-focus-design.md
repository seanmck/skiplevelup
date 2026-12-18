# Playground: team-focused canvas with org outline

Date: 2026-12-18
Status: Design approved in conversation; pending written-doc approval
Mockups: `.superpowers/brainstorm/646645-1797621316/content/c-desktop.html` (not committed; local only)

## Intent and why

Opening a playground scenario today lands you on the entire org, fully expanded and
fit-to-view, which on any real org means a tiny, unreadable tree. It feels intimidating
and wastes the screen.

How the feature is actually used: you open a scenario, briefly get your bearings, and
then spend most of your time working intently on **one team at a time (~5–10 people)** —
moving people around, adding hypothetical hires, changing charters.

So the first view should be readable and calm, the canvas should be about the team you're
working on, and the overall shape of the org should stay available without having to be
on the canvas.

## Goals

- First view is readable at 100% zoom; no "everything tiny" landing.
- Make it easy to focus on one team and move between teams.
- Keep a persistent sense of where you are in the whole org.
- Moving someone to another team stays easy, even when that team isn't on the canvas.
- Use more of the screen for the canvas (less header chrome).

## Non-goals

- Changing the data model (scenarios, nodes, reparenting) — this is presentation only.
- Persisting manual card positions (they aren't persisted today either).
- A minimap (deferred; see Approaches / Open later).
- Mobile/narrow layouts beyond not breaking.

## Anti-goals

- Hiding the ability to see deeper levels. Focus is a *starting point*, not a cage: the
  user explicitly accepts that expanding in place can gradually sprawl back toward a big
  zoomed-out tree — the problem is *landing* on that view, not *arriving* at it.
- Making cross-team moves harder than today.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Same canvas, open only two levels deep at 100%, slim header | Smallest change; fixes the landing view but sprawls again quickly, no persistent orientation |
| B | One team at a time; breadcrumb; neighbouring teams as side drop targets | Calmest, biggest cards; weakest sense of overall shape; awkward to move people to distant teams |
| **C** | **Collapsible org outline on the left + team-focused canvas** | **Chosen.** Bearings always visible while focused; outline doubles as drop target for cross-team moves. Costs horizontal space and is the most work |

The user picked **C**.

## Design (decided)

### Layout

```
┌ app nav ┬──────────────────────────────────────────────────────────────┐
│         │ Q3 reorg   Top level › Marcus L. — Growth        [+ Add person]│  ← one slim bar
│         ├──────────┬───────────────────────────────────────────────────┤
│         │ ◂ Outline│            ↑ Up a level                            │
│         │ [Find…]  │            ┌────────┐                              │
│         │ ▸ Priya 8│            │ Marcus │                              │
│         │ ▾ Marcus │            └───┬────┘                              │
│         │    Jo    │   ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐                    │
│         │    Lee   │   │Jo│ │Le│ │Ra│ │Sa│ │Ki│ │Iv│   [− 100% + Fit]    │
│         │ ▸ Dana 9 │   └──┘ └──┘ └──┘ └──┘ └──┘ └──┘                    │
└─────────┴──────────┴───────────────────────────────────────────────────┘
```

- **Header** collapses to one slim bar: scenario name (still click-to-rename), breadcrumb of
  the focused team, and **+ Add person**. The current large title block and subtitle go
  away; the canvas takes the remaining height.
- **Outline** (left, ~260px): search box, then the org as an indented tree with team
  counts. The focused team is highlighted and expanded; other branches collapsed by default.
- **Canvas** (right): the focused team.
- **Detail drawer**: unchanged, overlays the right of the canvas as today.

### What "your team" / the starting view is

The playground has no node for the user themself: top-level nodes are people with no
manager (normally the user's direct reports). So the starting focus is **Top level**: all
root nodes shown as cards on the canvas, each collapsed to its own level (i.e. roots only,
with "N people ▸" on managers). The breadcrumb root is labelled "Top level".

(The mockup drew a single "Sean M." card on top; the real thing has no such card. If
there is exactly one root, focusing Top level just shows that one person with their team
collapsed — the builder may choose to auto-focus that root instead; see Builder's calls.)

### Focus

- A **focus** is a node id (or `null` = Top level). The canvas renders the focused node as
  the single root of the layout, with its direct reports visible and **their** teams
  collapsed.
- Opening a scenario always starts at Top level (user decision). No "last focused" memory.
- Changing focus re-runs auto-layout and fits/centres at 100% (or less only if the team
  genuinely doesn't fit — never below a readable floor; builder picks the floor, ~70%).
- Ways to change focus:
  - Click a manager's name in the outline.
  - Breadcrumb segment in the header.
  - "↑ Up a level" pill at the top of the canvas.
  - A **Focus** control on a manager card (small button/icon; exact form is a design call).
  - Search in the outline: selecting a result focuses that person's manager's team and
    highlights the card (reuse the existing gold highlight-ring behaviour).

### Two distinct actions on a manager card

1. **Expand in place** — the existing collapse/expand toggle, relabelled to "▸ N people".
   Reveals their reports below on the current canvas; focus does not change. Repeated
   expansion can grow the canvas; that's accepted (see Anti-goals). Fit still works.
2. **Focus** — makes that manager the canvas root (see above).

### Moving people

- **Drop on a card** in the canvas: reparent, as today.
- **Drop on a name in the outline**: reparent under that person. The outline row shows the
  drop-target highlight (moss outline, as cards do today) and a live count hint
  (e.g. `9 → 10`). Focus does **not** change; the moved card animates out of the current team.
- **Alt/⌥ + drag** to make top-level: unchanged.
- **Drawer "Reports to" picker**: unchanged. If the new manager is outside the focused
  team, the card leaves the canvas; the existing `focusRequest` flow should not yank focus
  away — instead briefly highlight the destination row in the outline. (If the new manager
  *is* within the visible canvas, keep today's highlight-and-centre behaviour.)
- Cycles (dropping a manager onto their own descendant) stay disallowed, including outline
  targets.

### Outline collapse

- A toggle collapses the outline to a thin rail (~28px) with an expand affordance.
- Collapsed/expanded state persists across visits (localStorage is fine; it is a UI pref,
  not scenario data).
- While collapsed, cross-team moves are still possible via the drawer's "Reports to" picker.

### Add person

Defaults the new person's manager to the focused node (or top-level when focus is Top
level). The add form gains no new fields beyond that default; the drawer can change it after.

### Zoom / layout

- Zoom controls stay. **Fit** fits the current canvas content (focused team plus anything
  expanded in place).
- Manual drag-to-position stays, scoped to what's on the canvas; changing focus discards
  manual positions and re-lays-out.
- Initial fit no longer runs over the whole org — only over the focused team.

## Constraints

- Client-only React + Dexie; no schema changes needed (`PlaygroundNode` unchanged).
- Reuse existing pieces: `computeTreeLayout`, `collapsed` set, `useCanvasTransform`
  (`fitToView`, `centerOn`), drag/reparent logic in `PlaygroundTree.tsx`,
  `reparentNode`/`isDescendantOf`/`subtreeIds` in `usePlaygroundData.ts`,
  `ManagerPicker`, `PlaygroundNodeDrawer`.
- Visual language: existing tokens (paper, ink, moss, gold, mist, signal, warm-gray),
  `cs-mono` / `cs-eyebrow` styles; outline should feel like the drawer/side panels already
  in the app.
- Departed people remain hidden (`withoutDepartedPeople`).

## Calls made during review (designer's calls; user to check)

- **Expansion state model flips.** Today `collapsed` = "explicitly collapsed, default open".
  New model: below the focused team everything is collapsed unless explicitly
  **expanded in place**. In-place expansions **reset on every focus change** (consistent
  with "focus re-lays out fresh").
- **Moving someone to a manager whose card is on canvas but collapsed** (card drop or
  drawer picker): do **not** auto-expand. The moved card animates into the target card,
  which pulses (existing gold highlight ring) and its "N people" count updates. Keeps the
  canvas calm; the user can expand if they want to see it. `focusRequest`'s
  expand-collapsed-ancestors behaviour is therefore dropped for this case; it still
  centres + highlights when the moved person remains visible.
- **Someone who becomes a manager via a drop** starts collapsed ("▸ 1 person"), same rule.
- **Counts** in the outline and on cards are **total people under that manager**
  (matches today's `descendantCount`). The outline drop hint reflects that, e.g. moving a
  manager with 4 reports onto Dana shows `9 → 14`.
- **"← Back to Scenarios"** stays, as a small link at the left of the slim bar.

## Builder's calls (left to implementation)

- Component split (e.g. `PlaygroundOutline.tsx`; whether focus state lives in the editor
  page or the tree).
- Exact Focus affordance on cards and the readable zoom floor.
- Whether a single-root org auto-focuses that root on open.
- Outline drag target hit-testing (outline rows are DOM outside the transformed canvas;
  drag already tracks mouse in screen coords, so hit-test with `elementFromPoint` or row refs).
- Keyboard support for the outline (arrow keys / Enter to focus) — nice to have.
- Outline search matching (name + role, case-insensitive substring is enough).

## Open later

- Minimap — deferred from v1; revisit if the outline alone doesn't give enough orientation
  once expanding-in-place is used heavily.
- Remembering last focus per scenario — explicitly not wanted for now.
