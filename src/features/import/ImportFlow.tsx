import { useState, useRef } from 'react';
import { parseCsv } from './parseCsv';
import { mapRow, type MappedPerson } from './mapRow';
import { db } from '../../db/database';

type Step = 'pick' | 'preview' | 'done';

export function ImportFlow({ onClose, inline }: { onClose?: () => void; inline?: boolean }) {
  const [step, setStep] = useState<Step>('pick');
  const [mapped, setMapped] = useState<MappedPerson[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function reset() {
    setStep('pick');
    setMapped([]);
    setImportedCount(0);
    setError(null);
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
        const results = rows.map(mapRow).filter((r): r is MappedPerson => r !== null);
        if (results.length === 0) {
          setError('No valid rows found. Make sure the CSV has an "Employee name" column.');
          return;
        }
        setMapped(results);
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

    // First pass: insert all people
    const ids = await db.people.bulkAdd(
      mapped.map((m) => ({
        ...m.person,
        createdAt: now,
        updatedAt: now,
      })),
      { allKeys: true }
    );

    // Build name→id lookup for manager resolution
    const nameToId = new Map<string, number>();
    for (let i = 0; i < mapped.length; i++) {
      nameToId.set(mapped[i].person.name.toLowerCase(), ids[i]);
    }

    // Also include people already in the DB
    const existing = await db.people.toArray();
    for (const p of existing) {
      if (p.id && !nameToId.has(p.name.toLowerCase())) {
        nameToId.set(p.name.toLowerCase(), p.id);
      }
    }

    // Second pass: resolve manager names to IDs
    const updates: { id: number; managerId: number }[] = [];
    for (let i = 0; i < mapped.length; i++) {
      const mgrName = mapped[i].managerName.toLowerCase();
      if (mgrName) {
        const mgrId = nameToId.get(mgrName);
        if (mgrId) {
          updates.push({ id: ids[i], managerId: mgrId });
        }
      }
    }

    if (updates.length > 0) {
      await Promise.all(
        updates.map((u) => db.people.update(u.id, { managerId: u.managerId }))
      );
    }

    setImportedCount(ids.length);
    setStep('done');
  }

  const content = (
    <>
      {step === 'pick' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Import People</h2>
          <p className="mb-5 text-sm text-warm-gray">
            Upload a CSV with columns: Employee name, Alias, Current level, Career stage,
            Address book title, Months at MS, Months in level, Direct manager
          </p>
          {error && (
            <p className="mb-4 text-sm text-terracotta">{error}</p>
          )}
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
            {!inline && onClose && (
              <button
                onClick={onClose}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
        </>
      )}

      {step === 'preview' && (
        <>
          <h2 className="mb-1 text-xl font-bold text-walnut">Preview Import</h2>
          <p className="mb-4 text-sm text-warm-gray">
            {mapped.length} people found. Review before importing.
          </p>
          <div className="mb-5 max-h-80 overflow-auto rounded border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-cream-card">
                <tr className="text-left text-[11px] uppercase tracking-[0.5px] text-warm-gray">
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Alias</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Level</th>
                  <th className="px-3 py-2">Stage</th>
                  <th className="px-3 py-2">Manager</th>
                </tr>
              </thead>
              <tbody>
                {mapped.map((m, i) => (
                  <tr key={i} className="border-t border-border/60">
                    <td className="px-3 py-2 font-medium text-walnut">{m.person.name}</td>
                    <td className="px-3 py-2 font-mono text-xs text-warm-gray">{m.person.alias || '—'}</td>
                    <td className="px-3 py-2 text-warm-gray">{m.person.role}</td>
                    <td className="px-3 py-2 font-mono text-xs">{m.person.level || '—'}</td>
                    <td className="px-3 py-2 font-mono text-xs">{m.person.careerStage || '—'}</td>
                    <td className="px-3 py-2 text-warm-gray">{m.managerName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleImport}
              className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
            >
              Import {mapped.length} People
            </button>
            <button
              onClick={() => { setStep('pick'); setMapped([]); }}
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
            {importedCount} people imported successfully.
          </p>
          <button
            onClick={inline ? reset : onClose}
            className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
          >
            {inline ? 'Import Another' : 'Done'}
          </button>
        </>
      )}
    </>
  );

  if (inline) {
    return <div>{content}</div>;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-walnut/30">
      <div className="mx-4 w-full max-w-2xl rounded-lg border border-border bg-cream p-6 shadow-[0_4px_12px_rgba(44,36,24,0.12)]">
        {content}
      </div>
    </div>
  );
}
