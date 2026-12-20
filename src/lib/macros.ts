import { recipeIngredients, toGrams, unitGrams } from './amounts.ts';
import type { CatalogEntry, Ingredient, Recipe } from './types.ts';

export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
}

export interface MacroTotals {
  /** Grams for the whole recipe, not rounded. Undefined when a line cannot be counted. */
  total?: Macros;
  /** Grams for one serving, not rounded. Undefined without `servings`. */
  perServing?: Macros;
  /** Ids of ingredients that are not counted and worth naming. */
  missing: string[];
}

/** Protein, carbs and fat of one ingredient line, not rounded. Undefined when it cannot be counted. */
export function ingredientMacros(
  { id, qty, unit }: Ingredient,
  catalog: Record<string, CatalogEntry>,
): Macros | undefined {
  const entry = catalog[id];
  if (entry.custom || qty === undefined || unit === undefined) return undefined;
  const { protein, carbs, fat } = entry;
  if (protein === undefined || carbs === undefined || fat === undefined) return undefined;
  if (unitGrams(unit, entry) === undefined) return undefined;
  const grams = toGrams(qty, unit, entry) / 100;
  return { protein: grams * protein, carbs: grams * carbs, fat: grams * fat };
}

/** Counted like calories: optional lines and those without an amount are left out. */
export function macros(recipe: Recipe, catalog: Record<string, CatalogEntry>): MacroTotals {
  const total = { protein: 0, carbs: 0, fat: 0 };
  const missing = new Set<string>();
  let unknown = false;
  for (const ingredient of recipeIngredients(recipe)) {
    const { id, qty, unit, optional } = ingredient;
    const entry = catalog[id];
    if (optional) continue;
    if (entry.custom) {
      unknown = true;
      missing.add(id);
      continue;
    }
    if (qty === undefined || unit === undefined) {
      if (!entry.negligible) missing.add(id);
      continue;
    }
    const each = ingredientMacros(ingredient, catalog);
    if (each === undefined) {
      unknown = true;
      missing.add(id);
      continue;
    }
    total.protein += each.protein;
    total.carbs += each.carbs;
    total.fat += each.fat;
  }

  if (unknown) return { missing: [...missing] };

  const { servings } = recipe;
  return {
    total,
    perServing: servings
      ? { protein: total.protein / servings, carbs: total.carbs / servings, fat: total.fat / servings }
      : undefined,
    missing: [...missing],
  };
}
