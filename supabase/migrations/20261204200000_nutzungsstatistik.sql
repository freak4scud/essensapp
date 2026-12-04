-- Nutzungsstatistik für Essensplan und „Heute hab ich Bock auf!“ (beide nutzen dieses Supabase-Projekt).
-- Grundlage für den wöchentlichen Nutzungsbericht per Mail (sonntags).
--
-- nutzung_besuche   Ein Eintrag je Besuch der Web-App bzw. je Öffnen der Android-App: Beginn, letztes Lebenszeichen
--                   (ca. jede Minute, solange die App sichtbar ist), Seitenaufrufe, Gerätetyp. Daraus die Nutzungsdauer.
-- nutzung_seiten    Welche Seite wann aufgerufen wurde (je Besuch). Daraus Top-Seiten und Verweildauer je Seite.
-- Datenschutz: ohne IP-Adresse, ohne Cookie. Die Besuchs-ID ist eine Zufallszahl, die nur im Speicher der App lebt.
-- Gerätetyp nur grob (handy/tablet/pc). Einträge werden nach 400 Tagen gelöscht.
-- Lesen darf nur der Datenbank-Admin (kein Zugriff für anon/authenticated); die Apps schreiben nur über nutzung_melden().

create table if not exists public.nutzung_besuche (
  id uuid primary key,
  app text not null check (app in ('essensplan', 'bock')),
  art text not null check (art in ('web', 'app')),
  nutzer uuid references auth.users on delete set null,
  geraet text check (geraet in ('handy', 'tablet', 'pc')),
  beginn timestamptz not null default now(),
  zuletzt timestamptz not null default now(),
  seiten int not null default 0
);
create index if not exists nutzung_besuche_beginn on public.nutzung_besuche (beginn desc);

create table if not exists public.nutzung_seiten (
  id bigserial primary key,
  besuch uuid not null references public.nutzung_besuche on delete cascade,
  seite text not null,
  zeit timestamptz not null default now()
);
create index if not exists nutzung_seiten_besuch on public.nutzung_seiten (besuch, zeit);

alter table public.nutzung_besuche enable row level security;
alter table public.nutzung_seiten enable row level security;
revoke all on public.nutzung_besuche, public.nutzung_seiten from anon, authenticated;

