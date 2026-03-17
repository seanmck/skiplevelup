import { useState } from 'react';
import { useNavigate } from 'react-router';
import { updatePerson } from '../../db/hooks/usePeople';

export function DepartureFlow({
  personId,
  personName,
  onClose,
}: {
  personId: number;
  personName: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const [notes, setNotes] = useState('');

  async function handleConfirm() {
    await updatePerson(personId, {
      departed: true,
      departedDate: new Date(),
      departedDestination: destination.trim() || undefined,
      departedNotes: notes.trim() || undefined,
      nextMeeting: null,
    });
    navigate('/team');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-walnut/30">
      <div className="mx-4 w-full max-w-lg rounded-lg border border-border bg-cream p-6 shadow-[0_4px_12px_rgba(44,36,24,0.12)]">
        <h2 className="mb-1 text-xl font-bold text-walnut">
          Remove {personName}
        </h2>
        <p className="mb-5 text-sm text-warm-gray">
          This moves them to Former Team Members. Their data is preserved.
        </p>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Where are they going? (optional)
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Google, another team, personal leave..."
              className="w-full rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              Exit interview notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Key takeaways, reasons for leaving, feedback..."
              className="w-full rounded border border-border bg-cream-card px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
            />
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <button
            onClick={handleConfirm}
            className="rounded-lg bg-terracotta px-4 py-2.5 text-sm font-medium text-cream hover:bg-terracotta/90 transition-colors"
          >
            Remove from Team
          </button>
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
