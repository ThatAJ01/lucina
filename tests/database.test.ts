import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { toRow } from '@/data/sync/mapper';

import { makeAppointment, makeChild, makeEntry } from './helpers/records';
import { startServer, type TestServer } from './helpers/server';

let server: TestServer;
let anna: string;
let ben: string;
let stranger: string;
let child: ReturnType<typeof makeChild>;

const TABLES = ['children', 'child_members', 'entries', 'metrics', 'routines', 'appointments', 'contacts', 'documents', 'profiles'];

async function invite(role: 'editor' | 'viewer') {
  const [row] = await server.as(anna, 'select public.create_invite($1, $2) as code', [child.id, role]);
  return row.code as string;
}
const accept = (userId: string, code: string) => server.as(userId, 'select public.accept_invite($1)', [code]);
const join = async (userId: string, role: 'editor' | 'viewer') => accept(userId, await invite(role));

function entry(patch: object = {}) {
  const base = makeEntry('feeding', '2026-03-05T08:00', { method: 'bottle', amountMl: 60 }, null, child.id);
  return toRow({ ...base, updatedAt: new Date(Date.now() - 60_000).toISOString(), ...patch });
}

const contact = () => ({
  ...envelope(), kind: 'doctor', name: 'Dr. Novak', phone: '+420 123', address: '', notes: '',
});
const paper = () => ({
  ...envelope(), title: 'Report', kind: 'report', dated: '2026-03-02', fileName: 'report.pdf',
  mimeType: 'application/pdf', sizeBytes: 1200, notes: '',
});
function envelope() {
  const { id, childId, updatedAt, deletedAt, createdBy } = makeAppointment(child.id);
  return { id, childId, updatedAt, deletedAt, createdBy };
}

beforeAll(async () => {
  server = await startServer();
}, 60_000);

beforeEach(async () => {
  anna = await server.addUser('Anna');
  ben = await server.addUser('Ben');
  stranger = await server.addUser('Stranger');
  child = makeChild();
  await server.upsert(anna, 'children', [toRow(child)]);
});

describe('access', () => {
  it('makes the creator the owner', async () => {
    const members = await server.as(anna, 'select user_id, role from public.child_members where child_id = $1', [child.id]);
    expect(members).toEqual([{ user_id: anna, role: 'owner' }]);
  });

  it('shows nothing to strangers and nothing at all without signing in', async () => {
    await server.upsert(anna, 'entries', [entry()]);
    await server.upsert(anna, 'appointments', [toRow(makeAppointment(child.id))]);
    await server.upsert(anna, 'contacts', [toRow(contact())]);
    await server.upsert(anna, 'documents', [toRow(paper())]);
    for (const table of TABLES) {
      const rows = await server.as(stranger, `select * from public.${table}`);
      expect(rows.filter((r) => r.id !== stranger), table).toEqual([]);
      await expect(server.as(null, `select * from public.${table}`), table).rejects.toThrow('permission denied');
    }
    await expect(server.as(stranger, 'select * from public.child_invites')).rejects.toThrow('permission denied');
  });

  it('stops strangers from writing', async () => {
    await expect(server.upsert(stranger, 'entries', [entry()])).rejects.toThrow('row-level security');
    await expect(server.upsert(stranger, 'children', [toRow({ ...child, name: 'Hacked' })])).rejects.toThrow();
    await expect(
      server.as(stranger, `insert into public.child_members (child_id, user_id, role) values ($1, $2, 'owner')`, [child.id, stranger]),
    ).rejects.toThrow('permission denied');
    await expect(server.as(stranger, 'select public.create_invite($1, $2)', [child.id, 'editor'])).rejects.toThrow('Only the owner');
    await expect(server.as(stranger, 'select public.delete_child($1)', [child.id])).rejects.toThrow('Only the owner');
  });
});

