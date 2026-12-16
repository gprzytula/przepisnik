import { recipeIngredients, scaleQty, toGrams, unitGrams, type Range } from './amounts.ts';
import type { CatalogEntry, Ingredient, Recipe } from './types.ts';

/*
 * A chosen recipe is remembered with its "amount": the number of servings, or
 * for a recipe without `servings` the multiplier (½, 1, 2).
 */

/** What the phone remembers. */
export interface Saved {
  recipes: Record<string, number>;
  /** Ids of ticked ingredients. */
  ticks: string[];
}

/** What the shopping list needs to know about a recipe. */
export interface Source {
  servings?: number;
  ingredients: Ingredient[];
}

export interface Line {
  id: string;
  /** Missing when no recipe gives an amount. */
  amount?: { range: Range; unit: string };
  /** Some recipe needs more, without saying how much. */
  more: boolean;
  /** Every recipe that uses it can do without. */
  optional: boolean;
}

export interface ShoppingList {
  /** Shop sections in their order, without empty ones. */
  aisles: { aisle: string; lines: Line[] }[];
  /** Usually at home already. */
  home: Line[];
}

export const sourceOf = (recipe: Recipe): Source => ({
  servings: recipe.servings,
  ingredients: recipeIngredients(recipe),
});

/**
 * The amount for a recipe that goes with another one: the same servings, or the
 * same multiplier when either of the two has no `servings`.
 */
export function companionAmount(
  other: { servings?: number },
  main: { servings?: number },
  amount: number,
): number {
  if (other.servings === undefined) return main.servings ? amount / main.servings : amount;
  return main.servings ? amount : amount * other.servings;
}

/** How one recipe uses an ingredient. */
interface Use {
  range?: Range;
  unit?: string;
  optional?: boolean;
}

/** Equal units are added. Different units are all turned into grams. */
function total(
  amounts: { range: Range; unit: string }[],
  entry: CatalogEntry,
): Line['amount'] {
  if (amounts.length === 0) return undefined;
  const same = amounts.every(({ unit }) => unit === amounts[0].unit);
  const unit = same ? amounts[0].unit : 'g';
  // Without a weight different units can't be added, so only the name is listed.
  if (!same && amounts.some((part) => unitGrams(part.unit, entry) === undefined)) return undefined;
  const range = { min: 0, max: 0 };
  for (const part of amounts) {
    const convert = (value: number) => (same ? value : toGrams(value, part.unit, entry));
    range.min += convert(part.range.min);
    range.max += convert(part.range.max);
  }
  return { range, unit };
}

export function shoppingList(
  chosen: { source: Source; amount: number }[],
  catalog: Record<string, CatalogEntry>,
  aisleOrder: string[],
): ShoppingList {
  const found = new Map<string, Use[]>();
  for (const { source, amount } of chosen) {
    const factor = source.servings ? amount / source.servings : amount;
    for (const { id, qty, unit, optional } of source.ingredients) {
      if (catalog[id].shop === false) continue;
      const range = qty === undefined ? undefined : scaleQty(qty, factor);
      found.set(id, [...(found.get(id) ?? []), { range, unit, optional }]);
    }
  }

  // The order of the catalog keeps related things together.
  const lines: Line[] = Object.keys(catalog)
    .filter((id) => found.has(id))
    .map((id) => {
      const items = found.get(id)!;
      const amounts = items.flatMap(({ range, unit }) => (range && unit ? [{ range, unit }] : []));
      return {
        id,
        amount: total(amounts, catalog[id]),
        more: amounts.length > 0 && amounts.length < items.length,
        optional: items.every((item) => item.optional),
      };
    });

  return {
    aisles: aisleOrder
      .map((aisle) => ({
        aisle,
        lines: lines.filter(({ id }) => !catalog[id].staple && catalog[id].aisle === aisle),
      }))
      .filter((group) => group.lines.length > 0),
    home: lines.filter(({ id }) => catalog[id].staple),
  };
}

const KEY = 'shopping';

export function loadShopping(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<Saved>;
    return { recipes: saved.recipes ?? {}, ticks: saved.ticks ?? [] };
  } catch {
    return { recipes: {}, ticks: [] };
  }
}

export function saveShopping(saved: Saved): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

/**
 * Puts a recipe on the list, replacing its earlier amount. Its ingredients are
 * unticked, because more of them may be needed now.
 */
export function addRecipe(saved: Saved, id: string, amount: number, ingredients: string[]): Saved {
  return {
    recipes: { ...saved.recipes, [id]: amount },
    ticks: saved.ticks.filter((tick) => !ingredients.includes(tick)),
  };
}
