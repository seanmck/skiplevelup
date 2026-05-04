import { useActivePeople } from '../../db/hooks/usePeople';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import type { Mood } from '../../types';
import { calculateVelocity, type VelocityResult } from '../velocity/calculateVelocity';
import { StatsBar } from './StatsBar';
import { EngagementDistribution } from './EngagementDistribution';
import { NeedsAttention } from './NeedsAttention';
import { UpcomingThisWeek } from './UpcomingThisWeek';
import { useManagerDataSettings } from '../../shared/ManagerDataContext';

export function Dashboard() {
  const people = useActivePeople();
  const allMoods = useLiveQuery(() => db.moods.toArray()) ?? [];
  const allFollowUps = useLiveQuery(() => db.followUps.toArray()) ?? [];
  const allRewards = useLiveQuery(() => db.rewards.toArray()) ?? [];

  // Latest mood per person
  const latestMoods = new Map<number, Mood>();
  for (const mood of allMoods) {
    const existing = latestMoods.get(mood.personId);
    if (!existing || new Date(mood.date) > new Date(existing.date)) {
      latestMoods.set(mood.personId, mood);
    }
  }

  // Recent moods per person (last 4) for trend detection
  const recentMoods = new Map<number, Mood[]>();
  for (const mood of allMoods) {
    const list = recentMoods.get(mood.personId) ?? [];
    list.push(mood);
    recentMoods.set(mood.personId, list);
  }
  for (const [id, moods] of recentMoods) {
    moods.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    recentMoods.set(id, moods.slice(-4));
  }

  // Open follow-ups where owner is 'you'
  const openFollowUps = allFollowUps.filter((f) => !f.done);

  // Upcoming meetings (next 7 days)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sevenDaysOut = new Date(today);
  sevenDaysOut.setDate(sevenDaysOut.getDate() + 7);

  const upcoming = people
    .filter(
      (p) => {
        if (!p.nextMeeting) return false;
        const meetDate = new Date(p.nextMeeting);
        meetDate.setHours(0, 0, 0, 0);
        return meetDate >= today && meetDate <= sevenDaysOut;
      }
    )
    .sort(
      (a, b) =>
        new Date(a.nextMeeting!).getTime() - new Date(b.nextMeeting!).getTime()
    );

  const { hideManagerData, managerIds } = useManagerDataSettings();

  // Velocity for each person
  const velocities = new Map<number, VelocityResult>();
  for (const p of people) {
    velocities.set(p.id!, calculateVelocity(p, people, allRewards));
  }

  // Needs attention: declining mood, overdue, or velocity stalled/approaching
  const needsAttention = people.filter((p) => {
    const mood = latestMoods.get(p.id!);
    if (mood && mood.score <= 1) return true;
    if (!p.nextMeeting && p.lastMeeting) {
      const daysSince = Math.floor(
        (Date.now() - new Date(p.lastMeeting).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSince > 180) return true;
    }
    const isManager = hideManagerData && managerIds.has(p.id!);
    if (!isManager) {
      const v = velocities.get(p.id!);
      if (v?.classification === 'stalled') return true;
      if (v?.classification === 'approaching' && v.orgAvgMonths && v.currentIntervalMonths !== null && v.currentIntervalMonths > v.orgAvgMonths) return true;
    }
    return false;
  });

  // Sort needs attention by urgency: low mood first, then overdue
  needsAttention.sort((a, b) => {
    const moodA = latestMoods.get(a.id!)?.score ?? 3;
    const moodB = latestMoods.get(b.id!)?.score ?? 3;
    if (moodA !== moodB) return moodA - moodB;
    const daysA = a.lastMeeting
      ? Math.floor((Date.now() - new Date(a.lastMeeting).getTime()) / (1000 * 60 * 60 * 24))
      : 999;
    const daysB = b.lastMeeting
      ? Math.floor((Date.now() - new Date(b.lastMeeting).getTime()) / (1000 * 60 * 60 * 24))
      : 999;
    return daysB - daysA;
  });

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-walnut">Dashboard</h1>

      <StatsBar
        teamSize={people.length}
        upcomingCount={upcoming.length}
        attentionCount={needsAttention.length}
        openFollowUps={openFollowUps.length}
      />

      <EngagementDistribution latestMoods={latestMoods} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <NeedsAttention
          people={needsAttention}
          latestMoods={latestMoods}
          velocities={velocities}
        />
        <UpcomingThisWeek
          people={upcoming}
          latestMoods={latestMoods}
          recentMoods={recentMoods}
        />
      </div>
    </div>
  );
}
