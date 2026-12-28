// Edge Function: Rezepte von Webseiten importieren und entdecken.
//
// POST { url }                 -> ein Rezept von einer URL (schema.org/Recipe, JSON-LD)
// POST { discover: true, query?, country?, region?, sites?, count? }
//                              -> mehrere Rezeptideen von deutschen, internationalen und eigenen Kochseiten
// POST { probe: url }          -> prüft eine Webseite und findet ihre Suche (für „Webseite hinzufügen“)
import { COUNTRY_BY_KEY, type SiteLang } from '../_shared/countries.ts';
import { decodeEntities, genericLinks, parseRecipeHtml, rankLinks, type ParsedRecipe } from '../_shared/food.ts';

type Recipe = ParsedRecipe;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

async function fetchText(url: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8,fr;q=0.7,es;q=0.6,it;q=0.5' },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Seite antwortet mit ${res.status}`);
  return { html: await res.text(), finalUrl: res.url || url };
}

async function importUrl(url: string) {
  const { html, finalUrl } = await fetchText(url);
  return parseRecipeHtml(html, finalUrl);
}

type Source = { name: string; lang: SiteLang; flag: string; search: (q: string) => string; random?: string; link: RegExp; base: string };

// Feste Quellen. Jede liefert Rezept-Links für einen Suchbegriff.
const SOURCES: Source[] = [
  {
    name: 'chefkoch.de',
    lang: 'de',
    flag: '🇩🇪',
    search: (q) => `https://www.chefkoch.de/rs/s0/${encodeURIComponent(q)}/Rezepte.html`,
    random: 'https://www.chefkoch.de/rezepte/zufallsrezept/',
    link: /href="(https:\/\/www\.chefkoch\.de\/rezepte\/\d+\/[^"?#]+\.html)"/g,
    base: '',
  },
  {
    name: 'eatsmarter.de',
    lang: 'de',
    flag: '🇩🇪',
    search: (q) => `https://eatsmarter.de/suche/rezepte?ft=${encodeURIComponent(q)}`,
    link: /href="(\/rezepte\/[a-z0-9-]+)"/g,
    base: 'https://eatsmarter.de',
  },
  {
    name: 'lecker.de',
    lang: 'de',
    flag: '🇩🇪',
    search: (q) => `https://www.lecker.de/suche?search=${encodeURIComponent(q)}`,
    link: /href="(https:\/\/www\.lecker\.de\/[a-z0-9-]+-\d+\.html)"/g,
    base: '',
  },
  {
    name: 'kuechengoetter.de',
    lang: 'de',
    flag: '🇩🇪',
    search: (q) => `https://www.kuechengoetter.de/suche?q=${encodeURIComponent(q)}`,
    link: /href="(?:https:\/\/www\.kuechengoetter\.de)?(\/rezepte\/[a-z0-9-]+-\d+)"/g,
    base: 'https://www.kuechengoetter.de',
  },
  {
    name: 'cookpad.com/de',
    lang: 'de',
    flag: '🇩🇪',
    search: (q) => `https://cookpad.com/de/suchen/${encodeURIComponent(q)}`,
    link: /href="(\/de\/rezepte\/\d+)"/g,
    base: 'https://cookpad.com',
  },
  {
    name: 'delish.com',
    lang: 'en',
    flag: '🇺🇸',
    search: (q) => `https://www.delish.com/search/?q=${encodeURIComponent(q)}`,
    link: /href="(\/cooking\/recipe-ideas\/a\d+\/[a-z0-9-]+\/)"/g,
    base: 'https://www.delish.com',
  },
  {
    name: 'bbcgoodfood.com',
    lang: 'en',
    flag: '🇬🇧',
    search: (q) => `https://www.bbcgoodfood.com/search?q=${encodeURIComponent(q)}`,
    link: /href="(https:\/\/www\.bbcgoodfood\.com\/recipes\/(?!collection|category)[a-z0-9-]+)"/g,
    base: '',
  },
  {
    name: 'bbc.co.uk/food',
    lang: 'en',
    flag: '🇬🇧',
    search: (q) => `https://www.bbc.co.uk/food/search?q=${encodeURIComponent(q)}`,
    link: /href="(\/food\/recipes\/[a-z0-9_]+_\d+)"/g,
    base: 'https://www.bbc.co.uk',
  },
  {
    name: 'recipetineats.com',
    lang: 'en',
    flag: '🇦🇺',
    search: (q) => `https://www.recipetineats.com/?s=${encodeURIComponent(q)}`,
    link: /href="(https:\/\/www\.recipetineats\.com\/(?!category|tag|page|free-|about|contact)[a-z0-9-]+-[a-z0-9-]+\/)"/g,
    base: '',
  },
  {
    name: 'marmiton.org',
    lang: 'fr',
    flag: '🇫🇷',
    search: (q) => `https://www.marmiton.org/recettes/recherche.aspx?aqt=${encodeURIComponent(q)}`,
    link: /href="(https:\/\/www\.marmiton\.org\/recettes\/recette_[^"]+\.aspx)"/g,
    base: '',
  },
  {
    name: '750g.com',
    lang: 'fr',
    flag: '🇫🇷',
    search: (q) => `https://www.750g.com/recherche/?q=${encodeURIComponent(q)}`,
    link: /href="(https:\/\/www\.750g\.com\/[a-z0-9-]+-r\d+\.htm)"/g,
    base: '',
  },
  {
    name: 'cuisineaz.com',
    lang: 'fr',
    flag: '🇫🇷',
    search: (q) => `https://www.cuisineaz.com/recettes/recherche_terme.aspx?recherche=${encodeURIComponent(q)}`,
    link: /href="(\/recettes\/[a-z0-9-]+-\d+\.aspx)"/g,
    base: 'https://www.cuisineaz.com',
  },
  {
    name: 'cookpad.com/fr',
    lang: 'fr',
    flag: '🇫🇷',
    search: (q) => `https://cookpad.com/fr/recherche/${encodeURIComponent(q)}`,
    link: /href="(\/fr\/recettes\/\d+)"/g,
    base: 'https://cookpad.com',
  },
  {
    name: 'recetasgratis.net',
    lang: 'es',
    flag: '🇪🇸',
    search: (q) => `https://www.recetasgratis.net/busqueda/q/${encodeURIComponent(q)}`,
    link: /href="(https:\/\/recetas\.elperiodico\.com\/receta-de-[a-z0-9-]+-\d+\.html)"/g,
    base: '',
  },
  {
    name: 'cookpad.com/es',
    lang: 'es',
    flag: '🇪🇸',
    search: (q) => `https://cookpad.com/es/buscar/${encodeURIComponent(q)}`,
    link: /href="(\/es\/recetas\/\d+)"/g,
    base: 'https://cookpad.com',
  },
  {
    name: 'giallozafferano.it',
    lang: 'it',
    flag: '🇮🇹',
    search: (q) => `https://www.giallozafferano.it/ricerca-ricette/${encodeURIComponent(q)}/`,
    link: /href="(https:\/\/ricette\.giallozafferano\.it\/[A-Za-z0-9-]+\.html)"/g,
    base: '',
  },
  {
    name: 'cookpad.com/it',
    lang: 'it',
    flag: '🇮🇹',
    search: (q) => `https://cookpad.com/it/cerca/${encodeURIComponent(q)}`,
    link: /href="(\/it\/ricette\/\d+)"/g,
    base: 'https://cookpad.com',
  },
];

