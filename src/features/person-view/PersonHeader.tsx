import { useRef, useEffect } from 'react';
import type { Person } from '../../types';
import { updatePerson } from '../../db/hooks/usePeople';

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function formatDate(date: Date | null | undefined): string {
  if (!date) return 'Not set';
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function daysSince(date: Date | null | undefined): string {
  if (!date) return '';
  const diff = Math.floor(
    (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diff === 0) return 'today';
  if (diff === 1) return '1 day ago';
  return `${diff} days ago`;
}

function tenure(since: Date | undefined): string {
  if (!since) return '';
  const months = Math.floor(
    (Date.now() - new Date(since).getTime()) / (1000 * 60 * 60 * 24 * 30)
  );
  if (months < 12) return `${months}mo`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${years}y ${rem}mo` : `${years}y`;
}

function toInputDate(date: Date | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export function PersonHeader({
  person,
  managerName,
}: {
  person: Person;
  managerName?: string;
}) {
  const dateRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleNextMeetingChange(value: string) {
    if (!person.id) return;
    if (value) {
      updatePerson(person.id, { nextMeeting: new Date(value + 'T12:00:00') });
    } else {
      updatePerson(person.id, { nextMeeting: null });
    }
  }

  async function handlePhoto(file: Blob) {
    if (!person.id) return;
    const dataUrl = await fileToDataUrl(file);
    await updatePerson(person.id, { photo: dataUrl });
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) await handlePhoto(file);
  }

  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handlePhoto(file);
          }
          return;
        }
      }
    }
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  });

  return (
    <div className="flex items-start gap-5">
      <div
        onClick={() => fileRef.current?.click()}
        className="group relative flex h-16 w-16 flex-shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-walnut text-xl font-semibold text-cream"
        title="Click to upload photo, or paste from clipboard"
      >
        {person.photo ? (
          <img
            src={person.photo}
            alt={person.name}
            className="h-full w-full object-cover"
          />
        ) : (
          getInitials(person.name)
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-walnut/60 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-[10px] text-cream">
            {person.photo ? 'Change' : 'Add photo'}
          </span>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-walnut">{person.name}</h1>
          {person.level && (
            <span className="rounded border border-border bg-cream px-2 py-0.5 font-mono text-xs text-walnut">
              {person.level}
            </span>
          )}
          {person.careerStage && (
            <span className="rounded border border-border bg-cream px-2 py-0.5 font-mono text-xs text-walnut">
              {person.careerStage}
            </span>
          )}
          {person.relationshipType && (
            <span className="rounded border border-border bg-cream px-2 py-0.5 font-mono text-xs text-warm-gray">
              {person.relationshipType}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-sm text-warm-gray">
          {person.role} &middot; {person.team}
          {person.location && ` · ${person.location}`}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-warm-gray">
          {person.since && <span>Tenure: {tenure(person.since)}</span>}
          {person.levelSince && <span>In level: {tenure(person.levelSince)}</span>}
          {managerName && <span>Reports to: {managerName}</span>}
          <span>
            Last met: {formatDate(person.lastMeeting)}
            {person.lastMeeting && (
              <span className="text-warm-gray/60">
                {' '}({daysSince(person.lastMeeting)})
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            Next:{' '}
            <button
              onClick={() => dateRef.current?.showPicker()}
              className="text-gold hover:text-walnut transition-colors cursor-pointer"
            >
              {formatDate(person.nextMeeting)}
            </button>
            <input
              ref={dateRef}
              type="date"
              value={toInputDate(person.nextMeeting)}
              onChange={(e) => handleNextMeetingChange(e.target.value)}
              className="sr-only"
            />
          </span>
        </div>
      </div>
    </div>
  );
}
