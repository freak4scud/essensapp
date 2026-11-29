// Die 14 Hauptallergene nach EU-Lebensmittelinformationsverordnung (LMIV).
// Erkennung aus den Zutaten ist eine Hilfe, keine Garantie: Bei echten Allergien
// immer die Packungsangaben prüfen.
import { localizedFields } from './i18n';
import type { Ingredient } from './types';

export type AllergenKey =
  | 'gluten'
  | 'krebstiere'
  | 'ei'
  | 'fisch'
  | 'erdnuss'
  | 'soja'
  | 'milch'
  | 'nuesse'
  | 'sellerie'
  | 'senf'
  | 'sesam'
  | 'sulfite'
  | 'lupinen'
  | 'weichtiere';

export const ALLERGENS: { key: AllergenKey; label: string; short: string; emoji: string; hint: string }[] = localizedFields(
  [
    { key: 'gluten', label: 'Gluten', short: 'Gluten', emoji: '🌾', hint: 'Weizen, Dinkel, Roggen, Gerste, Hafer' },
    { key: 'milch', label: 'Milch / Laktose', short: 'Milch', emoji: '🥛', hint: 'Milch, Sahne, Käse, Butter, Joghurt' },
    { key: 'ei', label: 'Eier', short: 'Ei', emoji: '🥚', hint: 'Eier, Mayonnaise' },
    { key: 'nuesse', label: 'Schalenfrüchte (Nüsse)', short: 'Nüsse', emoji: '🌰', hint: 'Haselnuss, Walnuss, Mandel, Cashew' },
    { key: 'erdnuss', label: 'Erdnüsse', short: 'Erdnuss', emoji: '🥜', hint: 'Erdnüsse, Erdnussbutter' },
    { key: 'soja', label: 'Soja', short: 'Soja', emoji: '🫘', hint: 'Sojasauce, Tofu, Tempeh' },
    { key: 'fisch', label: 'Fisch', short: 'Fisch', emoji: '🐟', hint: 'Fisch, Fischsauce' },
    { key: 'krebstiere', label: 'Krebstiere', short: 'Krebstiere', emoji: '🦐', hint: 'Garnelen, Shrimps, Krabben' },
    { key: 'weichtiere', label: 'Weichtiere', short: 'Weichtiere', emoji: '🦑', hint: 'Muscheln, Tintenfisch' },
    { key: 'sellerie', label: 'Sellerie', short: 'Sellerie', emoji: '🥬', hint: 'Sellerie, Suppengrün' },
    { key: 'senf', label: 'Senf', short: 'Senf', emoji: '🟡', hint: 'Senf' },
    { key: 'sesam', label: 'Sesam', short: 'Sesam', emoji: '⚪', hint: 'Sesam, Tahin' },
    { key: 'sulfite', label: 'Sulfite', short: 'Sulfite', emoji: '🍷', hint: 'Wein, Balsamico, Trockenobst' },
    { key: 'lupinen', label: 'Lupinen', short: 'Lupinen', emoji: '🌼', hint: 'Lupinenmehl' },
  ],
  ['label', 'short', 'hint'],
);

export const ALLERGEN_BY_KEY = Object.fromEntries(ALLERGENS.map((a) => [a.key, a])) as Record<AllergenKey, (typeof ALLERGENS)[number]>;

