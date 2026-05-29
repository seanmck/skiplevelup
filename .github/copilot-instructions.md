# Copilot Instructions — Skip Level Up

## Build & Lint

```bash
npm run dev          # Vite dev server
npm run build        # tsc -b && vite build
npm run lint         # eslint .
```

No test framework is configured. There are no unit or integration tests.

## Architecture

**Client-only SPA** — React 19 + TypeScript + Vite 8. All data lives in the browser via IndexedDB (Dexie). No backend, no API calls, no auth. The app is a relationship intelligence tool for senior leaders managing extended teams.

### Data layer

- **Dexie database** (`src/db/database.ts`) — single `SkipLevelDB` instance with 10 tables: `people`, `notes`, `moods`, `followUps`, `wins`, `rewards`, `reviews`, `themeCoverage`, `talentDiscussions`, `tags`. Schema versions are declared inline in the constructor (currently v1–v5).
- **Custom hooks** (`src/db/hooks/`) — thin wrappers around `useLiveQuery` from `dexie-react-hooks`. Every hook returns `[] | Map` as a default when the query hasn't resolved yet. Use this pattern for new data hooks:
  ```ts
  export function useFoo() {
    return useLiveQuery(() => db.foos.toArray()) ?? [];
  }
  ```
- **Migrations** (`src/db/migrations.ts`) — app-level data migrations tracked via `localStorage` key `skiplevelup-migrations`. These run at startup after `seedDatabase()`. Add new migrations as additional `if (!done.has('name'))` blocks.
- **No seed data** — `seed.ts` only cleans up legacy seed data from earlier development. The app starts empty; users import via CSV or manual entry.

### Routing & layout

- **React Router 7** with `createBrowserRouter` (`src/app/routes.tsx`). All routes are flat children of a single `<Layout />` wrapper.
- **Layout** (`src/app/Layout.tsx`) — fixed 210px sidebar + scrollable main area. The sidebar computes badge counts (overdue/upcoming meetings) from live Dexie queries.
- **ManagerDataProvider** wraps the entire app (`src/app/App.tsx`). It powers the "Manager Review" toggle that redacts peer-sensitive data when the app is shown in calibration meetings. Use `useIsRedacted(personId)` to check if a person's manager-only fields should be hidden.

### Feature modules

Each feature lives in `src/features/<name>/` and is self-contained (page component, sub-components, local hooks, helpers). Features are never imported by other features — only by the router. Shared cross-feature components live in `src/shared/`.

### Fiscal year & cycle conventions

The app uses Microsoft-style fiscal years (July–June). FY26 = Jul 2025–Jun 2026.

- **Talent review cycles** use Q2 and Q4 only. Cycle labels look like `FY26Q2`.
- **Promo timelines** stored as either `FY27Q1` or `yyyy-MM` format. Both are supported via `parsePromoTimeline()` in `src/features/promos/promoTimeline.ts`.
- **Quarter-to-month mapping**: Q1=Sep, Q2=Dec, Q3=Mar, Q4=Jun (end-month of each quarter).
- The active cycle is persisted in `localStorage` (`skipleveldb.activeCycle`) and synced across tabs via a custom event.

### Talent discussion segments

People are classified into overlapping segments for meeting agendas: Tops, Bottoms, Stars, Promos, Attrition Risks, Other, Not yet discussed. Classification logic is in `src/features/talent-discussion/segments.ts`. A person can appear in multiple segments (e.g., both "Tops" and "Promos").

## Styling

- **Tailwind CSS 4** via `@tailwindcss/vite` plugin (no PostCSS config needed).
- **"Cascade" design system** — custom CSS primitives prefixed with `cs-` defined in `src/index.css`. Key primitives:
  - `cs-display` — display/heading font (National Park → DM Serif fallback)
  - `cs-eyebrow` — uppercase mono labels
  - `cs-mono` — monospace with tabular numbers
  - `cs-rule` / `cs-rule-soft` — horizontal dividers
  - `cs-card` — bordered card on paper background
  - `cs-chip` / `cs-chip-{moss,cedar,mist,signal,sky}` — status/tag chips
  - `cs-stamp` — rubber-stamp annotation style
  - `cs-portrait` / `cs-portrait-{sm,md}` — avatar containers
  - `cs-nav-item` — sidebar navigation links
- **Color palette** — semantic names: `paper` (warm cream bg), `ink` (dark green-black), `moss` (green accent), `cedar` (brown), `mist` (grey-green), `sky` (blue), `signal` (red/alert). Use `var(--color-<name>)` or Tailwind's `bg-<name>`, `text-<name>`.
- Prefer Cascade primitives (`cs-*` classes) over raw Tailwind for structural elements. Use Tailwind for spacing, layout, and one-off adjustments.

## Key conventions

- **TypeScript strict mode** with `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, and `erasableSyntaxOnly` enabled.
- **Levels** are stored as bare strings (e.g., `"60"`, `"L63"`, `"IC5"`). Use `levelLabel()` from `segments.ts` to normalize for display (bare numbers get an `L` prefix).
- **Person IDs** are auto-increment numbers (`++id` in Dexie). All relational fields (`personId`, `managerId`) reference these.
- **Date handling** — Dexie stores `Date` objects natively. No date library is used; raw `Date` and `getTime()` comparisons throughout.
- PRD documents live in `prds/`, design specs in `docs/superpowers/specs/`, and implementation plans in `docs/superpowers/plans/`.
