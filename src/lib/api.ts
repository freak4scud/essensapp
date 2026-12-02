import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Share } from 'react-native';

import { formatAmount, guessAisle, mergeIngredients, parseIngredient } from '../../supabase/functions/_shared/food';
import { t } from './i18n';
import { SUPABASE_URL, supabase } from './supabase';
import { personAllergens } from './allergens';
import { allergyWords, parseWordList, type PlannerInput } from './planner';
import type { Profile, Recipe, RecipeDraft, RecipeSite, ShoppingItem, Wish } from './types';

/**
 * Lädt Daten, wenn der Screen sichtbar wird, und erneut, sobald ein anderes
 * Familienmitglied in einer der Tabellen etwas ändert (Supabase Realtime).
 */
export function useLiveQuery<T>(fetcher: () => Promise<T>, deps: unknown[], tables: string[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const reload = useCallback(async () => {
    try {
      setError(null);
      setData(await fetchRef.current());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => void reload(), [reload, ...deps]));

  useEffect(() => {
    if (!tables.length) return;
    const channel = supabase.channel('live-' + tables.join('-') + '-' + Math.random().toString(36).slice(2));
    for (const t of tables) channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => reload());
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables.join(',')]);

  return { data, loading, error, reload, setData };
}

async function must<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------- Rezepte

export async function fetchRecipes(familyId: string) {
  return (await must(supabase.from('recipes').select('*').eq('family_id', familyId).order('title'))) as Recipe[];
}

export async function importRecipeFromUrl(url: string): Promise<RecipeDraft> {
  const { data, error } = await supabase.functions.invoke('import-recipe', { body: { url } });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(body?.error ? t(body.error) : t('Import fehlgeschlagen. Ist die Seite erreichbar?'));
  }
  return data.recipe as RecipeDraft;
}

export type SearchRegion = 'alle' | 'de' | 'int' | 'eigene';

/** Rezeptsuche über deutsche, internationale und die eigenen Webseiten der Familie. */
export async function discoverRecipes(
  familyId: string,
  opts: { query?: string; country?: string | null; region?: SearchRegion } = {},
): Promise<{ query: string; recipes: RecipeDraft[] }> {
  const sites = await listSites(familyId).catch(() => []);
  const { data, error } = await supabase.functions.invoke('import-recipe', {
    body: {
      discover: true,
      query: opts.query,
      country: opts.country ?? undefined,
      region: opts.region ?? 'alle',
      sites: sites.map((s) => ({ name: s.name, base: s.base_url, search: s.search_url, lang: s.lang })),
      count: 8,
    },
  });
  if (error) throw new Error(t('Keine Ideen gefunden. Bitte später nochmal versuchen.'));
  return data;
}

export async function listSites(familyId: string) {
  const { data } = await supabase.from('recipe_sites').select('*').eq('family_id', familyId).order('created_at');
  return (data ?? []) as RecipeSite[];
}

/** Webseite prüfen und als eigene Quelle speichern. */
export async function addSite(familyId: string, url: string) {
  const full = /^https?:\/\//i.test(url.trim()) ? url.trim() : 'https://' + url.trim();
  const { data, error } = await supabase.functions.invoke('import-recipe', { body: { probe: full } });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(body?.error ? t(body.error) : t('Die Webseite konnte nicht geprüft werden.'));
  }
  const site = data.site as { name: string; base: string; search: string | null; lang: string };
  const row = { family_id: familyId, name: site.name, base_url: site.base, search_url: site.search, lang: site.lang };
  await must(supabase.from('recipe_sites').upsert(row, { onConflict: 'family_id,base_url' }));
  return site;
}

const KNOWN_HOSTS = [
  'chefkoch.de',
  'eatsmarter.de',
  'lecker.de',
  'kuechengoetter.de',
  'allrecipes.com',
  'bbcgoodfood.com',
  'bbc.co.uk',
  'recipetineats.com',
  'marmiton.org',
  '750g.com',
  'cuisineaz.com',
  'recetasgratis.net',
  'recetas.elperiodico.com',
  'cookpad.com',
  'giallozafferano.it',
  'ricette.giallozafferano.it',
];

/** Nach einem Import: neue Webseiten automatisch zur Rezeptsuche hinzufügen (im Hintergrund). */
export async function rememberSite(familyId: string, url: string | null | undefined) {
  if (!url) return;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    if (KNOWN_HOSTS.includes(host)) return;
    const sites = await listSites(familyId);
    if (sites.some((s) => new URL(s.base_url).hostname.replace(/^www\./, '') === host)) return;
    await addSite(familyId, url);
  } catch {
    // nicht schlimm: die Seite wird dann nur nicht automatisch mitgesucht
  }
}