-- Besuch melden: beim Öffnen, bei jedem Seitenwechsel (p_seite) und etwa jede Minute, solange die App sichtbar ist.
-- Gibt false zurück, wenn der Besuch abgelaufen ist (über 30 Minuten Pause oder über 12 Stunden lang):
-- dann legt die App eine neue Besuchs-ID an und meldet erneut.
create or replace function public.nutzung_melden(p_id uuid, p_app text, p_art text default 'web',
                                                 p_seite text default null, p_geraet text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare b nutzung_besuche; v_letzte text;
begin
  if p_id is null or p_app not in ('essensplan', 'bock') then return false; end if;
  if p_art not in ('web', 'app') then p_art := 'web'; end if;
  if p_geraet not in ('handy', 'tablet', 'pc') then p_geraet := null; end if;
  -- Seite säubern: nur Pfad, IDs durch :id ersetzen, höchstens 80 Zeichen
  if p_seite is not null then
    p_seite := regexp_replace(split_part(split_part(p_seite, '?', 1), '#', 1),
                              '[0-9a-f]{8}-[0-9a-f-]{27,}|[0-9]{3,}', ':id', 'gi');
    p_seite := left(regexp_replace(p_seite, '[^a-zA-Z0-9/_:().\- äöüÄÖÜß]', '', 'g'), 80);
    if p_seite = '' then p_seite := '/'; end if;
  end if;

  select * into b from nutzung_besuche where id = p_id;
  if found then
    if b.app <> p_app then return false; end if;
    if b.zuletzt < now() - interval '30 minutes' or b.beginn < now() - interval '12 hours' then return false; end if;
    if p_seite is not null then
      select seite into v_letzte from nutzung_seiten where besuch = p_id order by zeit desc, id desc limit 1;
      if v_letzte is distinct from p_seite and b.seiten < 2000 then
        insert into nutzung_seiten (besuch, seite) values (p_id, p_seite);
        update nutzung_besuche set zuletzt = now(), seiten = seiten + 1, nutzer = coalesce(auth.uid(), nutzer) where id = p_id;
        return true;
      end if;
    end if;
    if b.zuletzt > now() - interval '20 seconds' then return true; end if;   -- zu oft: nichts tun
    update nutzung_besuche set zuletzt = now(), nutzer = coalesce(auth.uid(), nutzer) where id = p_id;
    return true;
  end if;

  -- Schutz gegen Spam: höchstens 20.000 neue Besuche je Tag
  if (select count(*) from nutzung_besuche where beginn > now() - interval '1 day') >= 20000 then return false; end if;
  insert into nutzung_besuche (id, app, art, nutzer, geraet, seiten)
  values (p_id, p_app, p_art, auth.uid(), p_geraet, case when p_seite is null then 0 else 1 end)
  on conflict (id) do nothing;
  if p_seite is not null then insert into nutzung_seiten (besuch, seite) values (p_id, p_seite); end if;
  -- Aufräumen, gelegentlich
  if random() < 0.01 then delete from nutzung_besuche where beginn < now() - interval '400 days'; end if;
  return true;
end $$;
revoke execute on function public.nutzung_melden(uuid, text, text, text, text) from public;
grant execute on function public.nutzung_melden(uuid, text, text, text, text) to anon, authenticated;

-- Kennzahlen für einen Zeitraum (deutsche Zeit, p_von bis einschließlich p_bis) für den Wochenbericht.
-- Nur für den Admin (SQL-Editor / Wochenbericht), nicht für die Apps.
create or replace function public.nutzungsbericht(p_von date, p_bis date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_tz constant text := 'Europe/Berlin';
  a timestamptz := (p_von::timestamp) at time zone v_tz;
  e timestamptz := ((p_bis + 1)::timestamp) at time zone v_tz;
  v_app text; v jsonb := '{}'::jsonb; v_nutz jsonb;
begin
  foreach v_app in array array['essensplan', 'bock'] loop
    with bs as (
      select *, extract(epoch from zuletzt - beginn) / 60 as min from nutzung_besuche
       where app = v_app and beginn >= a and beginn < e
    ), sd as (
      select s.seite, extract(epoch from coalesce(lead(s.zeit) over (partition by s.besuch order by s.zeit, s.id), b.zuletzt) - s.zeit) as sek
        from nutzung_seiten s join bs b on b.id = s.besuch
    ), top as (
      select seite, count(*) aufrufe, round(avg(least(sek, 1800))::numeric, 0) schnitt_sek from sd group by seite order by 2 desc limit 8
    ), std as (
      select extract(hour from beginn at time zone v_tz)::int h, count(*) n from bs group by 1
    ), tag as (
      select to_char(beginn at time zone v_tz, 'ID')::int d, count(*) n from bs group by 1
    )
    select jsonb_build_object(
      'besuche', (select count(*) from bs),
      'besuche_web', (select count(*) from bs where art = 'web'),
      'besuche_app', (select count(*) from bs where art = 'app'),
      'angemeldete_personen', (select count(distinct nutzer) from bs),
      'anonyme_besuche', (select count(*) from bs where nutzer is null),
      'stunden_gesamt', (select round(coalesce(sum(min), 0)::numeric / 60, 1) from bs),
      'schnitt_min', (select round(coalesce(avg(min), 0)::numeric, 1) from bs),
      'median_min', (select round(coalesce(percentile_cont(0.5) within group (order by min), 0)::numeric, 1) from bs),
      'unter_1_min', (select count(*) from bs where min < 1),
      'seitenaufrufe', (select coalesce(sum(seiten), 0) from bs),
      'seiten_je_besuch', (select round(coalesce(avg(seiten), 0)::numeric, 1) from bs),
      'geraete', (select coalesce(jsonb_object_agg(coalesce(geraet, 'unbekannt'), n), '{}') from (select geraet, count(*) n from bs group by 1) g),
      'top_seiten', (select coalesce(jsonb_agg(to_jsonb(top)), '[]') from top),
      'stunden', (select coalesce(jsonb_object_agg(h, n order by h), '{}') from std),
      'wochentage', (select coalesce(jsonb_object_agg(d, n order by d), '{}') from tag)
    ) into v_nutz;
    v := v || jsonb_build_object(v_app, jsonb_build_object('nutzung', v_nutz));
  end loop;

  v := jsonb_set(v, '{essensplan,inhalte}', jsonb_build_object(
    'neue_konten', (select count(*) from profiles where created_at >= a and created_at < e),
    'konten_gesamt', (select count(*) from profiles),
    'neue_familien', (select count(*) from families where created_at >= a and created_at < e),
    'familien_gesamt', (select count(*) from families),
    'familienbeitritte', (select count(*) from family_members where joined_at >= a and joined_at < e),
    'geplante_mahlzeiten', (select count(*) from meal_plan_entries where created_at >= a and created_at < e),
    'neue_rezepte', (select count(*) from recipes where created_at >= a and created_at < e),
    'rezepte_gesamt', (select count(*) from recipes),
    'einkaufsartikel', (select count(*) from shopping_items where created_at >= a and created_at < e),
    'bewertungen', (select count(*) from ratings where updated_at >= a and updated_at < e),
    'wuensche', (select count(*) from wishes where created_at >= a and created_at < e),
    'abstimmungen', (select count(*) from polls where created_at >= a and created_at < e),
    'bring_exporte', (select count(*) from bring_exports where created_at >= a and created_at < e),
    'aktive_familien', (select count(distinct family_id) from meal_plan_entries where created_at >= a and created_at < e)
  ));
  v := jsonb_set(v, '{bock,inhalte}', jsonb_build_object(
    'konten_mit_einstellungen', (select count(*) from bock_preferences),
    'einstellungen_geaendert', (select count(*) from bock_preferences where updated_at >= a and updated_at < e),
    'neue_erfahrungen', (select count(*) from bock_experiences where created_at >= a and created_at < e),
    'erfahrungen_gesamt', (select count(*) from bock_experiences),
    'neue_suchen_im_cache', (select (select count(*) from bock_google_cache where created_at >= a and created_at < e)
                                  + (select count(*) from bock_osm_cache where created_at >= a and created_at < e)
                                  + (select count(*) from bock_apify_cache where created_at >= a and created_at < e)
                                  + (select count(*) from bock_tripadvisor_cache where created_at >= a and created_at < e)
                                  + (select count(*) from bock_foursquare_cache where created_at >= a and created_at < e)),
    'google_abrufe_monat', (select coalesce(sum(calls), 0) from bock_google_usage where month = to_char(e - interval '1 second', 'YYYY-MM'))
  ));
  return jsonb_build_object(
    'von', p_von, 'bis', p_bis, 'erstellt', now(),
    'konten', jsonb_build_object(
      'gesamt', (select count(*) from auth.users),
      'neu', (select count(*) from auth.users where created_at >= a and created_at < e),
      'bestaetigt', (select count(*) from auth.users where email_confirmed_at is not null),
      'zuletzt_angemeldet_im_zeitraum', (select count(*) from auth.users where last_sign_in_at >= a and last_sign_in_at < e),
      'neue_anmeldesitzungen', (select count(*) from auth.sessions where created_at >= a and created_at < e)
    )
  ) || v;
end $$;
revoke execute on function public.nutzungsbericht(date, date) from public, anon, authenticated;