/** Begriffe, die ein Allergen anzeigen. `exclude` entfernt Fehltreffer vorher aus dem Text. */
const RULES: Record<AllergenKey, { words: string[]; exclude?: string[]; wordStart?: string[] }> = {
  gluten: {
    words: [
      'weizen',
      'dinkel',
      'roggen',
      'gerste',
      'hafer',
      'grünkern',
      'emmer',
      'kamut',
      'mehl',
      'grieß',
      'nudel',
      'spaghetti',
      'pasta',
      'penne',
      'lasagne',
      'tagliatelle',
      'fusilli',
      'farfalle',
      'rigatoni',
      'tortellini',
      'ravioli',
      'maultasche',
      'gnocchi',
      'spätzle',
      'brot',
      'brötchen',
      'toast',
      'baguette',
      'ciabatta',
      'semmel',
      'couscous',
      'bulgur',
      'paniermehl',
      'panko',
      'blätterteig',
      'pizzateig',
      'mürbeteig',
      'hefeteig',
      'strudelteig',
      'filoteig',
      'yufka',
      'wrap',
      'tortilla',
      'sojasauce',
      'sojasoße',
      'bier',
      'seitan',
      'knödel',
      'croutons',
      'zwieback',
      'keks',
      'biskuit',
      'bandnudel',
      'udon',
      'ramen',
      'mie-nudel',
      'eiernudel',
    ],
    exclude: [
      'glutenfrei',
      'reismehl',
      'maismehl',
      'maisstärke',
      'kartoffelmehl',
      'kichererbsenmehl',
      'buchweizen',
      'mandelmehl',
      'kokosmehl',
      'reisnudel',
      'glasnudel',
      'maistortilla',
      'tamari',
      'kartoffelknödel',
    ],
  },
  milch: {
    words: [
      'milch',
      'sahne',
      'schmand',
      'saure sahne',
      'crème fraîche',
      'creme fraiche',
      'crème',
      'käse',
      'butter',
      'joghurt',
      'jogurt',
      'quark',
      'mozzarella',
      'parmesan',
      'pecorino',
      'gouda',
      'emmentaler',
      'feta',
      'ricotta',
      'mascarpone',
      'halloumi',
      'burrata',
      'molke',
      'buttermilch',
      'kefir',
      'skyr',
      'ghee',
      'gorgonzola',
      'camembert',
      'brie',
      'cheddar',
      'bergkäse',
      'raclette',
    ],
    exclude: [
      'kokosmilch',
      'hafermilch',
      'sojamilch',
      'mandelmilch',
      'reismilch',
      'erdnussbutter',
      'kakaobutter',
      'laktosefrei',
      'kokosjoghurt',
      'sojajoghurt',
      'margarine',
      'butternut',
      'vegane butter',
      'veganer käse',
    ],
  },
  ei: { words: ['eier', 'eigelb', 'eiweiß', 'eiklar', 'mayonnaise', 'mayo', 'eiernudel', 'baiser'], wordStart: ['ei'] },
  nuesse: {
    words: [
      'haselnuss',
      'haselnüsse',
      'walnuss',
      'walnüsse',
      'mandel',
      'cashew',
      'pistazie',
      'pekan',
      'macadamia',
      'paranuss',
      'nuss',
      'nüsse',
      'marzipan',
      'nougat',
      'krokant',
    ],
    exclude: ['muskatnuss', 'kokosnuss', 'erdnuss', 'erdnüsse', 'muskat'],
  },
  erdnuss: { words: ['erdnuss', 'erdnüsse', 'erdnussbutter', 'satay'] },
  soja: { words: ['soja', 'tofu', 'tempeh', 'edamame', 'miso', 'tamari'] },
  fisch: {
    words: [
      'fisch',
      'lachs',
      'thunfisch',
      'kabeljau',
      'seelachs',
      'forelle',
      'sardelle',
      'sardine',
      'anchovis',
      'makrele',
      'hering',
      'dorsch',
      'zander',
      'pangasius',
      'scholle',
      'rotbarsch',
      'heilbutt',
      'saibling',
      'wolfsbarsch',
      'dorade',
      'matjes',
      'fischsauce',
      'worcestershire',
      'worcestersauce',
      'bonito',
      'surimi',
    ],
  },
  krebstiere: { words: ['garnele', 'shrimp', 'scampi', 'krabbe', 'hummer', 'languste', 'krebs', 'gambas', 'flusskrebs', 'crevette'] },
  weichtiere: {
    words: [
      'muschel',
      'tintenfisch',
      'calamari',
      'kalmar',
      'oktopus',
      'pulpo',
      'schnecke',
      'sepia',
      'auster',
      'austernsauce',
      'austernsoße',
    ],
  },
  sellerie: { words: ['sellerie', 'suppengrün', 'selleriesalz'] },
  senf: { words: ['senf', 'senfsaat', 'senfkörner'] },
  sesam: { words: ['sesam', 'tahin', 'tahini', 'hummus'] },
  sulfite: {
    words: [
      'wein',
      'weißwein',
      'rotwein',
      'sekt',
      'prosecco',
      'balsamico',
      'trockenobst',
      'rosinen',
      'getrocknete aprikosen',
      'sherry',
      'portwein',
      'marsala',
    ],
    exclude: ['weinstein', 'weintraube', 'weinbeere'],
  },
  lupinen: { words: ['lupine'] },
};

