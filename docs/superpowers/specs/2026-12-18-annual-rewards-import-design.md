# Annual Rewards Import — Design

## Intent
Bulk-load the annual rewards spreadsheet so each person's History tab shows their
Impact rating for the cycle, plus any promotion from that cycle, without entering
them one by one.

Source columns: `Employee, Current Level, Annual bonus, Annual stock, Impact,
Merit increase, Promotion increase`.

## Goals
- Import one Impact rating per person per cycle as a `perf-rating` reward.
- Import a promotion for every row with a non-zero `Promotion increase`.
- Preview before anything is written; safe to re-run the same file.

## Non-goals
- Bonus, stock and merit amounts are not stored.
- Not a roster sync: `Current Level` is never written onto the person directly.

## Approaches
1. **New "Rewards" import tab in Settings, modelled on `PromoImportFlow`** — chosen.
   Same pick → preview → done flow and bucketed preview the user already knows.
2. Extend `PromoImportFlow` to also accept this file — rejected: different
   columns and semantics would make one flow do two jobs.
3. Per-person import on the History tab — rejected: defeats bulk loading.

## Design
**Flow.** Settings gets a "Rewards" tab. The user picks a CSV and a **fiscal year**
(the sheet has no date column); every imported reward is dated September 1 of
that year (FY26 → Sep 1, 2026).

**Impact parsing.** Accept a number (`0, 70, 100, 140, 200`, optional `%`) or a
label, case-insensitive:

| Value | Label |
|---|---|
| 0 | Unsatisfactory |
| 70 | Needs Improvement |
| 100 | Successful |
| 140 | Outstanding |
| 200 | Transformational |

Blank Impact = no rating for that row (row can still carry a promotion).
Any other value = invalid.

**Promotion.** `Promotion increase` non-zero (after stripping `$`, `,`, `%`,
spaces) = promoted. `Current Level` is the **pre-promotion** level. The new level
is the level number + 1 (`L62 → L63`, bare `62 → L63`, matching existing
`normalizeLevel`). Career stage (`Person.careerStage`, e.g. M2) is tracked
separately and is not touched. A level that can't be parsed as a number makes the
row invalid. Saved as a `promotion` reward with the new level in `note`; then
`syncPersonLevelFromPromotions` runs for each promoted person.

**Matching.** `Employee` matched to people by alias, then full name
(case-insensitive), same as the promo import.

**Preview buckets.**
- Ratings to import
- Promotions to import (old level → new level)
- Former employees (checkbox to include, default on, as today)
- Already recorded — skipped: a `perf-rating` for that person in the same calendar
  year as the rewards date, or a `promotion` to the same level
- Not found
- Invalid (unrecognised Impact, non-numeric Promotion increase, or a promoted
  row whose Current Level isn't a number)

**History tab.**
- Rating rows display the label with the number, e.g. "Outstanding · 140".
  Legacy values that aren't one of the five show the number alone.
- The manual Add Reward form replaces the free 0–200 box with a five-option
  dropdown. Existing ratings with other values are left untouched.

## Left to the builder
- Column-name tolerance (e.g. `Impact rating`, `Promo increase`) in the row mapper.
- Help page entry for the new import.
- Shared impact-scale constant used by import, list display and form.
