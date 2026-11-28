// Wochenvorschlag: wählt für jeden freien Tag ein Rezept aus, so dass die Woche
// ausgewogen ist (wenig rotes Fleisch, mindestens einmal Fisch, viel Gemüse,
// Abwechslung bei Beilagen) und die Familie zufrieden ist (Bewertungen, Wünsche,
// Abneigungen, nicht zu oft dasselbe).
import type { Category, Recipe } from './types';

export type Meal = 'fruehstueck' | 'mittag' | 'abend';
export const MEAL_LABELS: Record<Meal, string> = { fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen' };
export const MEAL_SHORT: Record<Meal, string> = { fruehstueck: '☕ Frühstück', mittag: '🥗 Mittag', abend: '🍽️ Abend' };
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
  dislikes: { name: string; words: string[]; allergies?: string[] }[];
  /** Mahlzeiten, die gefüllt werden sollen */
  slots: Slot[];
  /** schon geplante Hauptmahlzeiten dieser Woche (zählen zur Balance) */
  alreadyPlanned: Recipe[];
  /** Rezepte, die nicht vorgeschlagen werden sollen (z. B. beim Neu-Würfeln) */
  exclude?: string[];
  random?: () => number;
};

export type Suggestion = Slot & { recipe: Recipe | null; reasons: string[] };

/** Regeln für 7 Hauptmahlzeiten. Bei mehr Hauptmahlzeiten (Mittag + Abend) werden sie hochgerechnet. */
export const BALANCE_RULES = {
  maxRedMeat: 2, // Fleisch (Rind, Schwein, Lamm) pro Woche, DGE empfiehlt max. 300–600 g
  maxMeatTotal: 3, // Fleisch + Geflügel
  minFish: 1, // 1–2 Fischmahlzeiten pro Woche
  minVeggie: 3, // vegetarisch oder vegan
  maxSameCarb: 2, // z. B. höchstens 2× Nudeln
  maxWeekdayMinutes: 45, // Mo–Fr lieber schnell
};

function scaledRules(mainSlots: number) {
  const f = Math.max(1, mainSlots / 7);
  return {
    maxRedMeat: Math.round(BALANCE_RULES.maxRedMeat * f),
    maxMeatTotal: Math.round(BALANCE_RULES.maxMeatTotal * f),
    minFish: Math.round(BALANCE_RULES.minFish * f),
    minVeggie: Math.round(BALANCE_RULES.minVeggie * f),
    maxSameCarb: Math.round(BALANCE_RULES.maxSameCarb * f),
    maxWeekdayMinutes: BALANCE_RULES.maxWeekdayMinutes,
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
  }

  // Allergien schließen ein Rezept aus
  const text = (' ' + r.title + ' ' + r.ingredients.map((i) => i.name).join(' ') + ' ').toLowerCase();
  if (input.dislikes.some((d) => d.allergies?.some((a) => a && text.includes(a)))) return null;

  const reasons: string[] = [];
  let score = 0;

  // Familienbewertung: nur der Durchschnitt zählt. Mag eine Person ein Gericht
  // nicht, kann es trotzdem gekocht werden.
  const rs = input.ratings[r.id] ?? [];
  if (rs.length) {
    const avg = rs.reduce((s, x) => s + x.stars, 0) / rs.length;
    score += (avg - 3) * 2;
    if (avg >= 4) reasons.push(`Ø ${avg.toFixed(1).replace('.', ',')} ★`);
  } else {
    score += 0.3; // Neues ausprobieren
  }

  // Wünsche
  const wish = input.wishes.find((w) => w.recipe_id === r.id);
  if (wish) {
    score += 3 + wish.votes;
    reasons.push(`Wunsch von ${wish.wisher}`);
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
      reasons.push('Lange nicht gegessen');
    }
  } else if (rs.length) {
    score += 0.5;
  }

  if (main) {
    // Ausgewogenheit: fehlende Gruppen bevorzugen
    if (r.category === 'fisch' && counts.fish < rules.minFish) {
      score += mainSlotsLeft <= 2 ? 4 : 2;
      reasons.push('Fisch für die Woche');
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
  }

  // Zeit unter der Woche (Frühstück und Mittag noch kürzer)
  const maxMin = slot.meal === 'abend' ? rules.maxWeekdayMinutes : slot.meal === 'mittag' ? 30 : 15;
  if (isWeekday(day) && r.total_minutes && r.total_minutes > maxMin) score -= 1.5;
  if (!isWeekday(day) && main && r.total_minutes && r.total_minutes > 60) score += 0.5; // Wochenende: Zeit zum Kochen
  if (isWeekday(day) && r.total_minutes && r.total_minutes <= 30) reasons.push(`${r.total_minutes} Min.`);

  // Abneigungen machen ein Gericht unwahrscheinlicher, verbieten es aber nicht
  for (const d of input.dislikes) {
    const hit = d.words.find((w) => w && text.includes(w));
    if (hit) {
      score -= 2;
      reasons.push(`⚠ ${d.name} mag kein(e) ${hit}`);
    }
  }

  score += (input.random ?? Math.random)() * 1.5;
  return { score, reasons };
}

export function suggestWeek(input: PlannerInput): Suggestion[] {
  const counts = countsOf(input.alreadyPlanned);
  const mainTarget = input.slots.filter((s) => s.meal !== 'fruehstueck').length;
  const rules = scaledRules(mainTarget + input.alreadyPlanned.length);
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
          main ? 'Zu wenige passende Rezepte. Schau unter „Inspiration“.' : 'Keine Frühstücksrezepte. Markiere Rezepte als „Frühstück“.',
        ],
      });
    }
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal));
}

/** Kurze Bilanz der Woche für die Anzeige (nur Hauptmahlzeiten). */
export function weekBalance(recipes: Recipe[]) {
  const c = countsOf(recipes);
  const rules = scaledRules(recipes.length);
  const tips: string[] = [];
  if (c.fish < rules.minFish && recipes.length >= 4) tips.push('Noch kein Fisch diese Woche');
  if (c.redMeat > rules.maxRedMeat) tips.push('Viel rotes Fleisch');
  if (c.veg < rules.minVeggie && recipes.length >= 5) tips.push('Mehr vegetarische Gerichte einplanen');
  for (const [carb, n] of Object.entries(c.carbs)) if (n > rules.maxSameCarb) tips.push(`${n}× ${carb}`);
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
