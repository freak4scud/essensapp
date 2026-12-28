// Gemeinsame Logik für App und Edge Functions (keine Abhängigkeiten).
// Zutaten parsen, Kategorien erkennen, Mengen zusammenfassen.

export type Ingredient = { amount: number | null; unit: string | null; name: string; raw: string };
export type Category = 'fleisch' | 'gefluegel' | 'fisch' | 'vegetarisch' | 'vegan';

export const CATEGORY_LABELS: Record<Category, string> = {
  fleisch: 'Fleisch',
  gefluegel: 'Geflügel',
  fisch: 'Fisch',
  vegetarisch: 'Vegetarisch',
  vegan: 'Vegan',
};

const UNITS: Record<string, string> = {
  g: 'g',
  gr: 'g',
  gramm: 'g',
  kg: 'kg',
  mg: 'mg',
  ml: 'ml',
  l: 'l',
  liter: 'l',
  cl: 'cl',
  dl: 'dl',
  el: 'EL',
  'el.': 'EL',
  essl: 'EL',
  'essl.': 'EL',
  esslöffel: 'EL',
  tl: 'TL',
  'tl.': 'TL',
  teel: 'TL',
  'teel.': 'TL',
  teelöffel: 'TL',
  prise: 'Prise',
  prisen: 'Prise',
  msp: 'Msp.',
  'msp.': 'Msp.',
  pck: 'Pck.',
  'pck.': 'Pck.',
  päckchen: 'Pck.',
  packung: 'Pck.',
  pkt: 'Pck.',
  'pkt.': 'Pck.',
  dose: 'Dose',
  dosen: 'Dose',
  becher: 'Becher',
  bund: 'Bund',
  stück: 'Stück',
  stk: 'Stück',
  'stk.': 'Stück',
  zehe: 'Zehe',
  zehen: 'Zehe',
  scheibe: 'Scheibe',
  scheiben: 'Scheibe',
  tasse: 'Tasse',
  tassen: 'Tasse',
  glas: 'Glas',
  handvoll: 'Handvoll',
  schuss: 'Schuss',
  spritzer: 'Spritzer',
  zweig: 'Zweig',
  zweige: 'Zweig',
  blatt: 'Blatt',
  blätter: 'Blatt',
  kopf: 'Kopf',
  stange: 'Stange',
  stangen: 'Stange',
  würfel: 'Würfel',
  tube: 'Tube',
  flasche: 'Flasche',
  cup: 'Tasse',
  cups: 'Tasse',
  tbsp: 'EL',
  tsp: 'TL',
  oz: 'oz',
  lb: 'lb',
};

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

function parseNumber(s: string): number | null {
  s = s.trim();
  if (!s) return null;
  for (const [f, v] of Object.entries(FRACTIONS)) {
    if (s === f) return v;
    if (s.endsWith(f)) {
      const whole = parseFloat(s.slice(0, -1).replace(',', '.'));
      return (isNaN(whole) ? 0 : whole) + v;
    }
  }
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) return parseInt(frac[1]) / parseInt(frac[2]);
  const range = s.match(/^([\d.,]+)\s*[-–]\s*([\d.,]+)$/);
  if (range) return parseFloat(range[2].replace(',', '.'));
  const n = parseFloat(s.replace(',', '.'));
  return isNaN(n) ? null : n;
}

