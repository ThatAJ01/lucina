import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  CHILD_COLLECTIONS,
  type ChildCollection,
  dirtyKey,
  emptyTables,
  nextUpdatedAt,
  shouldTakeRemote,
} from '@/data/records';
import { syncOnce, type SyncStore } from '@/data/sync/engine';
import { RejectedError, type Remote } from '@/data/sync/remote.types';
import type { CollectionName, Collections, Entry, Member } from '@/domain/types';

import { makeChild, makeEntry } from './helpers/records';
import { startServer, type TestServer } from './helpers/server';

/** One person's phone: an in-memory store with the same rules as src/data/store.ts. */
function makePhone(remote: Remote & { userId: string }, clockMs = 0) {
  const tables = emptyTables();
  const dirty = new Set<string>();
  const cursors = new Map<string, string>();
  let shared: string[] = [];
  let members: Member[] = [];
  const table = <C extends CollectionName>(c: C) => tables[c] as Record<string, Collections[C]>;

  const store: SyncStore = {
    dirtyRecords: (c) => Object.values(table(c)).filter((r) => dirty.has(dirtyKey(c, r.id))),
    sharedChildIds: () => shared,
    setSharedChildIds: (ids) => (shared = ids),
    cursor: (key) => cursors.get(key) ?? null,
    setCursor: (key, value) => cursors.set(key, value),
    applyRemote(c, records) {
      for (const record of records) {
        const key = dirtyKey(c, record.id);
        if (!shouldTakeRemote(table(c)[record.id], dirty.has(key), record)) continue;
        table(c)[record.id] = record;
        dirty.delete(key);
      }
    },
    markPushed(c, records) {
      for (const r of records) if (table(c)[r.id]?.updatedAt === r.updatedAt) dirty.delete(dirtyKey(c, r.id));
    },
    forgetChild(childId) {
      delete tables.children[childId];
      for (const c of CHILD_COLLECTIONS) {
        for (const r of Object.values(table(c))) if (r.childId === childId) delete table(c)[r.id];
      }
      shared = shared.filter((id) => id !== childId);
    },
    members: () => members,
    setMembers: (next) => (members = next),
    startOver(childId, isKept) {
      for (const c of CHILD_COLLECTIONS) {
        for (const r of Object.values(table(c))) {
          if (r.childId === childId && !dirty.has(dirtyKey(c, r.id)) && !isKept(c, r)) delete table(c)[r.id];
        }
        cursors.delete(`${childId}:${c}`);
      }
    },
  };

  return {
    tables,
    dirty,
    members: () => members,
    save<C extends CollectionName>(c: C, record: Collections[C]) {
      const updatedAt = nextUpdatedAt(table(c)[record.id]?.updatedAt, new Date(Date.now() + clockMs));
      table(c)[record.id] = { ...record, updatedAt };
      dirty.add(dirtyKey(c, record.id));
    },
    sync: () => syncOnce(store, remote, remote.userId),
  };
}

let server: TestServer;
let anna: string;
let ben: string;
beforeAll(async () => {
  server = await startServer();
}, 60_000);
beforeEach(async () => {
  anna = await server.addUser('Anna');
  ben = await server.addUser('Ben');
});

const feed = (childId: string, note = ''): Entry => ({
  ...makeEntry('feeding', '2026-03-05T08:00', { method: 'bottle', amountMl: 60 }, null, childId),
  note,
});

async function shareWithBen(childId: string, role = 'editor') {
  const [row] = await server.as(anna, 'select public.create_invite($1, $2) as code', [childId, role]);
  await server.as(ben, 'select public.accept_invite($1)', [row.code]);
}

