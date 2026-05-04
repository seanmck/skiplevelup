import { Link } from 'react-router';

export function StatsBar({
  teamSize,
  upcomingCount,
  attentionCount,
  openFollowUps,
}: {
  teamSize: number;
  upcomingCount: number;
  attentionCount: number;
  openFollowUps: number;
}) {
  const stats = [
    { label: 'Team Size', value: teamSize },
    { label: 'Upcoming (7d)', value: upcomingCount },
    { label: 'Needs Attention', value: attentionCount, alert: attentionCount > 0 },
    { label: 'Open Follow-ups', value: openFollowUps, alert: openFollowUps > 5, href: '/follow-ups' },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((stat) => {
        const card = (
          <>
            <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
              {stat.label}
            </p>
            <p
              className={`mt-1 font-mono text-2xl font-medium ${
                stat.alert ? 'text-terracotta' : 'text-walnut'
              }`}
            >
              {stat.value}
            </p>
          </>
        );

        return stat.href ? (
          <Link
            key={stat.label}
            to={stat.href}
            className="rounded-lg border border-border bg-cream-card p-5 shadow-[0_1px_3px_rgba(44,36,24,0.06)] hover:border-gold transition-colors"
          >
            {card}
          </Link>
        ) : (
          <div
            key={stat.label}
            className="rounded-lg border border-border bg-cream-card p-5 shadow-[0_1px_3px_rgba(44,36,24,0.06)]"
          >
            {card}
          </div>
        );
      })}
    </div>
  );
}
