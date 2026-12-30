-- Event X schema
-- users, events, registrations, teams + RLS + grants + signup trigger

-- ---------- users ----------
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null
);

-- ---------- events ----------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  event_date date not null,
  location text not null
);

-- ---------- registrations ----------
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid () references public.users (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  college text not null check (char_length(trim(college)) between 2 and 120),
  phone text not null check (phone ~ '^[0-9]{10,15}$'),
  created_at timestamptz not null default now (),
  unique (user_id, event_id)
);

-- ---------- teams ----------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid () references public.users (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  members text[] not null default '{}'::text[] check (array_length (members, 1) is null or array_length (members, 1) <= 5),
  created_at timestamptz not null default now ()
);

-- ---------- indexes ----------
create index registrations_user_id_idx on public.registrations (user_id);
create index registrations_event_id_idx on public.registrations (event_id);
create index teams_owner_id_idx on public.teams (owner_id);
create index teams_event_id_idx on public.teams (event_id);

-- ---------- signup trigger: fill public.users ----------
create function public.handle_new_user ()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce (new.raw_user_meta_data ->> 'full_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user ();

-- ---------- row level security ----------
alter table public.users enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;
alter table public.teams enable row level security;

-- users: see only own profile
create policy "users_select_own" on public.users
  for select to authenticated
  using (auth.uid () = id);

-- events: anyone can read
create policy "events_select_all" on public.events
  for select
  using (true);

-- registrations: read and add only own
create policy "registrations_select_own" on public.registrations
  for select to authenticated
  using (auth.uid () = user_id);

create policy "registrations_insert_own" on public.registrations
  for insert to authenticated
  with check (auth.uid () = user_id);

-- teams: owner only
create policy "teams_select_own" on public.teams
  for select to authenticated
  using (auth.uid () = owner_id);

create policy "teams_insert_own" on public.teams
  for insert to authenticated
  with check (auth.uid () = owner_id);

create policy "teams_update_own" on public.teams
  for update to authenticated
  using (auth.uid () = owner_id)
  with check (auth.uid () = owner_id);

create policy "teams_delete_own" on public.teams
  for delete to authenticated
  using (auth.uid () = owner_id);

-- ---------- explicit grants ----------
grant usage on schema public to anon, authenticated;

grant select on public.events to anon, authenticated;
grant select on public.users to authenticated;
grant select, insert on public.registrations to authenticated;
grant select, insert, update, delete on public.teams to authenticated;

-- ---------- sample hackathons (2027) ----------
insert into public.events (title, description, event_date, location) values
  (
    'HackNova 2027',
    'A 48-hour national hackathon for builders working on AI, fintech and climate solutions. Team up, ship a prototype and pitch to industry judges.',
    '2027-03-20',
    'Bengaluru, India'
  ),
  (
    'CodeStorm 2027',
    'A weekend of intense coding across web, mobile and open-source tracks. Mentors from leading startups, prizes for the top three teams.',
    '2027-06-12',
    'Mumbai, India'
  ),
  (
    'Quantum Leap Hack 2027',
    'A beginner-friendly hackathon focused on quantum computing and cryptography challenges. Workshops on day one, hacking on day two.',
    '2027-10-02',
    'New Delhi, India'
  );
