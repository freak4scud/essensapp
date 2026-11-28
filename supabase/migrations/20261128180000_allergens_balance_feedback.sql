-- Allergene je Rezept (EU-14-Kennzeichnung). null = automatisch aus den Zutaten erkennen.
alter table public.recipes add column if not exists allergens text[];

-- Allergene je Person (Auswahl aus den 14 Hauptallergenen)
alter table public.profiles add column if not exists allergens text[] not null default '{}';

-- Einstellbare Ausgewogenheit je Familie: { profile, rules, excludeAllergens }
alter table public.families add column if not exists balance jsonb;

-- Lernende Zufallsauswahl: wie oft ein Vorschlag übernommen bzw. weggewürfelt wurde
create table if not exists public.recipe_feedback (
  recipe_id uuid primary key references public.recipes on delete cascade,
  family_id uuid not null references public.families on delete cascade,
  accepted int not null default 0,
  rerolled int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.recipe_feedback enable row level security;
create policy "familie alles" on public.recipe_feedback for all to authenticated
  using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));
create index if not exists recipe_feedback_family on public.recipe_feedback (family_id);

-- Zähler atomar erhöhen (läuft mit den Rechten des Aufrufers, RLS gilt)
create or replace function public.bump_recipe_feedback(p_recipe uuid, p_accepted int, p_rerolled int)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.recipe_feedback (recipe_id, family_id, accepted, rerolled)
  select r.id, r.family_id, greatest(p_accepted, 0), greatest(p_rerolled, 0)
  from public.recipes r where r.id = p_recipe
  on conflict (recipe_id) do update
    set accepted = public.recipe_feedback.accepted + excluded.accepted,
        rerolled = public.recipe_feedback.rerolled + excluded.rerolled,
        updated_at = now();
$$;
revoke execute on function public.bump_recipe_feedback(uuid, int, int) from anon, public;
grant execute on function public.bump_recipe_feedback(uuid, int, int) to authenticated;
