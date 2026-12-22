// Which ingredients a step uses, so the recipe can show their amounts under it.
import { DEFAULT_FRYING } from './amounts.ts';
import { normalize, slug } from './search.ts';
import type { CatalogEntry, Ingredient, Recipe, Step } from './types.ts';

const LANGS = ['pl', 'en'] as const;

/** One ingredient line of a recipe, and where it sits in `parts`. */
export interface Line {
  part: number;
  index: number;
  ingredient: Ingredient;
}

export const recipeLines = (recipe: Recipe): Line[] =>
  recipe.parts.flatMap((part, p) =>
    (part.ingredients ?? (part.type === 'frying' ? [DEFAULT_FRYING] : [])).map((ingredient, index) => ({
      part: p,
      index,
      ingredient,
    })),
  );

/**
 * What a step can name to use a whole ingredient group: the frying part is "frying",
 * "Peanut sauce" is "peanut-sauce", the group without a name is "main".
 */
export const partKey = (part: Recipe['parts'][number]): string =>
  part.type ?? ((part.name && slug(part.name.en ?? part.name.pl ?? '')) || 'main');

const words = (text: string): string[] => normalize(text).match(/[a-z0-9]+/g) ?? [];

const prefix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

/**
 * A word of the step is a form of a word of the name: "cebulę" of "cebula",
 * "onions" of "onion". The ending differs by up to two letters, and short names must be
 * nearly whole, so that "mąka" is not "makaron" and "masło" is not "masa".
 */
const sameWord = (name: string, word: string) => {
  const need = name.length <= 3 ? name.length : name.length === 4 ? 3 : Math.max(4, name.length - 2);
  return name.length >= 3 && word.length <= name.length + 2 && prefix(name, word) >= need;
};

const hasWord = (name: string, text: string[]) => text.some((word) => sameWord(name, word));

/** Every word of a name is in the text. */
const hasName = (name: string | undefined, text: string[]) => {
  const parts = words(name ?? '');
  return parts.length > 0 && parts.every((part) => hasWord(part, text));
};

/**
 * The lines a step uses. The step's own `uses` wins (also `uses: []`): ingredient ids, group
 * names, `id@group` for an ingredient that is in several groups, and { id, qty, unit } for
 * only a part of an ingredient. Otherwise names are
 * looked for in its text, in each language separately: all words of an ingredient name must be there, and "oil" does not count
 * when "sesame oil" matches. A group counts when its whole name is there ("Mix the sauce").
 * Recipes in the repo list `uses` themselves where this guesses wrong.
 */
export function stepLines(step: Step, recipe: Recipe, catalog: Record<string, CatalogEntry>): Line[] {
  const lines = recipeLines(recipe);
  const keys = recipe.parts.map(partKey);

  if (step.uses) {
    const { uses } = step;
    return lines.flatMap((line) => {
      const { part, ingredient } = line;
      const names = [ingredient.id, `${ingredient.id}@${keys[part]}`];
      const some = uses.find((use) => typeof use === 'object' && names.includes(use.id));
      if (typeof some === 'object') {
        return [{ ...line, ingredient: { ...ingredient, qty: some.qty, unit: some.unit } }];
      }
      return [...names, keys[part]].some((name) => uses.includes(name)) ? [line] : [];
    });
  }

  const ids = [...new Set(lines.map(({ ingredient }) => ingredient.id).filter((id) => catalog[id] && !catalog[id].custom))];
  const foundIds = new Set<string>();
  const foundParts = new Set<number>();

  for (const lang of LANGS) {
    const text = words(step.text[lang] ?? '');
    const names = ids
      .map((id) => ({ id, parts: words(catalog[id].name[lang] ?? '') }))
      .filter(({ parts }) => parts.length > 0 && parts.every((part) => hasWord(part, text)));
    const spoken = new Set<string>();
    for (const { id, parts } of names) {
      const inside = names.some(
        (other) => other.parts.length > parts.length && parts.every((part) => other.parts.includes(part)),
      );
      if (inside) continue;
      foundIds.add(id);
      parts.forEach((part) => spoken.add(part));
    }
    // "soy sauce" is not "the sauce": words that belong to a found ingredient are not left for a group.
    const rest = text.filter((word) => ![...spoken].some((part) => sameWord(part, word)));
    recipe.parts.forEach((part, p) => {
      if (part.name && hasName(part.name[lang], rest)) foundParts.add(p);
    });
  }
  return lines.filter(({ part, ingredient }) => foundIds.has(ingredient.id) || foundParts.has(part));
}
