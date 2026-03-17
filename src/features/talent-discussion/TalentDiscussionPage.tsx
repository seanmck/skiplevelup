import { useState } from 'react';
import { parseTsv } from './parseTsv';
import { mapTalentRow, type MappedTalentRow } from './mapTalentRow';
import { db } from '../../db/database';
import type { Person } from '../../types';

type Step = 'setup' | 'preview' | 'done';

interface MatchedRow {
  row: MappedTalentRow;
  person: Person | null;
  ambiguous: boolean;
}

function currentMonthValue(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function TalentDiscussionPage() {
  const [step, setStep] = useState<Step>('setup');
  const [month, setMonth] = useState(currentMonthValue);
  const [pasteText, setPasteText] = useState('');
  const [matched, setMatched] = useState<MatchedRow[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleParse() {
    if (!pasteText.trim()) {
      setError('Paste your Excel data first.');
      return;
    }

    try {
      const rows = parseTsv(pasteText);
      if (rows.length === 0) {
        setError('No data rows found. Make sure you include the header row when copying from Excel.');
        return;
      }

      const mapped = rows.map(mapTalentRow).filter((r): r is MappedTalentRow => r !== null);
      if (mapped.length === 0) {
        setError('No valid rows found. Make sure the data has an "Employee Name" column.');
        return;
      }

      // Match to existing people
      const people = await db.people.toArray();
      const nameMap = new Map<string, Person[]>();
      for (const p of people) {
        const key = p.name.toLowerCase();
        const list = nameMap.get(key) ?? [];
        list.push(p);
        nameMap.set(key, list);
      }

      const results: MatchedRow[] = mapped.map((row) => {
        const key = row.employeeName.toLowerCase();
        const matches = nameMap.get(key) ?? [];
        if (matches.length === 1) {
          return { row, person: matches[0], ambiguous: false };
        } else if (matches.length > 1) {
          return { row, person: null, ambiguous: true };
        }
        return { row, person: null, ambiguous: false };
      });

      setMatched(results);
      setError(null);
      setStep('preview');
    } catch {
      setError('Failed to parse pasted data.');
    }
  }

  async function handleImport() {
    const [y, m] = month.split('-').map(Number);
    const discussionDate = new Date(y, m - 1, 1);
    const importable = matched.filter((r) => r.person !== null);

    for (const { row, person } of importable) {
      const personId = person!.id!;

      if (row.email && !person!.email) {
        await db.people.update(personId, { email: row.email, updatedAt: new Date() });
      }

      if (row.retentionRisk) {
        await db.people.update(personId, { retentionRisk: row.retentionRisk, updatedAt: new Date() });
      }
      if (row.discussion.promoTimeline) {
        await db.people.update(personId, { promoTimeline: row.discussion.promoTimeline, updatedAt: new Date() });
      }
    }

    await db.talentDiscussions.bulkAdd(
      importable.map(({ row, person }) => ({
        personId: person!.id!,
        date: discussionDate,
        ...row.discussion,
      }))
    );

    setImportedCount(importable.length);
    setSkippedCount(matched.length - importable.length);
    setStep('done');
  }

  const matchedCount = matched.filter((r) => r.person !== null).length;
  const unmatchedRows = matched.filter((r) => r.person === null);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Talent Discussion</h1>
        <p className="mt-1 text-sm text-warm-gray">
          Import talent discussion notes by pasting from Excel.
        </p>
      </div>

      {step === 'setup' && (
        <div>
          <div className="mb-5 max-w-xs">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Discussion Month
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded border border-border bg-cream-card px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
            />
          </div>

          <div className="mb-4">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Paste from Excel
            </label>
            <p className="mb-2 text-xs text-warm-gray">
              Select all rows and columns in Excel (including the header row), copy, and paste below.
            </p>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Select data in Excel, Ctrl+C, then Ctrl+V here..."
              rows={8}
              className="w-full rounded-lg border border-border bg-cream-card p-4 font-mono text-xs text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            />
          </div>

          {error && <p className="mb-4 text-sm text-terracotta">{error}</p>}

          <button
            onClick={handleParse}
            disabled={!pasteText.trim()}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 disabled:opacity-40 transition-colors"
          >
            Preview Import
          </button>
        </div>
      )}

      {step === 'preview' && (
        <>
          <p className="mb-4 text-sm text-warm-gray">
            {matchedCount} of {matched.length} people matched.
            {unmatchedRows.length > 0 && (
              <span className="text-terracotta">
                {' '}{unmatchedRows.length} will be skipped.
              </span>
            )}
          </p>

          <div className="mb-5 max-h-96 overflow-auto rounded border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-cream-card">
                <tr className="text-left text-[11px] uppercase tracking-[0.5px] text-warm-gray">
                  <th className="px-3 py-2 w-6"></th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Risk</th>
                  <th className="px-3 py-2">Talent</th>
                  <th className="px-3 py-2">Promo</th>
                  <th className="px-3 py-2">Strengths</th>
                </tr>
              </thead>
              <tbody>
                {matched
                  .filter((r) => r.person !== null)
                  .map((r, i) => (
                    <tr key={i} className="border-t border-border/60">
                      <td className="px-3 py-2 text-sage">&#10003;</td>
                      <td className="px-3 py-2 font-medium text-walnut">{r.row.employeeName}</td>
                      <td className="px-3 py-2 font-mono text-xs">{r.row.retentionRisk ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs">{r.row.discussion.talentCategory ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs">{r.row.discussion.promoTimeline ?? '—'}</td>
                      <td className="px-3 py-2 text-warm-gray truncate max-w-48">{r.row.discussion.strengths ?? '—'}</td>
                    </tr>
                  ))}
                {unmatchedRows.map((r, i) => (
                  <tr key={`u-${i}`} className="border-t border-border/60 bg-terracotta/5">
                    <td className="px-3 py-2 text-terracotta">&#10007;</td>
                    <td className="px-3 py-2 text-warm-gray">
                      {r.row.employeeName}
                      <span className="ml-2 text-[10px] text-terracotta">
                        {r.ambiguous ? 'Ambiguous match' : 'Not found'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-warm-gray/50">{r.row.retentionRisk ?? '—'}</td>
                    <td className="px-3 py-2 font-mono text-xs text-warm-gray/50">{r.row.discussion.talentCategory ?? '—'}</td>
                    <td className="px-3 py-2 font-mono text-xs text-warm-gray/50">{r.row.discussion.promoTimeline ?? '—'}</td>
                    <td className="px-3 py-2 text-warm-gray/50 truncate max-w-48">{r.row.discussion.strengths ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleImport}
              disabled={matchedCount === 0}
              className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 disabled:opacity-40 transition-colors"
            >
              Import {matchedCount} Entries
            </button>
            <button
              onClick={() => { setStep('setup'); setMatched([]); }}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold transition-colors"
            >
              Back
            </button>
          </div>
        </>
      )}

      {step === 'done' && (
        <div>
          <p className="mb-2 text-sm text-sage">
            Imported {importedCount} talent discussion entries.
          </p>
          {skippedCount > 0 && (
            <p className="mb-4 text-sm text-warm-gray">
              {skippedCount} entries skipped (unmatched).
            </p>
          )}
          <button
            onClick={() => { setStep('setup'); setMatched([]); setPasteText(''); }}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Import Another
          </button>
        </div>
      )}
    </div>
  );
}
