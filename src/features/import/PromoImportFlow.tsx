import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { parseCsv } from './parseCsv';
import { mapPromoRow, type MappedPromoRow } from './mapPromoRow';
import { db } from '../../db/database';
import { syncPersonLevelFromPromotions } from '../../db/promotionLevels';
import type { Person, Reward } from '../../types';

type Step = 'pick' | 'preview' | 'done';

interface ResolvedRow {
  row: MappedPromoRow;
  person: Person;
  normalizedLevel: string;
}

interface Buckets {
  active: ResolvedRow[];
  former: ResolvedRow[];
  alreadyKnown: ResolvedRow[];
  unknown: MappedPromoRow[];
  invalid: MappedPromoRow[];
}

// Bare digits get an "L" prefix to match the rest of the data.
function normalizeLevel(rawLevel: string): string {
  const trimmed = rawLevel.trim();
  return /^\d+$/.test(trimmed) ? `L${trimmed}` : trimmed;
}

function classify(rows: MappedPromoRow[], people: Person[], rewards: Reward[]): Buckets {
  const buckets: Buckets = { active: [], former: [], alreadyKnown: [], unknown: [], invalid: [] };

  const byAlias = new Map<string, Person>();
  const byName = new Map<string, Person>();
  for (const p of people) {
    if (p.alias) byAlias.set(p.alias.toLowerCase(), p);
    byName.set(p.name.toLowerCase(), p);
  }

  const promoLevelsByPerson = new Map<number, Set<string>>();
  for (const r of rewards) {
    if (r.type !== 'promotion' || !r.note) continue;
    const set = promoLevelsByPerson.get(r.personId) ?? new Set<string>();
    set.add(r.note.toLowerCase());
    promoLevelsByPerson.set(r.personId, set);
  }

  for (const row of rows) {
    if (!row.date) {
      buckets.invalid.push(row);
      continue;
    }

    let person: Person | undefined;
    if (row.alias) person = byAlias.get(row.alias.toLowerCase());
    if (!person && row.name) person = byName.get(row.name.toLowerCase());

    if (!person) {
      buckets.unknown.push(row);
      continue;
    }

    const normalizedLevel = normalizeLevel(row.level);

    const known = promoLevelsByPerson.get(person.id!);
    if (known && known.has(normalizedLevel.toLowerCase())) {
      buckets.alreadyKnown.push({ row, person, normalizedLevel });
      continue;
    }

    if (person.departed) {
      buckets.former.push({ row, person, normalizedLevel });
    } else {
      buckets.active.push({ row, person, normalizedLevel });
    }
  }

  return buckets;
}

