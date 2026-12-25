-- Emergency information, avatars, documents and automatic check-ins.

alter table public.children
  -- "animal:bear" for a drawing, or a small JPEG as a data URL.
  add column avatar text not null default '' check (char_length(avatar) <= 60000),
  add column blood_type text not null default '' check (char_length(blood_type) <= 10),
  add column allergies text not null default '' check (char_length(allergies) <= 1000),
  add column conditions text not null default '' check (char_length(conditions) <= 1000),
  add column insurance text not null default '' check (char_length(insurance) <= 120);

alter table public.routines
  -- Set while the app logs this routine by itself: nothing before this moment is filled in.
  add column auto_from timestamptz,
  -- Minutes around the planned time.
  add column auto_within smallint not null default 5 check (auto_within between 0 and 60),
  -- What to log, in the shape of entries.data.
  add column auto_data jsonb check (pg_column_size(auto_data) <= 4096);

-- Whom to call about the child.
create table public.contacts (
  id uuid primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  kind text not null check (kind in ('doctor', 'after_hours', 'hospital', 'midwife', 'family', 'other')),
  name text not null check (char_length(name) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 40),
  address text not null default '' check (char_length(address) <= 300),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- The description of a file. The file itself is in the "documents" bucket
-- under <child id>/<document id>.
create table public.documents (
  id uuid primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null check (kind in ('report', 'vaccination', 'results', 'prescription', 'insurance', 'other')),
  dated date not null,
  file_name text not null check (char_length(file_name) between 1 and 300),
  mime_type text not null check (char_length(mime_type) <= 150),
  size_bytes integer not null check (size_bytes between 0 and 20971520),
  notes text not null default '' check (char_length(notes) <= 4000),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index contacts_sync_idx on public.contacts (child_id, synced_at);
create index documents_sync_idx on public.documents (child_id, synced_at);

do $$
declare t text;
begin
  foreach t in array array['contacts', 'documents'] loop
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

revoke all on public.contacts, public.documents from anon, authenticated;
grant select, insert, update on public.contacts, public.documents to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.contacts, public.documents;
  end if;
end;
$$;

-- Files. Private: every read and write goes through the policies below.
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 20971520);

-- The child a file belongs to, or null for a path that is not ours.
create function public.child_of_file(path text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case
    when path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f-]{36}$'
    then split_part(path, '/', 1)::uuid
  end;
$$;
revoke execute on function public.child_of_file(text) from public, anon;
grant execute on function public.child_of_file(text) to authenticated;

create policy "members read documents" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.my_role(public.child_of_file(name)) is not null);
create policy "editors add documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.can_edit(public.child_of_file(name)));
create policy "editors replace documents" on storage.objects for update to authenticated
  using (bucket_id = 'documents' and public.can_edit(public.child_of_file(name)))
  with check (bucket_id = 'documents' and public.can_edit(public.child_of_file(name)));
create policy "editors delete documents" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.can_edit(public.child_of_file(name)));
