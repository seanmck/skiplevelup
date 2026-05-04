import type { ReactNode } from 'react';

export function RedactedSection({
  isRedacted,
  label,
  children,
}: {
  isRedacted: boolean;
  label: string;
  children: ReactNode;
}) {
  if (isRedacted) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm italic text-warm-gray">
        {label} hidden in manager review mode
      </div>
    );
  }
  return <>{children}</>;
}
