import { Link } from 'react-router';
import type { Person, Mood } from '../../types';
import { MoodDot } from '../../shared/MoodBadge';
import { Avatar } from '../../shared/Avatar';

function daysSince(date: Date | null | undefined): string {
  if (!date) return 'Never';
  const diff = Math.floor(
    (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diff === 0) return 'Today';
  if (diff === 1) return '1d ago';
  return `${diff}d ago`;
}

export function PersonRow({
  person,
  latestMood,
  selectable,
  selected,
  onToggle,
}: {
  person: Person;
  latestMood?: Mood;
  selectable?: boolean;
  selected?: boolean;
  onToggle?: (id: number) => void;
}) {
  const lastMetStr = daysSince(person.lastMeeting);
  const isOverdue = person.lastMeeting
    ? Math.floor((Date.now() - new Date(person.lastMeeting).getTime()) / (1000 * 60 * 60 * 24)) > 14
    : false;

  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-cream-card px-6 py-4 shadow-[0_1px_3px_rgba(44,36,24,0.06)] transition-colors hover:bg-cream"
      style={selected ? { borderColor: 'var(--color-ink)', background: 'var(--color-cream)' } : undefined}
    >
      {selectable && (
        <button
          type="button"
          onClick={() => person.id !== undefined && onToggle?.(person.id)}
          className="flex h-5 w-5 items-center justify-center flex-shrink-0 rounded-sm"
          style={{
            border: `1.5px solid ${selected ? 'var(--color-ink)' : 'var(--color-border)'}`,
            background: selected ? 'var(--color-ink)' : 'transparent',
            color: 'var(--color-cream)',
            fontSize: '11px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          {selected && '✓'}
        </button>
      )}
      <Link
        to={`/person/${person.id}`}
        className="flex flex-1 items-center gap-4 min-w-0"
      >
        <Avatar name={person.name} photo={person.photo} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-walnut truncate">
              {person.name}
            </span>
            {latestMood && <MoodDot score={latestMood.score} />}
          </div>
          <p className="text-sm text-warm-gray truncate">
            {person.role} &middot; {person.team}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[11px] uppercase tracking-wide text-warm-gray">Last met</p>
          <p className={`font-mono text-sm ${isOverdue ? 'text-terracotta' : lastMetStr === 'Never' ? 'text-warm-gray' : 'text-walnut'}`}>
            {lastMetStr}
          </p>
        </div>
      </Link>
      <Link
        to={`/person/${person.id}/capture`}
        className="flex-shrink-0 rounded border border-border bg-cream px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold transition-colors"
      >
        Capture
      </Link>
    </div>
  );
}
