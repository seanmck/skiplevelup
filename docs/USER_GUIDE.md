# Skip Level Up — User Guide

A self-serve walkthrough from first install to running twice-yearly talent discussions. You should hit "this is useful" in about ten minutes.

---

## Contents

1. [What this tool is for](#what-this-tool-is-for)
2. [Privacy](#privacy)
3. [Setup](#setup)
4. [Your first 10 minutes](#your-first-10-minutes)
5. [Importing your team](#importing-your-team)
6. [Daily and weekly use](#daily-and-weekly-use)
7. [Mid-year & end-of-year: Talent Discussion](#mid-year--end-of-year-talent-discussion)
8. [Settings & toggles](#settings--toggles)
9. [Backup & restore](#backup--restore)
10. [Concepts glossary](#concepts-glossary)
11. [FAQ / Troubleshooting](#faq--troubleshooting)

---

## What this tool is for

Skip Level Up is a private, local-only tool for senior leaders managing extended teams (typically 50–200 people across several layers).

It compounds small post-meeting inputs — a mood, a few notes, a follow-up — into rich relationship intelligence over time, so you can:

- **Walk into a 1:1 already prepared** in five minutes instead of thirty.
- **Notice patterns** (mood drift, slipping cadence, missed themes) before they become problems.
- **Run twice-yearly talent discussions** with cohort views, calibration meetings, and per-person detail in one place.

> **What it isn't:** a CRM, an HRIS, or a company-wide platform. It's a single-leader tool. There's no shared backend, no accounts, no sync.

---

## Privacy

All data lives in your browser's IndexedDB.

- Nothing is uploaded anywhere.
- No telemetry.
- No accounts.

> **Warning:** If you clear browser site data, you lose everything. Use **Backup & Restore** regularly — and *always* before doing anything that might wipe storage.

---

## Setup

You'll need Node.js 20+ and a terminal.

```bash
git clone <repo-url> skiplevelup
cd skiplevelup
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). No login, no config.

**Updating later:**

```bash
git pull && npm install && npm run dev
```

Your data persists across upgrades because it lives in IndexedDB, not in the source tree.

---

## Your first 10 minutes

A guided path from empty state to useful view.

### 1. Open the app

The Dashboard loads. It will be mostly empty — that's expected.

### 2. Add your team

Two ways:

- **CSV import** (recommended for >5 people)
  `Team → Import`. Paste or upload a CSV. See [Importing your team](#importing-your-team) for column format.
- **Manual add**
  `Team → Add person`. Quick for a handful or one-offs.

### 3. Set manager relationships

If your CSV had a `Direct Manager` column, this is already done. Otherwise:

- Go to `Org` and drag people under their managers, or
- Open a person and pick a manager from their **Profile** tab.

### 4. Capture one meeting

Pick someone you've recently met with. From their page, hit **Capture**. Log:

- Mood (1–5)
- A note or two
- Any follow-ups
- A theme

This is how the tool starts learning. Three or four captures and patterns start showing up.

### 5. Look at the Dashboard again

You'll now see "Recent" entries, anyone overdue, and a couple of attention nudges.

> **That's the loop.** Everything else builds on it.

---

## Importing your team

The People CSV importer at `Team → Import` reads these columns. **Header matching is case-insensitive and ignores extra whitespace** — don't worry about exact capitalization.

| Column | Required | Notes |
|---|:---:|---|
| `Employee Name` | yes | Display name. Used to match against other imports. |
| `Alias` | no | Short ID (e.g. email prefix). Optional but very useful for cross-import matching. |
| `Address Book Title` | no | Becomes the role/title field. |
| `Current Level` | no | Free-form. `L65`, `65`, `IC5`, `M6` all work — normalized for display. |
| `Career Stage` | no | Free-form. |
| `Months at MS` | no | Tenure at company in months. Used to derive a hire date. |
| `Months in Level` | no | Time in current level. Drives velocity and time-in-level analytics. |
| `Direct Manager` | no | Name of their manager. Importer matches by name and links them. |

> **Heads up:** Rows missing `Employee Name` are skipped silently. Everything else is best-effort — fields you don't supply just won't show up in views that need them.

### Other importers

| Importer | Where | Required columns |
|---|---|---|
| **Promotion history** | `Settings → Import promos` | `Employee Name` (or `Name` / `Alias`), `Date of Promotion` (or `Promotion Date` / `Date`), `New Level` (or `Level`) |
| **Talent discussion** | `Talent Discussion → Import` | `Employee Name`, `Retention Risk` (or `LiL`), `Tops/Bottoms`, `Promo Timeline`, plus narrative fields like `Strengths`, `Development Opportunities`, `Circles of Impact` |

---

## Daily and weekly use

### Dashboard

Your landing page. Surfaces:

- **Upcoming** — meetings on your calendar (if you've logged them).
- **Needs attention** — low recent mood, overdue 1:1s, stalled promotion velocity.
- **Recently captured** — meetings you've logged in the last few days.
- **Engagement distribution** — how mood is trending across the team.

Click any tile to drill in.

### Person view → **Prep** tab

The screen to open ten minutes before a 1:1. It pulls together:

- Mood trend (sparkline of recent captures)
- Open follow-ups they're waiting on you for
- Recent wins and rewards
- Themes you've covered together — and which you haven't
- Manager context (if they're your skip-skip)
- Personal notes you've left

**Other tabs on the same person:**

- `Profile` — editable role, level, manager, location, hire date.
- `History` — every captured meeting, reverse-chronological.

### Capturing a meeting

From a person's page, hit **Capture**. The whole thing is one screen — fill what's relevant, skip what isn't.

| Field | What it's for |
|---|---|
| **Mood** (1–5) | Your read on how they were today. |
| **Notes** | Free-form. The freshest thing in your head. |
| **Follow-ups** | Show on the Dashboard until you mark them done. |
| **Themes** | Tags from a controlled list (`Career`, `Project`, `Team`, `Personal`, …). Lets the Prep view tell you "haven't talked about Career in three months." |
| **Wins** | Small kudos worth remembering at promo time. |

> **Aim for under two minutes per capture.** Save it and move on.

### Roster — `Team`

Filterable directory of everyone. Each row shows a mood sparkline and a "days since last 1:1" indicator. Filter by manager, level, or team. Click anyone to land on their Prep view.

### Org structure — `Org`

Interactive tree.

- Drag people between managers to fix structure.
- Span-of-control numbers next to each manager.
- Useful for "who manages whom" lookups and spotting overloaded managers.

### Promotions Pipeline — `Promos`

Three tabs:

- **Review** — pick an upcoming promo cycle. See every candidate timed to that cycle, with their level, time-in-level vs. org average, recent rewards, and risk. Compare two side-by-side with the comparison toggle.
- **Schedule** — drag candidates between cycles to move their `Promo Timeline`.
- **History** — completed promotions over time.

---

## Mid-year & end-of-year: Talent Discussion

This is the heaviest feature, and the one that makes the most difference at calibration time.

> **Why "twice yearly":** The tool's cycle codes only accept `FY##Q2` (mid-year) and `FY##Q4` (end-of-year). That's the cadence it's built around.

Two views, both under `Talent Discussion` in the nav.

### Meeting Mode

Built for running a live calibration session with another leader.

**Layout:**

- **Cycle picker** at the top (e.g. `FY26Q2`).
- **Segment chip strip** — Tops, Bottoms, Stars, Other  |  Promos  |  Attrition Risks  |  Not yet discussed.
- **Agenda panel** on the left, **detail panel** on the right.

**How to drive it:**

1. Click a segment.
2. Walk through the people in the agenda.
3. Edit their record in the detail panel as the discussion happens.

> The detail panel saves continuously — there's no submit button. Use ← / → or the next / prev controls to step through.

**Slicers above the agenda:**

| Slicer | Effect |
|---|---|
| **Level direction** | Sort people inside each level group asc/desc. |
| **Manager** | Narrow to one manager's reports. |
| **Timeline** *(Promos segment only)* | Narrow to candidates targeting one promo cycle. |

**Segment meanings:**

- **Tops / Bottoms / Stars** — `talentCategory` from the active cycle's record.
- **Other** — anyone whose category isn't Tops, Bottoms, or Stars (the rest of the cohort).
- **Promos** — anyone with a `promoTimeline` set.
- **Attrition Risks** — `retentionRisk` is High or Medium.
- **Not yet discussed** — no record exists for this person in the active cycle.

### Team at a Glance

Cohort-level analytics. Every chart segment is clickable — the drawer shows the people in that bucket with their level and manager, and links straight into their Prep view.

**Summary tiles:**

- Total people
- Tops count
- Bottoms count
- High retention risk
- Promoted in the last 12 months

**Charts:**

| Chart | What it shows |
|---|---|
| **Level distribution** | How many people at each level. |
| **Level × risk heatmap** | Retention risk concentrations by level. |
| **Time in level** | Distribution of how long people have been at their current level. |
| **Tenure** | How long people have been at the company. |
| **Velocity mix** | Career-pace classification breakdown (see [glossary](#concepts-glossary)). |
| **Locations** | Top 10 + an "Other" rollup for the long tail. |

A **manager slicer** at the top of the page narrows everything to one manager's org.

---

## Settings & toggles

### Manager Review Mode

A toggle in the top-right header.

- **On:** strips people who manage others out of the cohort, and redacts certain manager-only fields across views.
- **Use case:** sharing your screen with a peer during calibration so you don't leak each other's data.

### Promo CSV import

`Settings → Import promos`. See [Importing your team](#importing-your-team).

### Theme

The app uses the "Cascade" warm/earthy palette. There's no light/dark toggle today.

---

## Backup & restore

`Settings → Backup` exports a JSON file with **all** your data — people, captures, talent discussions, follow-ups, themes, everything.

> **Warning:** This is the only way to migrate to a new browser or recover from a clear-site-data accident. Save it somewhere safe.

**Recommended cadence:**

- Export weekly.
- Always before browser updates, OS reinstalls, or any "let me clear my cache."

Restore reads the same JSON file back in.

---

## Concepts glossary

### Cycle

A half-year review window.

- Format: `FY26Q2` (mid-year) or `FY26Q4` (end-of-year).
- Cycles scope Talent Discussion records: each person can have one record per cycle.
- Each record holds a `talentCategory`, `retentionRisk`, and a bunch of narrative fields.

### Talent category

The Tops / Bottoms / Stars classification for the current cycle.

- Not historical — overwritten cycle-to-cycle.
- **Stars** are people you'd specifically call out as standout, separate from the broader Tops band.

### Retention risk

High / Medium / Low flag.

The "active" risk is the most recent talent-discussion record for the active cycle, falling back to the person's profile-level field if no cycle record exists.

### Promo timeline

The cycle a candidate is being considered for.

- Format: `YYYY-MM` (e.g. `2026-03`).
- Legacy `FY26 Q2` strings still readable.

### Velocity classification

Based on time at current level versus (a) the person's own historical promotion pace and (b) the org-wide average for that level.

| Classification | Meaning |
|---|---|
| **On track** | Inside both their own pace and the org average. |
| **Approaching** | Past their own pace OR past 80% of the org average; or 18–36 months at level when comparison data is sparse. |
| **Stalled** | Past 1.5× org average AND 2× their own pace; or 36+ months at level when comparison data is sparse. |
| **Possibly plateaued** | Same time-in-level signal as Stalled, but for L64+ levels where staying long is acceptable. |
| **New in level** | Under 18 months, or under half the org average. |

---

## FAQ / Troubleshooting

**My CSV import didn't show anyone.**
Check that the header row uses `Employee Name` (case-insensitive, but the words have to match). Rows without a name are silently skipped.

**Levels show up wrong in Velocity charts.**
Enter levels consistently. `65`, `L65`, and `IC5` all work, but mixing formats for the same person across imports can produce weird org-average comparisons.

**I cleared my browser data and lost everything.**
Without a backup, yes — local-only means local-only. Restore from your most recent export at `Settings → Backup → Restore`.

**Manager Review Mode hid someone I expected to see.**
Anyone referenced as someone else's manager is treated as a "reviewer" and stripped from the cohort. Toggle Review Mode off to see them again.

**The "Stalled" chip says someone is stalled but they're at L65 and I'm fine with it.**
That's what **Possibly plateaued** is for — L64+ are acceptable terminal levels, so the time-in-level signal gets reframed. If you're seeing Stalled instead of Possibly plateaued for an L64+ person, double-check that their level is actually entered (their Profile tab).

**Where do I file a bug?**
This is a private tool. Talk to whoever shared it with you.
