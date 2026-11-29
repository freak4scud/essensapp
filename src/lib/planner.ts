// Wochenvorschlag: wählt für jeden freien Tag ein Rezept aus, so dass die Woche
// ausgewogen ist (wenig rotes Fleisch, mindestens einmal Fisch, viel Gemüse,
// Abwechslung bei Beilagen) und die Familie zufrieden ist (Bewertungen, Wünsche,
// Abneigungen, nicht zu oft dasselbe).
import { allergensOf, type AllergenKey } from './allergens';
import { localized, localizedFields, t } from './i18n';
import type { BalanceRules, BalanceSetting, Category, Recipe } from './types';

export type Meal = 'fruehstueck' | 'mittag' | 'abend';
export const MEAL_LABELS: Record<Meal, string> = localized({ fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen' });
export const MEAL_SHORT: Record<Meal, string> = localized({ fruehstueck: '☕ Frühstück', mittag: '🥗 Mittag', abend: '🍽️ Abend' });
export const MEAL_ORDER: Meal[] = ['fruehstueck', 'mittag', 'abend'];

export type Slot = { day: string; meal: Meal };

export type PlannerInput = {
  recipes: Recipe[];
  /** Sterne je Rezept: recipe_id -> Liste aller Bewertungen */
  ratings: Record<string, { user_id: string; stars: number }[]>;
  /** offene Wünsche mit Rezeptbezug */
  wishes: { recipe_id: string | null; title: string; votes: number; wisher: string }[];
  /** Tage, an denen ein Rezept gegessen wurde: recipe_id -> ISO-Daten */
  history: Record<string, string[]>;
  /** Abneigungen und Allergien der Familienmitglieder */
  dislikes: { name: string; words: string[]; allergies?: string[]; allergens?: AllergenKey[] }[];
  /** Einstellung der Familie: Profil, Regeln, für alle ausgeschlossene Allergene */
  balance?: BalanceSetting | null;
  /** Gelernt: wie oft ein Vorschlag übernommen bzw. weggewürfelt wurde */
  feedback?: Record<string, { accepted: number; rerolled: number }>;
  /** Mahlzeiten, die gefüllt werden sollen */
  slots: Slot[];
  /** schon geplante Hauptmahlzeiten dieser Woche (zählen zur Balance) */
  alreadyPlanned: Recipe[];
  /** Rezepte, die nicht vorgeschlagen werden sollen (z. B. beim Neu-Würfeln) */
  exclude?: string[];
  random?: () => number;
};

export type Suggestion = Slot & { recipe: Recipe | null; reasons: string[] };

/** Regeln für 7 Hauptmahlzeiten (Standard „Ausgewogen“). Bei mehr Hauptmahlzeiten werden sie hochgerechnet. */
export const BALANCE_RULES: BalanceRules = {
  maxRedMeat: 2, // Fleisch (Rind, Schwein, Lamm) pro Woche, DGE empfiehlt max. 300–600 g
  maxMeatTotal: 3, // Fleisch + Geflügel
  minFish: 1, // 1–2 Fischmahlzeiten pro Woche
  maxFish: 2,
  minVeggie: 3, // vegetarisch oder vegan
  maxSameCarb: 2, // z. B. höchstens 2× Nudeln
  maxWeekdayMinutes: 45, // Mo–Fr lieber schnell
  focus: 'keiner',
};

/** Vorgefertigte Profile. Werte gelten pro 7 Hauptmahlzeiten. */
export const BALANCE_PRESETS: {
  id: string;
  label: string;
  emoji: string;
  text: string;
  rules: BalanceRules;
  excludeAllergens?: AllergenKey[];
}[] = localizedFields(
  [
    {
      id: 'ausgewogen',
      label: 'Ausgewogen',
      emoji: '⚖️',
      text: 'Nach DGE: wenig rotes Fleisch, 1–2× Fisch, viel Gemüse.',
      rules: BALANCE_RULES,
    },
    {
      id: 'flexitarisch',
      label: 'Flexitarisch',
      emoji: '🥦',
      text: 'Meist vegetarisch, 1–2× Fleisch oder Geflügel, 1× Fisch.',
      rules: { ...BALANCE_RULES, maxRedMeat: 1, maxMeatTotal: 2, minVeggie: 4 },
    },
    {
      id: 'mediterran',
      label: 'Mediterran',
      emoji: '🫒',
      text: 'Viel Gemüse und Fisch, selten rotes Fleisch, Olivenöl statt Butter.',
      rules: { ...BALANCE_RULES, maxRedMeat: 1, maxMeatTotal: 2, minFish: 2, maxFish: 3, minVeggie: 3, focus: 'mediterran' },
    },
    {
      id: 'pescetarisch',
      label: 'Pescetarisch',
      emoji: '🐟',
      text: 'Kein Fleisch, dafür 2–3× Fisch.',
      rules: { ...BALANCE_RULES, maxRedMeat: 0, maxMeatTotal: 0, minFish: 2, maxFish: 3, minVeggie: 4 },
    },
    {
      id: 'vegetarisch',
      label: 'Vegetarisch',
      emoji: '🥕',
      text: 'Kein Fleisch und kein Fisch.',
      rules: {
        ...BALANCE_RULES,
        maxRedMeat: 0,
        maxMeatTotal: 0,
        minFish: 0,
        maxFish: 0,
        minVeggie: 7,
        onlyCategories: ['vegetarisch', 'vegan'],
      },
    },
    {
      id: 'vegan',
      label: 'Vegan',
      emoji: '🌱',
      text: 'Nur vegane Gerichte.',
      rules: { ...BALANCE_RULES, maxRedMeat: 0, maxMeatTotal: 0, minFish: 0, maxFish: 0, minVeggie: 7, onlyCategories: ['vegan'] },
    },
    {
      id: 'kalorienarm',
      label: 'Diät (kalorienarm)',
      emoji: '🏃',
      text: 'Leichte Gerichte, möglichst unter 600 kcal pro Portion.',
      rules: { ...BALANCE_RULES, maxRedMeat: 1, maxMeatTotal: 3, minVeggie: 3, focus: 'kalorienarm' },
    },
    {
      id: 'lowcarb',
      label: 'Low Carb',
      emoji: '🥩',
      text: 'Wenig Nudeln, Reis, Kartoffeln und Brot.',
      rules: { ...BALANCE_RULES, maxRedMeat: 2, maxMeatTotal: 4, minVeggie: 2, maxSameCarb: 1, focus: 'lowcarb' },
    },
    {
      id: 'eiweiss',
      label: 'Eiweißreich',
      emoji: '💪',
      text: 'Für Sport: Gerichte mit viel Eiweiß bevorzugt.',
      rules: { ...BALANCE_RULES, maxRedMeat: 2, maxMeatTotal: 4, minFish: 1, minVeggie: 2, focus: 'eiweiss' },
    },
    {
      id: 'glutenfrei',
      label: 'Glutenfrei',
      emoji: '🌾',
      text: 'Ausgewogen, ohne Gluten (z. B. bei Zöliakie).',
      rules: BALANCE_RULES,
      excludeAllergens: ['gluten'],
    },
    {
      id: 'laktosefrei',
      label: 'Laktosefrei',
      emoji: '🥛',
      text: 'Ausgewogen, ohne Milchprodukte.',
      rules: BALANCE_RULES,
      excludeAllergens: ['milch'],
    },
  ],
  ['label', 'text'],
);

export const FOCUS_LABELS: Record<BalanceRules['focus'], string> = localized({
  keiner: 'Kein Schwerpunkt',
  lowcarb: 'Wenig Kohlenhydrate',
  kalorienarm: 'Kalorienarm',
  eiweiss: 'Eiweißreich',
  mediterran: 'Mediterran',
});

export const DEFAULT_BALANCE: BalanceSetting = { profile: 'ausgewogen', rules: BALANCE_RULES, excludeAllergens: [] };

/** Einstellung der Familie mit Standardwerten auffüllen. */
export function balanceOf(b: BalanceSetting | null | undefined): BalanceSetting {
  if (!b) return DEFAULT_BALANCE;
  return {
    profile: b.profile ?? 'individuell',
    rules: { ...BALANCE_RULES, ...(b.rules ?? {}) },
    excludeAllergens: b.excludeAllergens ?? [],
  };
}

function scaledRules(mainSlots: number, base: BalanceRules = BALANCE_RULES) {
  const f = Math.max(1, mainSlots / 7);
  return {
    ...base,
    maxRedMeat: Math.round(base.maxRedMeat * f),
    maxMeatTotal: Math.round(base.maxMeatTotal * f),
    minFish: Math.round(base.minFish * f),
    maxFish: Math.round(base.maxFish * f),
    minVeggie: Math.min(Math.round(base.minVeggie * f), mainSlots),
    maxSameCarb: Math.max(1, Math.round(base.maxSameCarb * f)),
  };
}

export function fitsMeal(r: Recipe, meal: Meal) {
  const types = r.meal_types?.length ? r.meal_types : ['mittag', 'abend'];
  return types.includes(meal);
}

const CARBS: [string, string[]][] = [
  ['Nudeln', ['nudel', 'spaghetti', 'penne', 'pasta', 'tagliatelle', 'lasagne', 'fusilli', 'gnocchi', 'spätzle']],
  ['Reis', ['reis', 'risotto']],
  ['Kartoffeln', ['kartoffel']],
  ['Brot/Teig', ['pizza', 'flammkuchen', 'quiche', 'blätterteig', 'brot', 'wrap', 'tortilla']],
];

export function carbOf(r: Recipe): string | null {
  const text = (r.title + ' ' + r.ingredients.map((i) => i.name).join(' ')).toLowerCase();
  for (const [carb, words] of CARBS) if (words.some((w) => text.includes(w))) return carb;
  return null;
}

function isVeg(c: Category) {
  return c === 'vegetarisch' || c === 'vegan';
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

function isWeekday(iso: string) {
  const d = new Date(iso + 'T12:00:00');
  const wd = d.getDay();
  return wd >= 1 && wd <= 5;
}

type Counts = { redMeat: number; meat: number; fish: number; veg: number; carbs: Record<string, number> };

function countsOf(recipes: Recipe[]): Counts {
  const c: Counts = { redMeat: 0, meat: 0, fish: 0, veg: 0, carbs: {} };
  for (const r of recipes) add(c, r);
  return c;
}

function add(c: Counts, r: Recipe) {
  if (r.category === 'fleisch') c.redMeat++;
  if (r.category === 'fleisch' || r.category === 'gefluegel') c.meat++;
  if (r.category === 'fisch') c.fish++;
  if (isVeg(r.category)) c.veg++;
  const carb = carbOf(r);
  if (carb) c.carbs[carb] = (c.carbs[carb] ?? 0) + 1;
}

type Rules = ReturnType<typeof scaledRules>;

const learnCache = new WeakMap<PlannerInput['ratings'], { overall: number; byCategory: Partial<Record<Category, number>> }>();

/** Lernt aus allen Bewertungen: Gesamtschnitt und Schnitt je Kategorie. */
function learned(input: PlannerInput) {
  const hit = learnCache.get(input.ratings);
  if (hit) return hit;
  const byId = new Map(input.recipes.map((r) => [r.id, r]));
  let sum = 0,
    n = 0;
  const cat: Partial<Record<Category, { s: number; n: number }>> = {};
  for (const [id, list] of Object.entries(input.ratings)) {
    const r = byId.get(id);
    for (const x of list) {
      sum += x.stars;
      n++;
      if (r) {
        const c = (cat[r.category] ??= { s: 0, n: 0 });
        c.s += x.stars;
        c.n++;
      }
    }
  }
  const overall = n ? sum / n : 3.5;
  const byCategory: Partial<Record<Category, number>> = {};
  // nur Kategorien mit mindestens 3 Bewertungen, zur Mitte gezogen
  for (const [k, v] of Object.entries(cat)) if (v && v.n >= 3) byCategory[k as Category] = (v.s + overall * 3) / (v.n + 3);
  const res = { overall, byCategory };
  learnCache.set(input.ratings, res);
  return res;
}

/** Bewertet ein Rezept für eine Mahlzeit. Gibt null zurück, wenn es nicht passt oder die Balance sprengen würde. */
function scoreRecipe(
  r: Recipe,
  slot: Slot,
  input: PlannerInput,
  counts: Counts,
  rules: Rules,
  mainSlotsLeft: number,
  prev: Recipe | null,
): { score: number; reasons: string[] } | null {
  if (!fitsMeal(r, slot.meal)) return null;
  const { day } = slot;
  const main = slot.meal !== 'fruehstueck';
  const carb = carbOf(r);
  if (main) {
    if (r.category === 'fleisch' && counts.redMeat >= rules.maxRedMeat) return null;
    if ((r.category === 'fleisch' || r.category === 'gefluegel') && counts.meat >= rules.maxMeatTotal) return null;
    if (carb && (counts.carbs[carb] ?? 0) >= rules.maxSameCarb) return null;
    if (r.category === 'fisch' && counts.fish >= rules.maxFish) return null;
  }
  if (rules.onlyCategories?.length && !rules.onlyCategories.includes(r.category)) return null;

  // Allergien schließen ein Rezept aus: Hauptallergene (Auswahl) und Freitext
  const text = (' ' + r.title + ' ' + r.ingredients.map((i) => i.name).join(' ') + ' ').toLowerCase();
  const allergens = allergensOf(r);
  const blocked = new Set<string>([...(input.balance?.excludeAllergens ?? []), ...input.dislikes.flatMap((d) => d.allergens ?? [])]);
  if (allergens.some((a) => blocked.has(a))) return null;
  if (input.dislikes.some((d) => d.allergies?.some((a) => a && text.includes(a)))) return null;

  const reasons: string[] = [];
  let score = 0;

  // Familienbewertung (5 Sterne von allen): nur der Durchschnitt zählt. Mag eine
  // Person ein Gericht nicht, kann es trotzdem gekocht werden. Wenige Bewertungen
  // werden zur Mitte gezogen (Bayes-Mittel), damit eine einzelne 5 nicht alles schlägt.
  const rs = input.ratings[r.id] ?? [];
  const learn = learned(input);
  if (rs.length) {
    const avg = rs.reduce((s, x) => s + x.stars, 0) / rs.length;
    const bayes = (avg * rs.length + learn.overall * 2) / (rs.length + 2);
    score += (bayes - 3) * 2.5;
    if (avg >= 4) reasons.push(`Ø ${avg.toFixed(1).replace('.', ',')} ★`);
  } else {
    // Noch nicht bewertet: lernt aus der Kategorie, die euch sonst schmeckt
    const pref = learn.byCategory[r.category];
    if (pref != null) {
      score += (pref - learn.overall) * 1.5;
      if (pref - learn.overall >= 0.4) reasons.push(t('Passt zu euren Favoriten'));
    }
    score += 0.3; // Neues ausprobieren
  }

  // Gelernt aus dem Wochenvorschlag: übernommen (+) oder weggewürfelt (−)
  const fb = input.feedback?.[r.id];
  if (fb && fb.accepted + fb.rerolled > 0) {
    const ratio = (fb.accepted + 1) / (fb.accepted + fb.rerolled + 2); // 0..1, 0,5 = neutral
    score += (ratio - 0.5) * 4;
  }

  // Wünsche
  const wish = input.wishes.find((w) => w.recipe_id === r.id);
  if (wish) {
    score += 3 + wish.votes;
    reasons.push(t('Wunsch von {name}', { name: wish.wisher }));
  }

  // Zuletzt gegessen (Frühstück darf sich öfter wiederholen)
  const eaten = input.history[r.id] ?? [];
  const last = eaten
    .filter((d) => d < day)
    .sort()
    .pop();
  if (last) {
    const ago = daysBetween(last, day);
    if (ago < (main ? 14 : 3)) score -= main ? 4 : 2;
    else if (main && ago < 28) score -= 1.5;
    else if (main && ago > 45) {
      score += 1;
      reasons.push(t('Lange nicht gegessen'));
    }
  } else if (rs.length) {
    score += 0.5;
  }

  if (main) {
    // Ausgewogenheit: fehlende Gruppen bevorzugen
    if (r.category === 'fisch' && counts.fish < rules.minFish) {
      score += mainSlotsLeft <= 2 ? 4 : 2;
      reasons.push(t('Fisch für die Woche'));
    }
    if (isVeg(r.category) && counts.veg < rules.minVeggie) {
      const missing = rules.minVeggie - counts.veg;
      score += missing >= mainSlotsLeft ? 4 : 1.5;
    }
    if (prev && prev.category === r.category) score -= 1;
    if (prev && carb && carbOf(prev) === carb) score -= 1;

    // Nährwerte, falls bekannt
    const kcal = r.nutrition?.calories;
    if (kcal && kcal > 950) score -= 1;
    if (r.nutrition?.protein && r.nutrition.protein >= 25 && isVeg(r.category)) score += 0.5;

    // Schwerpunkt des gewählten Profils
    const n = r.nutrition;
    if (rules.focus === 'kalorienarm') {
      if (kcal && kcal <= 600) {
        score += 2;
        reasons.push(`${kcal} kcal`);
      } else if (kcal && kcal > 750) score -= 2.5;
      if (/salat|suppe|gemüse|bowl|ofengemüse|gedünstet/i.test(r.title)) score += 0.5;
    }
    if (rules.focus === 'lowcarb') {
      if (carb && carb !== 'Brot/Teig') score -= 2;
      if (carb === 'Brot/Teig') score -= 1.5;
      if (!carb) score += 1;
      if (n?.carbs != null) score += n.carbs <= 25 ? 1.5 : n.carbs > 60 ? -1.5 : 0;
      if (!carb && n?.carbs != null && n.carbs <= 25) reasons.push(t('Low Carb'));
    }
    if (rules.focus === 'eiweiss') {
      if (n?.protein != null) score += n.protein >= 30 ? 2 : n.protein < 15 ? -1 : 0;
      if (n?.protein != null && n.protein >= 30) reasons.push(t('{n} g Eiweiß', { n: n.protein }));
    }
    if (rules.focus === 'mediterran') {
      if (/olive|tomate|zucchini|aubergine|feta|kichererbse|linse|fisch|lachs|basilikum|paprika/.test(text)) score += 1;
      if (/sahne|speck|butter/.test(text)) score -= 0.5;
    }
  }

  // Zeit unter der Woche (Frühstück und Mittag noch kürzer)
  const maxMin = slot.meal === 'abend' ? rules.maxWeekdayMinutes : slot.meal === 'mittag' ? 30 : 15;
  if (isWeekday(day) && r.total_minutes && r.total_minutes > maxMin) score -= 1.5;
  if (!isWeekday(day) && main && r.total_minutes && r.total_minutes > 60) score += 0.5; // Wochenende: Zeit zum Kochen
  if (isWeekday(day) && r.total_minutes && r.total_minutes <= 30) reasons.push(t('{n} Min.', { n: r.total_minutes }));

  // Abneigungen machen ein Gericht unwahrscheinlicher, verbieten es aber nicht
  for (const d of input.dislikes) {
    const hit = d.words.find((w) => w && text.includes(w));
    if (hit) {
      score -= 2;
      reasons.push(t('⚠ {name} mag kein(e) {what}', { name: d.name, what: hit }));
    }
  }

  score += (input.random ?? Math.random)() * 1.5;
  return { score, reasons };
}

export function suggestWeek(input: PlannerInput): Suggestion[] {
  const counts = countsOf(input.alreadyPlanned);
  const mainTarget = input.slots.filter((s) => s.meal !== 'fruehstueck').length;
  const rules = scaledRules(mainTarget + input.alreadyPlanned.length, balanceOf(input.balance).rules);
  const used = new Set<string>([...input.alreadyPlanned.map((r) => r.id), ...(input.exclude ?? [])]);
  const out: Suggestion[] = [];
  let prev: Recipe | null = null;
  let mainDone = 0;

  // Hauptmahlzeiten zuerst nach Tagen, Frühstück zum Schluss (eigene Rezepte)
  const ordered = [...input.slots].sort(
    (a, b) =>
      (a.meal === 'fruehstueck' ? 1 : 0) - (b.meal === 'fruehstueck' ? 1 : 0) ||
      a.day.localeCompare(b.day) ||
      MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal),
  );
  const breakfastUsed = new Map<string, number>();

  for (const slot of ordered) {
    const main = slot.meal !== 'fruehstueck';
    let best: { r: Recipe; score: number; reasons: string[] } | null = null;
    for (const r of input.recipes) {
      if (main && used.has(r.id)) continue;
      if (!main && (breakfastUsed.get(r.id) ?? 0) >= 2) continue; // Frühstück max. 2× pro Woche
      const s = scoreRecipe(r, slot, input, counts, rules, mainTarget - mainDone, main ? prev : null);
      if (!s) continue;
      if (!main) s.score -= (breakfastUsed.get(r.id) ?? 0) * 2;
      if (!best || s.score > best.score) best = { r, ...s };
    }
    if (best) {
      if (main) {
        used.add(best.r.id);
        add(counts, best.r);
        prev = best.r;
        mainDone++;
      } else breakfastUsed.set(best.r.id, (breakfastUsed.get(best.r.id) ?? 0) + 1);
      out.push({ ...slot, recipe: best.r, reasons: best.reasons });
    } else {
      out.push({
        ...slot,
        recipe: null,
        reasons: [
          main
            ? t('Zu wenige passende Rezepte. Schau unter „Rezeptsuche“.')
            : t('Keine Frühstücksrezepte. Markiere Rezepte als „Frühstück“.'),
        ],
      });
    }
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal));
}

/** Kurze Bilanz der Woche für die Anzeige (nur Hauptmahlzeiten). */
export function weekBalance(recipes: Recipe[], balance?: BalanceSetting | null) {
  const c = countsOf(recipes);
  const rules = scaledRules(recipes.length, balanceOf(balance).rules);
  const tips: string[] = [];
  if (c.fish < rules.minFish && recipes.length >= 4) tips.push(t('Noch kein Fisch diese Woche'));
  if (c.redMeat > rules.maxRedMeat) tips.push(t(rules.maxRedMeat === 0 ? 'Rotes Fleisch passt nicht zum Profil' : 'Viel rotes Fleisch'));
  if (c.meat > rules.maxMeatTotal) tips.push(t(rules.maxMeatTotal === 0 ? 'Fleisch passt nicht zum Profil' : 'Viel Fleisch'));
  if (c.fish > rules.maxFish) tips.push(t(rules.maxFish === 0 ? 'Fisch passt nicht zum Profil' : 'Viel Fisch'));
  if (c.veg < rules.minVeggie && recipes.length >= 5) tips.push(t('Mehr vegetarische Gerichte einplanen'));
  for (const [carb, n] of Object.entries(c.carbs)) if (n > rules.maxSameCarb) tips.push(`${n}× ${t(carb)}`);
  return { counts: c, tips };
}

/** Nährwerte und Kosten der geplanten Gerichte (soweit bekannt). */
export function weekStats(items: { recipe: Recipe; servings: number }[]) {
  let kcal = 0,
    protein = 0,
    withNutrition = 0,
    cost = 0,
    withCost = 0;
  for (const { recipe, servings } of items) {
    if (recipe.nutrition?.calories) {
      kcal += recipe.nutrition.calories;
      protein += recipe.nutrition.protein ?? 0;
      withNutrition++;
    }
    if (recipe.price_per_serving != null) {
      cost += recipe.price_per_serving * servings;
      withCost++;
    }
  }
  return {
    avgKcal: withNutrition ? Math.round(kcal / withNutrition) : null,
    avgProtein: withNutrition ? Math.round(protein / withNutrition) : null,
    withNutrition,
    cost: withCost ? Math.round(cost * 100) / 100 : null,
    withCost,
    total: items.length,
  };
}

const ALLERGY_SYNONYMS: Record<string, string[]> = {
  laktose: ['milch', 'sahne', 'käse', 'butter', 'joghurt', 'quark', 'schmand', 'mozzarella', 'parmesan', 'crème'],
  gluten: [
    'mehl',
    'nudel',
    'spaghetti',
    'pasta',
    'brot',
    'weizen',
    'dinkel',
    'couscous',
    'bulgur',
    'paniermehl',
    'semmelbrösel',
    'blätterteig',
  ],
  nüsse: ['nuss', 'nüsse', 'mandel', 'cashew', 'pistazie', 'pekan', 'macadamia'],
  ei: [' ei ', 'eier', 'eigelb', 'eiweiß', 'mayonnaise'],
  fisch: ['fisch', 'lachs', 'thunfisch', 'kabeljau', 'sardelle'],
  meeresfrüchte: ['garnele', 'shrimp', 'muschel', 'scampi', 'tintenfisch', 'krabbe'],
  soja: ['soja', 'tofu'],
  sellerie: ['sellerie'],
  senf: ['senf'],
  sesam: ['sesam', 'tahin'],
};

/** "Pilze, Oliven" -> ['pilz', 'olive'] (Plural grob entfernt) */
export function parseWordList(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/[,;\n]/)
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean)
    .map((w) => w.replace(/(en|n|e|s)$/, '') || w);
}

export function allergyWords(text: string | null | undefined): string[] {
  const raw = (text ?? '')
    .split(/[,;\n]/)
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  return raw.flatMap(
    (w) =>
      ALLERGY_SYNONYMS[w] ??
      ALLERGY_SYNONYMS[w.replace(/allergie|intoleranz|unverträglichkeit/g, '').trim()] ?? [w.replace(/(en|n|e|s)$/, '') || w],
  );
}
