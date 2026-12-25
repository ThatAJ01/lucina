-- Who may see and change what. Covered by tests/database.test.ts.

-- The role of the signed-in user for a child, or null when they have none.
-- SECURITY DEFINER so the policies on child_members do not recurse.
create function public.my_role(target_child uuid)
returns public.member_role
language sql stable security definer set search_path = ''
as $$
  select role from public.child_members
  where child_id = target_child and user_id = auth.uid();
$$;

create function public.can_edit(target_child uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.my_role(target_child) in ('owner', 'editor'), false);
$$;

create function public.shares_child_with(other_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.child_members mine
    join public.child_members theirs using (child_id)
    where mine.user_id = auth.uid() and theirs.user_id = other_user
  );
$$;

-- Bookkeeping columns are never trusted from the client.
create function public.stamp_row()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- A phone with a fast clock must not win every future conflict.
  new.updated_at := least(new.updated_at, now());
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then
      return null; -- an older offline edit arrives late: keep the newer row
    end if;
    -- Null is let through: that is the foreign key clearing a deleted account.
    if new.created_by is not null then
      new.created_by := old.created_by;
    end if;
  else
    new.created_by := auth.uid();
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- A record can never be moved to another child.
create function public.pin_child()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.child_id <> old.child_id then
    raise exception 'child_id cannot change';
  end if;
  return new;
end;
$$;

create trigger children_stamp before insert or update on public.children
  for each row execute function public.stamp_row();

do $$
declare t text;
begin
  foreach t in array array['metrics', 'entries', 'routines', 'appointments'] loop
    execute format('create trigger %1$s_pin before update on public.%1$s
      for each row execute function public.pin_child()', t);
    execute format('create trigger %1$s_stamp before insert or update on public.%1$s
      for each row execute function public.stamp_row()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "members read" on public.%I for select to authenticated
      using (public.my_role(child_id) is not null)', t);
    execute format('create policy "editors add" on public.%I for insert to authenticated
      with check (public.can_edit(child_id))', t);
    execute format('create policy "editors change" on public.%I for update to authenticated
      using (public.can_edit(child_id)) with check (public.can_edit(child_id))', t);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.children enable row level security;
alter table public.child_members enable row level security;
alter table public.child_invites enable row level security; -- no policies: RPC only

create policy "read own and co-carers" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_child_with(id));
create policy "rename self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- created_by is checked as well because the membership row does not exist yet
-- while the creating upsert is being evaluated.
create policy "members read" on public.children for select to authenticated
  using (created_by = auth.uid() or public.my_role(id) is not null);
create policy "anyone adds" on public.children for insert to authenticated
  with check (created_by = auth.uid());
create policy "editors change" on public.children for update to authenticated
  using (public.can_edit(id)) with check (public.can_edit(id));

create policy "members read" on public.child_members for select to authenticated
  using (public.my_role(child_id) is not null);
-- Owners remove others, everyone else may leave. The owner deletes the child instead.
create policy "leave or remove" on public.child_members for delete to authenticated
  using (role <> 'owner' and (user_id = auth.uid() or public.my_role(child_id) = 'owner'));

revoke all on public.profiles, public.children, public.child_members, public.child_invites,
  public.metrics, public.entries, public.routines, public.appointments from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.children, public.metrics, public.entries,
  public.routines, public.appointments to authenticated;
grant select, delete on public.child_members to authenticated;

create function public.on_child_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.child_members (child_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;
create trigger children_owner after insert on public.children
  for each row execute function public.on_child_created();

create function public.on_user_created()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80));
  return new;
end;
$$;
create trigger users_profile after insert on auth.users
  for each row execute function public.on_user_created();