describe('two phones', () => {
  it('uploads what was logged before signing in and shows it to the partner', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const dad = makePhone(server.remoteFor(ben));
    const child = makeChild();
    mum.save('children', child);
    const entry = feed(child.id, 'first feed');
    mum.save('entries', entry);
    expect(await mum.sync()).toEqual({ rejected: 0 });
    expect(mum.dirty.size).toBe(0);

    await shareWithBen(child.id);
    await dad.sync();
    expect(dad.tables.children[child.id].name).toBe('Mia');
    expect(dad.tables.entries[entry.id]).toMatchObject({
      note: 'first feed',
      createdBy: anna,
      data: { method: 'bottle', amountMl: 60 },
    });
    expect(dad.members().map((m) => m.displayName).sort()).toEqual(['Anna', 'Ben']);
  });

  it('settles offline edits on both phones to the newest one', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const dad = makePhone(server.remoteFor(ben));
    const child = makeChild();
    const entry = feed(child.id);
    mum.save('children', child);
    mum.save('entries', entry);
    await mum.sync();
    await shareWithBen(child.id);
    await dad.sync();

    mum.save('entries', { ...mum.tables.entries[entry.id], note: 'earlier edit' });
    await new Promise((resolve) => setTimeout(resolve, 5));
    dad.save('entries', { ...dad.tables.entries[entry.id], note: 'later edit' });
    // The later edit arrives first; the earlier one must not overwrite it.
    await dad.sync();
    await mum.sync();
    await dad.sync();
    expect(mum.tables.entries[entry.id].note).toBe('later edit');
    expect(dad.tables.entries[entry.id].note).toBe('later edit');
    expect(mum.dirty.size + dad.dirty.size).toBe(0);
  });

  it('passes deletions on and drops the profile when access ends', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const dad = makePhone(server.remoteFor(ben));
    const child = makeChild();
    const entry = feed(child.id);
    mum.save('children', child);
    mum.save('entries', entry);
    await mum.sync();
    await shareWithBen(child.id);
    await dad.sync();
    mum.save('entries', { ...mum.tables.entries[entry.id], deletedAt: new Date().toISOString() });
    await mum.sync();
    await dad.sync();
    expect(dad.tables.entries[entry.id].deletedAt).not.toBeNull();

    await server.as(anna, 'delete from public.child_members where user_id = $1', [ben]);
    await dad.sync();
    expect(Object.keys(dad.tables.children)).toEqual([]);
    expect(Object.keys(dad.tables.entries)).toEqual([]);
  });

  it('reads long histories page by page', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const child = makeChild();
    mum.save('children', child);
    for (let i = 0; i < 230; i++) mum.save('entries', feed(child.id));
    await mum.sync();
    const newPhone = makePhone(server.remoteFor(anna, 50));
    await newPhone.sync();
    expect(Object.keys(newPhone.tables.entries)).toHaveLength(230);
  });

  it('reads all entries that reached the server at the same moment', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const child = makeChild();
    mum.save('children', child);
    for (let i = 0; i < 25; i++) mum.save('entries', feed(child.id));
    await mum.sync();
    await server.db.exec('alter table public.entries disable trigger entries_stamp');
    await server.db.query("update public.entries set synced_at = '2026-01-01T00:00:00Z' where child_id = $1", [child.id]);
    await server.db.exec('alter table public.entries enable trigger entries_stamp');
    const newPhone = makePhone(server.remoteFor(anna, 7));
    await newPhone.sync();
    expect(Object.keys(newPhone.tables.entries)).toHaveLength(25);
  });

  it('keeps a refused change on the phone without blocking the rest', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const child = makeChild();
    mum.save('children', child);
    const good = feed(child.id);
    const bad = feed(child.id, 'x'.repeat(5000));
    mum.save('entries', bad);
    mum.save('entries', good);
    expect(await mum.sync()).toEqual({ rejected: 1 });
    expect([...mum.dirty]).toEqual([dirtyKey('entries', bad.id)]);
  });
});

/** Set SYNC_ROUNDS to try more scenarios than a normal run does. */
const ROUNDS = Array.from({ length: Number(process.env.SYNC_ROUNDS ?? 4) }, (_, i) => i + 1 + Number(process.env.SYNC_SEED ?? 0));

describe('a change of what somebody sees', () => {
  const sleep = (childId: string): Entry => makeEntry('sleep', '2026-03-05T09:00', {}, '2026-03-05T10:00', childId);
  const show = (childId: string, role: string, sees: string[] | null) =>
    server.as(anna, 'select public.set_access($1, $2, $3, $4)', [childId, ben, role, sees]);

  it('reaches the phone: hidden records go, newly shared old ones arrive', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const grandpa = makePhone(server.remoteFor(ben));
    const child = makeChild();
    const [meal, nap] = [feed(child.id), sleep(child.id)];
    mum.save('children', child);
    mum.save('entries', meal);
    mum.save('entries', nap);
    await mum.sync();
    // Old enough to be behind the point up to which the phone has read.
    await server.db.exec('alter table public.entries disable trigger entries_stamp');
    await server.db.query("update public.entries set synced_at = '2026-01-01T00:00:00Z' where child_id = $1", [child.id]);
    await server.db.exec('alter table public.entries enable trigger entries_stamp');
    await shareWithBen(child.id, 'viewer');
    const seen = () => Object.keys(grandpa.tables.entries).sort();

    await grandpa.sync();
    expect(seen()).toEqual([meal.id, nap.id].sort());
    await show(child.id, 'viewer', ['sleep']);
    await grandpa.sync();
    expect(seen()).toEqual([nap.id]);
    const later = sleep(child.id);
    mum.save('entries', later);
    await mum.sync();
    await grandpa.sync();
    expect(seen()).toEqual([nap.id, later.id].sort());
    await show(child.id, 'viewer', ['feeding']);
    await grandpa.sync();
    expect(seen()).toEqual([meal.id]);
    await show(child.id, 'editor', null);
    await grandpa.sync();
    expect(seen()).toEqual([meal.id, nap.id, later.id].sort());
    expect(grandpa.members().find((m) => m.userId === ben)).toMatchObject({ role: 'editor', sees: null });
  });

  it('keeps what was written on the phone and not sent yet', async () => {
    const mum = makePhone(server.remoteFor(anna));
    const dad = makePhone(server.remoteFor(ben));
    const child = makeChild();
    mum.save('children', child);
    await mum.sync();
    await shareWithBen(child.id);
    await dad.sync();
    const meal = feed(child.id);
    dad.save('entries', meal);
    await show(child.id, 'viewer', ['sleep']);
    expect(await dad.sync()).toEqual({ rejected: 1 });
    expect(Object.keys(dad.tables.entries)).toEqual([meal.id]);
  });
});

