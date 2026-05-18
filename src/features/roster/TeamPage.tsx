import { useState, useMemo, useEffect, useRef } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLatestMoods } from '../../db/hooks/useMoods';
import { useDistinctTagValues, addTag } from '../../db/hooks/useTags';
import { PersonListBody } from './PersonList';
import { OrgTreeBody, buildTree, collectAllIds, collectIdsAtDepth, type TreeNode } from '../org/OrgTree';
import { AddPersonFlow } from './AddPersonFlow';

type ViewMode = 'list' | 'org';

function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  const result: TreeNode[] = [];
  for (const node of nodes) {
    const filteredChildren = filterTree(node.children, query);
    const selfMatches =
      node.person.name.toLowerCase().includes(query) ||
      node.person.role.toLowerCase().includes(query) ||
      (node.person.team ?? '').toLowerCase().includes(query);
    if (selfMatches || filteredChildren.length > 0) {
      result.push({ person: node.person, children: filteredChildren });
    }
  }
  return result;
}

export function TeamPage() {
  const [view, setView] = useState<ViewMode>(
    () => (localStorage.getItem('team-view-mode') as ViewMode) ?? 'list'
  );
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [tagInput, setTagInput] = useState('');
  const [tagApplied, setTagApplied] = useState<string | null>(null);

  const people = useActivePeople();
  const latestMoods = useLatestMoods();
  const existingTags = useDistinctTagValues();

  const query = search.trim().toLowerCase();

  const filteredPeople = useMemo(
    () => query ? people.filter((p) =>
      p.name.toLowerCase().includes(query) ||
      p.role.toLowerCase().includes(query) ||
      (p.team ?? '').toLowerCase().includes(query)
    ) : people,
    [people, query]
  );

  const roots = useMemo(() => buildTree(people), [people]);
  const filteredRoots = useMemo(
    () => query ? filterTree(roots, query) : roots,
    [roots, query]
  );

  // Org tree expand/collapse state
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const defaultsApplied = useRef(false);

  useEffect(() => {
    if (roots.length > 0 && !defaultsApplied.current) {
      setExpanded(collectIdsAtDepth(roots, 2));
      defaultsApplied.current = true;
    }
  }, [roots]);

  function toggleNode(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function switchView(v: ViewMode) {
    setView(v);
    localStorage.setItem('team-view-mode', v);
  }

  function togglePerson(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    const visibleIds = filteredPeople
      .map((p) => p.id)
      .filter((id): id is number => id !== undefined);
    const allSelected = visibleIds.every((id) => selected.has(id));
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(visibleIds));
    }
  }

  function exitSelectMode() {
    setSelecting(false);
    setSelected(new Set());
    setTagInput('');
    setTagApplied(null);
  }

  async function handleApplyTag() {
    const value = tagInput.trim();
    if (!value || selected.size === 0) return;
    for (const personId of selected) {
      await addTag(personId, value);
    }
    setTagApplied(value);
    setTagInput('');
    setSelected(new Set());
    setTimeout(() => setTagApplied(null), 2500);
  }

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold text-walnut">Team</h1>
            <p className="mt-1 text-sm text-warm-gray">
              {people.length} people{view === 'org' && roots.length > 0 ? ` \u00b7 ${roots.length} top-level` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* View toggle */}
            <div className="flex overflow-hidden rounded-lg border border-border">
              <button
                onClick={() => switchView('list')}
                className={`px-3 py-2 text-sm font-medium transition-colors ${
                  view === 'list'
                    ? 'bg-walnut text-cream'
                    : 'bg-cream-card text-walnut hover:bg-cream'
                }`}
              >
                List
              </button>
              <button
                onClick={() => switchView('org')}
                className={`px-3 py-2 text-sm font-medium transition-colors ${
                  view === 'org'
                    ? 'bg-walnut text-cream'
                    : 'bg-cream-card text-walnut hover:bg-cream'
                }`}
              >
                Org
              </button>
            </div>

            {!selecting ? (
              <>
                <button
                  onClick={() => { setSelecting(true); switchView('list'); }}
                  className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
                >
                  Select
                </button>
                <button
                  onClick={() => setShowAdd(true)}
                  className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
                >
                  Add Person
                </button>
              </>
            ) : (
              <button
                onClick={exitSelectMode}
                className="rounded-lg border border-border bg-cream-card px-4 py-2 text-sm font-medium text-walnut hover:border-gold transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        {/* Search */}
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, role, or team..."
          className="mt-4 w-full rounded-lg border border-border bg-cream-card px-4 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none transition-colors"
        />

        {/* Select all / count bar */}
        {selecting && view === 'list' && (
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-xs font-medium text-walnut hover:text-gold transition-colors"
              style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
            >
              {filteredPeople.every((p) => p.id !== undefined && selected.has(p.id)) && filteredPeople.length > 0
                ? 'Deselect all'
                : 'Select all'}
            </button>
            {selected.size > 0 && (
              <span className="text-xs text-warm-gray">
                {selected.size} selected
              </span>
            )}
          </div>
        )}

        {/* Org view controls */}
        {view === 'org' && filteredRoots.length > 0 && !selecting && (
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setExpanded(collectAllIds(filteredRoots))}
              className="rounded-lg border border-border bg-cream-card px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
            >
              Expand All
            </button>
            <button
              onClick={() => setExpanded(new Set())}
              className="rounded-lg border border-border bg-cream-card px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
            >
              Collapse All
            </button>
          </div>
        )}
      </div>

      {view === 'list' ? (
        <PersonListBody
          people={filteredPeople}
          latestMoods={latestMoods}
          selectable={selecting}
          selected={selected}
          onToggle={togglePerson}
        />
      ) : (
        <OrgTreeBody
          roots={filteredRoots}
          latestMoods={latestMoods}
          expanded={expanded}
          onToggle={toggleNode}
        />
      )}

      {showAdd && <AddPersonFlow onClose={() => setShowAdd(false)} />}

      {/* Floating tag action bar */}
      {selecting && selected.size > 0 && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-lg px-5 py-3 shadow-lg"
          style={{
            background: 'var(--color-ink)',
            color: 'var(--color-paper)',
            zIndex: 50,
          }}
        >
          <span className="cs-mono text-[12px]" style={{ letterSpacing: '0.1em' }}>
            {selected.size} selected
          </span>
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleApplyTag()}
            placeholder="Tag…"
            list="bulk-tag-suggestions"
            className="cs-mono px-3 py-1.5 text-[12px] rounded"
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.3)',
              color: 'var(--color-paper)',
              width: '160px',
              outline: 'none',
            }}
          />
          <datalist id="bulk-tag-suggestions">
            {existingTags.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          <button
            type="button"
            onClick={handleApplyTag}
            disabled={!tagInput.trim()}
            className="cs-mono text-[11px] px-4 py-1.5 rounded"
            style={{
              background: tagInput.trim() ? 'var(--color-moss)' : 'rgba(255,255,255,0.1)',
              color: 'var(--color-paper)',
              border: 'none',
              cursor: tagInput.trim() ? 'pointer' : 'default',
              opacity: tagInput.trim() ? 1 : 0.5,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
            }}
          >
            Apply Tag
          </button>
        </div>
      )}

      {/* Success toast */}
      {tagApplied && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 cs-mono text-[12px] px-4 py-2.5 rounded-lg shadow-lg"
          style={{
            background: 'var(--color-moss)',
            color: 'var(--color-paper)',
            zIndex: 51,
            letterSpacing: '0.1em',
          }}
        >
          Tag "{tagApplied}" applied ✓
        </div>
      )}
    </div>
  );
}
