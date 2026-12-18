import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useActivePeople } from '../db/hooks/usePeople';
import { useManagerDataSettings } from '../shared/ManagerDataContext';
import { TopoWatermark } from './TopoWatermark';

interface NavItemSpec {
  to: string;
  label: string;
  badge?: { count: number; tone: 'moss' | 'signal' };
  activeFor?: string;
}

function useNavItems(): NavItemSpec[] {
  const people = useActivePeople();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();

  let overdue = 0;
  let upcoming = 0;
  for (const p of people) {
    if (!p.nextMeeting) {
      if (!p.lastMeeting) overdue++;
      else {
        const days = Math.floor((Date.now() - new Date(p.lastMeeting).getTime()) / (1000 * 60 * 60 * 24));
        if (days > 180) overdue++;
      }
    }
    if (p.nextMeeting) {
      const meetDate = new Date(p.nextMeeting);
      meetDate.setHours(0, 0, 0, 0);
      if (meetDate.getTime() >= todayMs) upcoming++;
    }
  }

  return [
    { to: '/', label: 'Dashboard' },
    { to: '/talent-discussion/overview', label: 'Talent Discussion', activeFor: '/talent-discussion' },
    {
      to: '/check-ins',
      label: 'Check-ins',
      badge: overdue > 0
        ? { count: overdue, tone: 'signal' }
        : upcoming > 0
          ? { count: upcoming, tone: 'moss' }
          : undefined,
    },
    { to: '/follow-ups', label: 'Follow-ups' },
    { to: '/team',       label: 'Roster' },
    { to: '/promos',     label: 'Promos' },
    { to: '/playground',  label: 'Org Playground' },
    { to: '/former',     label: 'Former' },
    { to: '/settings',   label: 'Settings' },
    { to: '/help',       label: 'Help' },
  ];
}

function todayLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });
}

function pageBreadcrumb(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  if (pathname.startsWith('/talent-discussion/cohorts')) return 'Talent Discussion · Cohorts';
  if (pathname.startsWith('/talent-discussion/overview')) return 'Talent Discussion · Overview';
  if (pathname.startsWith('/talent-discussion/meeting')) return 'Talent Discussion · Meeting';
  if (pathname.startsWith('/check-ins')) return 'Check-ins';
  if (pathname.startsWith('/follow-ups')) return 'Follow-ups';
  if (pathname.startsWith('/team')) return 'Roster';
  if (pathname.startsWith('/promos')) return 'Promos';
  if (pathname.startsWith('/playground')) return 'Org Playground';
  if (pathname.startsWith('/former')) return 'Former';
  if (pathname.startsWith('/settings')) return 'Settings';
  if (pathname.startsWith('/help')) return 'Help';
  if (pathname.startsWith('/person/')) return 'Person';
  return '';
}

export function Layout() {
  const items = useNavItems();
  const { hideManagerData, toggleHideManagerData } = useManagerDataSettings();
  const location = useLocation();

  return (
    <div className="flex h-screen bg-paper">
      {/* Sidebar */}
      <aside
        className="flex w-[210px] flex-shrink-0 flex-col"
        style={{ background: 'var(--color-ink)', color: 'var(--color-paper)' }}
      >
        <div className="px-5 pt-7 pb-5">
          <Link to="/" className="flex items-center gap-2.5">
            <BlazeLogo />
            <div className="leading-none">
              <div className="cs-display text-[18px] font-semibold tracking-tight" style={{ color: 'var(--color-paper)' }}>
                SkipLevelUp
              </div>
              <div
                className="mt-1 cs-mono"
                style={{ fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-mist)' }}
              >
                Cascade · 03
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-2 pt-2 space-y-px">
          {items.map((item) => {
            const forcedActive = item.activeFor
              ? location.pathname.startsWith(item.activeFor)
              : false;
            return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `cs-nav-item${isActive || forcedActive ? ' active' : ''}`
              }
            >
              <span>{item.label}</span>
              {item.badge && (
                <span
                  className="cs-mono"
                  style={{
                    fontSize: '10px',
                    padding: '1px 6px',
                    borderRadius: '2px',
                    background: item.badge.tone === 'signal'
                      ? 'var(--color-signal)'
                      : 'var(--color-moss)',
                    color: 'var(--color-paper)',
                  }}
                >
                  {item.badge.count}
                </span>
              )}
            </NavLink>
            );
          })}
        </nav>

        <div className="px-5 pb-6 pt-4 space-y-3" style={{ borderTop: '1px solid rgba(248,244,232,0.10)' }}>
          <div>
            <div
              className="cs-mono"
              style={{ fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-mist)' }}
            >
              Signed in
            </div>
            <div className="mt-1 text-[13px]" style={{ color: 'var(--color-paper)' }}>
              Sean McKenna
            </div>
          </div>
          <button
            onClick={toggleHideManagerData}
            className="flex w-full items-center gap-2 text-[12px] cursor-pointer"
            style={{ color: hideManagerData ? 'var(--color-paper)' : 'var(--color-mist)' }}
          >
            <span
              className="relative inline-flex h-4 w-7 flex-shrink-0 items-center rounded-full transition-colors"
              style={{ background: hideManagerData ? 'var(--color-moss)' : 'rgba(248,244,232,0.15)' }}
            >
              <span
                className="inline-block h-3 w-3 rounded-full transition-transform"
                style={{
                  background: 'var(--color-paper)',
                  transform: `translateX(${hideManagerData ? '14px' : '2px'})`,
                }}
              />
            </span>
            <span>Manager Review</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <main className="relative flex-1 overflow-auto">
        <TopoWatermark />
        <div className="relative px-10 pt-7 pb-12">
          <div className={location.pathname.startsWith('/playground') ? '' : 'mx-auto max-w-[1180px]'}>
            {/* Top crumb row */}
            <div className="flex items-baseline justify-between">
              <span className="cs-eyebrow">{pageBreadcrumb(location.pathname)}</span>
              <span className="cs-eyebrow">{todayLabel()}</span>
            </div>
            <div className="cs-rule mt-2 mb-7" />

            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}

function BlazeLogo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <path d="M14 3 L25 24 L3 24 Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M14 11 L20 22 L8 22 Z" fill="currentColor" />
    </svg>
  );
}