/** "200 g Mehl" -> { amount: 200, unit: 'g', name: 'Mehl' } */
export function parseIngredient(raw: string): Ingredient {
  const text = raw.replace(/\s+/g, ' ').trim();
  const m = text.match(/^((?:\d+[.,]?\d*\s*)?[½¼¾⅓⅔⅛]|\d+\s*\/\s*\d+|[\d.,]+\s*[-–]\s*[\d.,]+|[\d.,]+)\s*(.*)$/);
  let amount: number | null = null;
  let rest = text;
  if (m) {
    amount = parseNumber(m[1]);
    rest = m[2];
  }
  let unit: string | null = null;
  const firstWord = rest.split(' ')[0] ?? '';
  const key = firstWord.toLowerCase();
  if (UNITS[key]) {
    unit = UNITS[key];
    rest = rest.slice(firstWord.length).trim();
  } else {
    // "200g Mehl"
    const glued = rest.match(/^(g|kg|ml|l)\b\s*(.*)$/i);
    if (glued) {
      unit = UNITS[glued[1].toLowerCase()];
      rest = glued[2];
    }
  }
  const name = rest
    .replace(/^,\s*/, '')
    .replace(/\([a-zäöü]{1,3}\)/g, '')
    .trim();
  return { amount, unit, name: name || text, raw: text };
}

function hasAny(text: string, words: string[]) {
  return words.some((w) => text.includes(w));
}

const FISH = [
  'lachs',
  'thunfisch',
  'fisch',
  'garnele',
  'shrimp',
  'kabeljau',
  'seelachs',
  'forelle',
  'scampi',
  'muschel',
  'tintenfisch',
  'calamar',
  'sardelle',
  'sardine',
  'hering',
  'makrele',
  'dorade',
  'zander',
  'pangasius',
  'krabbe',
];
const POULTRY = ['hähnchen', 'haehnchen', 'huhn', 'hühner', 'pute', 'puten', 'chicken', 'ente', 'gans', 'geflügel'];
const MEAT = [
  'fleisch ',
  'rind',
  'schwein',
  'hackfleisch',
  'hack ',
  'gehacktes',
  'speck',
  'schinken',
  'wurst',
  'würstchen',
  'lamm',
  'salami',
  'chorizo',
  'kalb',
  'bacon',
  'steak',
  'gulasch',
  'leberkäse',
  'frikadelle',
  'mett',
  'wild',
  'reh',
  'hirsch',
  'kassler',
  'pancetta',
  'prosciutto',
  'filet',
];
const ANIMAL = [
  'milch',
  'sahne',
  'butter',
  'käse',
  'kaese',
  'ei ',
  'eier',
  'eigelb',
  'eiweiß',
  'joghurt',
  'quark',
  'honig',
  'schmand',
  'crème',
  'creme fraiche',
  'mozzarella',
  'parmesan',
  'feta',
  'ricotta',
  'mascarpone',
  'frischkäse',
  'gouda',
  'emmentaler',
  'buttermilch',
  'gelatine',
];

