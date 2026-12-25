import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/data/auth';
import { addCheckIns, deleteRecord, useStore } from '@/data/store';
import { checkInChanges } from '@/domain/check-ins';

function run() {
  const { tables, meta } = useStore.getState();
  const userId = useAuth.getState().userId ?? meta.accountId;
  const readOnly = new Set(
    meta.members.filter((m) => m.userId === userId && m.role === 'viewer').map((m) => m.childId),
  );
  const routines = Object.values(tables.routines).filter((r) => !r.deletedAt && !readOnly.has(r.childId));
  if (!routines.some((r) => r.autoFrom)) return;
  const { add, remove } = checkInChanges(routines, Object.values(tables.entries), new Date());
  addCheckIns(add);
  for (const id of remove) deleteRecord('entries', id);
}

/** Logs due automatic check-ins now, when the app is reopened, and twice a minute while it is open. */
export function useCheckIns(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    run();
    const timer = setInterval(run, 30_000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, [ready]);
}
