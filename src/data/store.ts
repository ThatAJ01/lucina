import { create } from 'zustand';

import type { Appearance } from '@/domain/appearance';
import type { Country } from '@/domain/emergency';
import type { LastKindWord } from '@/domain/kind-words';
import type { CollectionName, Collections, Entry, Member } from '@/domain/types';
import type { UnitSystem } from '@/domain/units';

import { database } from './database';
import type { StoredRow } from './database.types';
import { applyLanguage, type LanguageChoice } from './device-locale';
import { fileStore } from './files/file-store';
import {
  CHILD_COLLECTIONS,
  dirtyKey,
  emptyTables,
  nextUpdatedAt,
  shouldTakeRemote,
  upgradeRecord,
  type ChildCollection,
  type DirtyKey,
  type RecordTables,
} from './records';

export interface CalendarSettings {
  /** Device calendar that receives the events; null while the feature is off. */
  calendarId: string | null;
  appointments: boolean;
  routines: boolean;
  dailySummary: boolean;
  milestones: boolean;
}

/** Values kept next to the records. Each key is stored separately. */
export interface Meta {
  activeChildId: string | null;
  unitSystem: UnitSystem;
  appearance: Appearance;
  language: LanguageChoice;
  /** For the emergency numbers; null follows the phone's time zone. */
  country: Country | null;
  calendar: CalendarSettings;
  /** Device events created by us: plan key to event id and content hash. */
  calendarLinks: Record<string, { eventId: string; hash: string }>;
  /** Account the local data belongs to; null while used without an account. */
  accountId: string | null;
  /** Children known to exist on the server. */
  sharedChildIds: string[];
  /** Per child and collection, how far we have read. */
  cursors: Record<string, string>;
  members: Member[];
  /** Documents imported on this phone whose file is not on the server yet. */
  filesToUpload: string[];
  /** Server paths of files that were deleted on this phone. */
  filesToDelete: string[];
  lastBackupAt: string | null;
  /** The hint to pin the website to the home screen was put away. */
  pinHintHidden: boolean;
  /** Per child, the last monthly birthday whose notice was put away. */
  birthdaysSeen: Record<string, number>;
  /** Short encouragement when Lucina is opened. */
  kindWords: boolean;
  lastKindWord: LastKindWord | null;
}

const defaultMeta: Meta = {
  activeChildId: null,
  unitSystem: 'metric',
  appearance: 'auto',
  language: 'auto',
  country: null,
  calendar: { calendarId: null, appointments: true, routines: true, dailySummary: false, milestones: true },
  calendarLinks: {},
  accountId: null,
  sharedChildIds: [],
  cursors: {},
  members: [],
  filesToUpload: [],
  filesToDelete: [],
  lastBackupAt: null,
  pinHintHidden: false,
  birthdaysSeen: {},
  kindWords: true,
  lastKindWord: null,
};

interface StoreState {
  ready: boolean;
  tables: RecordTables;
  dirty: Partial<Record<DirtyKey, true>>;
  meta: Meta;
  /** Set when writing to the phone's storage failed, so that it is not lost silently. */
  storageError: string | null;
  /** Some rows on this phone could not be read. */
  hasDamage: boolean;
}

export const useStore = create<StoreState>(() => ({
  ready: false,
  tables: emptyTables(),
  dirty: {},
  meta: defaultMeta,
  storageError: null,
  hasDamage: false,
}));

const { getState, setState } = useStore;

// Writes run one after another so that a newer version never lands first.
let writes: Promise<void> = Promise.resolve();
function persist(write: () => Promise<void>) {
  writes = writes.then(write).catch((error: unknown) => {
    setState({ storageError: error instanceof Error ? error.message : String(error) });
  });
  return writes;
}

export async function loadStore() {
  const { rows, meta: saved, damaged } = await database.load();
  const meta: Meta = { ...defaultMeta, ...saved };
  // Switches that were added later start with their default.
  meta.calendar = { ...defaultMeta.calendar, ...meta.calendar };
  applyLanguage(meta.language);
  const tables = emptyTables();
  const dirty: StoreState['dirty'] = {};
  for (const row of rows) {
    // Written by a newer version of the app.
    if (!(row.collection in tables)) continue;
    (tables[row.collection] as Record<string, StoredRow['record']>)[row.id] = upgradeRecord(row.collection, row.record);
    if (row.dirty) dirty[dirtyKey(row.collection, row.id)] = true;
  }
  setState({ ready: true, tables, dirty, meta, hasDamage: damaged > 0 });
}

export function setMeta<K extends keyof Meta>(key: K, value: Meta[K]) {
  setState((s) => ({ meta: { ...s.meta, [key]: value } }));
  void persist(() => database.setMeta(key, value));
}

/** Texts have to change before anything is drawn again, so this comes before the state. */
export function chooseLanguage(language: LanguageChoice) {
  applyLanguage(language);
  setMeta('language', language);
}

const tableOf = <C extends CollectionName>(collection: C) =>
  getState().tables[collection] as Record<string, Collections[C] | undefined>;

