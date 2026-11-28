-- Essensapp: Grundschema
create extension if not exists pgcrypto;

-- Profile ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Neues Mitglied',
  avatar_emoji text not null default '🙂',
  dislikes text,          -- z. B. "Pilze, Oliven"
  allergies text,         -- z. B. "Nüsse"
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Familien -----------------------------------------------------------------
create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create index on public.family_members (user_id);

create or replace function public.is_family_member(fid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_members m where m.family_id = fid and m.user_id = (select auth.uid()));
$$;

-- Familie anlegen bzw. per Code beitreten
create or replace function public.create_family(family_name text)
returns public.families language plpgsql security definer set search_path = '' as $$
declare f public.families;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  insert into public.families (name, created_by) values (family_name, auth.uid()) returning * into f;
  insert into public.family_members (family_id, user_id, role) values (f.id, auth.uid(), 'admin');
  return f;
end $$;

create or replace function public.join_family(code text)
returns public.families language plpgsql security definer set search_path = '' as $$
declare f public.families;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  select * into f from public.families where invite_code = upper(trim(code));
  if f.id is null then raise exception 'Einladungscode nicht gefunden'; end if;
  insert into public.family_members (family_id, user_id) values (f.id, auth.uid()) on conflict do nothing;
  return f;
end $$;

-- Rezepte ------------------------------------------------------------------
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null,
  description text,
  image_url text,
  source_url text,
  source_name text,
  servings int not null default 4 check (servings > 0),
  total_minutes int,
  category text not null default 'vegetarisch'
    check (category in ('fleisch','gefluegel','fisch','vegetarisch','vegan')),
  tags text[] not null default '{}',
  -- [{ "amount": 200, "unit": "g", "name": "Mehl", "raw": "200 g Mehl" }]
  ingredients jsonb not null default '[]',
  steps text[] not null default '{}',
  -- { "calories": 520, "protein": 30, "fat": 20, "carbs": 50 } pro Portion
  nutrition jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.recipes (family_id);

-- Bewertungen (jedes Mitglied eine pro Rezept)
create table public.ratings (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  family_id uuid not null references public.families(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  comment text,
  updated_at timestamptz not null default now(),
  primary key (recipe_id, user_id)
);
create index on public.ratings (family_id);

-- Wünsche ------------------------------------------------------------------
create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  recipe_id uuid references public.recipes(id) on delete set null,
  title text not null,
  note text,
  fulfilled boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.wishes (family_id);

create table public.wish_votes (
  wish_id uuid not null references public.wishes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  family_id uuid not null references public.families(id) on delete cascade,
  primary key (wish_id, user_id)
);
create index on public.wish_votes (family_id);

-- Wochenplan ---------------------------------------------------------------
create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  day date not null,
  meal text not null default 'abend' check (meal in ('mittag','abend')),
  recipe_id uuid references public.recipes(id) on delete set null,
  title text not null,
  servings int not null default 4,
  cook_id uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  unique (family_id, day, meal)
);
create index on public.meal_plan_entries (family_id, day);

-- Einkaufsliste ------------------------------------------------------------
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  amount numeric,
  unit text,
  category text not null default 'Sonstiges',
  checked boolean not null default false,
  recipe_id uuid references public.recipes(id) on delete set null,
  added_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.shopping_items (family_id);

-- Bring!-Export: öffentlich abrufbarer Schnappschuss der Liste per Token
create table public.bring_exports (
  token text primary key default encode(gen_random_bytes(16), 'hex'),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null default 'Einkaufsliste',
  items text[] not null,
  created_at timestamptz not null default now()
);
create index on public.bring_exports (family_id);

-- RLS ----------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.recipes enable row level security;
alter table public.ratings enable row level security;
alter table public.wishes enable row level security;
alter table public.wish_votes enable row level security;
alter table public.meal_plan_entries enable row level security;
alter table public.shopping_items enable row level security;
alter table public.bring_exports enable row level security;

-- Profile: eigenes Profil bearbeiten, Profile der Familienmitglieder lesen
create policy "profile lesen" on public.profiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.family_members a join public.family_members b on a.family_id = b.family_id
    where a.user_id = (select auth.uid()) and b.user_id = profiles.id));
create policy "profile bearbeiten" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "familie lesen" on public.families for select to authenticated using (public.is_family_member(id));
create policy "familie umbenennen" on public.families for update to authenticated
  using (public.is_family_member(id)) with check (public.is_family_member(id));

create policy "mitglieder lesen" on public.family_members for select to authenticated using (public.is_family_member(family_id));
create policy "familie verlassen" on public.family_members for delete to authenticated using (user_id = (select auth.uid()));

-- Gemeinsame Familiendaten: alle Mitglieder dürfen lesen und schreiben
do $$
declare t text;
begin
  foreach t in array array['recipes','meal_plan_entries','shopping_items','bring_exports'] loop
    execute format('create policy "familie alles" on public.%I for all to authenticated
      using (public.is_family_member(family_id)) with check (public.is_family_member(family_id))', t);
  end loop;
end $$;

-- Persönliche Einträge: lesen alle, ändern nur der Autor
do $$
declare t text;
begin
  foreach t in array array['ratings','wishes','wish_votes'] loop
    execute format('create policy "familie lesen" on public.%I for select to authenticated using (public.is_family_member(family_id))', t);
    execute format('create policy "eigene anlegen" on public.%I for insert to authenticated
      with check (user_id = (select auth.uid()) and public.is_family_member(family_id))', t);
    execute format('create policy "eigene ändern" on public.%I for update to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "eigene löschen" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
-- Wünsche dürfen alle als erledigt markieren
create policy "wunsch erledigen" on public.wishes for update to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));

-- RPCs nur für angemeldete Nutzer
revoke execute on function public.create_family(text) from public, anon;
revoke execute on function public.join_family(text) from public, anon;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.join_family(text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Realtime für gemeinsames Arbeiten
alter publication supabase_realtime add table public.shopping_items, public.meal_plan_entries, public.wishes, public.wish_votes, public.ratings;
