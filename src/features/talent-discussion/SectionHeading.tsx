import type { ReactNode } from 'react';

/**
 * Section heading for the Meeting Mode detail pane and outcomes panel.
 * Display serif heading + hairline rule extending to the right edge — keeps
 * the Cascade hairline pattern but uses the display font so the heading is
 * clearly above narrative prompts (display 15px) and field labels (mono 10px).
 */
export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 mb-4">
      <h3
        className="cs-display"
        style={{
          fontSize: '18px',
          lineHeight: 1.1,
          fontWeight: 600,
          color: 'var(--color-ink)',
          margin: 0,
        }}
      >
        {children}
      </h3>
      <span className="cs-rule flex-1" />
    </div>
  );
}