/** Eigene Webseite der Familie: Suche als Vorlage mit {q}, sonst Startseite. */
type Site = { name: string; base: string; search?: string | null; lang?: string | null };

type CountrySite = Site & { words?: string[]; /** nur Links, die hierzu passen (regulärer Ausdruck) */ only?: string };

/** Einheimische Kochseiten je Land (Schlüssel aus countries.ts). Werden nur bei der Länder-Suche mit durchsucht.
 *  Nur Seiten, die Abrufe vom Server zulassen und schema.org-Rezepte (JSON-LD) haben. */
const wp = (host: string, lang: string, words?: string[]): CountrySite => ({
  name: host.replace(/^www\./, ''),
  base: `https://${host}`,
  search: `https://${host}/?s={q}`,
  lang,
  words,
});
const NATIVE_WORDS: Record<string, string[]> = {
  en: ['chicken', 'soup', 'beef', 'pork', 'rice', 'noodle', 'vegetable', 'salad', 'fish'],
  es: ['pollo', 'sopa', 'tacos', 'arroz', 'frijoles', 'res', 'cerdo', 'ensalada'],
  it: ['pollo', 'pasta', 'zuppa', 'risotto', 'polpette', 'verdure', 'manzo', 'pesce'],
  de: ['gulasch', 'schnitzel', 'knödel', 'suppe', 'braten', 'nudeln', 'gemüse', 'erdäpfel'],
  fr: ['poulet', 'boeuf', 'gratin', 'soupe', 'quiche', 'tarte', 'poisson', 'légumes'],
};
const JA_WORDS = ['鶏肉', '豚肉', '牛肉', 'カレー', '鮭', '豆腐', '卵', '味噌'];

