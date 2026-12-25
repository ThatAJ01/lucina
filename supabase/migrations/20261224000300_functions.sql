-- Actions that need more than row access: sharing and permanent deletion.

-- A single use code, valid for 48 hours. 10 characters from a 32 letter
-- alphabet (no I, O, 0, 1) give 50 bits, which cannot be guessed in that time.
create function public.create_invite(target_child uuid, invite_role public.member_role)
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
  insert into public.child_invites (code, child_id, role, created_by)
  values (code, target_child, invite_role, auth.uid());
  return code;
end;
$$;

create function public.accept_invite(invite_code text)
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
  insert into public.child_members (child_id, user_id, role)
  values (invite.child_id, auth.uid(), invite.role)
  on conflict do nothing; -- existing members keep their role
  return invite.child_id;
end;
$$;

-- Removes the child and every record for everyone. Cannot be undone.
create function public.delete_child(target_child uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.my_role(target_child) is distinct from 'owner' then
    raise exception 'Only the owner can delete this profile' using errcode = '42501';
  end if;
  delete from public.children where id = target_child;
end;
$$;

-- App stores require in-app account deletion. Cascades to owned children.
create function public.delete_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.my_role(uuid), public.can_edit(uuid), public.shares_child_with(uuid),
  public.create_invite(uuid, public.member_role), public.accept_invite(text),
  public.delete_child(uuid), public.delete_account()
  to authenticated;

-- Live updates between phones. Realtime applies the read policies above.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.children, public.child_members, public.metrics,
      public.entries, public.routines, public.appointments;
  end if;
end;
$$;
