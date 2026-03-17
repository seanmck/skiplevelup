import { createBrowserRouter, RouterProvider } from 'react-router';
import { useEffect } from 'react';
import { routes } from './routes';
import { seedDatabase } from '../db/seed';
import { runMigrations } from '../db/migrations';

const router = createBrowserRouter(routes);

export default function App() {
  useEffect(() => {
    seedDatabase().then(() => runMigrations());
  }, []);

  return <RouterProvider router={router} />;
}
