import type { ReactNode } from 'react';

interface Props {
  eyebrow: string;
  title: string;
  footnote?: string;
  legend?: { label: string; color: string }[];
  children: ReactNode;
}

export function ChartCard({ eyebrow, title, footnote, legend, children }: Props) {
  return (
    <section className="cs-card flex flex-col px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="cs-eyebrow">{eyebrow}</div>
          <h3
            className="cs-display mt-1"
            style={{
              fontSize: '17px',
              fontWeight: 600,
              color: 'var(--color-ink)',
              lineHeight: 1.2,
            }}
          >
            {title}
          </h3>
        </div>
        {legend && legend.length > 0 && (
          <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {legend.map((l) => (
              <li
                key={l.label}
                className="cs-mono flex items-center gap-1.5"
                style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
              >
                <span
                  aria-hidden
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    background: l.color,
                    display: 'inline-block',
                  }}
                />
                {l.label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-4 flex-1">{children}</div>
      {footnote && (
        <div
          className="cs-mono mt-3"
          style={{ fontSize: '11px', color: 'var(--color-ink-2)' }}
        >
          {footnote}
        </div>
      )}
    </section>
  );
}
