import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { useActivePeople } from '../db/hooks/usePeople';
import { BackupPanel } from '../features/backup/BackupPanel';

function useCounts() {
  const people = useActivePeople();
  const now = Date.now();

  let overdue = 0;
  let upcoming = 0;

  for (const p of people) {
    if (!p.nextMeeting) {
      if (!p.lastMeeting) {
        overdue++;
      } else {
        const days = Math.floor((now - new Date(p.lastMeeting).getTime()) / (1000 * 60 * 60 * 24));
        if (days > 180) overdue++;
      }
    }
    if (p.nextMeeting && new Date(p.nextMeeting).getTime() >= now) {
      upcoming++;
    }
  }

  return { overdue, upcoming };
}

export function Layout() {
  const { overdue: overdueCount, upcoming: upcomingCount } = useCounts();
  const [showBackup, setShowBackup] = useState(false);

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Sidebar */}
      <aside className="flex w-56 flex-shrink-0 flex-col border-r border-border bg-cream-card">
        <div className="px-6 pt-8 pb-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="text-xl font-bold text-walnut">
              Skip Level Up
            </span>
          </Link>
        </div>
        <nav className="mt-2 flex-1 space-y-0.5 px-3">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            Dashboard
          </Link>
          <Link
            to="/upcoming"
            className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            <span>Upcoming</span>
            {upcomingCount > 0 && (
              <span className="rounded-full bg-gold px-2 py-0.5 font-mono text-[10px] font-medium text-walnut">
                {upcomingCount}
              </span>
            )}
          </Link>
          <Link
            to="/overdue"
            className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            <span>Overdue</span>
            {overdueCount > 0 && (
              <span className="rounded-full bg-terracotta px-2 py-0.5 font-mono text-[10px] font-medium text-cream">
                {overdueCount}
              </span>
            )}
          </Link>
          <Link
            to="/team"
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            Team
          </Link>
          <Link
            to="/org"
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            Org Structure
          </Link>
          <Link
            to="/promos"
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            Promos
          </Link>
          <Link
            to="/talent-discussion"
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-walnut hover:bg-cream"
          >
            Talent Discussion
          </Link>
          <Link
            to="/former"
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-warm-gray hover:bg-cream hover:text-walnut"
          >
            Former
          </Link>
        </nav>
        <div className="border-t border-border px-3 py-3">
          <button
            onClick={() => setShowBackup(true)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-warm-gray hover:bg-cream hover:text-walnut transition-colors"
          >
            Backup & Restore
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto px-8 pt-8 pb-8">
        <div className="mx-auto max-w-4xl">
          <Outlet />
        </div>
      </main>

      {showBackup && <BackupPanel onClose={() => setShowBackup(false)} />}
    </div>
  );
}
