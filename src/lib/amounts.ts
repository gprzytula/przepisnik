import type { CatalogEntry, Ingredient, Qty, Recipe, Text } from './types.ts';

/** An amount. For a single number both ends are the same. */
export interface Range {
  min: number;
  max: number;
}

/** The oil a frying part means when it lists no ingredients of its own. */
export const DEFAULT_FRYING: Ingredient = { id: 'oil', qty: 1, unit: 'tbsp' };

/** Every ingredient of a recipe, including the default frying oil. */
export const recipeIngredients = (recipe: Recipe): Ingredient[] =>
  recipe.parts.flatMap(
    (part) => part.ingredients ?? (part.type === 'frying' ? [DEFAULT_FRYING] : []),
  );

const number = (text: string): number => {
  const [top, bottom = '1'] = text.split('/');
  return Number(top) / Number(bottom);
};

/** Reads 2, "3/4" or "3-4". The format is guaranteed by the build checks. */
export function parseQty(qty: Qty): Range {
  if (typeof qty === 'number') return { min: qty, max: qty };
  const [min, max = min] = qty.split('-').map(number);
  return { min, max };
}

export function scaleQty(qty: Qty, factor: number): Range {
  const { min, max } = parseQty(qty);
  return { min: min * factor, max: max * factor };
}

/**
 * How much to multiply the amounts by. Recipes without `servings` are scaled
 * with a plain multiplier (½, 1, 2) instead, so they don't use this.
 */
export const servingsFactor = (recipe: Recipe & { servings: number }, wanted: number) =>
  wanted / recipe.servings;

export const unitGrams = (unit: string, entry: CatalogEntry): number | undefined =>
  unit === 'g' ? 1 : unit === 'kg' ? 1000 : entry.grams[unit];

/** Weight of an amount, using the middle of a range. */
export function toGrams(qty: Qty, unit: string, entry: CatalogEntry): number {
  const { min, max } = parseQty(qty);
  const perUnit = unitGrams(unit, entry);
  if (perUnit === undefined) throw new Error(`${entry.name.en}: no weight for unit "${unit}"`);
  return ((min + max) / 2) * perUnit;
}

// Shown as decimals. Everything else (spoons, cups, pieces...) uses quarters and thirds.
const DECIMAL_UNITS = new Set(['g', 'kg', 'ml']);
const QUARTERS = ['', '¼', '½', '¾'];

function formatNumber(value: number, unit: string, lang: keyof Text): string {
  if (DECIMAL_UNITS.has(unit)) {
    const rounded = value >= 10 ? Math.round(value) : Math.round(value * 100) / 100;
    return lang === 'pl' ? String(rounded).replace('.', ',') : String(rounded);
  }
  // Only a true third is shown as one, also when stored as 1.33.
  const rest = value % 1;
  if (Math.abs(rest - 1 / 3) < 0.02) return `${Math.floor(value) || ''}⅓`;
  if (Math.abs(rest - 2 / 3) < 0.02) return `${Math.floor(value) || ''}⅔`;
  // Never round a real amount down to nothing.
  const quarters = value > 0 ? Math.max(1, Math.round(value * 4)) : 0;
  const whole = Math.floor(quarters / 4);
  return `${whole || ''}${QUARTERS[quarters % 4]}` || '0';
}

/** The number part of an amount, such as "1½" or "3–4". */
export function formatAmount({ min, max }: Range, unit: string, lang: keyof Text): string {
  const from = formatNumber(min, unit, lang);
  const to = formatNumber(max, unit, lang);
  return from === to ? from : `${from}–${to}`;
}