export async function saveRecipe(familyId: string, draft: RecipeDraft, id?: string) {
  const row = { ...draft, family_id: familyId };
  if (id) return (await must(supabase.from('recipes').update(row).eq('id', id).select().single())) as Recipe;
  return (await must(supabase.from('recipes').insert(row).select().single())) as Recipe;
}

export async function rateRecipe(familyId: string, recipeId: string, stars: number) {
  await must(supabase.from('ratings').upsert({ family_id: familyId, recipe_id: recipeId, stars, updated_at: new Date().toISOString() }));
}

/** Text aus einem Textfeld (eine Zutat pro Zeile) in Zutaten umwandeln. */
export function ingredientsFromText(text: string) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map(parseIngredient);
}

// ---------------------------------------------------------------- Einkaufsliste

/**
 * Fügt die Zutaten mehrerer Rezepte der Einkaufsliste hinzu. Gleiche Zutaten werden
 * zusammengefasst und mit vorhandenen, nicht abgehakten Einträgen verrechnet.
 * `pantry` sind Dinge, die man immer im Haus hat (Salz, Pfeffer, Öl ...).
 */
export async function addRecipesToShopping(
  familyId: string,
  items: { recipe: Recipe; servings: number }[],
  pantry: string[] = DEFAULT_PANTRY,
) {
  const merged = mergeIngredients(
    items.flatMap(({ recipe, servings }) =>
      recipe.ingredients.map((ingredient) => ({ ingredient, factor: servings / (recipe.servings || 1) })),
    ),
  ).filter((i) => !inPantry(i.name, pantry));

  const existing = (await must(
    supabase.from('shopping_items').select('*').eq('family_id', familyId).eq('checked', false),
  )) as ShoppingItem[];

  const inserts: Partial<ShoppingItem & { family_id: string }>[] = [];
  for (const m of merged) {
    const match = existing.find((e) => e.name.toLowerCase() === m.name.toLowerCase() && (e.unit ?? '') === (m.unit ?? ''));
    if (match && match.amount != null && m.amount != null) {
      await supabase
        .from('shopping_items')
        .update({ amount: match.amount + m.amount })
        .eq('id', match.id);
    } else if (!match) {
      inserts.push({
        family_id: familyId,
        name: m.name,
        amount: m.amount != null ? Math.round(m.amount * 100) / 100 : null,
        unit: m.unit,
        category: guessAisle(m.name),
        recipe_id: items.length === 1 ? items[0].recipe.id : null,
      });
    }
  }
  if (inserts.length) await must(supabase.from('shopping_items').insert(inserts));
  return merged.length;
}

export const DEFAULT_PANTRY = ['salz', 'pfeffer', 'salz und pfeffer', 'wasser', 'öl', 'zucker'];

/** "Pfeffer, schwarz" ist im Vorrat, wenn "pfeffer" drin steht. */
export function inPantry(name: string, pantry: string[]) {
  const n = name.toLowerCase().split(/[,(]/)[0].trim();
  return pantry.some((raw) => {
    const p = raw.toLowerCase().trim();
    return p && (n === p || n.startsWith(p + ' ') || n.endsWith(' ' + p));
  });
}

export function itemLabel(i: { name: string; amount: number | null; unit: string | null }) {
  const a = formatAmount(i.amount, i.unit);
  return a ? `${a} ${i.name}` : i.name;
}

// ---------------------------------------------------------------- Bring!

/**
 * Bring! hat keine offizielle Schnittstelle zum Schreiben in Listen. Offiziell
 * unterstützt wird aber der Rezept-Import: Bring! liest eine Webseite mit
 * schema.org/Recipe-Daten und bietet die Zutaten zum Übernehmen an.
 * Wir legen dafür einen Schnappschuss der Liste an (bring_exports), den die
 * Edge Function `bring-export` öffentlich als Rezeptseite ausliefert, und
 * öffnen dann den Import-Link von Bring!.
 */
export async function sendToBring(familyId: string, items: ShoppingItem[], title = 'Einkaufsliste Essensapp') {
  if (!items.length) throw new Error(t('Die Liste ist leer.'));
  const row = (await must(
    supabase
      .from('bring_exports')
      .insert({ family_id: familyId, title, items: items.map(itemLabel) })
      .select('token')
      .single(),
  )) as { token: string };
  const pageUrl = `${SUPABASE_URL}/functions/v1/bring-export/${row.token}`;

  let link = `https://api.getbring.com/rest/bringrecipes/deeplink?url=${encodeURIComponent(pageUrl)}&source=web&baseQuantity=1&requestedQuantity=1`;
  try {
    const res = await fetch('https://api.getbring.com/rest/bringrecipes/deeplink', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: pageUrl, baseQuantity: '1', requestedQuantity: '1', source: 'app' }),
    });
    const json = await res.json();
    if (json?.deeplink) link = json.deeplink;
  } catch {
    // Fallback: Web-Link, der ebenfalls in die App weiterleitet
  }
  await Linking.openURL(link);
}

