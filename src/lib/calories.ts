import { recipeIngredients, toGrams, unitGrams } from './amounts.ts';
import type { CatalogEntry, Recipe } from './types.ts';

export interface Calories {
  /** kcal for the whole recipe, not rounded. */
  total?: number;
  /** kcal for one serving, not rounded. Undefined without `servings`. */
  perServing?: number;
  /** Ids of ingredients that are not counted and worth naming. */
  missing: string[];
}

export function calories(recipe: Recipe, catalog: Record<string, CatalogEntry>): Calories {
  const { servings, kcal_per_serving: typed } = recipe;

  // A number typed in the recipe replaces the whole calculation.
  if (typed !== undefined) {
    return { total: servings && typed * servings, perServing: typed, missing: [] };
  }

  let total = 0;
  const missing = new Set<string>();
  // An amount that cannot be turned into calories at all.
  let unknown = false;
  for (const { id, qty, unit, optional } of recipeIngredients(recipe)) {
    const entry = catalog[id];
    // Optional ingredients are left out on purpose, so they are not "missing".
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
    if (entry.kcal === undefined || unitGrams(unit, entry) === undefined) {
      unknown = true;
      missing.add(id);
      continue;
    }
    total += (toGrams(qty, unit, entry) * entry.kcal) / 100;
  }

  // With a line nobody can count, a number would be far too low to be useful.
  if (unknown) return { missing: [...missing] };

  return {
    total,
    perServing: servings ? total / servings : undefined,
    missing: [...missing],
  };
}
