-- Who somebody is to the child (mom, grandpa, doctor, ...) and which parts of
-- the log a person with view only access gets to see.
-- The parts and what belongs to them are repeated in src/domain/access.ts.

alter table public.child_members
  -- "mom", "dad", "grandma", "grandpa", "doctor", or the family's own words.
  add column relation text not null default '' check (char_length(relation) <= 40),
  -- Null means everything. Only view only access can be limited.
  add column sees text[] check (
    sees is null or (
      role = 'viewer' and cardinality(sees) > 0 and sees <@ array[
        'feeding', 'sleep', 'diaper', 'growth', 'health', 'moments', 'stats', 'plan', 'appointments', 'documents'
      ]
    )
  );

alter table public.child_invites
  add column relation text not null default '' check (char_length(relation) <= 40),
  add column sees text[] check (
    sees is null or (
      role = 'viewer' and cardinality(sees) > 0 and sees <@ array[
        'feeding', 'sleep', 'diaper', 'growth', 'health', 'moments', 'stats', 'plan', 'appointments', 'documents'
      ]
    )
  );

-- An entry of a type this function does not know is shown to people who see everything only.
create function public.part_of_entry(entry_type text)
returns text
language sql immutable set search_path = ''
as $$
  select case
    when entry_type in ('feeding', 'pumping') then 'feeding'
    when entry_type = 'sleep' then 'sleep'
    when entry_type = 'diaper' then 'diaper'
    when entry_type = 'growth' then 'growth'
    when entry_type in ('temperature', 'medication', 'symptom', 'vaccination', 'apgar') then 'health'
    when entry_type in ('activity', 'milestone') then 'moments'
    when entry_type = 'custom' then 'stats'
    when entry_type = 'care' then 'plan'
    else 'unknown'
  end;
$$;

create function public.can_see(target_child uuid, part text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.child_members
    where child_id = target_child and user_id = auth.uid() and (sees is null or part = any (sees))
  );
$$;

drop policy "members read" on public.entries;
create policy "members read" on public.entries for select to authenticated
  using (public.can_see(child_id, public.part_of_entry(type)));

drop policy "members read" on public.metrics;
create policy "members read" on public.metrics for select to authenticated
  using (public.can_see(child_id, 'stats'));

-- An item is ticked off by an entry. Without that entry it would look
-- forgotten, so it is shown only to people who can see both.
drop policy "members read" on public.routines;
create policy "members read" on public.routines for select to authenticated
  using (
    public.can_see(child_id, 'plan')
    and public.can_see(child_id, public.part_of_entry(coalesce(entry_type, 'care')))
  );

drop policy "members read" on public.appointments;
create policy "members read" on public.appointments for select to authenticated
  using (public.can_see(child_id, 'appointments'));

drop policy "members read" on public.documents;
create policy "members read" on public.documents for select to authenticated
  using (public.can_see(child_id, 'documents'));

drop policy "members read documents" on storage.objects;
create policy "members read documents" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.can_see(public.child_of_file(name), 'documents'));

-- Replaced, not overloaded: the call with two arguments keeps working.
drop function public.create_invite(uuid, public.member_role);
create function public.create_invite(
  target_child uuid,
  invite_role public.member_role,
  invite_relation text default '',
  invite_sees text[] default null
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  -- Bytes 6 and 8 of a v4 uuid hold fixed version bits, so they are skipped.
  positions constant int[] := array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12];
  bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  code text := '';
  i int;
begin
  if public.my_role(target_child) is distinct from 'owner' then
    raise exception 'Only the owner can invite people' using errcode = '42501';
  end if;
  foreach i in array positions loop
    code := code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  delete from public.child_invites where expires_at < now();
  insert into public.child_invites (code, child_id, role, created_by, relation, sees)
  values (code, target_child, invite_role, auth.uid(), trim(coalesce(invite_relation, '')), invite_sees);
  return code;
end;
$$;

create or replace function public.accept_invite(invite_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  invite public.child_invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from public.child_invites
  where code = upper(regexp_replace(invite_code, '[^A-Za-z0-9]', '', 'g'))
    and expires_at > now()
  returning * into invite;
  if invite.code is null then
    raise exception 'This code is not valid or has expired' using errcode = 'P0002';
  end if;
  insert into public.child_members (child_id, user_id, role, relation, sees)
  values (invite.child_id, auth.uid(), invite.role, invite.relation, invite.sees)
  on conflict do nothing; -- existing members keep their role
  return invite.child_id;
end;
$$;

-- Everybody says who they are; the owner can also do it for others.
create function public.set_relation(target_child uuid, target_user uuid, new_relation text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.my_role(target_child) is null
    or (target_user <> auth.uid() and public.my_role(target_child) <> 'owner') then
    raise exception 'Only the owner can change this' using errcode = '42501';
  end if;
  update public.child_members set relation = trim(coalesce(new_relation, ''))
  where child_id = target_child and user_id = target_user;
end;
$$;

-- What somebody may do and see. There is one owner, and that never changes here.
create function public.set_access(
  target_child uuid,
  target_user uuid,
  new_role public.member_role,
  new_sees text[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.my_role(target_child) is distinct from 'owner' or new_role = 'owner' then
    raise exception 'Only the owner can change this' using errcode = '42501';
  end if;
  update public.child_members set role = new_role, sees = new_sees
  where child_id = target_child and user_id = target_user and role <> 'owner';
end;
$$;

revoke execute on function
  public.part_of_entry(text), public.can_see(uuid, text),
  public.create_invite(uuid, public.member_role, text, text[]),
  public.set_relation(uuid, uuid, text), public.set_access(uuid, uuid, public.member_role, text[])
  from public, anon;
grant execute on function
  public.part_of_entry(text), public.can_see(uuid, text),
  public.create_invite(uuid, public.member_role, text, text[]),
  public.set_relation(uuid, uuid, text), public.set_access(uuid, uuid, public.member_role, text[])
  to authenticated;
