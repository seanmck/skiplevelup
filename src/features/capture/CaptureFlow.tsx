import { useParams, useNavigate, Link } from 'react-router';
import { usePerson } from '../../db/hooks/usePeople';
import { updatePerson } from '../../db/hooks/usePeople';
import { useCaptureState } from './hooks/useCaptureState';
import { MoodStep } from './MoodStep';
import { NotesStep } from './NotesStep';
import { FollowUpsStep } from './FollowUpsStep';
import { ThemesStep } from './ThemesStep';
import { ReviewStep } from './ReviewStep';
import { db } from '../../db/database';

export function CaptureFlow() {
  const { id } = useParams<{ id: string }>();
  const personId = id ? Number(id) : undefined;
  const person = usePerson(personId);
  const navigate = useNavigate();
  const { step, totalSteps, data, next, back, updateData } = useCaptureState();

  if (!person) {
    return (
      <div className="p-12 text-center text-warm-gray">
        Person not found.{' '}
        <Link to="/" className="text-gold hover:text-walnut transition-colors">
          Back to roster
        </Link>
      </div>
    );
  }

  async function handleSave() {
    if (!personId) return;

    const meetingDate = new Date(data.meetingDate + 'T12:00:00');

    if (data.mood) {
      await db.moods.add({ personId, score: data.mood, date: meetingDate });
    }

    if (data.notes.trim()) {
      await db.notes.add({ personId, text: data.notes.trim(), date: meetingDate });
    }

    if (data.followUps.length > 0) {
      await db.followUps.bulkAdd(
        data.followUps.map((f) => ({
          personId,
          text: f.text,
          done: false,
          owner: f.owner,
          date: meetingDate,
        }))
      );
    }

    if (data.themes.length > 0) {
      await db.themeCoverage.bulkAdd(
        data.themes.map((theme) => ({ personId, theme, date: meetingDate }))
      );
    }

    if (data.winText.trim()) {
      await db.wins.add({ personId, text: data.winText.trim(), date: meetingDate });
    }

    if (data.personalContext.trim()) {
      const currentNotes = person!.personalNotes || '';
      const separator = currentNotes ? '\n' : '';
      await updatePerson(personId, {
        personalNotes: currentNotes + separator + data.personalContext.trim(),
      });
    }

    await updatePerson(personId, { lastMeeting: meetingDate });

    navigate(`/person/${personId}`);
  }

  const progressPercent = (step / totalSteps) * 100;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to={`/person/${personId}`}
          className="text-sm text-warm-gray hover:text-walnut transition-colors"
        >
          &larr; Back to {person.name}
        </Link>
        <span className="font-mono text-sm text-warm-gray">
          Step {step} of {totalSteps}
        </span>
      </div>

      <div className="mb-8 flex items-center gap-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Meeting date
        </span>
        <input
          type="date"
          value={data.meetingDate}
          onChange={(e) => updateData({ meetingDate: e.target.value })}
          className="rounded border border-border bg-cream-card px-2.5 py-1 font-mono text-sm text-walnut focus:border-gold focus:outline-none"
        />
      </div>

      {/* Progress bar */}
      <div className="mb-10 h-1 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-gold transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Step content */}
      <div className="mb-10">
        {step === 1 && (
          <MoodStep
            value={data.mood}
            onSelect={(score) => {
              updateData({ mood: score });
              next();
            }}
          />
        )}
        {step === 2 && (
          <NotesStep
            notes={data.notes}
            personalContext={data.personalContext}
            onNotesChange={(notes) => updateData({ notes })}
            onPersonalContextChange={(personalContext) =>
              updateData({ personalContext })
            }
          />
        )}
        {step === 3 && (
          <FollowUpsStep
            followUps={data.followUps}
            onChange={(followUps) => updateData({ followUps })}
          />
        )}
        {step === 4 && (
          <ThemesStep
            selectedThemes={data.themes}
            winText={data.winText}
            onThemesChange={(themes) => updateData({ themes })}
            onWinTextChange={(winText) => updateData({ winText })}
          />
        )}
        {step === 5 && <ReviewStep data={data} personName={person.name} />}
      </div>

      {/* Navigation */}
      <div className="flex justify-between">
        <button
          onClick={back}
          disabled={step === 1}
          className="rounded-lg border border-border bg-cream px-4 py-2.5 text-sm font-medium text-walnut hover:border-gold disabled:invisible transition-colors"
        >
          Back
        </button>
        {step < totalSteps ? (
          step !== 1 && (
            <button
              onClick={next}
              className="rounded-lg bg-walnut px-5 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90 transition-colors"
            >
              Next
            </button>
          )
        ) : (
          <button
            onClick={handleSave}
            className="rounded-lg bg-sage px-5 py-2.5 text-sm font-medium text-cream hover:bg-sage/90 transition-colors"
          >
            Save Capture
          </button>
        )}
      </div>
    </div>
  );
}
