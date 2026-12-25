import type { CollectionName, Collections } from '@/domain/types';

import { dirtyKey } from '../records';
import { applyRemote, forgetChild, markPushed, setMeta, startOver, useStore } from '../store';
import type { SyncStore } from './engine';

/** Connects the sync engine to the app's store. */
export const syncStore: SyncStore = {
  dirtyRecords<C extends CollectionName>(collection: C) {
    const { tables, dirty } = useStore.getState();
    const records = Object.values(tables[collection]) as Collections[C][];
    return records.filter((record) => dirty[dirtyKey(collection, record.id)]);
  },
  sharedChildIds: () => useStore.getState().meta.sharedChildIds,
  setSharedChildIds: (ids) => setMeta('sharedChildIds', ids),
  cursor: (key) => useStore.getState().meta.cursors[key] ?? null,
  setCursor: (key, value) => setMeta('cursors', { ...useStore.getState().meta.cursors, [key]: value }),
  applyRemote,
  markPushed,
  forgetChild,
  startOver,
  members: () => useStore.getState().meta.members,
  setMembers: (members) => setMeta('members', members),
};
