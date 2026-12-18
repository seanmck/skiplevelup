# Playground org health — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flag span-of-control and M1 level-mix problems live in the playground outline and canvas.

**Architecture:** A pure `playgroundHealth.ts` computes per-manager span/mix flags and scenario totals from the nodes, a `levelOf` lookup and the limits. The editor page computes it once per render and passes it to the outline (summary box, row marks, filter) and the tree (strip, card marks). Limits live in localStorage behind `useHealthLimits`, edited in a new Settings tab.

**Tech Stack:** React 19, TypeScript, Dexie. No test runner: verify with `npx tsc -b`, `npm run lint` (playground files clean), `npm run build`, and a headless-Chromium walkthrough with seeded data.

**Spec:** `docs/superpowers/specs/2026-12-18-playground-org-health-design.md`

## Global Constraints

- Span limits default min 5 / max 10; mix threshold default 70%; localStorage key `playground.healthLimits`.
- Bands come from the exported `LEVEL_GROUPS` (L59–60, 61–62, 63–64, 65–67); everything else is "No level".
- Mix flag only for M1s (more than half of directs have no reports), ≥ 3 leveled directs, > threshold on L59–62 or L63+.
- Flag copy: "Heavy on PM1–PM2 (N%)" / "Heavy on Senior PM and above (N%)"; outline lines "▲ N over {max} reports", "▼ N under {min} reports", "◐ N uneven level mix".
- Redacted roster managers: level label hidden on card and drawer; still counted.

## Review Focus

1. Planned-hire-only team: not "under", can be "over".
2. Manager of managers: never mix-flagged; strip shows whole-subtree mix with that label.
3. Limits edited in Settings update an open playground (same tab: re-read on mount is enough).
4. Invalid limits (max ≤ min, threshold out of 51–100) are rejected in Settings, never saved.
5. Focused node with no direct reports (all moved away): strip shows "No direct reports", no crash.

---

### Task 1: Health model (`playgroundHealth.ts`, `cohortDefinitions.ts`, `types/index.ts`, `usePlaygroundData.ts`)
- [ ] Export `LEVEL_GROUPS`; add `level?: string` to `PlaygroundNode`; `updateNode` accepts `level`.
- [ ] `computeHealth(nodes, levelOf, limits): ScenarioHealth`, `bandIndex(level)`, `BANDS`, `useHealthLimits()`, `saveHealthLimits()`, `usePersonLevels(nodes)`.
- [ ] `npx tsc -b` clean.

### Task 2: Outline + canvas + cards + drawer
- [ ] Outline: health box with filter lines, direct-report counts with ▲/▼/◐, drag hint `span → span+1`.
- [ ] Tree: strip (focused team / whole scenario), card level line and marks.
- [ ] Drawer: Level select for planned hires, read-only for roster (hidden when redacted).

### Task 3: Settings tab + verification
- [ ] "Playground" tab with three validated inputs and reset.
- [ ] tsc, lint, build; seeded walkthrough screenshots; commit.
