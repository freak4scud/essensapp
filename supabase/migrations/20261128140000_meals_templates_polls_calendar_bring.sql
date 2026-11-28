-- Frühstück / Mittag / Abend
alter table public.meal_plan_entries drop constraint meal_plan_entries_meal_check;
alter table public.meal_plan_entries add constraint meal_plan_entries_meal_check check (meal in ('fruehstueck','mittag','abend'));

alter table public.recipes
  add column meal_types text[] not null default array['mittag','abend'],
  add column price_per_serving numeric check (price_per_serving is null or price_per_serving >= 0);

alter table public.families
  add column meals_enabled text[] not null default array['abend'],
  add column staples text[] not null default array['Milch','Brot','Eier','Butter','Äpfel','Bananen','Joghurt','Käse'],
  add column calendar_token text not null default encode(gen_random_bytes(16), 'hex');

-- Wochenvorlagen
create table public.week_templates (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  -- [{ "weekday": 0..6, "meal": "abend", "recipe_id": "...", "title": "..." }]
  entries jsonb not null default '[]',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.week_templates (family_id);

-- Abstimmung (z. B. Kinder wählen zwischen 3 Gerichten)
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  day date not null,
  meal text not null default 'abend' check (meal in ('fruehstueck','mittag','abend')),
  recipe_ids uuid[] not null,
  closed boolean not null default false,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.polls (family_id);

create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  family_id uuid not null references public.families(id) on delete cascade,
  recipe_id uuid not null,
  primary key (poll_id, user_id)
);
create index on public.poll_votes (family_id);

-- Bring!-Verknüpfung (nur für die Edge Function lesbar, keine Policies)
create table public.bring_accounts (
  family_id uuid primary key references public.families(id) on delete cascade,
  bring_email text not null,
  user_uuid text not null,
  list_uuid text,
  list_name text,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.week_templates enable row level security;
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
alter table public.bring_accounts enable row level security;

create policy "familie alles" on public.week_templates for all to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy "familie alles" on public.polls for all to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create policy "familie lesen" on public.poll_votes for select to authenticated using (public.is_family_member(family_id));
create policy "eigene anlegen" on public.poll_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_family_member(family_id));
create policy "eigene ändern" on public.poll_votes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "eigene löschen" on public.poll_votes for delete to authenticated using (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.polls, public.poll_votes;
