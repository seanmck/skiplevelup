import { useState, useMemo } from 'react';
import { parseTsv } from '../talent-discussion/parseTsv';
import { mapRubricRow, type MappedRubricRow } from './mapRubricRow';
import { db } from '../../db/database';
import { upsertPromoRubricAssessment } from '../../db/hooks/usePromoRubricAssessments';
import { RUBRIC_CATEGORIES } from '../../shared/rubricCategories';
import { formatFyLabel } from '../promos/promoTimeline';
import type { Person } from '../../types';
import type { RubricCategoryId } from '../../shared/rubricCategories';

const PROMO_MONTHS = [2, 5, 8, 11];

const TEXT_FIELD_MAP: Record<RubricCategoryId, 'strategicText' | 'customerText' | 'outcomesText' | 'agencyText'> = {
  strategic: 'strategicText',
  customer: 'customerText',
  outcomes: 'outcomesText',
  agency: 'agencyText',
};

function getPromoQuarters(): { label: string; value: string }[] {
  const now = new Date();
  const quarters: { label: string; value: string }[] = [];
  let y = now.getFullYear();
  let startIdx = PROMO_MONTHS.findIndex((m) => m >= now.getMonth());
  if (startIdx === -1) { startIdx = 0; y++; }
  let idx = startIdx;
  let year = y;
  for (let i = 0; i < 6; i++) {
    const m = PROMO_MONTHS[idx];
    const fy = formatFyLabel(year, m)!;
    const d = new Date(year, m, 1);
    const monthLabel = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    quarters.push({ label: `${fy} · ${monthLabel}`, value: fy });
    idx++;
    if (idx >= PROMO_MONTHS.length) { idx = 0; year++; }
  }
  return quarters;
}

interface MatchedRubricRow {
  row: MappedRubricRow;
  person: Person | null;
  ambiguous: boolean;
}

type Step = 'paste' | 'preview' | 'done';

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '…' : text;
}

