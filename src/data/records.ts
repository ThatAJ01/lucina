import type { CollectionName, Collections } from '@/domain/types';

/** In upload order: a child has to exist before its records. */
export const COLLECTIONS = [
  'children',
  'entries',
  'metrics',
  'routines',
  'appointments',
  'contacts',
  'documents',
] as const satisfies readonly CollectionName[];

/** Collections that belong to a child, as opposed to the child itself. */
export type ChildCollection = Exclude<CollectionName, 'children'>;

export const CHILD_COLLECTIONS = [
  'entries',
  'metrics',
  'routines',
  'appointments',
  'contacts',
  'documents',
] as const satisfies readonly ChildCollection[];

export type RecordTables = { [C in CollectionName]: Record<string, Collections[C]> };

export const emptyTables = (): RecordTables => ({
  children: {},
  entries: {},
  metrics: {},
  routines: {},
  appointments: {},
  contacts: {},
  documents: {},
});

/** Fields that were added after the first version, for records saved before that. */
const ADDED_LATER: { [C in CollectionName]?: Partial<Collections[C]> } = {
  children: { avatar: '', bloodType: '', allergies: '', conditions: '', insurance: '' },
  routines: { autoFrom: null, autoWithin: 5, autoData: null },
};
export const upgradeRecord = <C extends CollectionName>(collection: C, record: Collections[C]): Collections[C] => ({
  ...ADDED_LATER[collection],
  ...record,
});

export type DirtyKey = `${CollectionName}:${string}`;
export const dirtyKey = (collection: CollectionName, id: string): DirtyKey => `${collection}:${id}`;

/**
 * The time to stamp on a change. Always later than the version it replaces,
 * even when the other phone's clock ran ahead of this one.
 */
export function nextUpdatedAt(previous: string | undefined, now: Date): string {
  const floor = previous ? Date.parse(previous) + 1 : 0;
  return new Date(Math.max(now.getTime(), floor)).toISOString();
}

interface Versioned {
  updatedAt: string;
  deletedAt?: string | null;
}

/** Decides whether a row from the server replaces the local one. Newer wins. */
export function shouldTakeRemote(local: Versioned | undefined, localDirty: boolean, remote: Versioned): boolean {
  if (!local) return true;
  const localTime = Date.parse(local.updatedAt);
  const remoteTime = Date.parse(remote.updatedAt);
  if (localDirty) return remoteTime >= localTime;
  // Rows are pulled with some overlap; skipping known ones avoids needless redraws.
  return remoteTime !== localTime || Boolean(remote.deletedAt) !== Boolean(local.deletedAt);
}
