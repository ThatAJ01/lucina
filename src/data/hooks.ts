import { useMemo } from 'react';

import { type Sees, seesOf } from '@/domain/access';
import { isReadable } from '@/domain/entry-check';
import {
  type ApgarCheck, type BirthApgar, type Child, type Collections, type Entry, isApgarCheck, isBirthApgar, type Member, type Metric,
} from '@/domain/types';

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

/** Records of one child, without deleted ones. The Apgar score from birth is not part of the log, see useApgar. */
export function useRecords<C extends ChildCollection>(collection: C, childId: string | undefined): Collections[C][] {
  const table = useStore((s) => s.tables[collection]);
  return useMemo(
    () =>
      (Object.values(table) as Collections[C][]).filter(
        (record) =>
          record.childId === childId &&
          record.deletedAt === null &&
          (collection !== 'entries' || (isReadable(record as Entry) && !isBirthApgar(record as Entry))),
      ),
    [table, childId, collection],
  );
}

/** The score from the birth record. If two phones added one each, the later one counts. */
export function useApgar(childId: string | undefined): BirthApgar | null {
  const table = useStore((s) => s.tables.entries);
  return useMemo(() => {
    const found = Object.values(table).filter(
      (entry): entry is BirthApgar =>
        isBirthApgar(entry) && entry.childId === childId && entry.deletedAt === null && isReadable(entry),
    );
    return found.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ?? null;
  }, [table, childId]);
}

/** What the family checked later, newest first. */
export function useApgarChecks(childId: string | undefined): ApgarCheck[] {
  const entries = useRecords('entries', childId);
  return useMemo(
    () => entries.filter(isApgarCheck).sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt)),
    [entries],
  );
}

export function useMetrics(childId: string | undefined): Metric[] {
  const metrics = useRecords('metrics', childId);
  return useMemo(() => [...metrics].sort((a, b) => a.name.localeCompare(b.name)), [metrics]);
}

export const useUnits = () => useStore((s) => s.meta.unitSystem);

/** Our own place in the family of a child; undefined while the profile is not shared. */
function useMe(childId: string | undefined): Member | undefined {
  // The session needs a moment after the start; until then the last account counts.
  const accountId = useStore((s) => s.meta.accountId);
  const userId = useAuth((s) => s.userId) ?? accountId;
  const members = useStore((s) => s.meta.members);
  return members.find((m) => m.childId === childId && m.userId === userId);
}

/** False for people who were invited as "view only". */
export const useCanEdit = (childId: string | undefined): boolean => useMe(childId)?.role !== 'viewer';

/** Tells which parts are shared with us, so that screens leave out the others instead of showing them empty. */
export const useSees = (childId: string | undefined): Sees => seesOf(useMe(childId));
