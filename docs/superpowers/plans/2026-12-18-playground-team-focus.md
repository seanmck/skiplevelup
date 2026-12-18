# Playground team focus — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open playground scenarios on a readable, team-focused canvas with a collapsible org outline.

**Architecture:** The editor page owns `focusId` (`number | null`, null = Top level). `PlaygroundTree` renders only the focused node (or all roots) and is remounted with `key={focusId}` so in-place expansion, manual positions and zoom reset on every focus change. A new `PlaygroundOutline` renders the full tree, drives focus, and acts as a drop target for canvas drags (hit-tested via `data-outline-drop` attributes from the tree's existing `elementsFromPoint` loop).

**Tech Stack:** React 19, TypeScript, Dexie (`useLiveQuery`), Tailwind v4 tokens. No test runner in this repo: verification is `npx tsc -b`, `npm run lint`, `npm run build`, and driving the dev server in a browser.

**Spec:** `docs/superpowers/specs/2026-12-18-playground-team-focus-design.md`

## Global Constraints

- No data-model changes; `PlaygroundNode` unchanged.
- Counts everywhere = total people under a manager (`countDescendants`).
- In-place expansion resets on focus change.
- Drop onto a collapsed manager does not expand it; the target pulses (gold highlight ring, `HIGHLIGHT_MS`).
- Outline collapsed state persists in `localStorage['playground.outlineCollapsed']`.
- Opening a scenario starts at Top level (builder's call: if there is exactly one root, start focused on it).

## Review Focus

1. Focused node deleted (drawer Remove) or moved under its own former report: focus must fall back (to Top level) without a blank canvas.
2. Dropping a card on an outline row that is itself or its descendant: must be refused (no cycles), including collapsed descendants not on canvas.
3. A stale `focusRequest` must not re-fire when the tree remounts on focus change (editor clears it via `onFocusRequestHandled`).
4. Outline collapsed: the Top-level drop target and outline drops simply aren't available; drawer picker still works.
5. Empty scenario (no nodes): outline shows empty state, canvas shows existing empty message, Add person still works.

---

### Task 1: Canvas focus model (`PlaygroundTree.tsx`, `useCanvasTransform.ts`)

**Interfaces — Produces:**
- `PlaygroundTree` props add: `focusId: number | null`, `onFocus(id: number | null): void`, `onFocusRequestHandled(): void`, `onOutlineDrag(state: OutlineDragState | null): void`, `onOutlineDrop(nodeId: number, targetId: number | null): void` (null = top level).
- `export interface OutlineDragState { draggedId: number; targetId: number | null | undefined }` (`undefined` = not over a row; `null` = over "Top level").
- Outline rows/drop zones are marked `data-outline-drop="<id>"` or `data-outline-drop="top"`.
- `fitToView(w, h, ox, oy, opts?: { minScale?: number; maxScale?: number })`.

- [ ] Replace `collapsed` with `expanded: Set<number>`; a node's children are visible iff `id === focusId || expanded.has(id)`. Canvas roots = `[focusNode]` or all roots.
- [ ] Card footer: focus root shows "N people"; other managers show `▸/▾ N people` toggle + `Focus →` button (calls `onFocus`). Remove old badge and Collapse/Expand button.
- [ ] Initial fit clamps to `{ minScale: 0.7, maxScale: 1 }`; FIT button keeps old behaviour.
- [ ] "↑ <parent name>" / "↑ Top level" pill at top centre when `focusId !== null`.
- [ ] Move-drag hit-tests `[data-outline-drop]` before cards; reports via `onOutlineDrag`; on drop calls `onOutlineDrop` unless the target is in `subtreeIds(dragged)`. Card drops onto a not-open manager pulse that manager.
- [ ] `focusRequest`: if the node is visible → relayout, centre, highlight; else if its parent is visible → highlight parent; then `onFocusRequestHandled()`. No ancestor auto-expansion.
- [ ] Verify: `npx tsc -b` clean.

### Task 2: Outline (`PlaygroundOutline.tsx`, new)

**Interfaces — Consumes:** `OutlineDragState` from Task 1. **Produces:** `PlaygroundOutline` with props `roots`, `focusId`, `onFocus(id|null)`, `onReveal(nodeId)` (focus the node's manager and highlight it), `collapsed`, `onToggleCollapsed()`, `drag: OutlineDragState | null`, `flashId: number | null | 'top'`, `photoMap`.

- [ ] Search box (name + role, case-insensitive substring) → flat result list; click → `onReveal`.
- [ ] Indented tree with total counts; "Top level" row (focus null, drop target `top`); focus row highlighted; ancestors of focus auto-opened.
- [ ] Row click: manager → `onFocus(id)`; non-manager → `onReveal(id)`. Twisty toggles outline open state only.
- [ ] Drop-target styling + `count → count + moved` hint when `drag.targetId` matches; flash styling for `flashId`.
- [ ] Collapsed rail (~28px) with expand button.
- [ ] Verify: `npx tsc -b` clean.

### Task 3: Editor page wiring and slim header (`PlaygroundEditorPage.tsx`)

- [ ] State: `focusId` (initial per Global Constraints once nodes load), effective focus falls back to null if the node is missing; `outlineCollapsed` persisted; `outlineDrag`; `flashId` with timeout.
- [ ] Slim bar: `← Scenarios` · click-to-rename name · breadcrumb (Top level › … › focus, segments clickable) · people count · `+ Add person` (parent = focus).
- [ ] Body: flex row filling the viewport height: outline + `<PlaygroundTree key={focusId ?? 'top'} …>`.
- [ ] Drawer reparent → `focusRequest` + flash outline row of new parent.
- [ ] Verify: `npx tsc -b && npm run lint && npm run build`; drive dev server: open scenario, focus a team, expand in place, drag to outline row, drawer reparent, search, collapse outline, reload (outline state persists).
- [ ] Commit.