export function RubricImportFlow({ inline }: { inline?: boolean }) {
  const quarters = useMemo(() => getPromoQuarters(), []);
  const [quarter, setQuarter] = useState(quarters[0]?.value ?? '');
  const [pasteText, setPasteText] = useState('');
  const [step, setStep] = useState<Step>('paste');
  const [matched, setMatched] = useState<MatchedRubricRow[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleParse() {
    if (!pasteText.trim()) {
      setError('Paste your spreadsheet data first.');
      return;
    }

    try {
      const rows = parseTsv(pasteText);
      if (rows.length === 0) {
        setError('No data rows found. Include the header row when copying.');
        return;
      }

      const mapped = rows.map(mapRubricRow).filter((r): r is MappedRubricRow => r !== null);
      if (mapped.length === 0) {
        setError('No valid rows found. Make sure the data has an "Employee" column.');
        return;
      }

      const people = await db.people.toArray();
      const nameMap = new Map<string, Person[]>();
      for (const p of people) {
        const key = p.name.toLowerCase();
        const list = nameMap.get(key) ?? [];
        list.push(p);
        nameMap.set(key, list);
      }

      const results: MatchedRubricRow[] = mapped.map((row) => {
        const key = row.employeeName.toLowerCase();
        const matches = nameMap.get(key) ?? [];
        if (matches.length === 1) return { row, person: matches[0], ambiguous: false };
        if (matches.length > 1) return { row, person: null, ambiguous: true };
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
    const importable = matched.filter((r) => r.person !== null);
    let imported = 0;

    for (const { row, person } of importable) {
      const personId = person!.id!;
      const hasContent = Object.keys(row.descriptions).length > 0 || Object.keys(row.ratings).length > 0;
      if (hasContent) {
        const patch: Record<string, string | undefined> = {};
        // Store text descriptions
        for (const [catId, text] of Object.entries(row.descriptions)) {
          const textField = TEXT_FIELD_MAP[catId as RubricCategoryId];
          if (textField) patch[textField] = text;
        }
        // Store any explicit ratings (S/E cells)
        for (const [catId, rating] of Object.entries(row.ratings)) {
          patch[catId] = rating;
        }
        await upsertPromoRubricAssessment(personId, quarter, patch);
        imported++;
      }
    }

    setImportedCount(imported);
    setSkippedCount(matched.length - importable.length);
    setStep('done');
  }

  const matchedCount = matched.filter((r) => r.person !== null).length;

  /** Count how many categories have data (text or rating) for a row. */
  function catCount(row: MappedRubricRow): number {
    return RUBRIC_CATEGORIES.filter(
      (cat) => row.descriptions[cat.id] || row.ratings[cat.id],
    ).length;
  }

  return (
    <div>
      {!inline && (
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-walnut">Import Promo Rubric</h1>
        </div>
      )}

      {step === 'paste' && (
        <div>
          <p className="mb-4 text-sm text-warm-gray">
            Import rubric input from managers by pasting from your spreadsheet. Expected columns:
            Employee, Strategic Thinking…, Customer Understanding…,
            Landing Over Launching…, Agency and Influence.
            Cells can contain freeform descriptions of how the person demonstrates each behavior,
            or simply <strong>Solid</strong>/<strong>Exceeding</strong>.
          </p>

          <div className="mb-5 max-w-xs">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Promo Quarter
            </label>
            <select
              value={quarter}
              onChange={(e) => setQuarter(e.target.value)}
              className="rounded border border-border bg-cream-card px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
            >
              {quarters.map((q) => (
                <option key={q.value} value={q.value}>{q.label}</option>
              ))}
            </select>
          </div>

          <div className="mb-4">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Paste from Excel
            </label>
            <p className="mb-2 text-xs text-warm-gray">
              Select all rows and columns in your spreadsheet (including the header row), copy, and paste below.
            </p>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Select data in Excel, Ctrl+C / ⌘C, then paste here…"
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
            Importing into <span className="font-mono text-walnut">{quarter}</span>.{' '}
            {matchedCount} of {matched.length} people matched.
            {matched.length - matchedCount > 0 && (
              <span className="text-terracotta">
                {' '}{matched.length - matchedCount} will be skipped.
              </span>
            )}
          </p>

          <div className="mb-5 max-h-[500px] overflow-auto rounded border border-border">
            {/* Matched rows */}
            {matched
              .filter((r) => r.person !== null)
              .map((r, i) => (
                <div key={i} className="border-b border-border/60 px-4 py-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sage">&#10003;</span>
                    <span className="font-medium text-sm text-walnut">{r.row.employeeName}</span>
                    <span className="text-[10px] text-warm-gray cs-mono">
                      {catCount(r.row)} of {RUBRIC_CATEGORIES.length} categories
                    </span>
                  </div>
                  {RUBRIC_CATEGORIES.map((cat) => {
                    const desc = r.row.descriptions[cat.id];
                    const rating = r.row.ratings[cat.id];
                    if (!desc && !rating) return null;
                    return (
                      <div key={cat.id} className="ml-6 mt-1.5">
                        <span className="cs-mono text-[10px] text-warm-gray uppercase tracking-wider">
                          {cat.short}
                        </span>
                        {rating && (
                          <span className={`ml-2 cs-mono text-[10px] font-semibold ${
                            rating === 'exceeding' ? 'text-sage' : 'text-walnut'
                          }`}>
                            {rating === 'exceeding' ? 'Exceeding' : 'Solid'}
                          </span>
                        )}
                        {desc && (
                          <p className="text-xs text-walnut/80 mt-0.5 leading-relaxed">
                            {truncate(desc, 150)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

            {/* Unmatched rows */}
            {matched
              .filter((r) => r.person === null)
              .map((r, i) => (
                <div key={`u-${i}`} className="border-b border-border/60 px-4 py-3 bg-terracotta/5">
                  <div className="flex items-center gap-2">
                    <span className="text-terracotta">&#10007;</span>
                    <span className="text-sm text-warm-gray">{r.row.employeeName}</span>
                    <span className="text-[10px] text-terracotta">
                      {r.ambiguous ? 'Ambiguous match' : 'Not found'}
                    </span>
                  </div>
                </div>
              ))}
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
              onClick={() => { setStep('paste'); setMatched([]); }}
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
            Imported {importedCount} rubric assessment{importedCount !== 1 ? 's' : ''} into{' '}
            <span className="font-mono">{quarter}</span>.
          </p>
          {skippedCount > 0 && (
            <p className="mb-4 text-sm text-warm-gray">
              {skippedCount} entries skipped (unmatched).
            </p>
          )}
          <button
            onClick={() => { setStep('paste'); setMatched([]); setPasteText(''); }}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Import Another
          </button>
        </div>
      )}
    </div>
  );
}
