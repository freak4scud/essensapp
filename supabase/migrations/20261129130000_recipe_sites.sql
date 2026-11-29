-- Eigene Rezept-Webseiten einer Familie: werden in der Rezeptsuche immer mit durchsucht.
create table if not exists public.recipe_sites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  base_url text not null,
  search_url text,
  lang text,
  created_at timestamptz not null default now(),
  unique (family_id, base_url)
);
alter table public.recipe_sites enable row level security;
create policy "familie alles" on public.recipe_sites for all to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create index if not exists recipe_sites_family_idx on public.recipe_sites(family_id);
