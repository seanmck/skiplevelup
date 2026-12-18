import { useEffect, useMemo, useState } from 'react';
import type { PlaygroundTreeNode } from './usePlaygroundData';
import { OUTLINE_DROP_ATTR, type OutlineDragState } from './PlaygroundTree';
import { mixFlagText, type HealthLimits, type ManagerHealth, type ScenarioHealth } from './playgroundHealth';

type HealthFilter = 'over' | 'under' | 'mix';

const SIGNAL = 'var(--color-signal)';
const AMBER = 'var(--color-amber-signal)';

function matchesFilter(h: ManagerHealth | undefined, f: HealthFilter): boolean {
  if (!h) return false;
  return f === 'mix' ? h.mixFlag !== null : h.spanFlag === f;
}

/* ═══════════════════════════════════════════════
   PlaygroundOutline — the whole org as an indented list, beside the canvas.
   Picks which team the canvas shows, and takes card drops to move people
   between teams that aren't on the canvas.
   ═══════════════════════════════════════════════ */

interface Props {
  roots: PlaygroundTreeNode[];
  /** The manager whose team is on the canvas; null = top level. */
  focusId: number | null;
  onFocus: (id: number | null) => void;
  /** Show a person on the canvas: focus their manager's team and highlight their card. */
  onReveal: (nodeId: number) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** A card drag in progress, if any. */
  drag: OutlineDragState | null;
  /** Row to pulse after someone was moved there (null = the Top level row). */
  flashId: number | null | undefined;
  health: ScenarioHealth;
  limits: HealthLimits;
}

interface Row {
  tn: PlaygroundTreeNode;
  depth: number;
  count: number;
}

