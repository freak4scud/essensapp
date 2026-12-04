-- Wochenbericht erweitert (04.12.2026): längste/kürzeste Seiten, Zeit je Seite, Tagesverlauf,
-- Liste neuer Registrierungen (Datum, Anzeigename, App) und neue Kommentare (Bewertungen, Wünsche, Bock-Erfahrungen).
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
    ), proseite as (
      select seite, count(*) aufrufe, round(avg(least(sek, 1800))::numeric, 0) schnitt_sek,
             round(sum(least(sek, 1800))::numeric / 60, 1) minuten_gesamt
        from sd group by seite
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
      'seiten_laengste', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from proseite order by schnitt_sek desc, aufrufe desc limit 5) x),
      'seiten_kuerzeste', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from proseite order by schnitt_sek asc, aufrufe desc limit 5) x),
      'zeit_je_seite', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select seite, minuten_gesamt from proseite order by minuten_gesamt desc limit 10) x),
      'tage', (select coalesce(jsonb_object_agg(d, jsonb_build_object('besuche', n, 'minuten', m) order by d), '{}') from
                 (select to_char(beginn at time zone v_tz, 'YYYY-MM-DD') d, count(*) n, round(sum(min)::numeric, 1) m from bs group by 1) t),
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
    'aktive_familien', (select count(distinct family_id) from meal_plan_entries where created_at >= a and created_at < e),
    'kommentare', (select coalesce(jsonb_agg(x order by x->>'zeit'), '[]') from (
        select jsonb_build_object('art', 'bewertung', 'zeit', r.updated_at, 'sterne', r.stars, 'rezept', rc.title,
                                  'text', left(r.comment, 400)) x
          from ratings r left join recipes rc on rc.id = r.recipe_id
         where r.updated_at >= a and r.updated_at < e and coalesce(trim(r.comment), '') <> ''
        union all
        select jsonb_build_object('art', 'wunsch', 'zeit', w.created_at, 'rezept', w.title, 'text', left(coalesce(w.note, ''), 400))
          from wishes w where w.created_at >= a and w.created_at < e
        limit 40) k),
    'sterne_schnitt', (select round(avg(stars)::numeric, 1) from ratings where updated_at >= a and updated_at < e)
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
    'kommentare', (select coalesce(jsonb_agg(jsonb_build_object('zeit', created_at, 'ort', place_name, 'thema', topic,
                       'sterne', rating, 'text', left(text, 400)) order by created_at), '[]')
                     from (select * from bock_experiences where created_at >= a and created_at < e limit 40) x),
    'sterne_schnitt', (select round(avg(rating)::numeric, 1) from bock_experiences where created_at >= a and created_at < e),
    'google_abrufe_monat', (select coalesce(sum(calls), 0) from bock_google_usage where month = to_char(e - interval '1 second', 'YYYY-MM'))
  ));
  return jsonb_build_object(
    'von', p_von, 'bis', p_bis, 'erstellt', now(),
    'konten', jsonb_build_object(
      'gesamt', (select count(*) from auth.users),
      'neu', (select count(*) from auth.users where created_at >= a and created_at < e),
      'bestaetigt', (select count(*) from auth.users where email_confirmed_at is not null),
      'zuletzt_angemeldet_im_zeitraum', (select count(*) from auth.users where last_sign_in_at >= a and last_sign_in_at < e),
      'neue_anmeldesitzungen', (select count(*) from auth.sessions where created_at >= a and created_at < e),
      'neue_liste', (select coalesce(jsonb_agg(jsonb_build_object(
           'datum', to_char(u.created_at at time zone v_tz, 'DD.MM. HH24:MI'),
           'name', coalesce(p.display_name, 'ohne Namen'),
           'app', case when p.id is not null and bp.user_id is not null then 'beide'
                       when bp.user_id is not null then 'bock' when p.id is not null then 'essensplan' else 'unbekannt' end,
           'bestaetigt', u.email_confirmed_at is not null) order by u.created_at), '[]')
         from auth.users u left join profiles p on p.id = u.id left join bock_preferences bp on bp.user_id = u.id
        where u.created_at >= a and u.created_at < e)
    )
  ) || v;
end $$;
revoke execute on function public.nutzungsbericht(date, date) from public, anon, authenticated;
