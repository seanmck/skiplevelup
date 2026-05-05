import { useEffect } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** Optional eyebrow line above the title (e.g. "Velocity"). */
  eyebrow?: React.ReactNode;
  children: React.ReactNode;
}

export function Drawer({ open, onClose, title, eyebrow, children }: Props) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 15, 15, 0.18)',
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'auto' : 'none',
          transition: 'opacity 160ms ease',
          zIndex: 40,
        }}
      />
      <aside
        role="dialog"
        aria-modal="true"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'min(420px, 100vw)',
          background: 'var(--color-paper)',
          borderLeft: '1px solid var(--color-rule)',
          boxShadow: '-12px 0 32px rgba(15, 15, 15, 0.08)',
          transform: open ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 200ms ease',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <header
          className="px-5 py-4 flex items-start justify-between gap-3"
          style={{ borderBottom: '1px solid var(--color-rule-2)' }}
        >
          <div className="min-w-0">
            {eyebrow && <div className="cs-eyebrow">{eyebrow}</div>}
            <div
              className="cs-display mt-1"
              style={{
                fontSize: '20px',
                lineHeight: 1.15,
                fontWeight: 600,
                color: 'var(--color-ink)',
              }}
            >
              {title}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cs-mono"
            style={{
              fontSize: '11px',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: 'var(--color-ink-2)',
              background: 'transparent',
              border: '1px solid var(--color-rule)',
              borderRadius: '3px',
              padding: '4px 9px',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Close
          </button>
        </header>
        <div className="flex-1 overflow-auto">{children}</div>
      </aside>
    </>
  );
}
