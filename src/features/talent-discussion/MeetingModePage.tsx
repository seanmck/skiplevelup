import { useMemo, useState } from 'react';
import { useActivePeople } from '../../db/hooks/usePeople';
import { useTalentDiscussionsForCycle } from '../../db/hooks/useTalentDiscussionsForCycle';
import { useManagerDataSettings } from '../../shared/ManagerDataContext';
import { CalibrationHeader } from './CalibrationHeader';
import { MeetingAgenda } from './MeetingAgenda';
import { MeetingPersonDetail } from './MeetingPersonDetail';
import { TalentDiscussionTabs } from './TalentDiscussionTabs';
import {
  type Segment,
  countsBySegment,
  peopleInSegment,
  sortPeopleForAgenda,
} from './segments';
import { useActiveCycle } from './useActiveCycle';

export function MeetingModePage() {
  const rawPeople = useActivePeople();
  const { hideManagerData, managerIds } = useManagerDataSettings();

  // Manager Review mode strips out anyone referenced as a manager — the
  // discussion is for the population being reviewed, not the reviewers.
  const allPeople = useMemo(
    () =>
      hideManagerData
        ? rawPeople.filter((p) => p.id === undefined || !managerIds.has(p.id))
        : rawPeople,
    [rawPeople, hideManagerData, managerIds],
  );

  const [cycle, setCycle] = useActiveCycle();
  const [segment, setSegment] = useState<Segment>('tops');
  const [levelDir, setLevelDir] = useState<'asc' | 'desc'>('asc');
  const [managerFilter, setManagerFilter] = useState<number | null>(null);
  const [timelineFilter, setTimelineFilter] = useState<string | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);

  const personIds = useMemo(
    () => allPeople.map((p) => p.id).filter((id): id is number => id !== undefined),
    [allPeople],
  );
  const tdMap = useTalentDiscussionsForCycle(personIds, cycle);

  const counts = useMemo(() => countsBySegment(allPeople, tdMap), [allPeople, tdMap]);

  const peopleInCurrentSegment = useMemo(
    () => peopleInSegment(segment, allPeople, tdMap),
    [segment, allPeople, tdMap],
  );

  // Filtered + sorted list as it appears in the agenda; drives prev/next.
  // Slicer filters are silently dropped if they no longer apply to the current segment.
  const orderedAgenda = useMemo(() => {
    const managerApplies =
      managerFilter !== null && peopleInCurrentSegment.some((p) => p.managerId === managerFilter);
    const timelineApplies =
      timelineFilter !== null && peopleInCurrentSegment.some((p) => p.promoTimeline === timelineFilter);
    let filtered = peopleInCurrentSegment;
    if (managerApplies) filtered = filtered.filter((p) => p.managerId === managerFilter);
    if (timelineApplies) filtered = filtered.filter((p) => p.promoTimeline === timelineFilter);
    return sortPeopleForAgenda(filtered, segment, levelDir);
  }, [peopleInCurrentSegment, managerFilter, timelineFilter, segment, levelDir]);

  // Effective selection — if the user's pick is no longer in the current ordered
  // list (e.g. they switched segments, or the person was recategorized), fall
  // back to the first visible person. Derived during render to avoid setState
  // in effect.
  const effectivePersonId = useMemo<number | null>(() => {
    if (orderedAgenda.length === 0) return null;
    if (selectedPersonId !== null && orderedAgenda.some((p) => p.id === selectedPersonId)) {
      return selectedPersonId;
    }
    return orderedAgenda[0].id ?? null;
  }, [orderedAgenda, selectedPersonId]);

  const selectedPerson = useMemo(
    () => allPeople.find((p) => p.id === effectivePersonId),
    [allPeople, effectivePersonId],
  );

  const selectedIndex = useMemo(
    () => orderedAgenda.findIndex((p) => p.id === effectivePersonId),
    [orderedAgenda, effectivePersonId],
  );
  const hasPrev = selectedIndex > 0;
  const hasNext = selectedIndex >= 0 && selectedIndex < orderedAgenda.length - 1;

  function handlePrev() {
    if (selectedIndex > 0) {
      const prev = orderedAgenda[selectedIndex - 1];
      if (prev?.id !== undefined) setSelectedPersonId(prev.id);
    }
  }
  function handleNext() {
    if (selectedIndex >= 0 && selectedIndex < orderedAgenda.length - 1) {
      const next = orderedAgenda[selectedIndex + 1];
      if (next?.id !== undefined) setSelectedPersonId(next.id);
    }
  }

  return (
    <div className="space-y-7">
      <CalibrationHeader
        cycle={cycle}
        onCycleChange={setCycle}
        counts={counts}
        activeSegment={segment}
        onSegmentChange={(next) => {
          setSegment(next);
          setSelectedPersonId(null);
          setManagerFilter(null);
          setTimelineFilter(null);
        }}
        tabs={<TalentDiscussionTabs />}
      />

      <div className="grid gap-5" style={{ gridTemplateColumns: '320px 1fr' }}>
        <MeetingAgenda
          segment={segment}
          people={peopleInCurrentSegment}
          allPeople={rawPeople}
          tdMap={tdMap}
          selectedPersonId={effectivePersonId}
          onSelect={setSelectedPersonId}
          levelDir={levelDir}
          onLevelDirChange={setLevelDir}
          managerFilter={managerFilter}
          onManagerFilterChange={setManagerFilter}
          timelineFilter={timelineFilter}
          onTimelineFilterChange={setTimelineFilter}
        />

        {selectedPerson && selectedPerson.id !== undefined ? (
          <MeetingPersonDetail
            person={selectedPerson}
            allPeople={rawPeople}
            td={tdMap.get(selectedPerson.id)}
            cycle={cycle}
            onPrev={handlePrev}
            onNext={handleNext}
            hasPrev={hasPrev}
            hasNext={hasNext}
          />
        ) : (
          <div
            className="cs-card flex items-center justify-center text-[14px] italic"
            style={{ minHeight: '600px', color: 'var(--color-ink-2)' }}
          >
            {allPeople.length === 0
              ? 'Add people in the Roster to start a talent discussion.'
              : 'Pick a person from the agenda to begin.'}
          </div>
        )}
      </div>
    </div>
  );
}
