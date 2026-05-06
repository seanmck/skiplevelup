# Skip Level Up

A relationship intelligence tool for senior leaders managing extended teams. Skip Level Up helps you prepare for meaningful skip-level 1:1 meetings by consolidating each person's profile, engagement history, and conversation context into a single view — so you can show up prepared in 5 minutes, not 30.

## The Problem

Directors, VPs, and SVPs managing 50-200+ people lose critical context between infrequent conversations. Meeting notes live in scattered docs, mood trends go unnoticed, and follow-ups fall through the cracks. Skip Level Up fixes this by compounding small post-meeting inputs into rich, searchable relationship intelligence over time.

## Features

- **Prep View** — See everything you need before a 1:1: engagement trend, open follow-ups, recent wins, conversation themes covered (and not covered), manager context, and personal notes
- **Post-Meeting Capture** — Single-screen flow to log mood, notes, follow-ups, themes, and wins right after a meeting
- **Dashboard** — At-a-glance stats: upcoming meetings, people needing attention (low mood, overdue meetings, stalled velocity), engagement distribution across the team
- **Team Roster** — Filterable directory with mood sparklines, days-since-last-met indicators, and CSV import
- **Org Structure** — Interactive tree view with drag-and-drop manager assignment and span-of-control stats
- **Promotions Pipeline** — Track projected and completed promotions with drag-and-drop scheduling, velocity analytics, and CSV import
- **Talent Discussion** — Cycle-based review workspace with two views:
  - **Meeting Mode** — Run live calibration meetings with a segmented agenda (Tops, Bottoms, Stars, Other, Promos, Attrition Risks, Not yet discussed), per-person detail panel, and slicers for manager and promo timeline
  - **Team at a Glance** — Cohort analytics: level distribution, level × risk heatmap, time-in-level, tenure, velocity mix, and locations — every bucket clickable for a drill-down drawer
- **Velocity Analytics** — Per-person career pace classification (On track, Approaching, Stalled, Possibly plateaued for L64+) based on personal history vs. org averages
- **Manager Review Mode** — Header toggle that strips reviewers from the cohort and redacts manager-only fields, so the same app can be used in calibration sessions without leaking peer data
- **Talent Discussion Import** — Paste from Excel to bulk-import talent review data
- **Backup & Restore** — Full JSON export/import of all data

## Tech Stack

- **React 19** + **TypeScript** with **Vite 8**
- **Tailwind CSS 4** for styling
- **Dexie** (IndexedDB) for client-side storage — no backend required
- **React Router 7** for navigation

All data stays in your browser. No accounts, no servers, no data leaving your machine.

## Using the App

New here? Read the **[User Guide](docs/USER_GUIDE.md)** — a self-serve walkthrough from first install to running quarterly talent discussions.

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

## Project Structure

```
src/
├── app/                  # App shell, router, layout
├── db/                   # Dexie database schema, hooks, seed data, migrations
├── features/
│   ├── dashboard/        # Landing page with stats and alerts
│   ├── person-view/      # Person detail with Prep, Profile, History tabs
│   ├── capture/          # Post-meeting capture flow
│   ├── roster/           # Team directory
│   ├── import/           # CSV import
│   ├── org/              # Org chart tree view
│   ├── promos/           # Promotion pipeline (review, schedule, CSV import)
│   ├── talent-discussion/# Cycle-based reviews — Meeting Mode and import
│   ├── team-overview/    # "Team at a Glance" cohort analytics + drill-down
│   ├── velocity/         # Career progression analytics
│   ├── checkins/         # 1:1 logging
│   ├── followups/        # Open action items
│   ├── recent/           # Recently captured meetings
│   ├── upcoming/         # Upcoming meetings view
│   ├── overdue/          # Overdue meetings view
│   ├── former/           # Departed team members archive
│   ├── settings/         # App settings (incl. promo CSV import)
│   └── backup/           # Export/import
├── shared/               # Reusable components (Avatar, Drawer, Sparkline, MoodBadge, ManagerDataContext, etc.)
├── types/                # TypeScript type definitions
└── index.css             # Cascade design tokens + Tailwind theme
```

## License

Private — not licensed for redistribution.
