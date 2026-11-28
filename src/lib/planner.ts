// Wochenvorschlag: wählt für jeden freien Tag ein Rezept aus, so dass die Woche
// ausgewogen ist (wenig rotes Fleisch, mindestens einmal Fisch, viel Gemüse,
// Abwechslung bei Beilagen) und die Familie zufrieden ist (Bewertungen, Wünsche,
// Abneigungen, nicht zu oft dasselbe).
import type { Category, Recipe } from './types';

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
  /** Tage, die gefüllt werden sollen (YYYY-MM-DD) */
  days: string[];
  /** schon geplante Rezepte dieser Woche (zählen zur Balance) */
  alreadyPlanned: Recipe[];
  /** Rezepte, die nicht vorgeschlagen werden sollen (z. B. beim Neu-Würfeln) */
  exclude?: string[];
  random?: () => number;
};

export type Suggestion = { day: string; recipe: Recipe | null; reasons: string[] };

export const BALANCE_RULES = {
  maxRedMeat: 2, // Fleisch (Rind, Schwein, Lamm) pro Woche, DGE empfiehlt max. 300–600 g
  maxMeatTotal: 3, // Fleisch + Geflügel
  minFish: 1, // 1–2 Fischmahlzeiten pro Woche
  minVeggie: 3, // vegetarisch oder vegan
  maxSameCarb: 2, // z. B. höchstens 2× Nudeln
  maxWeekdayMinutes: 45, // Mo–Fr lieber schnell
};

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

/** Bewertet ein Rezept für einen Tag. Gibt null zurück, wenn es die Balance sprengen würde. */
function scoreRecipe(
  r: Recipe,
  day: string,
  input: PlannerInput,
  counts: Counts,
  remainingDays: number,
  prev: Recipe | null,
): { score: number; reasons: string[] } | null {
  const rules = BALANCE_RULES;
  if (r.category === 'fleisch' && counts.redMeat >= rules.maxRedMeat) return null;
  if ((r.category === 'fleisch' || r.category === 'gefluegel') && counts.meat >= rules.maxMeatTotal) return null;
  const carb = carbOf(r);
  if (carb && (counts.carbs[carb] ?? 0) >= rules.maxSameCarb) return null;

  const reasons: string[] = [];
  let score = 0;

  // Familienbewertung
  const rs = input.ratings[r.id] ?? [];
  if (rs.length) {
    const avg = rs.reduce((s, x) => s + x.stars, 0) / rs.length;
    score += (avg - 3) * 2;
    if (avg >= 4) reasons.push(`Ø ${avg.toFixed(1).replace('.', ',')} ★`);
    if (Math.min(...rs.map((x) => x.stars)) <= 2) score -= 2; // jemand mag es gar nicht
  } else {
    score += 0.3; // Neues ausprobieren
  }

  // Wünsche
  const wish = input.wishes.find((w) => w.recipe_id === r.id);
  if (wish) {
    score += 3 + wish.votes;
    reasons.push(`Wunsch von ${wish.wisher}`);
  }

  // Zuletzt gegessen
  const eaten = input.history[r.id] ?? [];
  const last = eaten
    .filter((d) => d < day)
    .sort()
    .pop();
  if (last) {
    const ago = daysBetween(last, day);
    if (ago < 14) score -= 4;
    else if (ago < 28) score -= 1.5;
    else if (ago > 45) {
      score += 1;
      reasons.push('Lange nicht gegessen');
    }
  } else if (rs.length) {
    score += 0.5;
  }

  // Ausgewogenheit: fehlende Gruppen bevorzugen
  const slotsLeft = remainingDays;
  if (r.category === 'fisch' && counts.fish < rules.minFish) {
    score += slotsLeft <= 2 ? 4 : 2;
    reasons.push('Fisch für die Woche');
  }
  if (isVeg(r.category) && counts.veg < rules.minVeggie) {
    const missing = rules.minVeggie - counts.veg;
    score += missing >= slotsLeft ? 4 : 1.5;
  }
  if (prev && prev.category === r.category) score -= 1;
  if (prev && carb && carbOf(prev) === carb) score -= 1;

  // Nährwerte, falls bekannt
  const kcal = r.nutrition?.calories;
  if (kcal && kcal > 950) score -= 1;
  if (r.nutrition?.protein && r.nutrition.protein >= 25 && isVeg(r.category)) score += 0.5;

  // Zeit unter der Woche
  if (isWeekday(day) && r.total_minutes && r.total_minutes > rules.maxWeekdayMinutes) score -= 1.5;
  if (!isWeekday(day) && r.total_minutes && r.total_minutes > 60) score += 0.5; // Wochenende: Zeit zum Kochen
  if (isWeekday(day) && r.total_minutes && r.total_minutes <= 30) reasons.push(`${r.total_minutes} Min.`);

  // Allergien schließen ein Rezept aus, Abneigungen machen es unwahrscheinlicher
  const text = (' ' + r.title + ' ' + r.ingredients.map((i) => i.name).join(' ') + ' ').toLowerCase();
  if (input.dislikes.some((d) => d.allergies?.some((a) => a && text.includes(a)))) return null;
  for (const d of input.dislikes) {
    const hit = d.words.find((w) => w && text.includes(w));
    if (hit) {
      score -= 3;
      reasons.push(`⚠ ${d.name} mag kein(e) ${hit}`);
    }
  }

  score += (input.random ?? Math.random)() * 1.5;
  return { score, reasons };
}

export function suggestWeek(input: PlannerInput): Suggestion[] {
  const counts = countsOf(input.alreadyPlanned);
  const used = new Set<string>([...input.alreadyPlanned.map((r) => r.id), ...(input.exclude ?? [])]);
  const out: Suggestion[] = [];
  let prev: Recipe | null = null;

  input.days.forEach((day, idx) => {
    let best: { r: Recipe; score: number; reasons: string[] } | null = null;
    for (const r of input.recipes) {
      if (used.has(r.id)) continue;
      const s = scoreRecipe(r, day, input, counts, input.days.length - idx, prev);
      if (s && (!best || s.score > best.score)) best = { r, ...s };
    }
    if (best) {
      used.add(best.r.id);
      add(counts, best.r);
      prev = best.r;
      out.push({ day, recipe: best.r, reasons: best.reasons });
    } else {
      out.push({ day, recipe: null, reasons: ['Zu wenige passende Rezepte. Schau unter „Entdecken“.'] });
    }
  });
  return out;
}

/** Kurze Bilanz der Woche für die Anzeige. */
export function weekBalance(recipes: Recipe[]) {
  const c = countsOf(recipes);
  const tips: string[] = [];
  if (c.fish < BALANCE_RULES.minFish) tips.push('Noch kein Fisch diese Woche');
  if (c.redMeat > BALANCE_RULES.maxRedMeat) tips.push('Viel rotes Fleisch');
  if (c.veg < BALANCE_RULES.minVeggie && recipes.length >= 5) tips.push('Mehr vegetarische Gerichte einplanen');
  for (const [carb, n] of Object.entries(c.carbs)) if (n > BALANCE_RULES.maxSameCarb) tips.push(`${n}× ${carb}`);
  return { counts: c, tips };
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
