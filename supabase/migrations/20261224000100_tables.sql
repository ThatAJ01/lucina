-- Core tables. Every synced table shares the same envelope:
--   updated_at  set by the client when the user made the change (last write wins)
--   synced_at   set by the server, used by clients as the "what is new" cursor
--   deleted_at  soft delete, so that other devices learn about the removal

create type public.member_role as enum ('owner', 'editor', 'viewer');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80)
);

create table public.children (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 80),
  birth_date date not null,
  sex text check (sex in ('female', 'male')),
  gestation_weeks smallint check (gestation_weeks between 20 and 44),
  birth_weight_g integer check (birth_weight_g between 200 and 9000),
  birth_length_mm integer check (birth_length_mm between 150 and 700),
  birth_head_mm integer check (birth_head_mm between 100 and 500),
  notes text not null default '' check (char_length(notes) <= 4000),
  created_by uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now()
);

create table public.child_members (
  child_id uuid not null references public.children (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  joined_at timestamptz not null default now(),
  primary key (child_id, user_id)
);
create index child_members_user_idx on public.child_members (user_id);

create table public.child_invites (
  code text primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  role public.member_role not null check (role <> 'owner'),
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '48 hours'
);

-- Measurements the family defines on top of the built-in ones.
create table public.metrics (
  id uuid primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  unit text not null default '' check (char_length(unit) <= 20),
  kind text not null check (kind in ('number', 'yesno', 'text')),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- One row per logged event. `data` holds the type specific fields; its shape
-- is defined in src/domain/types.ts.
create table public.entries (
  id uuid primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  type text not null check (char_length(type) between 1 and 30),
  start_at timestamptz not null,
  end_at timestamptz,
  data jsonb not null default '{}' check (pg_column_size(data) <= 8192),
  note text not null default '' check (char_length(note) <= 4000),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Care instructions from the nurse or doctor that repeat every day.
create table public.routines (
  id uuid primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  instructions text not null default '' check (char_length(instructions) <= 4000),
  entry_type text check (char_length(entry_type) <= 30),
  times text[] not null check (cardinality(times) between 1 and 24),
  start_date date not null,
  end_date date,
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.appointments (
  id uuid primary key,
  child_id uuid not null references public.children (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  kind text not null check (kind in ('checkup', 'vaccination', 'specialist', 'other')),
  start_at timestamptz not null,
  end_at timestamptz not null,
  location text not null default '' check (char_length(location) <= 300),
  doctor text not null default '' check (char_length(doctor) <= 120),
  notes text not null default '' check (char_length(notes) <= 4000),
  reminder_minutes integer check (reminder_minutes between 0 and 40320),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (end_at >= start_at)
);

create index metrics_sync_idx on public.metrics (child_id, synced_at);
create index entries_sync_idx on public.entries (child_id, synced_at);
create index routines_sync_idx on public.routines (child_id, synced_at);
create index appointments_sync_idx on public.appointments (child_id, synced_at);
