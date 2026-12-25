import { isShown, seesOf, seesTheSame } from '@/domain/access';
import type { Child, CollectionName, Collections, Member } from '@/domain/types';

import { CHILD_COLLECTIONS, COLLECTIONS, type ChildCollection } from '../records';
import { RejectedError, type Remote } from './remote.types';

/** The part of the local store that syncing touches. */
export interface SyncStore {
  dirtyRecords<C extends CollectionName>(collection: C): Collections[C][];
  sharedChildIds(): string[];
  setSharedChildIds(ids: string[]): void;
  cursor(key: string): string | null;
  setCursor(key: string, value: string): void;
  applyRemote<C extends CollectionName>(collection: C, records: readonly Collections[C][]): void;
  markPushed<C extends CollectionName>(collection: C, records: readonly Collections[C][]): void;
  forgetChild(childId: string): void;
  members(): Member[];
  setMembers(members: Member[]): void;
  /** Drops what is not shown any more and reads the rest of this child again from the start. */
  startOver(childId: string, isKept: <C extends ChildCollection>(collection: C, record: Collections[C]) => boolean): void;
}

export interface SyncResult {
  /** Local changes the server refused. They stay on this phone. */
  rejected: number;
}

const BATCH = 200;
/**
 * A slow transaction can become visible after a faster one with a later time.
 * Reading a little of the past again makes sure such rows are not skipped.
 */
const OVERLAP_MS = 60_000;

/** One full round: learn which children are ours, send local changes, fetch remote ones. */
export async function syncOnce(store: SyncStore, remote: Remote, userId: string): Promise<SyncResult> {
  const children = await remote.listChildren();
  forgetLostChildren(store, children);
  store.applyRemote('children', children);

  let rejected = 0;
  for (const collection of COLLECTIONS) rejected += await pushCollection(store, remote, collection);

  // List again: children created on this phone exist on the server only now.
  const childIds = (await remote.listChildren()).map((child) => child.id);
  store.setSharedChildIds(childIds);
  // Before fetching, because the owner may have changed what we get to see.
  followAccess(store, await remote.listMembers(), userId);
  for (const childId of childIds) {
    for (const collection of CHILD_COLLECTIONS) await pullCollection(store, remote, collection, childId);
  }
  return { rejected };
}

/** A child that was on the server and is gone was deleted, or our access was removed. */
function forgetLostChildren(store: SyncStore, children: readonly Child[]) {
  const present = new Set(children.map((child) => child.id));
  for (const id of store.sharedChildIds()) {
    if (!present.has(id)) store.forgetChild(id);
  }
}

/**
 * The server only sends rows we may see, and only what is new. So when our
 * access changes, old rows have to go, and newly visible ones have to be asked for.
 */
function followAccess(store: SyncStore, members: Member[], userId: string) {
  const before = store.members();
  for (const mine of members.filter((m) => m.userId === userId)) {
    const previous = before.find((m) => m.userId === userId && m.childId === mine.childId);
    if (!previous || seesTheSame(previous, mine)) continue;
    const sees = seesOf(mine);
    store.startOver(mine.childId, (collection, record) => isShown(sees, collection, record));
  }
  store.setMembers(members);
}

async function pushCollection<C extends CollectionName>(store: SyncStore, remote: Remote, collection: C) {
  const records = store.dirtyRecords(collection);
  let rejected = 0;
  for (let i = 0; i < records.length; i += BATCH) {
    const batch = records.slice(i, i + BATCH);
    try {
      await remote.push(collection, batch);
      store.markPushed(collection, batch);
    } catch (error) {
      if (!(error instanceof RejectedError)) throw error;
      // One bad row fails the whole batch; send them singly so the rest get through.
      for (const record of batch) {
        try {
          await remote.push(collection, [record]);
          store.markPushed(collection, [record]);
        } catch (single) {
          if (!(single instanceof RejectedError)) throw single;
          rejected += 1;
        }
      }
    }
  }
  return rejected;
}

async function pullCollection(store: SyncStore, remote: Remote, collection: ChildCollection, childId: string) {
  const key = `${childId}:${collection}`;
  const last = store.cursor(key);
  let since = last && new Date(Date.parse(last) - OVERLAP_MS).toISOString();
  let skip = 0;
  for (;;) {
    const page = await remote.pull(collection, childId, since, skip);
    store.applyRemote(collection, page.records);
    if (page.cursor && page.cursor !== last) store.setCursor(key, page.cursor);
    if (!page.hasMore || !page.cursor) return;
    // Many rows can share one moment, for example when a phone uploads a whole
    // week. The time alone would then ask for the same page forever.
    if (page.cursor === since) skip += page.records.length;
    else {
      since = page.cursor;
      skip = 0;
    }
  }
}
