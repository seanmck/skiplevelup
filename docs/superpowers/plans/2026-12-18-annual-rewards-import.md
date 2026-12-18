# Annual Rewards Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Settings → "Import Rewards" tab that imports Impact ratings and promotions from the annual rewards CSV into each person's Rewards History.

**Architecture:** Pure parsing/classification modules (`impactScale.ts`, `mapRewardsRow.ts`, `classifyRewardsRows.ts`) feed a `RewardsImportFlow` component modelled on `PromoImportFlow`. Ratings stored as `perf-rating`, promotions as `promotion` with new level in `note`, followed by `syncPersonLevelFromPromotions`.

**Tech Stack:** React 19, Dexie, Tailwind, TypeScript. No test runner in repo (and `npm install` fails on a pre-existing vite peer conflict), so pure logic is verified by compiling with `tsc` to the scratchpad and running a node assertion script; UI verified with `npm run build` + `npm run lint`.

**Spec:** `docs/superpowers/specs/2026-12-18-annual-rewards-import-design.md`

## Global Constraints
- Impact scale exactly: 0 Unsatisfactory, 70 Needs Improvement, 100 Successful, 140 Outstanding, 200 Transformational.
- New level = number + 1 with `L` prefix kept/added; career stage untouched.
- Bonus, stock, merit amounts are never stored.
- `src/db/promotionLevels.ts` is copied verbatim from uncommitted work on main (identical add/add merges cleanly).

## Review Focus
- Impact cells like `100%`, ` outstanding `, `140.0` → parse to scale value.
- Promotion increase `$0`, `0%`, `0.00`, blank → not promoted; `$5,000` / `8%` → promoted.
- Current Level `L62`, `62`, `l62` → new level `L63`.
- Same file re-imported → everything lands in "already recorded".
- Row with promotion but blank Impact → promotion only, no invalid entry.

---

### Task 1: Impact scale + row mapping (pure)
**Files:** Create `src/shared/impactScale.ts`, `src/features/import/mapRewardsRow.ts`
**Produces:**
- `IMPACT_SCALE: { value: number; label: string }[]`
- `impactLabel(value: number | undefined): string | undefined`
- `parseImpact(raw: string): number | null | undefined` (undefined = blank, null = unrecognised)
- `nextLevel(level: string): string | null`
- `parsePromoIncrease(raw: string): boolean | null` (null = non-numeric)
- `mapRewardsRow(row: RawRow): MappedRewardsRow | null` — headers case-insensitive: `employee|employee name|name|alias`, `current level|level`, `impact|impact rating`, `promotion increase|promo increase|promotion`. Returns null when no employee.
- [ ] Assertion script covering Review Focus items 1–3; run; commit.

### Task 2: Classification (pure)
**Files:** Create `src/features/import/classifyRewardsRows.ts`
**Produces:** `classifyRewardsRows(rows, people, rewards, rewardsDate): RewardsBuckets` with `ratings`, `promotions` (active), `former` (items for departed people), `alreadyRecorded`, `unknown` (rows), `invalid` (`{ row, reason }`). Items: `{ kind: 'rating', person, row, value }` | `{ kind: 'promotion', person, row, fromLevel, toLevel }`. Rating duplicate = existing `perf-rating` same calendar year as `rewardsDate`; promotion duplicate = existing `promotion` with same level (case-insensitive). Invalid row produces no items.
- [ ] Assertion script covering re-import and promo-without-impact; run; commit.

### Task 3: Import UI + Settings tab + Help
**Files:** Create `src/features/import/RewardsImportFlow.tsx`; modify `SettingsPage.tsx`, `HelpPage.tsx`.
Pick step has date input (default today) + Choose CSV. Preview shows buckets (reuse look of PromoImportFlow's BucketSection — export it from PromoImportFlow rather than copy). Import writes in one transaction, then syncs levels for promoted people.
- [ ] `npm run build` and `npm run lint` pass; commit.

### Task 4: History tab labels + dropdown
**Files:** Modify `src/features/person-view/HistoryTab.tsx`
List shows `Outstanding · 140` when value is on the scale, number alone otherwise. Add-reward form: `<select>` of the five values replaces the number input.
- [ ] build + lint pass; commit.
