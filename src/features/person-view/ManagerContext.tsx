export function ManagerContext({ note }: { note: string }) {
  return (
    <div className="border-l-2 border-gold bg-cream-card rounded-r-lg py-4 pl-5 pr-6">
      <h3 className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.5px] text-plum">
        Manager Context
      </h3>
      <p className="text-sm italic text-walnut/80">{note}</p>
    </div>
  );
}
