import { useState } from 'react';
import { UpcomingList } from '../upcoming/UpcomingList';
import { OverdueList } from '../overdue/OverdueList';
import { RecentList } from '../recent/RecentList';

type CheckInTab = 'upcoming' | 'overdue' | 'recent';

export function CheckInsPage({ initialTab }: { initialTab?: CheckInTab }) {
  const [tab, setTab] = useState<CheckInTab>(initialTab ?? 'upcoming');

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Check-ins</h1>
      </div>

      <div className="mb-8 border-b border-border">
        <nav className="flex gap-8">
          <button
            onClick={() => setTab('upcoming')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'upcoming'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Upcoming
          </button>
          <button
            onClick={() => setTab('overdue')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'overdue'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Overdue
          </button>
          <button
            onClick={() => setTab('recent')}
            className={`pb-2.5 text-sm font-medium transition-colors ${
              tab === 'recent'
                ? 'border-b-2 border-walnut text-walnut'
                : 'text-warm-gray hover:text-walnut'
            }`}
          >
            Recent
          </button>
        </nav>
      </div>

      {tab === 'upcoming' && <UpcomingList />}
      {tab === 'overdue' && <OverdueList />}
      {tab === 'recent' && <RecentList />}
    </div>
  );
}
