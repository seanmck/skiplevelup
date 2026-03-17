# Skip Level Up

A relationship intelligence tool for senior leaders managing extended teams. Skip Level Up helps you prepare for meaningful skip-level 1:1 meetings by consolidating each person's profile, engagement history, and conversation context into a single view — so you can show up prepared in 5 minutes, not 30.

## The Problem

Directors, VPs, and SVPs managing 50-200+ people lose critical context between infrequent conversations. Meeting notes live in scattered docs, mood trends go unnoticed, and follow-ups fall through the cracks. Skip Level Up fixes this by compounding small post-meeting inputs into rich, searchable relationship intelligence over time.

## Features

- **Prep View** — See everything you need before a 1:1: engagement trend, open follow-ups, recent wins, conversation themes covered (and not covered), manager context, and personal notes
- **Post-Meeting Capture** — 5-step guided flow to log mood, notes, follow-ups, themes, and wins right after a meeting
- **Dashboard** — At-a-glance stats: upcoming meetings, people needing attention (low mood, overdue meetings), engagement distribution across the team
- **Team Roster** — Filterable directory with mood sparklines, days-since-last-met indicators, and CSV import
- **Org Structure** — Interactive tree view with drag-and-drop manager assignment and span-of-control stats
- **Promotions Pipeline** — Track projected and completed promotions with drag-and-drop scheduling and velocity analytics
- **Talent Discussion Import** — Paste from Excel to bulk-import talent review data
- **Backup & Restore** — Full JSON export/import of all data

## Tech Stack

- **React 19** + **TypeScript** with **Vite 8**
- **Tailwind CSS 4** for styling
- **Dexie** (IndexedDB) for client-side storage — no backend required
- **React Router 7** for navigation

All data stays in your browser. No accounts, no servers, no data leaving your machine.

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
├── app/            # App shell, router, layout
├── db/             # Dexie database schema, hooks, seed data, migrations
├── features/
│   ├── dashboard/  # Landing page with stats and alerts
│   ├── person-view/# Person detail with Prep, Profile, History tabs
│   ├── capture/    # Post-meeting capture flow
│   ├── roster/     # Team directory
│   ├── import/     # CSV import
│   ├── org/        # Org chart tree view
│   ├── promos/     # Promotion pipeline
│   ├── talent-discussion/ # Talent review import
│   ├── velocity/   # Career progression analytics
│   ├── upcoming/   # Upcoming meetings view
│   ├── overdue/    # Overdue meetings view
│   ├── former/     # Departed team members archive
│   └── backup/     # Export/import
├── shared/         # Reusable components (Avatar, Sparkline, MoodBadge, etc.)
├── types/          # TypeScript type definitions
└── index.css       # Tailwind theme configuration
```

## License

Private — not licensed for redistribution.
