import { useState } from 'react';
import type { TalentDiscussion, RetentionRisk, TalentCategory } from '../../types';
import { db } from '../../db/database';

const RISK_COLORS: Record<string, string> = {
  high: 'text-terracotta',
  medium: 'text-amber-signal',
  low: 'text-sage',
};

function currentMonthValue(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function dateToMonthValue(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function Field({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div>
      <span className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">{label}</span>
      <p className="mt-0.5 text-sm text-walnut whitespace-pre-wrap">{value}</p>
    </div>
  );
}

function TalentDiscussionForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<TalentDiscussion> & { month?: string };
  onSave: (data: { month: string; discussion: Omit<TalentDiscussion, 'id' | 'personId' | 'date'> }) => void;
  onCancel: () => void;
}) {
  const [month, setMonth] = useState(initial?.month ?? currentMonthValue());
  const [retentionRisk, setRetentionRisk] = useState<RetentionRisk | ''>(initial?.retentionRisk ?? '');
  const [talentCategory, setTalentCategory] = useState<TalentCategory | ''>(initial?.talentCategory ?? '');
  const [promoTimeline, setPromoTimeline] = useState(initial?.promoTimeline ?? '');
  const [goodJob, setGoodJob] = useState(initial?.goodJob ?? '');
  const [connected, setConnected] = useState(initial?.connected ?? '');
  const [strengths, setStrengths] = useState(initial?.strengths ?? '');
  const [devOpps, setDevOpps] = useState(initial?.developmentOpportunities ?? '');
  const [circles, setCircles] = useState(initial?.circlesOfImpact ?? '');
  const [landing, setLanding] = useState(initial?.processOfLanding ?? '');

  function handleSubmit() {
    onSave({
      month,
      discussion: {
        retentionRisk: retentionRisk || undefined,
        talentCategory: talentCategory || undefined,
        promoTimeline: promoTimeline.trim() || undefined,
        goodJob: goodJob.trim() || undefined,
        connected: connected.trim() || undefined,
        strengths: strengths.trim() || undefined,
        developmentOpportunities: devOpps.trim() || undefined,
        circlesOfImpact: circles.trim() || undefined,
        processOfLanding: landing.trim() || undefined,
      },
    });
  }

  return (
    <div className="rounded-lg border border-border bg-cream-card p-4 space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Month</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full rounded border border-border bg-cream px-3 py-2 font-mono text-sm text-walnut focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Retention Risk</label>
          <select value={retentionRisk} onChange={(e) => setRetentionRisk(e.target.value as RetentionRisk | '')} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none">
            <option value="">—</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Talent Category</label>
          <select value={talentCategory} onChange={(e) => setTalentCategory(e.target.value as TalentCategory | '')} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut focus:border-gold focus:outline-none">
            <option value="">—</option>
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
            <option value="special">Special</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Promo Timeline</label>
          <input type="text" value={promoTimeline} onChange={(e) => setPromoTimeline(e.target.value)} placeholder="e.g., FY26 Q2" className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Good Job?</label>
          <textarea value={goodJob} onChange={(e) => setGoodJob(e.target.value)} rows={2} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Connected?</label>
          <textarea value={connected} onChange={(e) => setConnected(e.target.value)} rows={2} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Strengths</label>
          <textarea value={strengths} onChange={(e) => setStrengths(e.target.value)} rows={2} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Development Opportunities</label>
          <textarea value={devOpps} onChange={(e) => setDevOpps(e.target.value)} rows={2} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Circles of Impact</label>
          <textarea value={circles} onChange={(e) => setCircles(e.target.value)} rows={2} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">Process of Landing</label>
          <textarea value={landing} onChange={(e) => setLanding(e.target.value)} rows={2} className="w-full rounded border border-border bg-cream px-3 py-2 text-sm text-walnut placeholder:text-warm-gray/50 focus:border-gold focus:outline-none" />
        </div>
      </div>
      <div className="flex gap-2">
        <button onClick={handleSubmit} className="rounded bg-walnut px-3 py-1.5 text-xs font-medium text-cream hover:bg-walnut/90">Save</button>
        <button onClick={onCancel} className="rounded border border-border px-3 py-1.5 text-xs font-medium text-walnut hover:border-gold">Cancel</button>
      </div>
    </div>
  );
}

export function TalentDiscussionSection({
  personId,
  entries,
}: {
  personId: number;
  entries: TalentDiscussion[];
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  async function handleAdd(data: { month: string; discussion: Omit<TalentDiscussion, 'id' | 'personId' | 'date'> }) {
    const [y, m] = data.month.split('-').map(Number);
    await db.talentDiscussions.add({
      personId,
      date: new Date(y, m - 1, 1),
      ...data.discussion,
    });
    setAdding(false);
  }

  async function handleEdit(id: number, data: { month: string; discussion: Omit<TalentDiscussion, 'id' | 'personId' | 'date'> }) {
    const [y, m] = data.month.split('-').map(Number);
    await db.talentDiscussions.update(id, {
      date: new Date(y, m - 1, 1),
      ...data.discussion,
    });
    setEditingId(null);
  }

  async function handleDelete(id: number) {
    await db.talentDiscussions.delete(id);
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.5px] text-warm-gray">
          Talent Discussions
          <span className="ml-1 normal-case tracking-normal text-warm-gray/60">({entries.length})</span>
        </h3>
        <button onClick={() => setAdding(!adding)} className="text-xs font-medium text-gold hover:text-walnut transition-colors">+ Add Entry</button>
      </div>

      {adding && (
        <div className="mb-4">
          <TalentDiscussionForm
            onSave={handleAdd}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {entries.length === 0 && !adding ? null : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <div key={entry.id} className="group rounded-lg border border-border bg-cream-card p-4">
              {editingId === entry.id ? (
                <TalentDiscussionForm
                  initial={{
                    ...entry,
                    month: dateToMonthValue(entry.date),
                  }}
                  onSave={(data) => handleEdit(entry.id!, data)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <p className="font-mono text-xs text-warm-gray/60">
                        {new Date(entry.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                      </p>
                      {entry.retentionRisk && (
                        <span className={`font-mono text-xs font-medium ${RISK_COLORS[entry.retentionRisk]}`}>
                          {entry.retentionRisk.toUpperCase()} risk
                        </span>
                      )}
                      {entry.talentCategory && (
                        <span className="rounded border border-border bg-cream px-1.5 py-0.5 font-mono text-[10px] text-walnut">
                          {entry.talentCategory}
                        </span>
                      )}
                      {entry.promoTimeline && (
                        <span className="font-mono text-xs text-warm-gray">
                          Promo: {entry.promoTimeline}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setEditingId(entry.id!)} className="text-[11px] text-warm-gray hover:text-walnut transition-colors">Edit</button>
                      <button onClick={() => handleDelete(entry.id!)} className="text-[11px] text-warm-gray hover:text-terracotta transition-colors">Delete</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <Field label="Good Job?" value={entry.goodJob} />
                    <Field label="Connected?" value={entry.connected} />
                    <Field label="Strengths" value={entry.strengths} />
                    <Field label="Development Opportunities" value={entry.developmentOpportunities} />
                    <Field label="Circles of Impact" value={entry.circlesOfImpact} />
                    <Field label="Process of Landing" value={entry.processOfLanding} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