// Türkisch
FISH.push('balık', 'levrek', 'somon', 'hamsi', 'tilapia');
POULTRY.push('tavuk', 'hindi');
// Griechisch
FISH.push('ψάρι', 'σολομ', 'γαρίδ', 'μπακαλιάρ', 'χταπόδ');
POULTRY.push('κοτόπουλ');
MEAT.push('μοσχάρ', 'κιμά', 'χοιριν', 'αρνί', 'λουκάνικ');
ANIMAL.push('τυρί', 'φέτα', 'γάλα', 'αυγ', 'γιαούρτ', 'βούτυρ');
// Ungarisch
FISH.push('hal ', 'lazac', 'ponty');
POULTRY.push('csirke', 'pulyka', 'kacsa');
MEAT.push('sertés', 'marha', 'kolbász', 'szalonna', 'darált hús', 'sonka');
ANIMAL.push('tejföl', 'tojás', 'sajt', 'vaj', 'tejszín', 'túró');
// Japanisch
FISH.push('魚', '鮭', 'さけ', 'サーモン', 'えび', 'エビ', '海老', 'まぐろ', 'ツナ', 'たら', 'さば', 'いか', 'たこ', 'あさり', 'しらす');
POULTRY.push('鶏', 'チキン', 'ささみ', '手羽');
MEAT.push('豚', '牛', 'ひき肉', '挽き肉', 'ベーコン', 'ハム', 'ソーセージ', '肉');
ANIMAL.push('卵', 'たまご', '牛乳', 'チーズ', 'バター', '生クリーム', 'ヨーグルト', 'はちみつ');
// Thailändisch
FISH.push('ปลา', 'กุ้ง', 'หมึก', 'ปู', 'หอย');
POULTRY.push('ไก่', 'เป็ด');
MEAT.push('หมู', 'เนื้อ', 'ไส้กรอก', 'เบคอน');
ANIMAL.push('ไข่', 'นม', 'เนย', 'ชีส');
MEAT.push('kıyma', 'dana eti', 'kuzu', 'sucuk', 'pastırma', 'köfte');
ANIMAL.push('süt', 'peynir', 'yoğurt', 'yumurta', 'tereyağ', 'krema');
// Begriffe aus englischen, französischen, spanischen und italienischen Rezepten
FISH.push(
  'salmon',
  'tuna',
  ' cod',
  'prawn',
  'squid',
  'anchov',
  'mackerel',
  'trout',
  'seafood',
  'poisson',
  'saumon',
  'thon',
  'cabillaud',
  'crevette',
  'moule',
  'pescado',
  'salmón',
  'atún',
  'bacalao',
  'gamba',
  'langostino',
  'mejill',
  'merluza',
  'pesce',
  'salmone',
  'tonno',
  'merluzzo',
  'gamberi',
  'cozze',
  'vongole',
);
POULTRY.push('turkey', 'duck', 'poulet', 'volaille', 'dinde', 'canard', 'pollo', 'pavo', 'pato', 'tacchino', 'anatra');
MEAT.push(
  'beef',
  'pork',
  'lamb',
  'mince',
  'sausage',
  'ham ',
  'veal',
  'boeuf',
  'bœuf',
  'porc',
  'agneau',
  'jambon',
  'saucisse',
  'lardons',
  'veau',
  'viande',
  'carne',
  'cerdo',
  'ternera',
  'cordero',
  'jamón',
  'chorizo',
  'manzo',
  'maiale',
  'agnello',
  'salsiccia',
  'guanciale',
  'vitello',
);
ANIMAL.push(
  'milk',
  'cream',
  'cheese',
  'egg',
  'yogurt',
  'yoghurt',
  'honey',
  'lait',
  'fromage',
  'beurre',
  'oeuf',
  'œuf',
  'leche',
  'queso',
  'mantequilla',
  'huevo',
  'latte',
  'formaggio',
  'burro',
  'uova',
  'uovo',
  'panna',
);

/** Grobe Einordnung eines Rezepts anhand von Titel und Zutaten. */
export function guessCategory(title: string, ingredients: string[]): Category {
  // Hinweise in Klammern ("oder Fisch nach Wahl") und Würzsaucen nicht mitzählen
  const text = (' ' + [title, ...ingredients].join(' ').toLowerCase() + ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/fischsauce|fischsoße|austernsauce|sardellenpaste|น้ำปลา|น้ำมันหอย/g, ' ')
    .replace(/牛乳/g, ' milk ');
  if (hasAny(text, FISH)) return 'fisch';
  if (hasAny(text, POULTRY)) return 'gefluegel';
  if (hasAny(text, MEAT)) return 'fleisch';
  // pflanzliche Alternativen ("vegane Butter") nicht als tierisch werten
  const cleaned = text.replace(/(vegane?r?s?|pflanzliche?r?s?|hafer|soja|mandel|kokos)\s*[a-zäöüß]*/g, ' ');
  if (
    !hasAny(cleaned.replace(/eggplant|peanut butter|coconut milk|lait de coco|leche de coco/g, ' '), ANIMAL) ||
    title.toLowerCase().includes('vegan')
  )
    return 'vegan';
  return 'vegetarisch';
}

