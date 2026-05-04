import { useState, useRef } from 'react';
import { exportBackup, downloadBackup, restoreBackup } from './backup';

export function BackupPanel({ onClose, inline }: { onClose?: () => void; inline?: boolean }) {
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleExport() {
    try {
      const data = await exportBackup();
      downloadBackup(data);
      setStatus(`Backup downloaded (${data.people.length} people).`);
      setError(null);
    } catch {
      setError('Failed to export backup.');
    }
  }

  async function handleRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const confirmed = window.confirm(
      'This will replace ALL existing data with the backup. Are you sure?'
    );
    if (!confirmed) return;

    try {
      const count = await restoreBackup(file);
      setStatus(`Restored ${count} people from backup.`);
      setError(null);
    } catch {
      setError('Failed to restore backup. Make sure the file is valid.');
    }
  }

  const content = (
    <>
      <h2 className="mb-1 text-xl font-bold text-walnut">Backup & Restore</h2>
      <p className="mb-5 text-sm text-warm-gray">
        Export your data as a JSON file, or restore from a previous backup.
      </p>

      {status && (
        <p className="mb-4 text-sm text-sage">{status}</p>
      )}
      {error && (
        <p className="mb-4 text-sm text-terracotta">{error}</p>
      )}

      <div className="space-y-3">
        <button
          onClick={handleExport}
          className="w-full rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
        >
          Download Backup
        </button>

        <input
          ref={fileRef}
          type="file"
          accept=".json"
          onChange={handleRestore}
          className="hidden"
        />
        <button
          onClick={() => fileRef.current?.click()}
          className="w-full rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold transition-colors"
        >
          Restore from Backup
        </button>
      </div>

      {!inline && onClose && (
        <div className="mt-5">
          <button
            onClick={onClose}
            className="text-sm text-warm-gray hover:text-walnut transition-colors"
          >
            Close
          </button>
        </div>
      )}
    </>
  );

  if (inline) {
    return <div>{content}</div>;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-walnut/30">
      <div className="mx-4 w-full max-w-md rounded-lg border border-border bg-cream p-6 shadow-[0_4px_12px_rgba(44,36,24,0.12)]">
        {content}
      </div>
    </div>
  );
}
