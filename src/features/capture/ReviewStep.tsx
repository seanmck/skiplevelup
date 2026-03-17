import type { CaptureData } from './hooks/useCaptureState';
import { MoodBadge } from '../../shared/MoodBadge';
import { ThemeTag } from '../../shared/ThemeTag';

export function ReviewStep({
  data,
  personName,
}: {
  data: CaptureData;
  personName: string;
}) {
  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-walnut">
        Review & Save
      </h2>
      <p className="mb-5 text-sm text-warm-gray">
        Review your capture for {personName} before saving
      </p>

      <div className="space-y-5 rounded-lg border border-border bg-cream-card p-6">
        <div>
          <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">Meeting Date</span>
          <p className="mt-1.5 font-mono text-sm text-walnut">
            {new Date(data.meetingDate + 'T12:00:00').toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>

        {data.mood && (
          <div>
            <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">Mood</span>
            <div className="mt-1.5">
              <MoodBadge score={data.mood} size="lg" />
            </div>
          </div>
        )}

        {data.notes && (
          <div>
            <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">Notes</span>
            <p className="mt-1.5 text-sm text-walnut whitespace-pre-wrap">
              {data.notes}
            </p>
          </div>
        )}

        {data.personalContext && (
          <div>
            <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">
              Personal Context
            </span>
            <p className="mt-1.5 text-sm italic text-walnut/80">
              {data.personalContext}
            </p>
          </div>
        )}

        {data.followUps.length > 0 && (
          <div>
            <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">
              Follow-ups ({data.followUps.length})
            </span>
            <ul className="mt-1.5 space-y-1.5">
              {data.followUps.map((f, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm text-walnut">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                  {f.text}
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                      f.owner === 'you'
                        ? 'border-gold/40 text-gold'
                        : 'border-border text-warm-gray'
                    }`}
                  >
                    {f.owner === 'you' ? 'You' : 'Them'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data.themes.length > 0 && (
          <div>
            <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">Themes</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {data.themes.map((t) => (
                <ThemeTag key={t} theme={t} />
              ))}
            </div>
          </div>
        )}

        {data.winText && (
          <div>
            <span className="text-[11px] uppercase tracking-[0.5px] text-warm-gray">Win</span>
            <p className="mt-1.5 text-sm text-sage">{data.winText}</p>
          </div>
        )}
      </div>
    </div>
  );
}