const AISLES: [string, string[]][] = [
  [
    'Obst & Gemüse',
    [
      'zwiebel',
      'knoblauch',
      'tomate',
      'kartoffel',
      'karotte',
      'möhre',
      'paprika',
      'zucchini',
      'gurke',
      'salat',
      'spinat',
      'brokkoli',
      'blumenkohl',
      'lauch',
      'porree',
      'sellerie',
      'pilz',
      'champignon',
      'aubergine',
      'kürbis',
      'apfel',
      'banane',
      'zitrone',
      'limette',
      'orange',
      'beere',
      'ingwer',
      'chili',
      'petersilie',
      'basilikum',
      'schnittlauch',
      'koriander',
      'dill',
      'rosmarin',
      'thymian',
      'avocado',
      'mais',
      'erbse',
      'bohne',
      'kohl',
      'radieschen',
      'rucola',
      'fenchel',
      'spargel',
      'süßkartoffel',
      'rote bete',
      'frühlingszwiebel',
      'schalotte',
      'birne',
      'traube',
      'mango',
    ],
  ],
  ['Fleisch & Fisch', [...FISH, ...POULTRY, ...MEAT]],
  [
    'Kühlregal',
    [
      'milch',
      'sahne',
      'butter',
      'käse',
      'joghurt',
      'quark',
      'schmand',
      'crème',
      'creme',
      'mozzarella',
      'parmesan',
      'feta',
      'ricotta',
      'mascarpone',
      'frischkäse',
      ' ei ',
      'eier',
      'tofu',
      'hefe',
      'blätterteig',
      'gouda',
    ],
  ],
  ['Brot & Backwaren', ['brot', 'brötchen', 'toast', 'baguette', 'tortilla', 'wrap', 'fladenbrot', 'semmel']],
  [
    'Nudeln, Reis & Co.',
    [
      'nudel',
      'spaghetti',
      'penne',
      'pasta',
      'reis',
      'couscous',
      'bulgur',
      'quinoa',
      'linsen',
      'lasagne',
      'tagliatelle',
      'gnocchi',
      'haferflocken',
    ],
  ],
  ['Backen', ['mehl', 'zucker', 'backpulver', 'vanille', 'speisestärke', 'stärke', 'kakao', 'schokolade', 'puderzucker', 'natron']],
  [
    'Konserven & Saucen',
    [
      'dose',
      'passiert',
      'tomatenmark',
      'brühe',
      'fond',
      'kokosmilch',
      'senf',
      'ketchup',
      'mayonnaise',
      'sojasauce',
      'essig',
      'öl',
      'pesto',
      'oliven',
      'kichererbse',
      'kapern',
      'honig',
    ],
  ],
  [
    'Gewürze',
    [
      'salz',
      'pfeffer',
      'paprikapulver',
      'curry',
      'zimt',
      'muskat',
      'oregano',
      'kreuzkümmel',
      'kümmel',
      'gewürz',
      'lorbeer',
      'cayenne',
      'kurkuma',
      'chiliflocken',
    ],
  ],
  ['Getränke', ['wein', 'bier', 'saft', 'wasser']],
  ['Tiefkühl', ['tiefgekühlt', 'tk-', 'tk ', 'gefroren']],
];

/** Supermarkt-Abteilung für die Einkaufsliste. */
export function guessAisle(name: string): string {
  const n = name.toLowerCase();
  // Gewürze vor Gemüse prüfen ("Paprikapulver" ist kein Gemüse)
  const ordered = [AISLES[7], AISLES[9], ...AISLES.filter((_, i) => i !== 7 && i !== 9)];
  for (const [aisle, words] of ordered) if (hasAny(' ' + n + ' ', words)) return aisle;
  return 'Sonstiges';
}

export const AISLE_ORDER = [
  'Obst & Gemüse',
  'Brot & Backwaren',
  'Kühlregal',
  'Fleisch & Fisch',
  'Nudeln, Reis & Co.',
  'Konserven & Saucen',
  'Backen',
  'Gewürze',
  'Tiefkühl',
  'Getränke',
  'Sonstiges',
];

