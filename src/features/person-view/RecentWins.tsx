import type { Win } from '../../types';

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function RecentWins({ wins }: { wins: Win[] }) {
  if (wins.length === 0) {
    return null;
  }

  return (
    <div>
      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
        Recent Wins
      </h3>
      <ul className="space-y-3">
        {wins.slice(0, 5).map((win) => (
          <li key={win.id} className="flex items-start gap-3 text-sm">
            <span className="mt-0.5 text-sage">&#9733;</span>
            <div>
              <p className="text-walnut">{win.text}</p>
              <p className="mt-0.5 font-mono text-xs text-warm-gray/60">{formatDate(win.date)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