const COUNTRY_SITES: Record<string, CountrySite[]> = {
  mx: [wp('www.mexicoinmykitchen.com', 'en'), wp('www.cocinafacil.com.mx', 'es'), wp('www.mylatinatable.com', 'es')],
  gr: [
    wp('realgreekrecipes.com', 'en'),
    wp('www.mygreekdish.com', 'en'),
    wp('www.dimitrasdishes.com', 'en'),
    wp('www.argiro.gr', 'el', ['κοτόπουλο', 'μοσχάρι', 'φασολάδα', 'γεμιστά', 'πίτα', 'σούπα', 'μακαρόνια']),
    {
      name: 'akispetretzikis.com',
      base: 'https://akispetretzikis.com',
      search: 'https://akispetretzikis.com/search?q={q}',
      lang: 'el',
      words: ['κοτόπουλο', 'μοσχάρι', 'φασολάδα', 'γεμιστά', 'πίτα', 'σούπα', 'μακαρόνια'],
      only: '/recipe/',
    },
  ],
  hu: [
    {
      name: 'nosalty.hu',
      base: 'https://www.nosalty.hu',
      search: 'https://www.nosalty.hu/kereses/recept?q={q}',
      lang: 'hu',
      words: ['csirke', 'gulyás', 'pörkölt', 'paprikás', 'főzelék', 'leves', 'rakott'],
    },
    wp('www.receptneked.hu', 'hu', ['csirke', 'gulyás', 'pörkölt', 'paprikás', 'főzelék', 'leves', 'rakott']),
    { ...wp('streetkitchen.hu', 'hu', ['csirke', 'gulyás', 'pörkölt', 'paprikás', 'főzelék', 'leves', 'rakott']), only: '/receptek/' },
    // Suche nur mit JavaScript, die Seite zeigt aber aktuelle Rezepte
    {
      name: 'mindmegette.hu',
      base: 'https://www.mindmegette.hu',
      search: 'https://www.mindmegette.hu/kereses/?search={q}',
      lang: 'hu',
      words: ['csirke', 'gulyás', 'pörkölt', 'paprikás', 'főzelék', 'leves', 'rakott'],
      only: '/recept/',
    },
  ],
  in: [
    wp('www.indianhealthyrecipes.com', 'en'),
    wp('hebbarskitchen.com', 'en', ['paneer', 'dal', 'aloo', 'chana', 'biryani', 'paratha', 'sambar', 'palak']),
    { name: 'archanaskitchen.com', base: 'https://www.archanaskitchen.com', search: 'https://www.archanaskitchen.com/search?q={q}', lang: 'en', only: '/recipe/[a-z0-9-]+$', words: ['paneer', 'dal', 'chicken curry', 'biryani', 'aloo', 'chana', 'pulao'] },
  ],
  th: [
    wp('rachelcooksthai.com', 'en'),
    // Cookpad Thailand: Rezepte von Thai-Köchen, Suchwörter auf Thai
    { name: 'cookpad.com/th', base: 'https://cookpad.com', search: 'https://cookpad.com/th/search/{q}', lang: 'th', only: '/th/recipes/\\d+$', words: ['ไก่', 'หมู', 'กุ้ง', 'ผัด', 'แกง', 'ต้มยำ', 'ข้าวผัด', 'ส้มตำ'] },
  ],
  cn: [wp('www.chinasichuanfood.com', 'en')],
  jp: [
    wp('www.justonecookbook.com', 'en'),
    wp('japanesecooking101.com', 'en'),
    { name: 'delishkitchen.tv', base: 'https://delishkitchen.tv', search: 'https://delishkitchen.tv/search?q={q}', lang: 'ja', only: '/recipes/\\d+$', words: JA_WORDS },
    { name: 'kurashiru.com', base: 'https://www.kurashiru.com', search: 'https://www.kurashiru.com/search?query={q}', lang: 'ja', only: '/recipes/[0-9a-f-]{36}$', words: JA_WORDS },
    { name: 'cookpad.com/jp', base: 'https://cookpad.com', search: 'https://cookpad.com/jp/search/{q}', lang: 'ja', only: '/jp/recipes/\\d+$', words: JA_WORDS },
  ],
  kr: [wp('www.koreanbapsang.com', 'en')],
  vn: [wp('www.hungryhuy.com', 'en'), wp('vickypham.com', 'en')],
  ma: [
    wp('tasteofmaroc.com', 'en'),
    // Bladi.net hat keine Suche im HTML: Suchwörter sind hier die Rubriken (Tajines, Couscous, Suppen …)
    {
      name: 'bladi.net',
      base: 'https://www.bladi.net/recettes/',
      search: 'https://www.bladi.net/recettes/{q}/',
      lang: 'fr',
      only: '/recettes/[a-z0-9-]+\\.html$',
      words: ['tajines-marocains', 'couscous-marocains', 'soupes-marocaines', 'salades-marocaines', 'les-viandes', 'les-volailles', 'les-poissons'],
    },
  ],
  lb: [wp('www.simplyleb.com', 'en'), wp('mamaslebanesekitchen.com', 'en')],
  // Österreich: Rezepte nur als Microdata (itemprop), der Parser liest beides
  at: [
    { name: 'ichkoche.at', base: 'https://www.ichkoche.at', search: 'https://www.ichkoche.at/suche?q={q}', lang: 'de' },
    { name: 'kochrezepte.at', base: 'https://www.kochrezepte.at', search: 'https://www.kochrezepte.at/suche?q={q}', lang: 'de' },
  ],
  // Türkei: yemek.com hat keine Suche ohne JavaScript, liefert aber eine Liste aktueller Rezepte
  tr: [
    {
      name: 'yemek.com',
      base: 'https://yemek.com',
      search: 'https://yemek.com/?s={q}',
      lang: 'tr',
      words: ['tavuk', 'köfte', 'çorba', 'pilav', 'börek', 'makarna'],
      only: '/tarif/[a-z0-9]+-[a-z0-9-]+/',
    },
  ],
  us: [wp('natashaskitchen.com', 'en'), wp('www.spendwithpennies.com', 'en'), wp('damndelicious.net', 'en')],
  es: [
    { name: 'hogarmania.com', base: 'https://www.hogarmania.com', search: 'https://www.hogarmania.com/buscador/?q={q}', lang: 'es' },
    wp('www.pequerecetas.com', 'es'),
    wp('javirecetas.com', 'es'),
  ],
  fr: [wp('www.hervecuisine.com', 'fr')],
  de: [
    { name: 'gutekueche.de', base: 'https://www.gutekueche.de', search: 'https://www.gutekueche.de/suche?s={q}', lang: 'de' },
    wp('emmikochteinfach.de', 'de'),
    // Suche nur mit JavaScript: aktuelle Rezepte der Startseite der Suche
    {
      name: 'essen-und-trinken.de',
      base: 'https://www.essen-und-trinken.de',
      search: 'https://www.essen-und-trinken.de/suche?q={q}',
      lang: 'de',
      only: '/rezepte/[a-z0-9-]+-\\d+\\.html',
    },
  ],
  it: [
    { name: 'misya.info', base: 'https://www.misya.info', search: 'https://www.misya.info/search/{q}', lang: 'it' },
    wp('www.cookist.it', 'it'),
    wp('www.soniaperonaci.it', 'it'),
  ],
};