/** Einfacher Weg ohne Bring!: Liste als Text teilen (WhatsApp, Notizen, ...). */
export async function shareList(items: ShoppingItem[]) {
  await Share.share({ message: t('Einkaufsliste:') + '\n' + items.map((i) => '• ' + itemLabel(i)).join('\n') });
}

// ---------------------------------------------------------------- Wochenvorschlag

/** Lädt alles, was der Vorschlag braucht (ohne slots/alreadyPlanned). */
export async function loadPlannerInput(
  familyId: string,
  members: Profile[],
  memberName: (id: string | null | undefined) => string,
): Promise<Omit<PlannerInput, 'slots' | 'alreadyPlanned'>> {
  const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
  const [recipes, ratings, wishes, votes, history, feedback, fam] = await Promise.all([
    fetchRecipes(familyId),
    supabase.from('ratings').select('recipe_id, user_id, stars').eq('family_id', familyId),
    supabase.from('wishes').select('*').eq('family_id', familyId).eq('fulfilled', false),
    supabase.from('wish_votes').select('wish_id').eq('family_id', familyId),
    supabase.from('meal_plan_entries').select('recipe_id, day').eq('family_id', familyId).gte('day', since).not('recipe_id', 'is', null),
    supabase.from('recipe_feedback').select('recipe_id, accepted, rerolled').eq('family_id', familyId),
    supabase.from('families').select('balance').eq('id', familyId).maybeSingle(),
  ]);
  const fb: NonNullable<PlannerInput['feedback']> = {};
  for (const x of feedback.data ?? []) fb[x.recipe_id] = { accepted: x.accepted, rerolled: x.rerolled };
  const r: PlannerInput['ratings'] = {};
  for (const x of ratings.data ?? []) (r[x.recipe_id] ??= []).push(x);
  const h: PlannerInput['history'] = {};
  for (const x of history.data ?? []) (h[x.recipe_id!] ??= []).push(x.day);
  return {
    recipes,
    ratings: r,
    history: h,
    wishes: ((wishes.data ?? []) as Wish[]).map((w) => ({
      recipe_id: w.recipe_id,
      title: w.title,
      wisher: memberName(w.user_id),
      votes: (votes.data ?? []).filter((v) => v.wish_id === w.id).length,
    })),
    dislikes: members.map((m) => ({
      name: m.display_name,
      words: parseWordList(m.dislikes),
      allergies: allergyWords(m.allergies),
      allergens: personAllergens(m),
    })),
    feedback: fb,
    balance: (fam.data?.balance as PlannerInput['balance']) ?? null,
  };
}

// ---------------------------------------------------------------- Bring! direkt (experimentell)

export async function bringSync<T = Record<string, unknown>>(
  familyId: string,
  action: string,
  extra: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await supabase.functions.invoke('bring-sync', { body: { action, familyId, ...extra } });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(body?.error ? t(body.error) : t('Bring! ist gerade nicht erreichbar.'));
  }
  return data as T;
}

export function calendarUrl(token: string) {
  return `${SUPABASE_URL}/functions/v1/kalender/${token}.ics`;
}

/** Lernen: Vorschlag übernommen (+1) oder weggewürfelt (+1 rerolled). Fehler sind egal. */
export async function recordFeedback(recipeIds: string[], kind: 'accepted' | 'rerolled') {
  await Promise.all(
    recipeIds.map((id) =>
      supabase.rpc('bump_recipe_feedback', {
        p_recipe: id,
        p_accepted: kind === 'accepted' ? 1 : 0,
        p_rerolled: kind === 'rerolled' ? 1 : 0,
      }),
    ),
  ).catch(() => null);
}
