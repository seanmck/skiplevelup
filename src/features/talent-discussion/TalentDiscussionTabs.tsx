import { NavLink } from 'react-router';

const TABS: { to: string; label: string }[] = [
  { to: '/talent-discussion/overview', label: 'Overview' },
  { to: '/talent-discussion/cohorts', label: 'Cohorts' },
  { to: '/talent-discussion/meeting', label: 'Meeting' },
];

export function TalentDiscussionTabs() {
  return (
    <div
      role="tablist"
      className="inline-flex items-center"
      style={{
        border: '1px solid var(--color-rule)',
        borderRadius: '3px',
        background: 'var(--color-paper)',
        padding: '2px',
      }}
    >
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          role="tab"
          end
          className={({ isActive }) =>
            `cs-mono px-3 py-1.5 transition-colors${isActive ? ' tab-active' : ''}`
          }
          style={({ isActive }) => ({
            fontSize: '11px',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: isActive ? 'var(--color-paper)' : 'var(--color-ink-2)',
            background: isActive ? 'var(--color-ink)' : 'transparent',
            borderRadius: '2px',
            textDecoration: 'none',
          })}
        >
          {t.label}
        </NavLink>
      ))}
    </div>
  );
}