const IDEAS: Record<SiteLang, string[]> = {
  de: [
    'ofengemüse',
    'curry',
    'bowl',
    'gnocchi',
    'risotto',
    'linsen',
    'lachs',
    'hähnchen',
    'auflauf',
    'quiche',
    'wok',
    'suppe',
    'pasta',
    'eintopf',
  ],
  en: ['traybake', 'curry', 'one pot', 'pasta bake', 'salmon', 'chicken', 'soup', 'stir fry', 'pie', 'risotto'],
  fr: ['gratin', 'poulet', 'quiche', 'soupe', 'risotto', 'saumon', 'lentilles', 'curry', 'tarte salée'],
  es: ['pollo', 'arroz', 'lentejas', 'tortilla', 'pasta', 'salmón', 'guiso', 'crema de verduras'],
  it: ['pasta', 'risotto', 'pollo', 'zuppa', 'gnocchi', 'lasagna', 'frittata', 'salmone'],
};

const TEST_WORD: Record<string, string> = { de: 'nudeln', en: 'chicken', fr: 'poulet', es: 'pollo', it: 'pollo' };

function shuffle<T>(a: T[]) {
  return a
    .map((v) => [Math.random(), v] as const)
    .sort((x, y) => x[0] - y[0])
    .map(([, v]) => v);
}

