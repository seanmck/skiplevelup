import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { parseCsv } from './parseCsv';
import { mapRewardsRow, type MappedRewardsRow } from './mapRewardsRow';
import { classifyRewardsRows, type InvalidRewardsRow, type RewardsItem } from './classifyRewardsRows';
import { BucketSection } from './PromoImportFlow';
import { db } from '../../db/database';
import { syncPersonLevelFromPromotions } from '../../db/promotionLevels';
import { impactLabel, impactScaleFor } from '../../shared/impactScale';
import type { Reward } from '../../types';

type Step = 'pick' | 'preview' | 'done';

const FISCAL_YEARS_SHOWN = 10;

/** Annual rewards for a fiscal year always land on September 1 of its named year (FY26 → Sep 1, 2026). */
function rewardsDateFor(fiscalYear: number): Date {
  return new Date(fiscalYear, 8, 1, 12);
}

/** Fiscal year of the most recent September 1. */
function latestRewardsFiscalYear(now = new Date()): number {
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

function fiscalYearLabel(fiscalYear: number): string {
  return `FY${String(fiscalYear % 100).padStart(2, '0')}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function RewardsImportFlow({ inline }: { inline?: boolean }) {
  const [step, setStep] = useState<Step>('pick');
  const [fiscalYear, setFiscalYear] = useState(() => latestRewardsFiscalYear());
  const [parsed, setParsed] = useState<MappedRewardsRow[]>([]);
  const [includeFormer, setIncludeFormer] = useState(true);
  const [imported, setImported] = useState({ ratings: 0, promotions: 0 });
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allPeople = useLiveQuery(() => db.people.toArray());
  const allRewards = useLiveQuery(() => db.rewards.toArray());

  const impactScale = impactScaleFor(fiscalYear);
  const rewardsDate = useMemo(() => rewardsDateFor(fiscalYear), [fiscalYear]);
  // Starts at this calendar year so rewards can be loaded shortly before September 1.
  const fiscalYears = Array.from(
    { length: FISCAL_YEARS_SHOWN },
    (_, i) => new Date().getFullYear() - i
  );
  const buckets = useMemo(
    () => classifyRewardsRows(parsed, allPeople ?? [], allRewards ?? [], rewardsDate),
    [parsed, allPeople, allRewards, rewardsDate]
  );

  const missingRatings = parsed.filter((r) => r.impact === undefined).length;

  const toImport: RewardsItem[] = [
    ...buckets.ratings,
    ...buckets.promotions,
    ...(includeFormer ? buckets.former : []),
  ];

  function reset() {
    setStep('pick');
    setParsed([]);
    setIncludeFormer(true);
    setImported({ ratings: 0, promotions: 0 });
    setError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rows = parseCsv(ev.target?.result as string);
        if (rows.length === 0) {
          setError('No data rows found in file.');
          return;
        }
        const mapped = rows
          .map((row) => mapRewardsRow(row, fiscalYear))
          .filter((r): r is MappedRewardsRow => r !== null);
        if (mapped.length === 0) {
          setError('No valid rows found. Make sure the CSV has an Employee column.');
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
    const records: Reward[] = toImport.map((item) =>
      item.kind === 'rating'
        ? { personId: item.person.id!, type: 'perf-rating', date: rewardsDate, value: item.value }
        : { personId: item.person.id!, type: 'promotion', date: rewardsDate, note: item.toLevel }
    );
    const touchedIds = new Set(toImport.map((i) => i.person.id!));
    const promotedIds = new Set(
      toImport.filter((i) => i.kind === 'promotion').map((i) => i.person.id!)
    );

    if (records.length > 0) {
      await db.transaction('rw', db.rewards, db.people, async () => {
        await db.rewards.bulkAdd(records);
        await Promise.all(
          [...touchedIds].map(async (id) => {
            if (promotedIds.has(id)) await syncPersonLevelFromPromotions(id, now);
            await db.people.update(id, { updatedAt: now });
          })
        );
      });
    }

    setImported({
      ratings: toImport.filter((i) => i.kind === 'rating').length,
      promotions: toImport.filter((i) => i.kind === 'promotion').length,
    });
    setStep('done');
  }

  const content = (
    <>
      {step === 'pick' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Import Rewards</h2>
          <p className="mb-5 text-sm text-warm-gray">
            Upload the annual rewards CSV. Reads <strong>Employee</strong>, <strong>Rating</strong>{' '}
            ({impactScale.map((i) => i.value).join('/')}
            {impactScale.some((i) => i.label) && ' or the label'}), <strong>Promotion increase</strong> and{' '}
            <strong>Current Level</strong> (or <strong>Level at Rewards</strong>). Bonus, stock and merit columns are ignored. Any non-zero
            promotion increase records a promotion to the next level.
          </p>
          <div className="mb-5 max-w-xs">
            <label
              htmlFor="rewards-fiscal-year"
              className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray"
            >
              Fiscal year
            </label>
            <select
              id="rewards-fiscal-year"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value))}
              className="w-full rounded border border-border bg-cream px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
            >
              {fiscalYears.map((fy) => (
                <option key={fy} value={fy}>
                  {fiscalYearLabel(fy)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-warm-gray">
              Every rating and promotion in the file will be dated {formatDate(rewardsDate)}.
            </p>
          </div>
          {error && <p className="mb-4 text-sm text-terracotta">{error}</p>}
          <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            Choose CSV File
          </button>
        </>
      )}

      {step === 'preview' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Preview Rewards Import</h2>
          <p className="mb-5 text-sm text-warm-gray">
            {parsed.length} rows parsed for {fiscalYearLabel(fiscalYear)}, dated {formatDate(rewardsDate)}.
            Review the buckets below before importing.
          </p>
          {missingRatings > 0 && (
            <p role="alert" className="mb-5 text-sm text-terracotta">
              {missingRatings === parsed.length
                ? 'No ratings found in this file. Make sure it has a Rating column.'
                : `${missingRatings} of ${parsed.length} rows have no rating. No rating will be recorded for them.`}
            </p>
          )}

          <div className="space-y-5">
            <BucketSection
              title="Impact ratings to import"
              tone="action"
              rows={buckets.ratings}
              renderRow={(i) => <ItemView item={i} fiscalYear={fiscalYear} />}
              emptyText="No new ratings for active employees."
            />
            <BucketSection
              title="Promotions to import"
              tone="action"
              rows={buckets.promotions}
              renderRow={(i) => <ItemView item={i} fiscalYear={fiscalYear} />}
              emptyText="No promotions in this file."
            />
            <BucketSection
              title="Former employees"
              tone="action"
              rows={buckets.former}
              renderRow={(i) => <ItemView item={i} fiscalYear={fiscalYear} />}
              emptyText="No ratings or promotions for former employees."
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
              title="Already recorded"
              tone="muted"
              rows={buckets.alreadyRecorded}
              renderRow={(i) => <ItemView item={i} fiscalYear={fiscalYear} />}
              emptyText="No duplicates."
              subtitle={`Person already has a rating in ${rewardsDate.getFullYear()}, or a promotion to this level. Will be skipped.`}
            />
            <BucketSection
              title="Unknown employees"
              tone="warn"
              rows={buckets.unknown}
              renderRow={(r) => <RawRowView row={r} />}
              emptyText="All rows matched a known person."
              subtitle="No person found by alias or name. Add them via Import People first."
            />
            <BucketSection
              title="Invalid rows"
              tone="warn"
              rows={buckets.invalid}
              renderRow={(r) => <InvalidRowView invalid={r} />}
              emptyText="All rows parsed cleanly."
              subtitle="Nothing from these rows will be imported. Fix the CSV and re-import."
            />
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={handleImport}
              disabled={toImport.length === 0}
              className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              Import {toImport.length} Record{toImport.length === 1 ? '' : 's'}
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
            {imported.ratings} rating{imported.ratings === 1 ? '' : 's'} and {imported.promotions}{' '}
            promotion{imported.promotions === 1 ? '' : 's'} imported.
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

function ItemView({ item, fiscalYear }: { item: RewardsItem; fiscalYear: number }) {
  const label = item.kind === 'rating' ? impactLabel(item.value, fiscalYear) : undefined;
  return (
    <>
      <td className="px-3 py-2 font-medium text-walnut">{item.person.name}</td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">{item.person.alias || '—'}</td>
      <td className="px-3 py-2 text-xs text-walnut">
        {item.kind === 'rating' ? (
          <>
            {label && `${label} `}
            <span className="font-mono text-gold">{label && '· '}{item.value}</span>
          </>
        ) : (
          <span className="font-mono">
            Promotion {item.fromLevel} → {item.toLevel}
          </span>
        )}
      </td>
    </>
  );
}

function RawRowView({ row }: { row: MappedRewardsRow }) {
  return (
    <>
      <td className="px-3 py-2 font-medium text-walnut">{row.employee}</td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">{row.currentLevel || '—'}</td>
      <td className="px-3 py-2 font-mono text-xs text-warm-gray">{row.impactRaw || '—'}</td>
    </>
  );
}

function InvalidRowView({ invalid }: { invalid: InvalidRewardsRow }) {
  return (
    <>
      <td className="px-3 py-2 font-medium text-walnut">{invalid.row.employee}</td>
      <td className="px-3 py-2 text-xs text-terracotta" colSpan={2}>{invalid.reason}</td>
    </>
  );
}
