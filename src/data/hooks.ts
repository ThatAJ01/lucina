import { useMemo } from 'react';

import { isReadable } from '@/domain/entry-check';
import type { Child, Collections, Entry, Metric } from '@/domain/types';

import { useAuth } from './auth';
import type { ChildCollection } from './records';
import { useStore } from './store';

export function useChildren(): Child[] {
  const table = useStore((s) => s.tables.children);
  return useMemo(() => Object.values(table).sort((a, b) => a.birthDate.localeCompare(b.birthDate)), [table]);
}

/** The child the whole app currently shows, or null before the first one is added. */
export function useActiveChild(): Child | null {
  const children = useChildren();
  const activeId = useStore((s) => s.meta.activeChildId);
  return children.find((child) => child.id === activeId) ?? children[0] ?? null;
}

/** Records of one child, without deleted ones. */
export function useRecords<C extends ChildCollection>(collection: C, childId: string | undefined): Collections[C][] {
  const table = useStore((s) => s.tables[collection]);
  return useMemo(
    () =>
      (Object.values(table) as Collections[C][]).filter(
        (record) =>
          record.childId === childId &&
          record.deletedAt === null &&
          (collection !== 'entries' || isReadable(record as Entry)),
      ),
    [table, childId, collection],
  );
}

export function useMetrics(childId: string | undefined): Metric[] {
  const metrics = useRecords('metrics', childId);
  return useMemo(() => [...metrics].sort((a, b) => a.name.localeCompare(b.name)), [metrics]);
}

export const useUnits = () => useStore((s) => s.meta.unitSystem);

/** False for people who were invited as "view only". */
export function useCanEdit(childId: string | undefined): boolean {
  // The session needs a moment after the start; until then the last account counts.
  const accountId = useStore((s) => s.meta.accountId);
  const userId = useAuth((s) => s.userId) ?? accountId;
  const members = useStore((s) => s.meta.members);
  const me = members.find((m) => m.childId === childId && m.userId === userId);
  return me?.role !== 'viewer';
}