/** Zutaten mehrerer Rezepte zusammenfassen (gleicher Name + gleiche Einheit). */
export function mergeIngredients(list: { ingredient: Ingredient; factor: number }[]) {
  const map = new Map<string, { name: string; unit: string | null; amount: number | null }>();
  for (const { ingredient, factor } of list) {
    const key = ingredient.name.toLowerCase() + '|' + (ingredient.unit ?? '');
    const cur = map.get(key);
    const add = ingredient.amount != null ? ingredient.amount * factor : null;
    if (!cur) map.set(key, { name: ingredient.name, unit: ingredient.unit, amount: add });
    else if (cur.amount != null && add != null) cur.amount += add;
  }
  return [...map.values()];
}

export function formatAmount(amount: number | null | undefined, unit?: string | null) {
  if (amount == null) return unit ?? '';
  const rounded = amount >= 10 ? Math.round(amount) : Math.round(amount * 100) / 100;
  const s = String(rounded).replace('.', ',');
  return unit ? `${s} ${unit}` : s;
}

/** ISO-8601-Dauer (PT1H30M) in Minuten. */
export function isoDurationToMinutes(d?: string | null): number | null {
  if (!d) return null;
  const m = d.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return null;
  const mins = (parseInt(m[1] || '0') * 24 + parseInt(m[2] || '0')) * 60 + parseInt(m[3] || '0');
  return mins || null;
}

// ---------------------------------------------------------------- Rezepte aus Webseiten lesen
// Gemeinsam für die Edge Function und die App (Abruf direkt vom Handy).

export type ParsedRecipe = {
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

const NAMED: Record<string, string> = {
  auml: 'ä',
  ouml: 'ö',
  uuml: 'ü',
  Auml: 'Ä',
  Ouml: 'Ö',
  Uuml: 'Ü',
  szlig: 'ß',
  eacute: 'é',
  egrave: 'è',
  agrave: 'à',
  aacute: 'á',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
  ccedil: 'ç',
  ograve: 'ò',
  ugrave: 'ù',
  igrave: 'ì',
  ecirc: 'ê',
  deg: '°',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  ndash: '–',
  hellip: '…',
};

export function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => NAMED[n] ?? m)
    .replace(/<[^>]+>/g, '')
    .trim();
}