// Englische, französische und spanische Begriffe für Rezepte von internationalen Kochseiten.
const INTL: Partial<Record<AllergenKey, { words: string[]; exclude?: string[] }>> = {
  gluten: {
    words: [
      'wheat',
      'flour',
      'barley',
      'rye',
      'oats',
      'breadcrumb',
      'bread',
      'noodle',
      'farine',
      'blé',
      'pâte',
      'pain',
      'nouilles',
      'chapelure',
      'harina',
      'trigo',
      'pan rallado',
      'fideos',
      'cebada',
      'centeno',
      'soy sauce',
      'sauce soja',
      'salsa de soja',
      'beer',
      'bière',
      'cerveza',
    ],
    exclude: [
      'gluten-free',
      'gluten free',
      'sans gluten',
      'sin gluten',
      'rice flour',
      'corn flour',
      'cornflour',
      'almond flour',
      'coconut flour',
      'rice noodle',
      'farine de riz',
      'harina de maíz',
      'harina de arroz',
      'buckwheat',
      'sarrasin',
      'trigo sarraceno',
    ],
  },
  milch: {
    words: [
      'milk',
      'cream',
      'cheese',
      'butter',
      'yogurt',
      'yoghurt',
      'lait',
      'crème',
      'fromage',
      'beurre',
      'yaourt',
      'leche',
      'queso',
      'mantequilla',
      'yogur',
      'parmigiano',
      'mozzarella',
    ],
    exclude: [
      'coconut milk',
      'almond milk',
      'oat milk',
      'soy milk',
      'peanut butter',
      'cocoa butter',
      'lait de coco',
      'leche de coco',
      'beurre de cacahuète',
      'cream of tartar',
      'laitue',
      'dairy-free',
      'sans lactose',
      'sin lactosa',
      'lactose-free',
    ],
  },
  ei: { exclude: ['eggplant'], words: ['egg', 'eggs', 'oeuf', 'œuf', 'oeufs', 'œufs', 'huevo', 'huevos', 'mayonnaise', 'mayonesa'] },
  nuesse: {
    words: [
      'almond',
      'hazelnut',
      'walnut',
      'cashew',
      'pistachio',
      'pecan',
      'amande',
      'noisette',
      'noix',
      'pistache',
      'almendra',
      'avellana',
      'nuez',
      'nueces',
      'anacardo',
      'pistacho',
    ],
    exclude: ['nutmeg', 'coconut', 'noix de coco', 'noix de muscade', 'nuez moscada', 'coco', 'peanut', 'cacahuète', 'cacahuete'],
  },
  erdnuss: { words: ['peanut', 'cacahuète', 'cacahuete', 'arachide', 'cacahuete', 'maní'] },
  soja: { words: ['soy', 'soya', 'soja', 'tofu', 'edamame', 'miso'] },
  fisch: {
    words: [
      'fish',
      'salmon',
      'tuna',
      'cod',
      'anchov',
      'sardine',
      'mackerel',
      'trout',
      'poisson',
      'saumon',
      'thon',
      'cabillaud',
      'anchois',
      'pescado',
      'salmón',
      'atún',
      'bacalao',
      'anchoa',
      'boquerón',
      'merluza',
    ],
  },
  krebstiere: {
    words: ['shrimp', 'prawn', 'crab', 'lobster', 'crevette', 'crabe', 'homard', 'gamba', 'langostino', 'cangrejo', 'langosta'],
  },
  weichtiere: {
    words: [
      'mussel',
      'clam',
      'squid',
      'octopus',
      'oyster',
      'moule',
      'calamar',
      'poulpe',
      'huître',
      'mejillón',
      'almeja',
      'pulpo',
      'ostra',
      'oyster sauce',
    ],
  },
  sellerie: { words: ['celery', 'céleri', 'apio'] },
  senf: { words: ['mustard', 'moutarde', 'mostaza'] },
  sesam: { words: ['sesame', 'sésame', 'sésamo', 'tahini', 'tahina'] },
  sulfite: {
    words: ['wine', 'vin ', 'vin,', 'vino', 'vinegar', 'vinaigre balsamique', 'vinagre balsámico', 'raisins secs', 'pasas'],
    exclude: ['wine vinegar substitute'],
  },
  lupinen: { words: ['lupin', 'altramuz'] },
};
for (const [k, v] of Object.entries(INTL) as [AllergenKey, { words: string[]; exclude?: string[] }][]) {
  RULES[k].words.push(...v.words);
  if (v.exclude) RULES[k].exclude = [...(RULES[k].exclude ?? []), ...v.exclude];
}

