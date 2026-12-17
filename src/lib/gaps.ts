import { recipeIngredients, unitGrams } from './amounts.ts';
import { calories } from './calories.ts';
import { categoriesOf, recipeTime } from './format.ts';
import type { CatalogEntry, Recipe, Text } from './types.ts';

/** `kcal` marks a line that is only about calories, hidden while they are. */
export type Gap = Text & { kcal?: true };

/** What is still unknown about a recipe, so the app can ask for it to be filled in. */
export function gaps(recipe: Recipe, catalog: Record<string, CatalogEntry>): Gap[] {
  const found: Gap[] = [];
  if (!recipeTime(recipe)) found.push({ pl: 'czas przygotowania', en: 'cooking time' });
  if (categoriesOf(recipe).includes('main') && recipe.servings === undefined) {
    found.push({ pl: 'liczba porcji', en: 'number of servings' });
  }
  for (const id of calories(recipe, catalog).missing) {
    const entry = catalog[id];
    const { name, custom, added } = entry;
    const { pl, en } = name;
    if (custom) {
      found.push({ pl: `kalorie: „${pl ?? en}” nie ma w katalogu`, en: `calories: "${en ?? pl}" is not in the catalog`, kcal: true });
      continue;
    }
    // An ingredient added in the form may lack calories or the weight of a unit.
    const noData =
      added !== undefined &&
      (entry.kcal === undefined ||
        recipeIngredients(recipe).some(
          (line) =>
            line.id === id && line.qty !== undefined && line.unit !== undefined && unitGrams(line.unit, entry) === undefined,
        ));
    if (noData) {
      found.push({ pl: `kalorie: brak danych dla „${pl ?? en}”`, en: `calories: no data for "${en ?? pl}"`, kcal: true });
      continue;
    }
    found.push({ pl: `ilość: ${pl ?? en}`, en: `amount: ${en ?? pl}` });
  }
  // Open questions written down in the recipe itself.
  found.push(...(recipe.review ?? []));
  return found;
}
