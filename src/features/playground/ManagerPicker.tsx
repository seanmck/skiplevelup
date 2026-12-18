import { useMemo, useRef, useState, useId } from 'react';
import type { PlaygroundNode } from '../../types';
import { subtreeIds } from './usePlaygroundData';

const MAX_RESULTS = 8;
const TOP_LEVEL = 'top-level' as const;

type Option =
  | { kind: typeof TOP_LEVEL }
  | { kind: 'node'; node: PlaygroundNode };

interface Props {
  node: PlaygroundNode;
  allNodes: PlaygroundNode[];
  /** Called with the chosen manager's node id, or null for top-level. */
  onPick: (newParentNodeId: number | null) => void;
}

/**
 * "Reports to" field: shows the current manager and, on demand, a searchable list of
 * everyone this person could report to. The person and everyone under them are left
 * out so a pick can never create a loop.
 */
export function ManagerPicker({ node, allNodes, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const currentManager = node.parentNodeId !== null
    ? allNodes.find((n) => n.id === node.parentNodeId) ?? null
    : null;

  const candidates = useMemo(() => {
    const excluded = subtreeIds(node.id!, allNodes);
    return allNodes
      .filter((n) => n.id !== undefined && !excluded.has(n.id) && n.id !== node.parentNodeId)
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [node.id, node.parentNodeId, allNodes]);

  const options: Option[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = candidates
      .filter((n) => !q || n.label.toLowerCase().includes(q) || n.role.toLowerCase().includes(q))
      .slice(0, MAX_RESULTS)
      .map((n): Option => ({ kind: 'node', node: n }));
    const showTopLevel = node.parentNodeId !== null
      && (!q || 'no manager top-level'.includes(q));
    return showTopLevel ? [{ kind: TOP_LEVEL }, ...matches] : matches;
  }, [candidates, query, node.parentNodeId]);

  function begin() {
    setQuery('');
    setActive(0);
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function cancel() {
    setOpen(false);
    setQuery('');
  }

  function choose(opt: Option) {
    setOpen(false);
    setQuery('');
    onPick(opt.kind === TOP_LEVEL ? null : opt.node.id!);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = options[active];
      if (opt) choose(opt);
    } else if (e.key === 'Escape') {
      // Close the list without letting the drawer's Escape handler close the drawer.
      e.preventDefault();
      e.nativeEvent.stopImmediatePropagation();
      cancel();
    }
  }

  return (
    <div>
      <label className="cs-eyebrow block mb-1.5" htmlFor={open ? `${listId}-input` : undefined}>
        Reports to
      </label>

      {!open ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-cream px-3 py-2">
          <div className="min-w-0">
            {currentManager ? (
              <>
                <div className="text-sm text-walnut truncate">{currentManager.label}</div>
                <div className="text-[11px] text-warm-gray truncate">{currentManager.role}</div>
              </>
            ) : (
              <div className="text-sm italic text-warm-gray">No manager (top-level)</div>
            )}
          </div>
          <button
            type="button"
            onClick={begin}
            className="shrink-0 rounded px-2 py-1 text-xs font-medium text-walnut hover:bg-cream-card transition-colors"
          >
            Change
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-gold bg-cream">
          <input
            id={`${listId}-input`}
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={options[active] ? `${listId}-opt-${active}` : undefined}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
            placeholder="Search by name or role…"
            className="w-full rounded-t-lg bg-transparent px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:outline-none"
          />
          <ul id={listId} role="listbox" className="border-t border-border py-1 max-h-72 overflow-auto">
            {options.length === 0 && (
              <li className="px-3 py-2 text-xs italic text-warm-gray">No one matches “{query}”.</li>
            )}
            {options.map((opt, i) => (
              <li
                key={opt.kind === TOP_LEVEL ? TOP_LEVEL : opt.node.id}
                id={`${listId}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); choose(opt); }}
                className="cursor-pointer px-3 py-1.5"
                style={{ background: i === active ? 'var(--color-cream-card)' : undefined }}
              >
                {opt.kind === TOP_LEVEL ? (
                  <div className="text-sm italic text-warm-gray">No manager (top-level)</div>
                ) : (
                  <>
                    <div className="text-sm text-walnut truncate">{opt.node.label}</div>
                    <div className="text-[11px] text-warm-gray truncate">{opt.node.role}</div>
                  </>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-border px-3 py-1.5">
            <span className="text-[10px] text-warm-gray">
              ↑↓ to move · Enter to choose
              {candidates.length > MAX_RESULTS && !query && ' · type to narrow'}
            </span>
            <button
              type="button"
              onClick={cancel}
              className="text-[11px] font-medium text-warm-gray hover:text-walnut"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
