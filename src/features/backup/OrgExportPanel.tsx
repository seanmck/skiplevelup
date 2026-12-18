import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Person } from '../../types';
import { buildOrgExport, collectOrgChain, downloadOrgExport } from './orgExport';

const EMPTY_PEOPLE: Person[] = [];

export function OrgExportPanel() {
  const livePeople = useLiveQuery(() => db.people.toArray());
  const allPeople = livePeople ?? EMPTY_PEOPLE;
  const [managerId, setManagerId] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const peopleById = useMemo(() => {
    const m = new Map<number, { id: number; name: string }>();
    for (const p of allPeople) {
      if (p.id !== undefined) m.set(p.id, { id: p.id, name: p.name });
    }
    return m;
  }, [allPeople]);

  const managerOptions = useMemo(() => {
    const ids = new Set<number>();
    for (const p of allPeople) {
      if (p.managerId !== undefined) ids.add(p.managerId);
    }
    return Array.from(ids)
      .map((id) => peopleById.get(id))
      .filter((m): m is { id: number; name: string } => m !== undefined)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allPeople, peopleById]);

  const reports = useMemo(
    () =>
      managerId !== null
        ? collectOrgChain(managerId, allPeople).filter((p) => p.id !== managerId)
        : [],
    [managerId, allPeople],
  );

  const previewNames = reports.slice(0, 8).map((p) => p.name);
  const remainingCount = Math.max(0, reports.length - previewNames.length);

  const selectedManager = managerId !== null ? peopleById.get(managerId) : undefined;

  async function handleExport() {
    if (managerId === null || !selectedManager) return;
    setStatus(null);
    setError(null);
    try {
      const data = await buildOrgExport(managerId);
      downloadOrgExport(data, selectedManager.name);
      setStatus(
        `Exported ${data.people.length} ${data.people.length === 1 ? 'person' : 'people'} (${data.rewards.length} reward records, ${data.talentDiscussions?.length ?? 0} talent discussions, ${data.reviews.length} Connects).`,
      );
    } catch {
      setError('Failed to build org export.');
    }
  }

  return (
    <div>
      <h2 className="mb-1 text-xl font-bold text-walnut">Share with Manager</h2>
      <p className="mb-5 text-sm text-warm-gray">
        Export objective HR-style data for a manager's full org chain so they can run their own copy
        of Skip Level Up, along with talent-discussion content, retention risk, and Connect history.
        1:1 notes and personal context stay local.
      </p>

      {status && <p className="mb-4 text-sm text-sage">{status}</p>}
      {error && <p className="mb-4 text-sm text-terracotta">{error}</p>}

      <div className="mb-5">
        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Manager
        </label>
        <select
          value={managerId ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            setManagerId(v === '' ? null : Number(v));
            setStatus(null);
            setError(null);
          }}
          className="w-full rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none"
        >
          <option value="">Select a manager…</option>
          {managerOptions.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {managerId !== null && (
        <div className="mb-5 rounded-lg border border-border bg-cream p-4">
          <p className="mb-2 text-sm font-medium text-walnut">
            {reports.length} {reports.length === 1 ? 'person' : 'people'} will be included
          </p>
          <p className="mb-2 text-xs text-warm-gray">
            {selectedManager?.name ?? 'The chosen manager'} is excluded — they're the receiving
            user, not someone in the export.
          </p>
          {previewNames.length > 0 && (
            <p className="text-sm text-warm-gray">
              {previewNames.join(', ')}
              {remainingCount > 0 && ` and ${remainingCount} more`}
            </p>
          )}
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-cream p-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.5px] text-sage">
            Included
          </p>
          <ul className="space-y-1 text-sm text-walnut">
            <li>Name, role, team, level, career stage</li>
            <li>Manager hierarchy (the chosen manager's direct reports become top-level)</li>
            <li>Hire date, level-since date, location</li>
            <li>Promo timeline</li>
            <li>Full rewards history (promotions, bonuses, ratings, equity)</li>
            <li>Departure metadata (date, destination)</li>
            <li>Talent-discussion content (category, strengths, development, etc.)</li>
            <li>Retention risk</li>
            <li>Connect history</li>
          </ul>
        </div>
        <div className="rounded-lg border border-border bg-cream p-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.5px] text-terracotta">
            Excluded
          </p>
          <ul className="space-y-1 text-sm text-walnut">
            <li>1:1 notes, moods, follow-ups, wins</li>
            <li>Theme coverage</li>
            <li>Manager note, family, hobbies, personal notes, priorities</li>
            <li>Departure notes</li>
            <li>Last/next meeting timestamps</li>
          </ul>
        </div>
      </div>

      <button
        onClick={handleExport}
        disabled={managerId === null}
        className="w-full rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream transition-colors hover:bg-walnut/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Download Org Export
      </button>

      <p className="mt-3 text-xs text-warm-gray">
        The receiving manager imports this file via Settings → Backup &amp; Restore → Restore. It
        replaces all existing data in their Skip Level Up instance.
      </p>
    </div>
  );
}