/** Wörter zum Prüfen, ob ein Treffer zur Suche passt (erste 5 Buchstaben reichen für Plural/Varianten). */
function stems(words: string[]) {
  return [
    ...new Set(
      words
        .flatMap((w) => w.toLowerCase().split(/[\s,]+/))
        .filter((w) => w.length >= 4)
        .map((w) => w.slice(0, 5)),
    ),
  ];
}

function relevance(r: Recipe, keys: string[]) {
  if (!keys.length) return 1;
  const title = r.title.toLowerCase();
  const rest = [...r.tags, ...r.ingredients.map((i) => i.name)].join(' ').toLowerCase();
  if (keys.some((k) => title.includes(k))) return 3;
  if (keys.some((k) => rest.includes(k))) return 2;
  return 0;
}

async function siteLinks(site: Site, q: string | null) {
  const url = site.search && q ? site.search.replace('{q}', encodeURIComponent(q)) : site.base;
  const { html, finalUrl } = await fetchText(url);
  return genericLinks(html, finalUrl);
}

/** Webseite prüfen: Name, Sprache und funktionierende Suche finden. */
async function probe(input: string) {
  const start = new URL(input);
  const base = start.origin;
  const { html, finalUrl } = await fetchText(base);
  const name =
    decodeEntities(html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? '') ||
    new URL(finalUrl).hostname.replace(/^www\./, '');
  const lang = (html.match(/<html[^>]+lang=["']?([a-z]{2})/i)?.[1] ?? 'de').toLowerCase();
  const word = TEST_WORD[lang] ?? 'chicken';
  const templates = [
    `${base}/?s={q}`,
    `${base}/search?q={q}`,
    `${base}/suche?q={q}`,
    `${base}/search/{q}`,
    `${base}/suche/{q}`,
    `${base}/recherche?q={q}`,
    `${base}/buscar?q={q}`,
    `${base}/search?query={q}`,
  ];
  // Hat die Seite überhaupt Rezepte (schema.org)? Dann eine Suche finden.
  for (const tpl of templates) {
    try {
      const links = rankLinks(await siteLinks({ name, base, search: tpl }, word)).slice(0, 6);
      const found = (await Promise.all(links.map((l) => importUrl(l).catch(() => null)))).find((r) => r?.ingredients.length);
      if (found) return { name, base, search: tpl, lang, sample: found.title };
    } catch {
      // nächste Vorlage
    }
  }
  // Keine Suche gefunden: Rezepte von der Startseite oder der angegebenen Seite
  const candidates = [input, ...rankLinks(genericLinks(html, finalUrl)).slice(0, 6)];
  const found = (await Promise.all(candidates.map((l) => importUrl(l).catch(() => null)))).find((r) => r?.ingredients.length);
  return found ? { name, base, search: null, lang, sample: found.title } : null;
}

async function discover(opts: { query?: string; country?: string; region?: string; sites?: Site[]; count: number }) {
  const country = opts.country ? COUNTRY_BY_KEY[opts.country] : null;
  const region = opts.region ?? 'alle';
  const sources = SOURCES.filter(
    (s) => region === 'alle' || (region === 'de' ? s.lang === 'de' : region === 'int' ? s.lang !== 'de' : false),
  );
  const sites = region === 'alle' || region === 'eigene' ? (opts.sites ?? []).slice(0, 8) : [];
  // Bei der Länder-Suche zusätzlich einheimische Seiten dieses Landes
  // (bei „nur deutschsprachig“ nur deutschsprachige Länder-Seiten, z. B. Österreich)
  const native = country && region !== 'eigene' ? (COUNTRY_SITES[country.key] ?? []).filter((n) => region !== 'de' || n.lang === 'de') : [];
  const host = (u: string) => new URL(u).hostname.replace(/^www\./, '');
  const nativeHosts = new Set(native.map((n) => host(n.base)));
  const free = opts.query?.trim() || null;
  const label = country ? `${country.flag} ${country.label}` : (free ?? '');

  // Suchbegriff je Seite: Land in der Sprache der Seite, sonst der eingegebene Begriff oder eine Idee
  const termFor = (lang: string) => {
    const l = (['de', 'en', 'fr', 'es', 'it'].includes(lang) ? lang : 'en') as SiteLang;
    if (country) return free ? `${country.terms[l]} ${free}` : country.terms[l];
    return free ?? shuffle(IDEAS[l])[0];
  };

  const links: { url: string; per: number }[] = [];
  const perSource = Math.max(2, Math.ceil((opts.count + 8) / Math.max(1, sources.length + sites.length + native.length)));
  await Promise.all([
    ...sources.map(async (s) => {
      try {
        const { html } = await fetchText(s.search(termFor(s.lang)));
        const found = [...new Set([...html.matchAll(s.link)].map((m) => s.base + m[1]))];
        for (const u of shuffle(found).slice(0, perSource)) links.push({ url: u, per: perSource });
      } catch {
        // Quelle nicht erreichbar -> überspringen
      }
    }),
    // Einheimische Seiten: ohne eigenen Suchbegriff ein typisches Wort statt des Ländernamens
    ...native.map(async (site) => {
      try {
        const q = free ?? shuffle(site.words ?? NATIVE_WORDS[site.lang ?? 'en'] ?? NATIVE_WORDS.en)[0];
        // Rezept-Adressen (sprechende Namen) vor Menü- und Kategorie-Links
        const found = rankLinks((await siteLinks(site, q)).filter((u) => !site.only || new RegExp(site.only).test(u))).slice(0, 12);
        for (const u of shuffle(found).slice(0, perSource + 1)) links.push({ url: u, per: perSource });
      } catch {
        // Seite nicht erreichbar
      }
    }),
    ...sites.map(async (site) => {
      try {
        const found = await siteLinks(site, termFor(site.lang ?? 'de'));
        for (const u of shuffle(found).slice(0, perSource)) links.push({ url: u, per: perSource });
      } catch {
        // Seite nicht erreichbar
      }
    }),
  ]);
  if (!free && !country && region !== 'int' && region !== 'eigene' && SOURCES[0].random) links.push({ url: SOURCES[0].random, per: 1 });

  // gleichmäßig über die Seiten mischen
  const byHost = new Map<string, string[]>();
  for (const l of shuffle(links)) {
    const h = new URL(l.url).hostname;
    byHost.set(h, [...(byHost.get(h) ?? []), l.url]);
  }
  const picked: string[] = [];
  // einheimische Seiten zuerst, damit sie bei vielen Quellen nicht herausfallen
  const lists = shuffle([...byHost.entries()])
    .sort(([a], [b]) => Number(nativeHosts.has(b.replace(/^www\./, ''))) - Number(nativeHosts.has(a.replace(/^www\./, ''))))
    .map(([, v]) => v);
  for (let i = 0; picked.length < opts.count + 8 && lists.some((x) => x.length > i); i++)
    for (const x of lists) if (x[i]) picked.push(x[i]);

  const results = await Promise.all(picked.slice(0, opts.count + 8).map((u) => importUrl(u).catch(() => null)));
  const seen = new Set<string>();
  const recipes = results.filter((r): r is Recipe => {
    if (!r || !r.ingredients.length || seen.has(r.title)) return false;
    seen.add(r.title);
    return true;
  });
  // Passende Treffer nach vorn; Unpassendes (z. B. Empfehlungen am Seitenrand) nur, wenn sonst zu wenig da ist
  const keys = [
    ...stems(free ? [free] : []),
    ...(country
      ? stems([country.tag, country.label, ...Object.values(country.terms), ...(country.extra ?? [])]).filter(
          (k) => !['tradi', 'hausm'].includes(k),
        )
      : []),
  ];
  // Rezepte von einheimischen Seiten passen immer zum Land
  const score = (r: Recipe) => {
    const base = relevance(r, keys);
    const isNative = nativeHosts.has(host(r.source_url));
    return isNative && (!free || base > 0) ? Math.max(base, 3) : base;
  };
  const ranked = recipes.map((r) => ({ r, score: score(r) })).sort((a, b) => b.score - a.score);
  const good = ranked.filter((x) => x.score > 0);
  const chosen = (good.length >= Math.min(4, opts.count) ? good : ranked).slice(0, opts.count).map((x) => x.r);
  for (const r of chosen) if (country && !r.tags.includes(country.tag)) r.tags = [country.tag, ...r.tags].slice(0, 8);
  return { query: label || free || '', recipes: chosen };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json();
    if (body.discover) {
      return json(
        await discover({
          query: body.query,
          country: body.country,
          region: body.region,
          sites: Array.isArray(body.sites) ? body.sites : [],
          count: Math.min(Number(body.count) || 6, 10),
        }),
      );
    }
    if (body.probe) {
      const url = String(body.probe).trim();
      if (!/^https?:\/\//.test(url)) return json({ error: 'Bitte eine gültige URL angeben.' }, 400);
      const site = await probe(url);
      if (!site) return json({ error: 'Auf dieser Webseite wurden keine Rezepte gefunden.' }, 422);
      return json({ site });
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
