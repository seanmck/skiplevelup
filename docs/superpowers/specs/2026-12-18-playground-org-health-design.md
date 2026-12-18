# Playground: org health (span of control and level mix)

Date: 2026-12-18
Status: Design agreed in conversation; pending written-doc approval
Builds on: `2026-12-18-playground-team-focus-design.md` (outline + team-focused canvas)
Mockup: `.superpowers/brainstorm/695137-1797625148/content/health-placement.html`, option A (local only)

## Intent and why

While rearranging people in a playground scenario, the user wants to catch two kinds of
unhealthy structure as soon as a move creates them:

1. **Span of control** — managers with too many or too few direct reports.
2. **Level mix** — first-line manager (M1) teams that are too heavy on early-career or
   experienced levels. "Ideally you want a nice mix."

This is a health check *while editing*, not a report for others or a side-by-side
comparison of proposals.

## Goals

- Show span and level-mix problems where the user is already looking (outline + canvas),
  live as they edit.
- Give a scenario-wide glance: average span, number of managers, count of each flag.
- Count planned hires in the level mix.

## Non-goals

- Comparing scenarios, or comparing a scenario to the current org.
- A separate health panel (option B) — deferred; may follow if A proves insufficient.
- Editing roster people's levels inside the playground (e.g. modelling promotions).
- Exporting or sharing a health report.

## Anti-goals

- Flags that fire on things that are structurally normal (a manager of managers whose
  directs are all senior; a 2-person team being "100% senior"). A noisy health check gets
  ignored.
- Using the bare word "senior" for a computed grouping: it's ambiguous between the
  Senior PM band (L63–64) and "senior-ish" (L63+). Computed groupings are named by their
  level ranges.

## Approaches considered

| | Where it lives | Trade-off |
|---|---|---|
| **A** | **In the outline (summary box + per-row marks) and a strip on the canvas for the focused team** | **Chosen.** Problems visible the moment a move causes them, no new surface |
| B | Health panel opened from a header button; flags list | Everything in one place, but only seen when opened |
| C | A + B | Most complete, most work; B can be added later |

## Definitions (decided)

- **Span** of a node = number of direct reports (children) in the scenario.
- **Manager** = a node with ≥1 direct report.
- **Average span** = mean span over all managers, one decimal.
- **Span flags:** span **< 5** → "under"; span **> 10** → "over".
  - Exception: a manager whose direct reports are **all planned hires** (`sourcePersonId === null`)
    is not flagged "under" (team being built out). They can still be flagged "over".
  - The user's own span (number of top-level nodes) is never evaluated; there is no node for it.
    Top-level managers are evaluated like anyone else.
- **Level bands** (reuse the existing `LEVEL_GROUPS` ranges in `cohortDefinitions.ts`):
  PM1 L59–60, PM2 L61–62, Senior PM L63–64, Principal PM L65–67.
  A level is read with the existing `extractLevelNum`. Missing, unparseable, or outside
  59–67 → **No level** (shown in the legend, excluded from percentages).
- **Level-mix flag** applies only to **M1s** (first-line managers): a manager where more
  than half of the direct reports have no reports themselves.
  - Consider the M1's direct reports that have a level. If there are **≥ 3** of them and
    **> 70%** fall in **L59–62**, flag "Heavy on PM1–PM2 (N%)"; if > 70% fall in **L63+**
    (L63–67), flag "Heavy on Senior PM and above (N%)".
  - Managers of managers are never mix-flagged.
- **Limits are user-adjustable:** min span 5, max span 10, mix threshold 70%.

## Design

### Outline

- **Scenario health box** at the top of the outline (below search, above "Top level"):
  ```
  SCENARIO HEALTH
  Avg span 6.8 · 5 managers
  ▲ 1 over 10 reports
  ▼ 1 under 5 reports
  ◐ 1 uneven level mix
  ```
  - Lines with a zero count are hidden; if all three are zero, show a single "No flags" line.
  - The numbers in the lines reflect the current limits (e.g. "over 12 reports" if max is 12).
  - Clicking a flag line toggles a **filter highlight**: managers with that flag get a
    visible mark in the outline (e.g. tinted row), and their ancestors open so they're
    visible. Clicking again clears it. Only one filter at a time.