function textOf(ingredients: Pick<Ingredient, 'name'>[] | null | undefined, title = '') {
  return (' ' + [title, ...(ingredients ?? []).map((i) => i.name)].join(' , ') + ' ').toLowerCase();
}

/** Erkennt Hauptallergene aus Titel und Zutaten. */
export function detectAllergens(ingredients: Pick<Ingredient, 'name'>[] | null | undefined, title = ''): AllergenKey[] {
  const base = textOf(ingredients, title);
  const found: AllergenKey[] = [];
  for (const a of ALLERGENS) {
    const rule = RULES[a.key];
    let t = base;
    for (const ex of rule.exclude ?? []) t = t.split(ex).join(' ');
    const hit =
      rule.words.some((w) => t.includes(w)) || (rule.wordStart ?? []).some((w) => new RegExp(`(^|[^a-zäöüß])${w}([^a-zäöüß]|$)`).test(t));
    if (hit) found.push(a.key);
  }
  return found;
}

/** Allergene eines Rezepts: gespeicherte Auswahl, sonst automatisch erkannt. */
export function allergensOf(r: { allergens?: string[] | null; ingredients: Pick<Ingredient, 'name'>[]; title: string }): AllergenKey[] {
  if (r.allergens) return r.allergens.filter((k): k is AllergenKey => k in ALLERGEN_BY_KEY);
  return detectAllergens(r.ingredients, r.title);
}

/** Freitext wie „Nüsse, Laktose“ auf Allergen-Schlüssel abbilden. */
export function allergensFromText(text: string | null | undefined): AllergenKey[] {
  const map: [RegExp, AllergenKey][] = [
    [/gluten|zöliak|weizen/, 'gluten'],
    [/laktose|milch|lactose/, 'milch'],
    [/\bei(er)?\b|hühnerei/, 'ei'],
    [/erdnuss/, 'erdnuss'],
    [/nuss|nüsse|mandel|haselnuss|walnuss|cashew/, 'nuesse'],
    [/soja/, 'soja'],
    [/fisch/, 'fisch'],
    [/krebs|garnele|shrimp|krabbe|meeresfrücht/, 'krebstiere'],
    [/muschel|weichtier|tintenfisch/, 'weichtiere'],
    [/sellerie/, 'sellerie'],
    [/senf/, 'senf'],
    [/sesam/, 'sesam'],
    [/sulfit|schwefel/, 'sulfite'],
    [/lupine/, 'lupinen'],
  ];
  const t = (text ?? '').toLowerCase();
  const out = new Set<AllergenKey>();
  for (const part of t.split(/[,;\n]/)) for (const [re, k] of map) if (re.test(part)) out.add(k);
  return [...out];
}

/** Alle Allergene einer Person (Auswahl plus Freitext). */
export function personAllergens(p: { allergens?: string[] | null; allergies?: string | null }): AllergenKey[] {
  return [...new Set([...((p.allergens ?? []) as AllergenKey[]), ...allergensFromText(p.allergies)])];
}
