import type { RouteObject } from 'react-router';
import { Layout } from './Layout';
import { PersonList } from '../features/roster/PersonList';
import { PersonView } from '../features/person-view/PersonView';
import { CaptureFlow } from '../features/capture/CaptureFlow';
import { OrgTree } from '../features/org/OrgTree';
import { Dashboard } from '../features/dashboard/Dashboard';
import { OverdueList } from '../features/overdue/OverdueList';
import { UpcomingList } from '../features/upcoming/UpcomingList';
import { FormerList } from '../features/former/FormerList';
import { TalentDiscussionPage } from '../features/talent-discussion/TalentDiscussionPage';
import { PromosPage } from '../features/promos/PromosPage';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/upcoming', element: <UpcomingList /> },
      { path: '/overdue', element: <OverdueList /> },
      { path: '/team', element: <PersonList /> },
      { path: '/person/:id', element: <PersonView /> },
      { path: '/person/:id/capture', element: <CaptureFlow /> },
      { path: '/org', element: <OrgTree /> },
      { path: '/promos', element: <PromosPage /> },
      { path: '/talent-discussion', element: <TalentDiscussionPage /> },
      { path: '/former', element: <FormerList /> },
    ],
  },
];