describe('tricks', () => {
  it('nobody can raise their own rights', async () => {
    await join(ben, 'viewer');
    const tries: [string, unknown[]][] = [
      ["update public.child_members set role = 'owner' where user_id = $1", [ben]],
      ["insert into public.child_members (child_id, user_id, role) values ($1, $2, 'owner')", [child.id, ben]],
      ["update public.children set created_by = $1 where id = $2", [ben, child.id]],
      ['delete from public.children where id = $1', [child.id]],
      ['delete from public.entries where child_id = $1', [child.id]],
      ["insert into public.child_invites (code, child_id, role, created_by) values ('AAAAAAAAAA', $1, 'editor', $2)", [child.id, ben]],
    ];
    for (const [sql, params] of tries) await server.as(ben, sql, params).catch(() => []);
    const members = await server.as(anna, 'select user_id, role from public.child_members where child_id = $1 order by role', [child.id]);
    expect(members).toEqual([{ user_id: anna, role: 'owner' }, { user_id: ben, role: 'viewer' }]);
    const [kept] = await server.as(anna, 'select created_by from public.children where id = $1', [child.id]);
    expect(kept.created_by).toBe(anna);
  });

  it('a stranger cannot take over a record by knowing its id', async () => {
    const row = entry();
    await server.upsert(anna, 'entries', [row]);
    const own = makeChild();
    await server.upsert(stranger, 'children', [toRow(own)]);
    await server.upsert(stranger, 'entries', [{ ...row, child_id: own.id, note: 'mine' }]).catch(() => undefined);
    const [saved] = await server.as(anna, 'select child_id, note from public.entries where id = $1', [row.id]);
    expect(saved).toEqual({ child_id: child.id, note: '' });
  });

  it('nobody can write in the name of somebody else', async () => {
    await join(ben, 'editor');
    const row: Record<string, unknown> = { ...entry(), created_by: anna };
    await server.upsert(ben, 'entries', [row]);
    const [saved] = await server.as(anna, 'select created_by from public.entries where id = $1', [row.id]);
    expect(saved.created_by).toBe(ben);
  });

  it('the helpers cannot be called without signing in', async () => {
    for (const call of ['public.my_role($1)', 'public.can_edit($1)', 'public.delete_child($1)']) {
      await expect(server.as(null, `select ${call}`, [child.id]), call).rejects.toThrow('permission denied');
    }
    await expect(server.as(null, 'select public.delete_account()')).rejects.toThrow('permission denied');
    await expect(server.as(null, "select public.accept_invite('X')")).rejects.toThrow('permission denied');
  });

  it('refuses values that are out of all proportion', async () => {
    for (const patch of [{ note: 'x'.repeat(4001) }, { data: { big: Array.from({ length: 5000 }, (_, i) => i * 7919) } }, { type: '' }]) {
      await expect(server.upsert(anna, 'entries', [{ ...entry(), ...patch }])).rejects.toThrow();
    }
    const avatar = `data:image/jpeg;base64,${'A'.repeat(60_000)}`;
    await expect(server.upsert(anna, 'children', [toRow({ ...child, avatar })])).rejects.toThrow();
  });
});

describe('sharing', () => {
  it('lets an invited editor read and write', async () => {
    await join(ben, 'editor');
    const row = entry();
    await server.upsert(ben, 'entries', [row]);
    const [seen] = await server.as(anna, 'select created_by from public.entries where id = $1', [row.id]);
    expect(seen.created_by).toBe(ben);
    await server.upsert(ben, 'children', [toRow({ ...child, name: 'Mia Rose', updatedAt: new Date().toISOString() })]);
    const [mine] = await server.as(anna, 'select name, created_by from public.children where id = $1', [child.id]);
    expect(mine).toEqual({ name: 'Mia Rose', created_by: anna });
  });

  it('keeps viewers read-only', async () => {
    const row = entry();
    await server.upsert(anna, 'entries', [row]);
    await join(ben, 'viewer');
    expect(await server.as(ben, 'select id from public.entries where child_id = $1', [child.id])).toHaveLength(1);
    await expect(server.upsert(ben, 'entries', [entry()])).rejects.toThrow('row-level security');
    await expect(server.upsert(ben, 'entries', [{ ...row, note: 'x' }])).rejects.toThrow('row-level security');
    await expect(server.as(ben, 'select public.create_invite($1, $2)', [child.id, 'editor'])).rejects.toThrow('Only the owner');
  });

  it('accepts a code once, in any spelling, and only while it is fresh', async () => {
    const code = await invite('editor');
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
    await accept(ben, ` ${code.slice(0, 5).toLowerCase()}-${code.slice(5)} `);
    await expect(accept(stranger, code)).rejects.toThrow('not valid');

    const old = await invite('editor');
    await server.db.query(`update public.child_invites set expires_at = now() - interval '1 minute' where code = $1`, [old]);
    await expect(accept(stranger, old)).rejects.toThrow('not valid');
  });

  it('does not let a code lower the owner', async () => {
    await join(anna, 'viewer');
    const [me] = await server.as(anna, 'select role from public.child_members where child_id = $1', [child.id]);
    expect(me.role).toBe('owner');
  });

  it('lets people leave and the owner remove them, but never the owner', async () => {
    const remove = (by: string, who: string) =>
      server.as(by, 'delete from public.child_members where child_id = $1 and user_id = $2 returning user_id', [child.id, who]);
    await join(ben, 'editor');
    await join(stranger, 'viewer');
    expect(await remove(ben, stranger)).toHaveLength(0);
    expect(await remove(ben, anna)).toHaveLength(0);
    expect(await remove(anna, anna)).toHaveLength(0);
    expect(await remove(anna, stranger)).toHaveLength(1);
    expect(await remove(ben, ben)).toHaveLength(1);
    expect(await server.as(ben, 'select id from public.children')).toHaveLength(0);
  });
});