- **Manager rows:** the count on the right becomes **direct reports** (was: everyone under
  them — a deliberate change from the team-focus PR, because a span number must mean
  directs). Flagged rows show ▲ (over, signal colour) or ▼ (under, amber) next to the count,
  and ◐ (amber) for a mix flag. Hover title explains the flag in words.
- The drag-over hint (`7 → 8`) follows the new meaning: direct reports before → after
  (a moved person adds exactly 1 to the target's span).

### Canvas strip

A slim strip across the top of the canvas (the "↑ up a level" pill moves below it, or into it):

- **Focused on a manager:** `<Name>'s team · N direct reports [flag or OK] · Level mix [bar] [flag] · legend with counts per band (+ No level)`.
  - For an M1, the bar and flag cover their direct reports.
  - For a manager of managers, the bar covers **everyone under them**, labelled
    "Level mix (whole org under <Name>)", and no mix flag is shown.
- **Top level:** `Whole scenario · Avg span X · M managers · Level mix [bar of everyone]`.
- The bar uses four sequential shades of moss/mist for the bands (light = PM1, dark =
  Principal) and a hatched segment for No level.

### Cards

- Each card shows the person's level (e.g. `L60`) under the role, when known.
- Manager cards on the canvas show ▲/▼/◐ marks consistent with the outline.

### Planned hires' level

- `PlaygroundNode` gains an optional `level?: string` (no Dexie index; no schema version bump
  needed for a non-indexed field).
- The drawer shows a **Level** field: editable select/text for planned hires; read-only
  (from the roster person's current `level`) for roster-linked people.
- Roster-linked nodes take their level live from `people.level` (not snapshotted), so roster
  edits show up in scenarios.

### Settings

- New Settings tab **"Playground"** with three number inputs: minimum span (5), maximum span
  (10), level-mix threshold % (70). Stored in `localStorage` (`playground.healthLimits`),
  matching how other UI preferences are stored. Reset-to-defaults link.
- Validation: min ≥ 1, max > min, threshold 51–100.

### "Hide manager data" toggle (decided)

When the global toggle is on (`useIsRedacted`), a redacted roster person's level label is
hidden on their card and in the drawer. They are **still counted** in mix bars, legend
counts and flags, so aggregates don't change (and flags don't flicker) when the toggle is
flipped. `playgroundHealth.ts` therefore takes no redaction input.

## Constraints

- Client-only React + Dexie. Pure computation over the scenario's nodes; put it in a pure
  module (e.g. `playgroundHealth.ts`) so it is unit-testable if/when tests are added.
- Reuse `extractLevelNum` and the existing level-group ranges; don't fork the band
  definitions.
- Recompute on every node change (scenarios are tens to low hundreds of nodes; O(n) is fine).
- Visual language: existing tokens (signal for "over", amber-signal for "under"/mix,
  moss for OK), `cs-mono`/`cs-eyebrow`.
- Works with the team-focus branch (PR #13); this builds on top of it.

## Builder's calls

- Export `LEVEL_GROUPS` from `cohortDefinitions.ts` rather than copying the band ranges.
- A manager whose directs are exactly half managers is not an M1 (the rule is "more than half").
- Exact styling of the filter highlight and the strip's responsive behaviour on narrow canvases.
- Whether the level field for planned hires is a select of L59–L67 or free text validated
  by `extractLevelNum` (select preferred).
- Where the "↑ up a level" pill goes relative to the strip.
- Unit-test harness: none exists in the repo; adding Vitest just for the pure module is
  acceptable but optional.

## Open later

- Health panel (option B) with a flag list and whole-scenario detail.
- Comparing a scenario's health to the current org or to another scenario.
- Modelling promotions (overriding a roster person's level in a scenario).