export function PromoImportFlow({ inline }: { inline?: boolean }) {
  const [step, setStep] = useState<Step>('pick');
  const [parsed, setParsed] = useState<MappedPromoRow[]>([]);
  const [includeFormer, setIncludeFormer] = useState(true);
  const [importedCount, setImportedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allPeople = useLiveQuery(() => db.people.toArray());
  const allRewards = useLiveQuery(() => db.rewards.toArray());

  const buckets = useMemo(
    () => classify(parsed, allPeople ?? [], allRewards ?? []),
    [parsed, allPeople, allRewards]
  );

  function reset() {
    setStep('pick');
    setParsed([]);
    setIncludeFormer(true);
    setImportedCount(0);
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const rows = parseCsv(text);
        if (rows.length === 0) {
          setError('No data rows found in file.');
          return;
        }
        const mapped = rows
          .map(mapPromoRow)
          .filter((r): r is MappedPromoRow => r !== null);
        if (mapped.length === 0) {
          setError(
            'No valid rows found. Make sure the CSV has Alias (or Employee name) and New Level columns.'
          );
          return;
        }
        setParsed(mapped);
        setError(null);
        setStep('preview');
      } catch {
        setError('Failed to parse CSV file.');
      }
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    const now = new Date();
    const toImport: ResolvedRow[] = [
      ...buckets.active,
      ...(includeFormer ? buckets.former : []),
    ];

    if (toImport.length === 0) {
      setImportedCount(0);
      setStep('done');
      return;
    }

    const touchedIds = new Set(toImport.map((r) => r.person.id!));
    await db.transaction('rw', db.rewards, db.people, async () => {
      await db.rewards.bulkAdd(
        toImport.map(({ row, person, normalizedLevel }) => ({
          personId: person.id!,
          type: 'promotion' as const,
          date: row.date!,
          note: normalizedLevel,
        }))
      );

      await Promise.all(
        [...touchedIds].map(async (id) => {
          await syncPersonLevelFromPromotions(id, now);
          await db.people.update(id, { updatedAt: now });
        })
      );
    });

    setImportedCount(toImport.length);
    setStep('done');
  }

  const content = (
    <>
      {step === 'pick' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Import Promos</h2>
          <p className="mb-5 text-sm text-warm-gray">
            Upload a CSV with columns: Alias, Employee name, Date of Promotion, New Level.
            Dates may be ISO (YYYY-MM-DD), US (M/D/YYYY), or Excel serial numbers.
          </p>
          {error && <p className="mb-4 text-sm text-terracotta">{error}</p>}
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFile}
            className="hidden"
          />
          <div className="flex gap-3">
            <button
              onClick={() => fileRef.current?.click()}
              className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
            >
              Choose CSV File
            </button>
          </div>
        </>
      )}

      {step === 'preview' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Preview Promo Import</h2>
          <p className="mb-5 text-sm text-warm-gray">
            {parsed.length} rows parsed. Review the buckets below before importing.
          </p>

          <div className="space-y-5">
            <BucketSection
              title="Promos to import — Active employees"
              tone="action"
              rows={buckets.active}
              renderRow={(r) => (
                <ResolvedRowView resolved={r} />
              )}
              emptyText="No new promos for active employees."
            />

            <BucketSection
              title="Promos to import — Former employees"
              tone="action"
              rows={buckets.former}
              renderRow={(r) => <ResolvedRowView resolved={r} />}
              emptyText="No new promos for former employees."
              headerExtra={
                buckets.former.length > 0 ? (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-walnut">
                    <input
                      type="checkbox"
                      checked={includeFormer}
                      onChange={(e) => setIncludeFormer(e.target.checked)}
                      className="h-3.5 w-3.5 accent-walnut"
                    />
                    Include in import
                  </label>
                ) : null
              }
            />

            <BucketSection
              title="Promos already known"
              tone="muted"
              rows={buckets.alreadyKnown}
              renderRow={(r) => <ResolvedRowView resolved={r} />}
              emptyText="No duplicates."
              subtitle="Person already has a promo to this level. Will be ignored."
            />

            <BucketSection
              title="Unknown employees"
              tone="warn"
              rows={buckets.unknown}
              renderRow={(r) => <UnresolvedRowView row={r} />}
              emptyText="All rows matched a known person."
              subtitle="No person found by alias or employee name. Add them via Import People first."
            />

            <BucketSection
              title="Invalid date"
              tone="warn"
              rows={buckets.invalid}
              renderRow={(r) => <UnresolvedRowView row={r} />}
              emptyText="All rows have a parseable date."
              subtitle="Date couldn't be parsed. Fix the CSV and re-import."
            />
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={handleImport}
              disabled={
                buckets.active.length === 0 &&
                (!includeFormer || buckets.former.length === 0)
              }
              className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              Import {buckets.active.length + (includeFormer ? buckets.former.length : 0)} Promo
              {buckets.active.length + (includeFormer ? buckets.former.length : 0) === 1 ? '' : 's'}
            </button>
            <button
              onClick={reset}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold transition-colors"
            >
              Back
            </button>
          </div>
        </>
      )}

      {step === 'done' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Import Complete</h2>
          <p className="mb-5 text-sm text-warm-gray">
            {importedCount} promo{importedCount === 1 ? '' : 's'} imported successfully.
          </p>
          <button
            onClick={reset}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Import Another
          </button>
        </>
      )}
    </>
  );

  if (inline) return <div>{content}</div>;
  return <div>{content}</div>;
}

export function BucketSection<T>({
  title,
  subtitle,
  rows,
  renderRow,
  emptyText,
  tone,
  headerExtra,
}: {
  title: string;
  subtitle?: string;
  rows: T[];
  renderRow: (row: T) => React.ReactNode;
  emptyText: string;
  tone: 'action' | 'muted' | 'warn';
  headerExtra?: React.ReactNode;
}) {
  const countClass =
    tone === 'action'
      ? 'bg-sage/15 text-sage'
      : tone === 'warn'
        ? 'bg-terracotta/15 text-terracotta'
        : 'bg-warm-gray/15 text-warm-gray';

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-walnut">{title}</h3>
          <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${countClass}`}>
            {rows.length}
          </span>
        </div>
        {headerExtra}
      </div>
      {subtitle && <p className="mb-2 text-xs text-warm-gray">{subtitle}</p>}
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-4 py-3 text-xs italic text-warm-gray/60">
          {emptyText}
        </div>
      ) : (
        <div className="max-h-60 overflow-auto rounded border border-border">
          <table className="w-full text-sm">
            <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border/60 first:border-t-0">{renderRow(r)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ResolvedRowView({ resolved }: { resolved: ResolvedRow }) {
  const { row, person, normalizedLevel } = resolved;
  const wasNormalized = normalizedLevel !== row.level;
  return (
    <>
      <td className="px-3 py-2 font-medium text-walnut">{person.name}</td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">{person.alias || row.alias || '—'}</td>
      <td className="px-3 py-2 font-mono text-xs text-walnut">
        {normalizedLevel}
        {wasNormalized && (
          <span className="ml-1 text-warm-gray/60">(from "{row.level}")</span>
        )}
      </td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">
        {row.date ? row.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
      </td>
    </>
  );
}

function UnresolvedRowView({ row }: { row: MappedPromoRow }) {
  return (
    <>
      <td className="px-3 py-2 font-medium text-walnut">{row.name || <span className="italic text-warm-gray/60">(no name)</span>}</td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">{row.alias || '—'}</td>
      <td className="px-3 py-2 font-mono text-xs text-walnut">{row.level}</td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">{row.dateRaw || '—'}</td>
    </>
  );
}
