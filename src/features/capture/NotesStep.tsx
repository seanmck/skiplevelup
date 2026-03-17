export function NotesStep({
  notes,
  personalContext,
  onNotesChange,
  onPersonalContextChange,
}: {
  notes: string;
  personalContext: string;
  onNotesChange: (v: string) => void;
  onPersonalContextChange: (v: string) => void;
}) {
  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-walnut">
        Meeting Notes
      </h2>
      <p className="mb-5 text-sm text-warm-gray">
        Capture key points, decisions, and takeaways
      </p>
      <textarea
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        placeholder="What was discussed? Key takeaways, decisions, concerns..."
        className="mb-5 w-full rounded-lg border border-border bg-cream p-4 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
        rows={6}
        autoFocus
      />

      <div className="border-l-2 border-gold bg-cream-card rounded-r-lg py-4 pl-5 pr-6">
        <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Personal context update
        </label>
        <p className="mb-3 text-xs italic text-warm-gray">
          Any personal updates to remember (family, hobbies, life events)
        </p>
        <textarea
          value={personalContext}
          onChange={(e) => onPersonalContextChange(e.target.value)}
          placeholder="e.g., Mentioned daughter's soccer tournament next week..."
          className="w-full rounded border border-border bg-cream p-3 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          rows={2}
        />
      </div>
    </div>
  );
}
