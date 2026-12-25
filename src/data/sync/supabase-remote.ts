import type { SupabaseClient } from '@supabase/supabase-js';

import type { Child, Collections, Member, MemberRole } from '@/domain/types';

import type { ChildCollection } from '../records';
import { fromRow, toRow } from './mapper';
import { RejectedError, type Remote } from './remote.types';

const PAGE = 500;

function check(error: { message: string; code?: string } | null) {
  if (!error) return;
  // Class 22, 23, 42 and P0 errors come from the database rules; anything else may pass on retry.
  if (/^(22|23|42|P0)/.test(error.code ?? '')) throw new RejectedError(error.message);
  throw new Error(error.message);
}

export function createSupabaseRemote(client: SupabaseClient): Remote {
  return {
    async listChildren() {
      const { data, error } = await client.from('children').select('*');
      check(error);
      return (data ?? []).map((row) => fromRow<Child>(row));
    },

    async listMembers() {
      const [members, profiles] = await Promise.all([
        client.from('child_members').select('child_id, user_id, role, relation, sees'),
        client.from('profiles').select('id, display_name'),
      ]);
      check(members.error);
      check(profiles.error);
      const names = new Map((profiles.data ?? []).map((p) => [p.id as string, p.display_name as string]));
      return (members.data ?? []).map((m): Member => ({
        childId: m.child_id as string,
        userId: m.user_id as string,
        role: m.role as MemberRole,
        relation: m.relation as string,
        sees: m.sees as Member['sees'],
        displayName: names.get(m.user_id as string) || '?',
      }));
    },

    async push(collection, records) {
      const { error } = await client.from(collection as string).upsert(records.map(toRow));
      check(error);
    },

    async pull<C extends ChildCollection>(collection: C, childId: string, since: string | null, skip: number) {
      let query = client.from(collection as string).select('*').eq('child_id', childId);
      if (since) query = query.gte('synced_at', since);
      const { data, error } = await query.order('synced_at').order('id').range(skip, skip + PAGE - 1);
      check(error);
      const rows = data ?? [];
      return {
        records: rows.map((row) => fromRow<Collections[C]>(row)),
        cursor: (rows.at(-1)?.synced_at as string | undefined) ?? null,
        hasMore: rows.length === PAGE,
      };
    },
  };
}
