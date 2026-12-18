import { createBrowserRouter, RouterProvider } from 'react-router';
import { useEffect } from 'react';
import { routes } from './routes';
import { seedDatabase } from '../db/seed';
import { runMigrations } from '../db/migrations';
import { syncAllPersonLevelsFromPromotions } from '../db/promotionLevels';
import { ManagerDataProvider } from '../shared/ManagerDataContext';

const router = createBrowserRouter(routes);

export default function App() {
  useEffect(() => {
    seedDatabase()
      .then(() => runMigrations())
      .then(() => syncAllPersonLevelsFromPromotions());
  }, []);

  return (
    <ManagerDataProvider>
      <RouterProvider router={router} />
    </ManagerDataProvider>
  );
}
