// Edge Function: Rezepte von Webseiten importieren und entdecken.
//
// POST { url }                 -> ein Rezept von einer URL (schema.org/Recipe, JSON-LD)
// POST { discover: true, query?, count? }
//                              -> mehrere Rezeptideen von verschiedenen Kochseiten
import { guessCategory, isoDurationToMinutes, parseIngredient } from '../_shared/food.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

type Recipe = {
  title: string;
  description: string | null;
  image_url: string | null;
  source_url: string;
  source_name: string;
  servings: number;
  total_minutes: number | null;
  category: string;
  tags: string[];
  ingredients: ReturnType<typeof parseIngredient>[];
  steps: string[];
  nutrition: Record<string, number> | null;
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n)))
    .replace(/<[^>]+>/g, '')
    .trim();
}

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function findRecipeNode(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipeNode(n);
      if (r) return r;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  const type = asArray(obj['@type'] as string | string[]).map(String);
  if (type.some((t) => t.toLowerCase() === 'recipe')) return obj;
  if (obj['@graph']) return findRecipeNode(obj['@graph']);
  if (obj['mainEntity']) return findRecipeNode(obj['mainEntity']);
  return null;
}

function extractSteps(instr: unknown): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (!v) return;
    if (typeof v === 'string') {
      v.split(/\n+/)
        .map((s) => decodeEntities(s))
        .filter(Boolean)
        .forEach((s) => out.push(s));
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (o.itemListElement) walk(o.itemListElement);
      else if (o.text) walk(o.text);
      else if (o.name) walk(o.name);
    }
  };
  walk(instr);
  return out;
}

function num(v: unknown): number | null {
  if (v == null) return null;
  const m = String(v)
    .replace(',', '.')
    .match(/[\d.]+/);
  return m ? Math.round(parseFloat(m[0])) : null;
}

function parseRecipeHtml(html: string, url: string): Recipe | null {
  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? null;
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let node: Record<string, unknown> | null = null;
  const byId = new Map<string, Record<string, unknown>>();
  for (const b of blocks) {
    try {
      const parsed = JSON.parse(b[1].trim());
      for (const g of asArray((parsed['@graph'] ?? parsed) as unknown[])) {
        if (g && typeof g === 'object' && (g as Record<string, unknown>)['@id'])
          byId.set(String((g as Record<string, unknown>)['@id']), g as Record<string, unknown>);
      }
      node = findRecipeNode(parsed);
    } catch {
      // manche Seiten haben fehlerhaftes JSON -> nächsten Block versuchen
    }
    if (node) break;
  }
  if (!node) return null;

  const host = new URL(url).hostname.replace(/^www\./, '');
  let title = decodeEntities(String(node.name ?? 'Rezept'));
  // Chefkoch hängt den Autor an den Titel ("... von maxmuster")
  if (host === 'chefkoch.de') title = title.replace(/\s+von\s+\S+$/, '');
  const rawIngredients = asArray(node.recipeIngredient as string[] | string).map((s) => decodeEntities(String(s)));
  const ingredients = rawIngredients.filter(Boolean).map(parseIngredient);
  let imageRaw = asArray(node.image as unknown)[0] as unknown;
  if (imageRaw && typeof imageRaw === 'object') {
    const o = imageRaw as Record<string, unknown>;
    const ref = o['@id'] ? byId.get(String(o['@id'])) : undefined;
    imageRaw = o.url ?? o.contentUrl ?? ref?.url ?? ref?.contentUrl ?? null;
  }
  const image = typeof imageRaw === 'string' && imageRaw ? imageRaw : ogImage;
  const yieldVal = asArray(node.recipeYield as unknown)[0];
  const n = (node.nutrition ?? null) as Record<string, unknown> | null;
  const nutrition = n
    ? (Object.fromEntries(
        Object.entries({
          calories: num(n.calories),
          protein: num(n.proteinContent),
          fat: num(n.fatContent),
          carbs: num(n.carbohydrateContent),
        }).filter(([, v]) => v != null),
      ) as Record<string, number>)
    : null;
  const keywords = typeof node.keywords === 'string' ? node.keywords.split(',') : asArray(node.keywords as string[]);
  const tags = [...keywords, ...asArray(node.recipeCategory as string[])]
    .map((k) => decodeEntities(String(k)).toLowerCase())
    .filter((k) => k && k.length < 30)
    .slice(0, 8);

  return {
    title,
    description: node.description
      ? decodeEntities(String(node.description))
          .split(/\s*(?:Über \d+ Bewertungen|►)/)[0]
          .slice(0, 500) || null
      : null,
    image_url: image || null,
    source_url: url,
    source_name: host,
    servings: num(yieldVal) || 4,
    total_minutes: isoDurationToMinutes((node.totalTime ?? node.cookTime ?? node.prepTime) as string | undefined),
    category: guessCategory(title, rawIngredients),
    tags: [...new Set(tags)],
    ingredients,
    steps: extractSteps(node.recipeInstructions),
    nutrition: nutrition && Object.keys(nutrition).length ? nutrition : null,
  };
}