export function PlaygroundOutline({
  roots, focusId, onFocus, onReveal, collapsed, onToggleCollapsed, drag, flashId, health, limits,
}: Props) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState<HealthFilter | null>(null);
  const [query, setQuery] = useState('');

  const index = useMemo(() => {
    const parent = new Map<number, number | null>();
    const counts = new Map<number, number>();
    const byId = new Map<number, PlaygroundTreeNode>();
    (function walk(nodes: PlaygroundTreeNode[], pid: number | null): number {
      let total = 0;
      for (const tn of nodes) {
        const id = tn.node.id!;
        byId.set(id, tn);
        parent.set(id, pid);
        const n = walk(tn.children, id);
        counts.set(id, n);
        total += 1 + n;
      }
      return total;
    })(roots, null);
    return { parent, counts, byId };
  }, [roots]);

  // Keep the focused team, and the path to it, open.
  useEffect(() => {
    if (focusId === null) return;
    setOpen(prev => {
      const next = new Set(prev);
      for (let id: number | null = focusId; id !== null; id = index.parent.get(id) ?? null) {
        if (next.has(id)) continue;
        next.add(id);
      }
      return next.size === prev.size ? prev : next;
    });
  }, [focusId, index]);

  const rows = useMemo(() => {
    const out: Row[] = [];
    (function walk(nodes: PlaygroundTreeNode[], depth: number) {
      for (const tn of nodes) {
        const id = tn.node.id!;
        out.push({ tn, depth, count: index.counts.get(id) ?? 0 });
        if (open.has(id)) walk(tn.children, depth + 1);
      }
    })(roots, 0);
    return out;
  }, [roots, open, index]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const out: PlaygroundTreeNode[] = [];
    for (const tn of index.byId.values()) {
      if (tn.node.label.toLowerCase().includes(q) || tn.node.role.toLowerCase().includes(q)) out.push(tn);
    }
    return out.sort((a, b) => a.node.label.localeCompare(b.node.label)).slice(0, 50);
  }, [query, index]);

  const draggedParent = drag ? index.parent.get(drag.draggedId) ?? null : undefined;

  /** Highlight managers with a flag, opening the outline down to each of them. */
  function toggleFilter(f: HealthFilter) {
    if (filter === f) { setFilter(null); return; }
    setFilter(f);
    setOpen(prev => {
      const next = new Set(prev);
      for (const [id, h] of health.managers) {
        if (!matchesFilter(h, f)) continue;
        for (let pid = index.parent.get(id) ?? null; pid !== null; pid = index.parent.get(pid) ?? null) next.add(pid);
      }
      return next;
    });
  }

  function toggleOpen(id: number) {
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  if (collapsed) {
    return (
      <div
        className="flex flex-shrink-0 flex-col items-center border-r border-rule py-3"
        style={{ width: '32px', background: 'var(--color-paper-2)' }}
      >
        <button
          onClick={onToggleCollapsed}
          title="Show org outline"
          className="rounded px-1.5 py-1 text-xs text-ink-2 hover:bg-paper transition-colors cursor-pointer"
        >
          ▸
        </button>
        <span
          className="cs-mono mt-3 select-none text-[10px] text-warm-gray"
          style={{ writingMode: 'vertical-rl', letterSpacing: '0.12em' }}
        >
          ORG
        </span>
      </div>
    );
  }

  const topIsTarget = drag?.targetId === null;
  const topFlash = flashId === null;

  return (
    <div
      className="flex flex-shrink-0 flex-col border-r border-rule"
      style={{ width: '260px', background: 'var(--color-paper-2)' }}
    >
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') setQuery(''); }}
          placeholder="Find a person…"
          className="min-w-0 flex-1 rounded-md border border-border bg-paper px-2.5 py-1.5 text-xs text-walnut placeholder:text-warm-gray/70 focus:border-gold focus:outline-none"
        />
        <button
          onClick={onToggleCollapsed}
          title="Hide org outline"
          className="rounded px-1.5 py-1 text-xs text-ink-2 hover:bg-paper transition-colors cursor-pointer"
        >
          ◂
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 text-[13px]">
        {matches ? (
          matches.length === 0 ? (
            <div className="px-2 py-3 text-xs italic text-warm-gray">No one matches “{query.trim()}”.</div>
          ) : (
            matches.map(tn => {
              const pid = index.parent.get(tn.node.id!) ?? null;
              const manager = pid !== null ? index.byId.get(pid)?.node.label : null;
              return (
                <button
                  key={tn.node.id}
                  onClick={() => { onReveal(tn.node.id!); setQuery(''); }}
                  className="block w-full rounded px-2 py-1.5 text-left hover:bg-paper transition-colors cursor-pointer"
                >
                  <div className="truncate text-walnut">{tn.node.label}</div>
                  <div className="truncate text-[11px] text-warm-gray">
                    {tn.node.role}{manager ? ` · ${manager}'s team` : ' · Top level'}
                  </div>
                </button>
              );
            })
          )
        ) : (
          <>
            <HealthSummary health={health} limits={limits} filter={filter} onToggle={toggleFilter} />

            <div
              {...{ [OUTLINE_DROP_ATTR]: 'top' }}
              onClick={() => onFocus(null)}
              className="mb-1 flex cursor-pointer items-center rounded px-2 py-1.5 transition-colors hover:bg-paper"
              style={rowStyle(focusId === null, topIsTarget, topFlash)}
            >
              <span className="cs-eyebrow">Top level</span>
              {topIsTarget && draggedParent !== null && (
                <span className="cs-mono ml-auto text-[10px] text-moss">move here</span>
              )}
            </div>

            {roots.length === 0 && (
              <div className="px-2 py-3 text-xs italic text-warm-gray">No people yet.</div>
            )}

            {rows.map(({ tn, depth }) => {
              const id = tn.node.id!;
              const isManager = tn.children.length > 0;
              const span = tn.children.length;
              const h = health.managers.get(id);
              const filtered = filter !== null && matchesFilter(h, filter);
              const isOpen = open.has(id);
              const isTarget = drag?.targetId === id;
              const isHypothetical = tn.node.sourcePersonId === null;
              return (
                <div
                  key={id}
                  {...{ [OUTLINE_DROP_ATTR]: id }}
                  onClick={() => (isManager ? onFocus(id) : onReveal(id))}
                  title={isManager ? `Focus on ${tn.node.label}'s team` : `Show ${tn.node.label}`}
                  className="flex cursor-pointer items-center gap-1.5 rounded py-1 pr-2 transition-colors hover:bg-paper"
                  style={{
                    paddingLeft: `${6 + depth * 14}px`,
                    ...(filtered ? { background: 'rgba(186,134,11,0.14)' } : {}),
                    ...rowStyle(focusId === id, isTarget, flashId === id),
                  }}
                >
                  <span
                    onClick={e => { if (isManager) { e.stopPropagation(); toggleOpen(id); } }}
                    className="inline-flex w-3 flex-shrink-0 justify-center text-[8px] text-warm-gray"
                    style={{ cursor: isManager ? 'pointer' : 'inherit' }}
                  >
                    {isManager && (
                      <span className={`inline-block transition-transform ${isOpen ? 'rotate-90' : ''}`}>▶</span>
                    )}
                  </span>
                  <span
                    className="truncate"
                    style={{
                      color: isManager || depth === 0 ? 'var(--color-walnut)' : 'var(--color-ink-2)',
                      fontWeight: focusId === id ? 600 : 400,
                    }}
                  >
                    {tn.node.label}
                  </span>
                  {isHypothetical && (
                    <span className="cs-mono flex-shrink-0 rounded px-1 text-[8px] uppercase"
                      style={{ background: 'var(--color-mist)', color: 'var(--color-paper)', letterSpacing: '0.08em' }}>
                      New
                    </span>
                  )}
                  {(isManager || isTarget) && (
                    <span className="cs-mono ml-auto flex flex-shrink-0 items-center gap-1 pl-2 text-[11px]"
                      title={h ? healthTitle(h, limits) : undefined}>
                      {h?.mixFlag && <span style={{ color: AMBER }}>◐</span>}
                      {h?.spanFlag === 'over' && <span style={{ color: SIGNAL }}>▲</span>}
                      {h?.spanFlag === 'under' && <span style={{ color: AMBER }}>▼</span>}
                      <span style={{
                        color: isTarget ? 'var(--color-moss)'
                          : h?.spanFlag === 'over' ? SIGNAL
                          : h?.spanFlag === 'under' ? AMBER
                          : 'var(--color-warm-gray)',
                      }}>
                        {isTarget && draggedParent !== id ? `${span} → ${span + 1}` : span}
                      </span>
                    </span>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

function rowStyle(isFocus: boolean, isTarget: boolean, isFlash: boolean): React.CSSProperties {
  if (isTarget) {
    return { background: 'rgba(63,93,74,0.12)', boxShadow: 'inset 0 0 0 2px var(--color-moss)' };
  }
  if (isFlash) {
    return { background: 'var(--color-paper)', boxShadow: 'inset 0 0 0 2px var(--color-gold)', transition: 'box-shadow 0.3s' };
  }
  if (isFocus) {
    return { background: 'var(--color-paper)', boxShadow: 'inset 3px 0 0 var(--color-gold)' };
  }
  return {};
}

/** Hover text for a manager row: their span, and any flags in words. */
function healthTitle(h: ManagerHealth, limits: HealthLimits): string {
  const parts = [`${h.span} direct ${h.span === 1 ? 'report' : 'reports'}`];
  if (h.spanFlag === 'over') parts.push(`more than ${limits.maxSpan}`);
  if (h.spanFlag === 'under') parts.push(`fewer than ${limits.minSpan}`);
  if (h.mixFlag) parts.push(mixFlagText(h.mixFlag));
  return parts.join(' · ');
}

/** Scenario-wide numbers, and one clickable line per kind of flag. */
function HealthSummary({ health, limits, filter, onToggle }: {
  health: ScenarioHealth;
  limits: HealthLimits;
  filter: HealthFilter | null;
  onToggle: (f: HealthFilter) => void;
}) {
  const lines: { key: HealthFilter; mark: string; color: string; text: string; n: number }[] = [
    { key: 'over', mark: '▲', color: SIGNAL, n: health.overCount, text: `over ${limits.maxSpan} reports` },
    { key: 'under', mark: '▼', color: AMBER, n: health.underCount, text: `under ${limits.minSpan} reports` },
    { key: 'mix', mark: '◐', color: AMBER, n: health.mixCount, text: 'uneven level mix' },
  ];
  const shown = lines.filter(l => l.n > 0);

  return (
    <div className="mb-2 rounded-md border border-border px-2.5 py-2 text-xs" style={{ background: 'var(--color-paper)' }}>
      <div className="cs-eyebrow mb-1">Scenario health</div>
      <div className="text-ink-2">
        {health.avgSpan === null ? 'No managers yet' : (
          <>Avg span <b className="text-walnut">{health.avgSpan}</b> · {health.managers.size} {health.managers.size === 1 ? 'manager' : 'managers'}</>
        )}
      </div>
      <div className="mt-1 space-y-px">
        {shown.length === 0 ? (
          health.managers.size > 0 && <div className="text-moss">No flags</div>
        ) : shown.map(l => (
          <button
            key={l.key}
            onClick={() => onToggle(l.key)}
            title={filter === l.key ? 'Clear highlight' : 'Highlight these in the outline'}
            className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left transition-colors hover:bg-paper-2 cursor-pointer"
            style={filter === l.key ? { background: 'rgba(186,134,11,0.14)' } : undefined}
          >
            <span style={{ color: l.color }}>{l.mark}</span>
            <span className="text-walnut">{l.n} {l.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