describe('three phones, wrong clocks and a bad connection', () => {
  it.each(ROUNDS)('always end up with the same log (round %i)', async (seed) => {
    let state = seed * 7919;
    const random = (max: number) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return Math.floor((state / 2 ** 32) * max);
    };
    let badConnection = true;
    /** Drops every fourth request, before or after the server has seen it. */
    const shaky = (remote: ReturnType<TestServer['remoteFor']>) => ({
      ...remote,
      push: async (...[c, r]: Parameters<Remote['push']>) => {
        const luck = badConnection ? random(8) : 7;
        if (luck === 0) throw new Error('Network request failed');
        await remote.push(c, r);
        if (luck === 1) throw new Error('Network request failed');
      },
      pull: async <C extends ChildCollection>(c: C, id: string, since: string | null, skip: number) => {
        if (badConnection && random(8) === 0) throw new Error('Network request failed');
        return remote.pull(c, id, since, skip);
      },
    });
    const carl = await server.addUser('Carl');
    const child = makeChild();
    const first = makePhone(server.remoteFor(anna));
    first.save('children', child);
    await first.sync();
    await shareWithBen(child.id);
    const [row] = await server.as(anna, 'select public.create_invite($1, $2) as code', [child.id, 'editor']);
    await server.as(carl, 'select public.accept_invite($1)', [row.code]);

    // An hour fast, right, and two days slow.
    const phones = [
      makePhone(shaky(server.remoteFor(anna, 7)), 3_600_000),
      makePhone(shaky(server.remoteFor(ben, 7))),
      makePhone(shaky(server.remoteFor(carl, 7)), -172_800_000),
    ];
    const attempt = (phone: (typeof phones)[number]) => phone.sync().catch(() => undefined);
    for (const phone of phones) await attempt(phone);
    for (let i = 0; i < 120; i++) {
      const phone = phones[random(3)];
      const known = Object.values(phone.tables.entries);
      const action = random(5);
      if (action === 0) await attempt(phone);
      else if (action < 3 || known.length === 0) phone.save('entries', feed(child.id, `new ${i}`));
      else {
        const entry = known[random(known.length)];
        const deletedAt = action === 4 ? new Date().toISOString() : null;
        phone.save('entries', { ...entry, note: `edit ${i}`, deletedAt });
      }
    }
    // The connection is back: everybody sends once, then everybody has everything.
    badConnection = false;
    for (let round = 0; round < 2; round++) for (const phone of phones) await phone.sync();

    const log = (phone: (typeof phones)[number]) =>
      Object.values(phone.tables.entries).map((e) => [e.id, e.note, e.deletedAt === null]).sort();
    expect(phones.map((phone) => phone.dirty.size)).toEqual([0, 0, 0]);
    expect(log(phones[0]).length).toBeGreaterThan(30);
    expect(log(phones[1])).toEqual(log(phones[0]));
    expect(log(phones[2])).toEqual(log(phones[0]));
  });
});

describe('losing the connection', () => {
  it('keeps changes for the next round', async () => {
    const real = server.remoteFor(anna);
    let online = false;
    const mum = makePhone({
      ...real,
      push: (c, r) => (online ? real.push(c, r) : Promise.reject(new Error('Network request failed'))),
    });
    mum.save('children', makeChild());
    await expect(mum.sync()).rejects.not.toBeInstanceOf(RejectedError);
    expect(mum.dirty.size).toBe(1);
    online = true;
    await mum.sync();
    expect(mum.dirty.size).toBe(0);
  });
});

describe('choosing a version', () => {
  const at = (updatedAt: string, deletedAt: string | null = null) => ({ updatedAt, deletedAt });
  it('protects unsent local edits from older server rows only', () => {
    expect(shouldTakeRemote(at('2026-01-02T00:00:00Z'), true, at('2026-01-01T00:00:00Z'))).toBe(false);
    expect(shouldTakeRemote(at('2026-01-01T00:00:00Z'), true, at('2026-01-02T00:00:00Z'))).toBe(true);
    // The server corrected a clock that ran ahead: its row is older but final.
    expect(shouldTakeRemote(at('2026-01-02T00:00:00Z'), false, at('2026-01-01T00:00:00Z'))).toBe(true);
  });
  it('stamps edits after the version they replace', () => {
    const next = nextUpdatedAt('2030-01-01T00:00:00.000Z', new Date('2026-01-01T00:00:00Z'));
    expect(next).toBe('2030-01-01T00:00:00.001Z');
  });
});