async function fetchText(url: string) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'de-DE,de;q=0.9' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`Seite antwortet mit ${res.status}`);
  return { html: await res.text(), finalUrl: res.url || url };
}

async function importUrl(url: string) {
  const { html, finalUrl } = await fetchText(url);
  return parseRecipeHtml(html, finalUrl);
}

// Quellen für Inspiration. Jede liefert Rezept-Links für einen Suchbegriff oder zufällig.
const SOURCES: { name: string; search: (q: string) => string; random?: string; link: RegExp; base: string }[] = [
  {
    name: 'chefkoch.de',
    search: (q) => `https://www.chefkoch.de/rs/s0/${encodeURIComponent(q)}/Rezepte.html`,
    random: 'https://www.chefkoch.de/rezepte/zufallsrezept/',
    link: /href="(https:\/\/www\.chefkoch\.de\/rezepte\/\d+\/[^"?#]+\.html)"/g,
    base: '',
  },
  {
    name: 'eatsmarter.de',
    search: (q) => `https://eatsmarter.de/suche/rezepte?ft=${encodeURIComponent(q)}`,
    link: /href="(\/rezepte\/[a-z0-9-]+)"/g,
    base: 'https://eatsmarter.de',
  },
  {
    name: 'lecker.de',
    search: (q) => `https://www.lecker.de/suche?search=${encodeURIComponent(q)}`,
    link: /href="(https:\/\/www\.lecker\.de\/[a-z0-9-]+-\d+\.html)"/g,
    base: '',
  },
  {
    name: 'kitchenstories.com',
    search: (q) => `https://www.kitchenstories.com/de/suche?search=${encodeURIComponent(q)}`,
    link: /href="(\/de\/rezepte\/[a-z0-9-]+)"/g,
    base: 'https://www.kitchenstories.com',
  },
];

const IDEAS = [
  'ofengemüse',
  'curry',
  'bowl',
  'shakshuka',
  'gnocchi',
  'risotto',
  'linsen',
  'lachs',
  'hähnchen',
  'auflauf',
  'quiche',
  'falafel',
  'wok',
  'suppe',
  'tacos',
  'pasta',
  'kichererbsen',
  'flammkuchen',
  'couscous',
  'eintopf',
];

function shuffle<T>(a: T[]) {
  return a
    .map((v) => [Math.random(), v] as const)
    .sort((x, y) => x[0] - y[0])
    .map(([, v]) => v);
}

async function discover(query: string | undefined, count: number) {
  const links: string[] = [];
  const q = query?.trim() || shuffle(IDEAS)[0];
  await Promise.all(
    SOURCES.map(async (s) => {
      try {
        const { html } = await fetchText(s.search(q));
        const found = [...new Set([...html.matchAll(s.link)].map((m) => s.base + m[1]))];
        links.push(...shuffle(found).slice(0, 3));
      } catch {
        // Quelle nicht erreichbar -> überspringen
      }
    }),
  );
  if (!query && SOURCES[0].random) links.push(SOURCES[0].random, SOURCES[0].random);

  const picked = shuffle(links).slice(0, count + 3);
  const results = await Promise.all(picked.map((u) => importUrl(u).catch(() => null)));
  const seen = new Set<string>();
  const recipes = results.filter((r): r is Recipe => {
    if (!r || !r.ingredients.length || seen.has(r.title)) return false;
    seen.add(r.title);
    return true;
  });
  return { query: q, recipes: recipes.slice(0, count) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json();
    if (body.discover) {
      return json(await discover(body.query, Math.min(Number(body.count) || 6, 10)));
    }
    const url = String(body.url ?? '').trim();
    if (!/^https?:\/\//.test(url)) return json({ error: 'Bitte eine gültige URL angeben.' }, 400);
    const recipe = await importUrl(url);
    if (!recipe) return json({ error: 'Auf dieser Seite wurde kein Rezept gefunden.' }, 422);
    return json({ recipe });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