export function asArray<T>(v: T | T[] | undefined | null): T[] {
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

/** Rezept aus schema.org-Microdata (itemprop) für Seiten ohne JSON-LD, z. B. ichkoche.at, kochrezepte.at */
function microdataRecipe(html: string): Record<string, unknown> | null {
  if (!/itemtype=["']https?:\/\/schema\.org\/Recipe["']/i.test(html)) return null;
  const clean = (t: string) =>
    decodeEntities(t.replace(/<br\s*\/?>/gi, ' '))
      .replace(/\s+/g, ' ')
      .trim();
  const tags = (prop: string) => [...html.matchAll(new RegExp(`<(\\w+)([^>]*?itemprop=["']${prop}["'][^>]*)>`, 'gi'))];
  const valueOf = (m: RegExpMatchArray) => {
    const attr = m[2].match(/\b(?:content|src)=["']([^"']*)["']/i)?.[1];
    if (attr != null) return attr;
    const rest = html.slice((m.index ?? 0) + m[0].length);
    const end = rest.search(new RegExp(`</${m[1]}>`, 'i'));
    return rest.slice(0, end < 0 ? 2000 : Math.min(end, 5000));
  };
  const recipeIngredient = tags('recipeIngredient')
    .map((m) => clean(valueOf(m)))
    .filter(Boolean);
  if (!recipeIngredient.length) return null;
  const recipeInstructions: string[] = [];
  for (const m of tags('recipeInstructions')) {
    if (m[1].toLowerCase() === 'li') {
      recipeInstructions.push(clean(valueOf(m)));
      continue;
    }
    // Container (div): Listenpunkte oder Absätze einsammeln
    const rest = html.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + 20000);
    const list = rest.match(/^\s*<(?:ol|ul)[^>]*>([\s\S]*?)<\/(?:ol|ul)>/i);
    const part = list ? list[1] : rest.slice(0, Math.max(0, rest.search(/<\/div>/i)));
    part
      .split(/<\/li>|<\/p>|<br\s*\/?>/i)
      .map(clean)
      .filter(Boolean)
      .forEach((s) => recipeInstructions.push(s));
  }
  const first = (prop: string) => {
    const m = tags(prop)[0];
    return m ? clean(valueOf(m)) : undefined;
  };
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  return {
    name: (h1 && clean(h1)) || (og && clean(og)) || 'Rezept',
    recipeIngredient,
    recipeInstructions,
    image: tags('image')[0]?.[2].match(/\b(?:content|src)=["']([^"']+)["']/i)?.[1],
    recipeYield: first('recipeYield'),
    description: first('description'),
    totalTime: tags('totalTime')[0]?.[2].match(/\b(?:content|datetime)=["']([^"']+)["']/i)?.[1],
  };
}

export function parseRecipeHtml(html: string, url: string): ParsedRecipe | null {
  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? null;
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let node: Record<string, unknown> | null = null;
  const byId = new Map<string, Record<string, unknown>>();
  for (const b of blocks) {
    try {
      const raw = b[1].trim();
      // manche Seiten haben Zeilenumbrüche in Texten -> Steuerzeichen ersetzen und nochmal versuchen
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = JSON.parse(raw.replace(/[\u0000-\u001F]+/g, ' '));
      }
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
  if (!node) node = microdataRecipe(html);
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
  const tags = [...keywords, ...asArray(node.recipeCategory as string[]), ...asArray(node.recipeCuisine as string[])]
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

const SKIP =
  /\/(tag|tags|category|categorie|categoria|kategorie|rubrik|author|autor|page|seite|wp-|feed|search|suche|recherche|buscar|login|account|konto|impressum|privacy|datenschutz|kontakt|contact|about|ueber|newsletter|shop|cart|warenkorb)(\/|$|-)/i;

/** Mögliche Rezept-Links einer beliebigen Seite (gleiche Domain, sprechende Adresse). */
export function genericLinks(html: string, pageUrl: string) {
  const page = new URL(pageUrl);
  const host = page.hostname.replace(/^www\./, '');
  const out = new Set<string>();
  for (const m of html.matchAll(/href="([^"#]+)"/g)) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, '&'), page);
      if (u.hostname.replace(/^www\./, '') !== host) continue;
      const path = u.pathname;
      if (path === '/' || SKIP.test(path) || /\.(jpe?g|png|gif|webp|svg|css|js|pdf|xml)$/i.test(path)) continue;
      const slug = path.split('/').filter(Boolean).pop() ?? '';
      if (u.search && !/rezept|recipe|recette|receta|ricetta|tarif|recept/i.test(path)) continue;
      const looksLikeRecipe = /rezept|recipe|recette|receta|ricett|tarif|recept/i.test(path) || (slug.match(/-/g) ?? []).length >= 2;
      if (!looksLikeRecipe) continue;
      out.add(u.origin + path + u.search);
    } catch {
      // ungültiger Link
    }
  }
  out.delete(pageUrl);
  return [...out];
}

/** Links mit vielen Bindestrichen (sprechende Rezept-Adressen) zuerst. */
export function rankLinks(links: string[]) {
  const score = (u: string) => {
    const slug = new URL(u).pathname.split('/').filter(Boolean).pop() ?? '';
    return (slug.match(/-/g) ?? []).length - (/recipes\/?$|rezepte\/?$|books?|collection/i.test(u) ? 5 : 0);
  };
  return [...links].sort((a, b) => score(b) - score(a));
}
