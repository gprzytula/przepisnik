// Search, filters and "surprise me". Used by the build, the list page and tests.
import { recipeIngredients } from './amounts.ts';
import { categoriesOf, recipeTime } from './format.ts';
import { sourceOf } from './sources.ts';
import type { CatalogEntry, Labels, Recipe } from './types.ts';

/** What the list page needs to know about one recipe. */
export interface Entry {
  id: string;
  /** Titles and ingredient names in both languages, normalized. */
  text: string;
  categories: string[];
  tags: string[];
  minutes?: number;
  /** The id of who it is from. */
  source?: string;
  ingredients: string[];
}

export interface Filters {
  query: string;
  /** A recipe matches any of the chosen categories; none chosen means all. */
  categories: string[];
  /** Same for tags. */
  tags: string[];
  maxMinutes?: number;
  /** A recipe is from any of the chosen sources; none chosen means all. */
  sources: string[];
  /** Ingredients I have; a recipe must use every one of them. */
  have: string[];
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
  sources: Labels['sources'] = {},
): Entry {
  const ingredients = [...new Set(recipeIngredients(recipe).map(({ id }) => id))];
  const names = [recipe.title, ...ingredients.map((id) => catalog[id].name)];
  const source = sourceOf(recipe, sources);
  return {
    id: recipe.id,
    // One name per line, so a word cannot match across two names.
    text: normalize(names.flatMap(({ pl, en }) => [pl, en]).filter(Boolean).join('\n')),
    categories: categoriesOf(recipe),
    tags: [...new Set([...(recipe.tags ?? []), ...(source?.tag ? [source.tag] : [])])],
    minutes: recipeTime(recipe)?.minutes,
    source: source?.id,
    ingredients,
  };
}

/**
 * `matches` satisfy every filter. `unknownTime` satisfy all but the time filter,
 * because their time is not known; it is empty without a time filter.
 */
export function filterEntries(entries: Entry[], filters: Filters) {
  const { query, categories, tags, maxMinutes, sources, have } = filters;
  const matches: Entry[] = [];
  const unknownTime: Entry[] = [];

  for (const entry of entries) {
    const fits =
      matchesQuery(entry.text, query) &&
      (categories.length === 0 || entry.categories.some((id) => categories.includes(id))) &&
      (tags.length === 0 || tags.some((tag) => entry.tags.includes(tag))) &&
      (sources.length === 0 || sources.includes(entry.source!)) &&
      have.every((id) => entry.ingredients.includes(id));
    if (!fits) continue;

    if (maxMinutes === undefined) matches.push(entry);
    else if (entry.minutes === undefined) unknownTime.push(entry);
    else if (entry.minutes <= maxMinutes) matches.push(entry);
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
  return known.length > 0 ? known : wanted(unknownTime);
}

/** A random recipe from the pool, not `last` again unless it is the only one. */
export function pickSurprise(
  pool: Entry[],
  last: string | null,
  random: () => number = Math.random,
): Entry | undefined {
  const others = pool.filter((entry) => entry.id !== last);
  const from = others.length > 0 ? others : pool;
  return from[Math.floor(random() * from.length)];
}
