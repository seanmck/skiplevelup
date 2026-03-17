import { useState } from 'react';
import type { FollowUpOwner } from '../../types';
import type { CaptureFollowUp } from './hooks/useCaptureState';

export function FollowUpsStep({
  followUps,
  onChange,
}: {
  followUps: CaptureFollowUp[];
  onChange: (items: CaptureFollowUp[]) => void;
}) {
  const [text, setText] = useState('');
  const [owner, setOwner] = useState<FollowUpOwner>('you');

  function handleAdd() {
    if (!text.trim()) return;
    onChange([...followUps, { text: text.trim(), owner }]);
    setText('');
  }

  function handleRemove(index: number) {
    onChange(followUps.filter((_, i) => i !== index));
  }

  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-walnut">Follow-ups</h2>
      <p className="mb-5 text-sm text-warm-gray">
        What action items came out of this meeting?
      </p>

      <div className="mb-5 flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Add a follow-up item..."
          className="flex-1 rounded-lg border border-border bg-cream px-4 py-2.5 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none"
          autoFocus
        />
        <div className="flex rounded-lg border border-border overflow-hidden">
          <button
            onClick={() => setOwner('you')}
            className={`px-3 py-2.5 text-sm ${
              owner === 'you'
                ? 'bg-gold/15 text-walnut'
                : 'bg-cream text-warm-gray hover:bg-cream-card'
            }`}
          >
            You
          </button>
          <button
            onClick={() => setOwner('them')}
            className={`px-3 py-2.5 text-sm ${
              owner === 'them'
                ? 'bg-cream-card text-walnut'
                : 'bg-cream text-warm-gray hover:bg-cream-card'
            }`}
          >
            Them
          </button>
        </div>
        <button
          onClick={handleAdd}
          className="rounded-lg bg-walnut px-4 py-2.5 text-sm font-medium text-cream hover:bg-walnut/90"
        >
          Add
        </button>
      </div>

      {followUps.length > 0 && (
        <ul className="space-y-2">
          {followUps.map((item, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-lg border border-border bg-cream-card px-4 py-3 text-sm"
            >
              <span className="flex-1 text-walnut">{item.text}</span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                  item.owner === 'you'
                    ? 'border-gold/40 text-gold'
                    : 'border-border text-warm-gray'
                }`}
              >
                {item.owner === 'you' ? 'You' : 'Them'}
              </span>
              <button
                onClick={() => handleRemove(i)}
                className="text-warm-gray/40 hover:text-terracotta transition-colors"
              >
                &times;
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
