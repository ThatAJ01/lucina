import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite, types } from '@electric-sql/pglite';

import { fromRow, toRow } from '@/data/sync/mapper';
import { RejectedError, type Remote } from '@/data/sync/remote.types';
import type { Child, Member } from '@/domain/types';

const MIGRATIONS = join(__dirname, '..', '..', 'supabase', 'migrations');

/** The small part of Supabase that the migrations rely on. */
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant select, insert, update, delete on storage.objects to authenticated;
  create publication supabase_realtime;
`;

type Row = Record<string, unknown>;

/** Real Postgres with the real migrations, running inside the test. */
export async function startServer() {
  const text = (value: string) => value;
  const db = await PGlite.create({ parsers: { [types.DATE]: text, [types.TIMESTAMPTZ]: text } });
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).sort()) await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));

  /** Runs one statement the way the API does: with that person's identity and rights. */
  async function as(userId: string | null, sql: string, params: unknown[] = []): Promise<Row[]> {
    return db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
      await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
      return (await tx.query<Row>(sql, params)).rows;
    });
  }

  async function addUser(name: string): Promise<string> {
    const id = randomUUID();
    await db.query('insert into auth.users (id, raw_user_meta_data) values ($1, $2)', [id, { display_name: name }]);
    return id;
  }

  /** Same statement as PostgREST builds for supabase.from(table).upsert(rows). */
  async function upsert(userId: string, table: string, rows: readonly Row[]) {
    const columns = Object.keys(rows[0]);
    const list = columns.map((c) => `"${c}"`).join(', ');
    await as(
      userId,
      `insert into public.${table} (${list})
       select ${list} from jsonb_populate_recordset(null::public.${table}, $1)
       on conflict (id) do update set ${columns.map((c) => `"${c}" = excluded."${c}"`).join(', ')}`,
      [JSON.stringify(rows)],
    );
  }

  /** What createSupabaseRemote() does, but talking to this database directly. */
  function remoteFor(userId: string, pageSize = 500): Remote & { userId: string } {
    return {
      userId,
      listChildren: async () => (await as(userId, 'select * from public.children')).map((r) => fromRow<Child>(r)),
      listMembers: async () =>
        (
          await as(
            userId,
            `select m.child_id, m.user_id, m.role, m.relation, m.sees, p.display_name
             from public.child_members m join public.profiles p on p.id = m.user_id`,
          )
        ).map((r) => fromRow<Member>(r)),
      async push(collection, records) {
        try {
          await upsert(userId, collection, records.map(toRow));
        } catch (error) {
          throw new RejectedError(String(error));
        }
      },
      async pull(collection, childId, since, skip) {
        const rows = await as(
          userId,
          `select * from public.${collection}
           where child_id = $1 and synced_at >= coalesce($2::timestamptz, '-infinity')
           order by synced_at, id limit ${pageSize} offset ${skip}`,
          [childId, since],
        );
        return {
          records: rows.map((r) => fromRow(r)),
          cursor: (rows.at(-1)?.synced_at as string | undefined) ?? null,
          hasMore: rows.length === pageSize,
        };
      },
    };
  }

  return { db, as, addUser, upsert, remoteFor };
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;
