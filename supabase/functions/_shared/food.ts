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
    .replace(/fischsauce|fischsoße|austernsauce|sardellenpaste/g, ' ');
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
