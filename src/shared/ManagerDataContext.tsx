import { createContext, useContext, useState, useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';

interface ManagerDataContextValue {
  hideManagerData: boolean;
  toggleHideManagerData: () => void;
  managerIds: Set<number>;
}

const ManagerDataContext = createContext<ManagerDataContextValue>({
  hideManagerData: false,
  toggleHideManagerData: () => {},
  managerIds: new Set(),
});

export function ManagerDataProvider({ children }: { children: ReactNode }) {
  const [hideManagerData, setHideManagerData] = useState(
    () => localStorage.getItem('hide-manager-data') === 'true',
  );

  function toggleHideManagerData() {
    setHideManagerData((prev) => {
      const next = !prev;
      localStorage.setItem('hide-manager-data', String(next));
      return next;
    });
  }

  const people = useLiveQuery(() => db.people.toArray()) ?? [];

  const managerIds = useMemo(() => {
    const ids = new Set<number>();
    for (const p of people) {
      if (p.managerId) ids.add(p.managerId);
    }
    return ids;
  }, [people]);

  const value = useMemo(
    () => ({ hideManagerData, toggleHideManagerData, managerIds }),
    [hideManagerData, managerIds],
  );

  return (
    <ManagerDataContext.Provider value={value}>
      {children}
    </ManagerDataContext.Provider>
  );
}

export function useManagerDataSettings() {
  return useContext(ManagerDataContext);
}

export function useIsRedacted(personId: number | undefined): boolean {
  const { hideManagerData, managerIds } = useContext(ManagerDataContext);
  if (!hideManagerData || !personId) return false;
  return managerIds.has(personId);
}
