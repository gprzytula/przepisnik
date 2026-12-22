// Search, filters and "surprise me". Used by the build, the list page and tests.
import { recipeIngredients } from './amounts.ts';
import { categoriesOf, recipeTime } from './format.ts';
import { sourceOf } from './sources.ts';
import type { CatalogEntry, Labels, Recipe, Text } from './types.ts';

/** Tags that say what kind of dish it is; the others say who it is from. */
export const KINDS = ['quick', 'spicy', 'vegetarian', 'soup', 'noodles'];

/** A recipe that takes at most this many minutes is quick. */
const QUICK = 20;

/** What the list page needs to know about one recipe. */
export interface Entry {
  id: string;
  /** Titles, ingredients, categories, tags and the author in both languages, normalized. */
  text: string;
  categories: string[];
  tags: string[];
  minutes?: number;
  /** The id of who it is from. */
  source?: string;
  ingredients: string[];
  /** Those to buy for it: without optional ones and what is usually at home. */
  needs: string[];
}

export interface Filters {
  query: string;
  /** A recipe matches any of the chosen categories; none chosen means all. */
  categories: string[];
  /** Same for tags. */
  tags: string[];
  /** Kinds of dish; a recipe must be all of them. */
  kinds: string[];
  maxMinutes?: number;
  /** A recipe is from any of the chosen sources; none chosen means all. */
  sources: string[];
  /** Ingredients I have; a recipe uses at least one. Those missing the fewest others come first. */
  have: string[];
  /** Only these recipes: the favourites. */
  only?: string[];
}

/** Lower case without Polish accents. `ł` does not decompose, so it is replaced. */
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ł/g, 'l');

export const slug = (name: string) =>
  normalize(name).replace(/[^a-z0-9]+/g, '-').slice(0, 50).replace(/^-|-$/g, '');

/** True if every word of the query is somewhere in the normalized text. */
export const matchesQuery = (text: string, query: string) =>
  normalize(query)
    .split(/\s+/)
    .every((word) => text.includes(word));

export function searchEntry(
  recipe: Recipe,
  catalog: Record<string, CatalogEntry>,
  labels: Partial<Labels> = {},
): Entry {
  const all = recipeIngredients(recipe);
  const ingredients = [...new Set(all.map(({ id }) => id))];
  const required = [...new Set(all.filter(({ optional }) => !optional).map(({ id }) => id))];
  const source = sourceOf(recipe, labels.sources ?? {});
  const categories = categoriesOf(recipe);
  const tags = [
    ...new Set([...(recipe.tags ?? []), ...(source?.tag ? [source.tag] : []), ...kindsOf(recipe, catalog)]),
  ];
  const names: (Text & { words?: string })[] = [
    recipe.title,
    ...ingredients.map((id) => catalog[id].name),
    ...(source ? [{ pl: source.pl, en: source.en }] : []),
    ...categories.flatMap((id) => labels.categories?.[id] ?? []),
    ...tags.flatMap((id) => labels.tags?.[id] ?? []),
  ];
  return {
    id: recipe.id,
    // One name per line, so a word cannot match across two names.
    text: normalize(names.flatMap(({ pl, en, words }) => [pl, en, words]).filter(Boolean).join('\n')),
    categories,
    tags,
    minutes: recipeTime(recipe)?.minutes,
    source: source?.id,
    ingredients,
    needs: required.filter((id) => !catalog[id].staple && catalog[id].shop !== false),
  };
}

/** The kinds that follow from the recipe itself, so nobody has to tag them. */
function kindsOf(recipe: Recipe, catalog: Record<string, CatalogEntry>): string[] {
  const all = recipeIngredients(recipe);
  const time = recipeTime(recipe);
  // What was typed in the form may be anything, so it proves nothing.
  const meatless = ({ id }: { id: string }) => {
    const { aisle, vegetarian, custom, added } = catalog[id];
    return aisle !== 'meat' && vegetarian !== false && !custom && added === undefined;
  };
  return [
    ...(time && !time.atLeast && time.minutes <= QUICK ? ['quick'] : []),
    ...(all.length > 0 && all.every(meatless) ? ['vegetarian'] : []),
    ...all.flatMap(({ id, optional }) => (optional ? [] : (catalog[id].tag ?? []))),
  ];
}

/** What is still needed for a recipe with these ingredients at home. */
export const missingFor = (entry: Entry, have: string[]) =>
  entry.needs.filter((id) => !have.includes(id));

/**
 * `matches` satisfy every filter. `unknownTime` satisfy all but the time filter,
 * because their time is not known; it is empty without a time filter.
 */
export function filterEntries(entries: Entry[], filters: Filters) {
  const { query, categories, tags, kinds, maxMinutes, sources, have, only } = filters;
  const matches: Entry[] = [];
  const unknownTime: Entry[] = [];

  for (const entry of entries) {
    const fits =
      matchesQuery(entry.text, query) &&
      (categories.length === 0 || entry.categories.some((id) => categories.includes(id))) &&
      (tags.length === 0 || tags.some((tag) => entry.tags.includes(tag))) &&
      (sources.length === 0 || sources.includes(entry.source!)) &&
      kinds.every((kind) => entry.tags.includes(kind)) &&
      (have.length === 0 || have.some((id) => entry.ingredients.includes(id))) &&
      (!only || only.includes(entry.id));
    if (!fits) continue;

    if (maxMinutes === undefined) matches.push(entry);
    else if (entry.minutes === undefined) unknownTime.push(entry);
    else if (entry.minutes <= maxMinutes) matches.push(entry);
  }

  if (have.length > 0) {
    const uses = (entry: Entry) => have.filter((id) => entry.ingredients.includes(id)).length;
    const closest = (a: Entry, b: Entry) =>
      missingFor(a, have).length - missingFor(b, have).length || uses(b) - uses(a);
    matches.sort(closest);
    unknownTime.sort(closest);
  }
  return { matches, unknownTime };
}

/** The recipes "surprise me" chooses from. */
export function surprisePool(entries: Entry[], filters: Filters): Entry[] {
  const { matches, unknownTime } = filterEntries(entries, filters);
  const wanted = (list: Entry[]) =>
    filters.categories.length > 0 ? list : list.filter((entry) => entry.categories.includes('main'));
  // Recipes with an unknown time are used only when no other recipe fits.
  const known = wanted(matches);
  const pool = known.length > 0 ? known : wanted(unknownTime);
  if (filters.have.length === 0 || pool.length === 0) return pool;
  // With "ingredients I have", only what needs few more things than the best one.
  const missing = (entry: Entry) => missingFor(entry, filters.have).length;
  const fewest = Math.min(...pool.map(missing));
  return pool.filter((entry) => missing(entry) <= fewest + 2);
}

/**
 * A random recipe from the pool. It is neither one of `shown` (the last one at the end) nor
 * cooked lately, as long as another one is left; when all were shown they start again.
 */
export function pickSurprise(
  pool: Entry[],
  shown: string[],
  recent: string[] = [],
  random: () => number = Math.random,
): Entry | undefined {
  const without = (list: Entry[], ids: string[]) => list.filter(({ id }) => !ids.includes(id));
  const last = shown.slice(-1);
  const fresh = without(pool, recent);
  const from = [without(fresh, shown), without(fresh, last), without(pool, shown), without(pool, last), pool].find(
    (list) => list.length > 0,
  );
  return from?.[Math.floor(random() * from.length)];
}
