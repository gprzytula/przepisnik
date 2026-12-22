import { recipeIngredients, scaleQty, toGrams, unitGrams, type Range } from './amounts.ts';
import { normalize } from './search.ts';
import type { CatalogEntry, Ingredient, Labels, Recipe } from './types.ts';

/*
 * A chosen recipe is remembered with its "amount": the number of servings, or
 * for a recipe without `servings` the multiplier (½, 1, 2).
 */

/** What the phone remembers. */
export interface Saved {
  recipes: Record<string, number>;
  /** Ids of ticked lines. */
  ticks: string[];
  /** Items written on the list by hand, as typed. */
  own?: string[];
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
  /** As typed, when it was also written on the list by hand. */
  own?: string;
}

export interface ShoppingList {
  /** Shop sections in their order, without empty ones. */
  aisles: { aisle: string; lines: Line[] }[];
  /** Usually at home already. */
  home: Line[];
  /** Written by hand and not in the catalog. */
  other: { id: string; own: string }[];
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

/** Millilitres in one unit of a liquid. A weight is turned into volume with the weight of a spoon or cup. */
function unitMl(unit: string, entry: CatalogEntry, units: Labels['units']): number | undefined {
  const volume = (name: string) => (name === 'ml' ? 1 : units[name]?.ml);
  const ml = volume(unit);
  if (ml !== undefined) return ml;
  const grams = unitGrams(unit, entry);
  const known = ['ml', 'cup', 'tbsp', 'tsp'].find((name) => entry.grams[name] && volume(name));
  return grams && known ? (grams * volume(known)!) / entry.grams[known] : undefined;
}

/**
 * A liquid is given in ml, like the label of its bottle. Otherwise equal units
 * are added, and different units are all turned into grams.
 */
function total(
  amounts: { range: Range; unit: string }[],
  entry: CatalogEntry,
  units: Labels['units'],
): Line['amount'] {
  if (amounts.length === 0) return undefined;
  // Cans alone stay cans: that is how they are bought.
  const packed = amounts.every(({ unit }) => unit === amounts[0].unit && unit === 'can');
  if (entry.liquid && !packed) {
    const range = { min: 0, max: 0 };
    const sizes = amounts.map(({ unit }) => unitMl(unit, entry, units));
    if (!sizes.includes(undefined)) {
      amounts.forEach((part, i) => {
        range.min += part.range.min * sizes[i]!;
        range.max += part.range.max * sizes[i]!;
      });
      // Nobody measures a bottle more finely than this.
      const whole = (ml: number) => Math.max(1, Math.round(ml));
      return { range: { min: whole(range.min), max: whole(range.max) }, unit: 'ml' };
    }
  }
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

/** Whether so much is needed that it may well not be at home. */
function aLot(uses: Use[], entry: CatalogEntry): boolean {
  if (entry.buy_from === undefined) return false;
  let grams = 0;
  for (const { range, unit } of uses) {
    if (range && unit && unitGrams(unit, entry) !== undefined) grams += toGrams(range.max, unit, entry);
  }
  return grams >= entry.buy_from;
}

/** The ingredient a typed name means, in either language. */
export function catalogId(
  text: string,
  catalog: Record<string, CatalogEntry>,
): string | undefined {
  const typed = normalize(text.trim());
  return Object.keys(catalog).find(
    (id) =>
      !catalog[id].custom &&
      Object.values(catalog[id].name).some((name) => normalize(name) === typed),
  );
}

/** The id of the line a hand-written item is on; it is what gets ticked. */
export const ownId = (text: string, catalog: Record<string, CatalogEntry>) =>
  catalogId(text, catalog) ?? `own:${normalize(text.trim())}`;

/** Writes an item on the list, or writes it again, and unticks it. */
export function addOwn(saved: Saved, text: string, catalog: Record<string, CatalogEntry>): Saved {
  const item = text.trim().replace(/\s+/g, ' ');
  if (!item) return saved;
  const id = ownId(item, catalog);
  return {
    recipes: saved.recipes,
    ticks: saved.ticks.filter((tick) => tick !== id),
    own: [...(saved.own ?? []).filter((other) => ownId(other, catalog) !== id), item],
  };
}

export const removeOwn = (saved: Saved, text: string): Saved => ({
  ...saved,
  own: (saved.own ?? []).filter((other) => other !== text),
});

export function shoppingList(
  chosen: { source: Source; amount: number }[],
  catalog: Record<string, CatalogEntry>,
  aisleOrder: string[],
  units: Labels['units'],
  own: string[] = [],
): ShoppingList {
  const found = new Map<string, Use[]>();
  for (const { source, amount } of chosen) {
    const factor = source.servings ? amount / source.servings : amount;
    for (const { id, qty, unit, optional } of source.ingredients) {
      const range = qty === undefined ? undefined : scaleQty(qty, factor);
      found.set(id, [...(found.get(id) ?? []), { range, unit, optional }]);
    }
  }

  const written = new Map<string, string>();
  const other: ShoppingList['other'] = [];
  for (const text of own) {
    const id = catalogId(text, catalog);
    if (id) written.set(id, text);
    else other.push({ id: ownId(text, catalog), own: text });
  }

  // The order of the catalog keeps related things together.
  const lines: Line[] = Object.keys(catalog)
    .filter((id) => {
      if (written.has(id)) return true;
      const uses = found.get(id);
      if (!uses) return false;
      return catalog[id].shop !== false || aLot(uses, catalog[id]);
    })
    .map((id) => {
      const items = found.get(id) ?? [];
      const amounts = items.flatMap(({ range, unit }) => (range && unit ? [{ range, unit }] : []));
      return {
        id,
        amount: total(amounts, catalog[id], units),
        more: amounts.length > 0 && (amounts.length < items.length || written.has(id)),
        optional: !written.has(id) && items.every((item) => item.optional),
        ...(written.has(id) && { own: written.get(id) }),
      };
    });
  // What was written by hand is to be bought, even if it is usually at home.
  const atHome = ({ id, own }: Line) => Boolean(catalog[id].staple) && own === undefined;

  return {
    aisles: aisleOrder
      .map((aisle) => ({
        aisle,
        lines: lines.filter((line) => !atHome(line) && catalog[line.id].aisle === aisle),
      }))
      .filter((group) => group.lines.length > 0),
    home: lines.filter(atHome),
    other,
  };
}

const KEY = 'shopping';

export function loadShopping(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<Saved>;
    return { recipes: saved.recipes ?? {}, ticks: saved.ticks ?? [], own: saved.own ?? [] };
  } catch {
    return { recipes: {}, ticks: [], own: [] };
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
    ...saved,
    recipes: { ...saved.recipes, [id]: amount },
    ticks: saved.ticks.filter((tick) => !ingredients.includes(tick)),
  };
}

/** Changes how much of a recipe is on the list. Only more of it unticks its ingredients. */
export const changeAmount = (saved: Saved, id: string, amount: number, ingredients: string[]): Saved =>
  addRecipe(saved, id, amount, amount > saved.recipes[id] ? ingredients : []);

/**
 * One serving more or less. A recipe without `servings` goes ×½, ×1, ×2, ×3...
 * At most 100, because a sent list with more is refused.
 */
export function stepAmount(servings: number | undefined, amount: number, by: 1 | -1): number {
  if (by > 0) {
    const next = servings ? amount + 1 : amount < 0.5 ? 0.5 : Math.floor(amount) + 1;
    return Math.max(amount, Math.min(100, next));
  }
  const next = servings ? Math.max(Math.min(servings, 1), amount - 1) : Math.max(0.5, Math.ceil(amount) - 1);
  return Math.min(amount, next);
}

/*
 * A list is sent to another phone inside the link, after "#", which browsers
 * never send to the server.
 */
const SHARED = '#list=';

export const shareHash = ({ recipes, ticks, own = [] }: Saved) =>
  SHARED + encodeURIComponent(JSON.stringify({ recipes, ticks, own }));

/** The list in a link, or undefined. Anyone can write a link, so all is checked. */
export function readShared(hash: string): Saved | undefined {
  if (!hash.startsWith(SHARED)) return undefined;
  try {
    const sent = JSON.parse(decodeURIComponent(hash.slice(SHARED.length))) as Partial<Saved>;
    const strings = (list: unknown, length: number) =>
      (Array.isArray(list) ? list : [])
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, length))
        .filter(Boolean)
        .slice(0, 200);
    const recipes = Object.entries(sent.recipes ?? {}).filter(
      ([, amount]) => Number.isFinite(amount) && amount > 0 && amount <= 100,
    );
    const saved = {
      recipes: Object.fromEntries(recipes),
      // A tick is the id of a line: "typed:" or "own:" and then the whole text.
      ticks: strings(sent.ticks, 300),
      own: strings(sent.own, 80),
    };
    return recipes.length || saved.own.length ? saved : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Puts a received list together with ours. A tick of ours is dropped when the
 * other list brings more of that thing.
 */
export function mergeShared(
  mine: Saved,
  sent: Saved,
  ingredientsOf: (recipe: string) => string[],
  catalog: Record<string, CatalogEntry>,
): Saved {
  let merged: Saved = { ...mine, recipes: { ...mine.recipes }, own: mine.own ?? [] };
  const more = new Set<string>();
  for (const [id, amount] of Object.entries(sent.recipes)) {
    if (merged.recipes[id] === amount) continue;
    merged.recipes[id] = amount;
    for (const ingredient of ingredientsOf(id)) more.add(ingredient);
  }
  const had = new Set((mine.own ?? []).map((text) => ownId(text, catalog)));
  for (const text of sent.own ?? []) {
    if (had.has(ownId(text, catalog))) continue;
    more.add(ownId(text, catalog));
    merged = addOwn(merged, text, catalog);
  }
  const kept = mine.ticks.filter((tick) => !more.has(tick));
  return { ...merged, ticks: [...new Set([...kept, ...sent.ticks])] };
}
