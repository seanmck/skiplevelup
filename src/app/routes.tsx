import type { RouteObject } from 'react-router';
import { Layout } from './Layout';
import { TeamPage } from '../features/roster/TeamPage';
import { PersonView } from '../features/person-view/PersonView';
import { CaptureFlow } from '../features/capture/CaptureFlow';
import { Dashboard } from '../features/dashboard/Dashboard';
import { FormerList } from '../features/former/FormerList';
import { SettingsPage } from '../features/settings/SettingsPage';
import { PromosPage } from '../features/promos/PromosPage';
import { CheckInsPage } from '../features/checkins/CheckInsPage';
import { FollowUpsPage } from '../features/followups/FollowUpsPage';
import { MeetingModePage } from '../features/talent-discussion/MeetingModePage';
import { PromoDiscussionPage } from '../features/promo-discussion/PromoDiscussionPage';
import { TeamOverviewPage } from '../features/team-overview/TeamOverviewPage';
import { HelpPage } from '../features/help/HelpPage';
import { CohortPage } from '../features/cohorts/CohortPage';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/check-ins', element: <CheckInsPage /> },
      { path: '/check-ins/overdue', element: <CheckInsPage initialTab="overdue" /> },
      { path: '/team', element: <TeamPage /> },
      { path: '/person/:id', element: <PersonView /> },
      { path: '/person/:id/capture', element: <CaptureFlow /> },
      { path: '/follow-ups', element: <FollowUpsPage /> },
      { path: '/promos', element: <PromosPage /> },
      { path: '/promos/discussion', element: <PromoDiscussionPage /> },
      { path: '/talent-discussion/overview', element: <TeamOverviewPage /> },
      { path: '/talent-discussion/cohorts', element: <CohortPage /> },
      { path: '/talent-discussion/meeting', element: <MeetingModePage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/help', element: <HelpPage /> },
      { path: '/former', element: <FormerList /> },
    ],
  },
];
