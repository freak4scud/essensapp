import type { Category, Ingredient } from '../../supabase/functions/_shared/food';

export type { Category, Ingredient };

export type Profile = {
  id: string;
  display_name: string;
  avatar_emoji: string;
  dislikes: string | null;
  allergies: string | null;
};

export type Family = {
  id: string;
  name: string;
  invite_code: string;
  pantry: string[];
  meals_enabled: string[];
  staples: string[];
  calendar_token: string;
};

export type Nutrition = { calories?: number; protein?: number; fat?: number; carbs?: number };

export type Recipe = {
  id: string;
  family_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  source_url: string | null;
  source_name: string | null;
  servings: number;
  total_minutes: number | null;
  category: Category;
  tags: string[];
  ingredients: Ingredient[];
  steps: string[];
  nutrition: Nutrition | null;
  meal_types: string[];
  price_per_serving: number | null;
  created_by: string | null;
  created_at: string;
};

/** Rezept ohne Datenbank-Felder, z. B. frisch importiert. */
export type RecipeDraft = Omit<Recipe, 'id' | 'family_id' | 'created_by' | 'created_at'>;

export type Rating = { recipe_id: string; user_id: string; stars: number; comment: string | null };

export type Wish = {
  id: string;
  user_id: string;
  recipe_id: string | null;
  title: string;
  note: string | null;
  fulfilled: boolean;
  created_at: string;
};

export type PlanEntry = {
  id: string;
  day: string; // YYYY-MM-DD
  meal: 'fruehstueck' | 'mittag' | 'abend';
  recipe_id: string | null;
  title: string;
  servings: number;
  cook_id: string | null;
  note: string | null;
};

export type ShoppingItem = {
  id: string;
  name: string;
  amount: number | null;
  unit: string | null;
  category: string;
  checked: boolean;
  recipe_id: string | null;
};