describe('files', () => {
  const add = (userId: string, name: string) =>
    server.as(userId, "insert into storage.objects (bucket_id, name) values ('documents', $1)", [name]);
  const list = (userId: string) => server.as(userId, 'select name from storage.objects where name like $1', [`%${child.id}%`]);

  it('are open to the family only', async () => {
    const path = `${child.id}/${paper().id}`;
    await add(anna, path);
    expect(await list(stranger)).toEqual([]);
    await expect(add(stranger, `${child.id}/${paper().id}`)).rejects.toThrow('row-level security');
    await join(ben, 'viewer');
    expect(await list(ben)).toEqual([{ name: path }]);
    await expect(add(ben, `${child.id}/${paper().id}`)).rejects.toThrow('row-level security');
    expect(await server.as(ben, 'delete from storage.objects where name = $1 returning name', [path])).toEqual([]);
    expect(await server.as(anna, 'delete from storage.objects where name = $1 returning name', [path])).toHaveLength(1);
  });

  it('cannot be put outside the folder of a child', async () => {
    for (const name of ['loose.pdf', `${child.id}/../x`, `${child.id}/a/b`, 'not-a-uuid/file']) {
      await expect(add(anna, name), name).rejects.toThrow('row-level security');
    }
  });
});

describe('automatic check-ins', () => {
  it('stay deleted when another phone sends its copy later', async () => {
    const row = entry({ updatedAt: '2026-03-05T08:05:00.000Z' });
    await server.upsert(anna, 'entries', [{ ...row, updated_at: '2026-03-05T09:00:00.000Z', deleted_at: '2026-03-05T09:00:00.000Z' }]);
    await server.upsert(anna, 'entries', [row]);
    const [saved] = await server.as(anna, 'select deleted_at from public.entries where id = $1', [row.id]);
    expect(saved.deleted_at).not.toBeNull();
  });
});

describe('bookkeeping', () => {
  it('keeps the newer version when an old edit arrives late', async () => {
    const row = entry();
    await server.upsert(anna, 'entries', [{ ...row, note: 'new', updated_at: new Date(Date.now() - 1000).toISOString() }]);
    await server.upsert(anna, 'entries', [{ ...row, note: 'old', updated_at: new Date(Date.now() - 9000).toISOString() }]);
    const [saved] = await server.as(anna, 'select note from public.entries where id = $1', [row.id]);
    expect(saved.note).toBe('new');
  });

  it('does not trust clocks that run ahead', async () => {
    const row = entry({ updatedAt: '2099-01-01T00:00:00.000Z' });
    await server.upsert(anna, 'entries', [row]);
    const [saved] = await server.as(anna, 'select updated_at <= now() as ok from public.entries where id = $1', [row.id]);
    expect(saved.ok).toBe(true);
  });

  it('refuses to move an entry to another child', async () => {
    const other = makeChild();
    await server.upsert(anna, 'children', [toRow(other)]);
    const row = entry();
    await server.upsert(anna, 'entries', [row]);
    await expect(server.upsert(anna, 'entries', [{ ...row, child_id: other.id }])).rejects.toThrow('cannot change');
  });
});

describe('deletion', () => {
  it('removes a child for everyone, by the owner only', async () => {
    await join(ben, 'editor');
    await server.upsert(ben, 'entries', [entry()]);
    await expect(server.as(ben, 'select public.delete_child($1)', [child.id])).rejects.toThrow('Only the owner');
    await server.as(anna, 'select public.delete_child($1)', [child.id]);
    expect(await server.as(ben, 'select id from public.entries')).toHaveLength(0);
  });

  it('keeps shared entries when a helper deletes their account', async () => {
    await join(ben, 'editor');
    const row = entry();
    await server.upsert(ben, 'entries', [row]);
    await server.as(ben, 'select public.delete_account()');
    const [kept] = await server.as(anna, 'select created_by from public.entries where id = $1', [row.id]);
    expect(kept.created_by).toBeNull();
    await server.as(anna, 'select public.delete_account()');
    const { rows } = await server.db.query('select id from public.entries where id = $1', [row.id]);
    expect(rows).toHaveLength(0);
  });
});
