import { useState, useMemo, useEffect, useRef } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useLatestMoods } from '../../db/hooks/useMoods';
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

  const people = useActivePeople();
  const latestMoods = useLatestMoods();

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

            <button
              onClick={() => setShowAdd(true)}
              className="rounded-lg bg-walnut px-4 py-2 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
            >
              Add Person
            </button>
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

        {/* Org view controls */}
        {view === 'org' && filteredRoots.length > 0 && (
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
        <PersonListBody people={filteredPeople} latestMoods={latestMoods} />
      ) : (
        <OrgTreeBody
          roots={filteredRoots}
          latestMoods={latestMoods}
          expanded={expanded}
          onToggle={toggleNode}
        />
      )}

      {showAdd && <AddPersonFlow onClose={() => setShowAdd(false)} />}
    </div>
  );
}