function writeRecords<C extends CollectionName>(collection: C, records: readonly Collections[C][], isDirty: boolean) {
  if (records.length === 0) return;
  setState((s) => {
    const table = { ...s.tables[collection] } as Record<string, Collections[C]>;
    const dirty = { ...s.dirty };
    for (const record of records) {
      table[record.id] = record;
      if (isDirty) dirty[dirtyKey(collection, record.id)] = true;
      else delete dirty[dirtyKey(collection, record.id)];
    }
    return { tables: { ...s.tables, [collection]: table }, dirty };
  });
  void persist(() => database.put(records.map((record) => ({ collection, id: record.id, record, dirty: isDirty }))));
}

/** Saves a change made by the user on this phone. */
export function saveRecord<C extends CollectionName>(collection: C, record: Collections[C]) {
  const previous = tableOf(collection)[record.id];
  writeRecords(collection, [{ ...record, updatedAt: nextUpdatedAt(previous?.updatedAt, new Date()) }], true);
}

/** Keeps the time these entries came with; see src/domain/check-ins.ts. */
export const addCheckIns = (entries: readonly Entry[]) => writeRecords('entries', entries, true);

/** Takes records from a backup unless this phone has the same or a newer version. Returns how many were taken. */
export function restoreRecords<C extends CollectionName>(collection: C, records: readonly Collections[C][]): number {
  const table = tableOf(collection);
  const newer = records.filter((record) => {
    const own = table[record.id];
    return !own || Date.parse(record.updatedAt) > Date.parse(own.updatedAt);
  });
  writeRecords(collection, newer.map((record) => upgradeRecord(collection, record)), true);
  return newer.length;
}

function setDeleted(collection: ChildCollection, id: string, deletedAt: string | null) {
  const record = tableOf(collection)[id];
  if (record) saveRecord(collection, { ...record, deletedAt });
}

export const deleteRecord = (collection: ChildCollection, id: string) =>
  setDeleted(collection, id, new Date().toISOString());

/** Undoes deleteRecord. */
export const restoreRecord = (collection: ChildCollection, id: string) => setDeleted(collection, id, null);

export function applyRemote<C extends CollectionName>(collection: C, records: readonly Collections[C][]) {
  const { dirty } = getState();
  const table = tableOf(collection);
  writeRecords(
    collection,
    records
      .filter((r) => shouldTakeRemote(table[r.id], Boolean(dirty[dirtyKey(collection, r.id)]), r))
      .map((r) => upgradeRecord(collection, r)),
    false,
  );
}

/** Clears the "not yet uploaded" mark, unless the record changed again meanwhile. */
export function markPushed<C extends CollectionName>(collection: C, pushed: readonly Collections[C][]) {
  const table = tableOf(collection);
  writeRecords(
    collection,
    pushed.filter((r) => table[r.id]?.updatedAt === r.updatedAt),
    false,
  );
}

/** Takes records of a child off this phone, without telling the server. */
function takeOut(childId: string, isGone: (collection: CollectionName, id: string) => boolean) {
  const removed: Pick<StoredRow, 'collection' | 'id'>[] = [];
  const { tables: before, dirty: dirtyBefore } = getState();
  const tables = { ...before, children: { ...before.children } };
  const dirty = { ...dirtyBefore };
  if (isGone('children', childId)) {
    removed.push({ collection: 'children', id: childId });
    delete tables.children[childId];
    delete dirty[dirtyKey('children', childId)];
  }
  for (const collection of CHILD_COLLECTIONS) {
    const kept: Record<string, unknown> = {};
    for (const [id, record] of Object.entries(before[collection])) {
      if (record.childId === childId && isGone(collection, id)) {
        removed.push({ collection, id });
        delete dirty[dirtyKey(collection, id)];
      } else {
        kept[id] = record;
      }
    }
    Object.assign(tables, { [collection]: kept });
  }
  setState({ tables, dirty });
  void persist(async () => {
    await database.remove(removed);
    for (const { collection, id } of removed) if (collection === 'documents') await fileStore.remove(id);
  });
  const { cursors } = getState().meta;
  setMeta('cursors', Object.fromEntries(Object.entries(cursors).filter(([key]) => !key.startsWith(childId))));
}

/** Forgets a child on this phone only. */
export function forgetChild(childId: string) {
  takeOut(childId, () => true);
  const { meta, tables } = getState();
  setMeta('sharedChildIds', meta.sharedChildIds.filter((id) => id !== childId));
  setMeta('members', meta.members.filter((m) => m.childId !== childId));
  if (meta.activeChildId === childId) setMeta('activeChildId', Object.keys(tables.children)[0] ?? null);
}

/** After a change of access. What was written here and not sent yet stays. */
export function startOver(
  childId: string,
  isKept: <C extends ChildCollection>(collection: C, record: Collections[C]) => boolean,
) {
  const { tables, dirty } = getState();
  takeOut(childId, (collection, id) => {
    if (collection === 'children' || dirty[dirtyKey(collection, id)]) return false;
    return !isKept(collection, tables[collection][id]);
  });
}

/**
 * Empties the phone, for example when signing out. Display preferences survive,
 * and so do the calendar links: they are needed to remove our events later.
 */
export async function wipeStore() {
  const { unitSystem, appearance, language, country, calendar, calendarLinks, kindWords } = getState().meta;
  const kept = { unitSystem, appearance, language, country, calendar, calendarLinks, kindWords };
  setState({ tables: emptyTables(), dirty: {}, meta: { ...defaultMeta, ...kept } });
  await persist(async () => {
    await database.clear();
    await fileStore.clear();
    for (const [key, value] of Object.entries(kept)) await database.setMeta(key, value);
  });
}
