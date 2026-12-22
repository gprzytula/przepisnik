import type { Recipe, Text, Unit } from './types.ts';

/** Equipment of the recipe and of its steps, each once. */
export function recipeEquipment(recipe: Recipe): string[] {
  const fromSteps = (recipe.steps ?? []).flatMap((step) => step.equipment ?? []);
  return [...new Set([...(recipe.equipment ?? []), ...fromSteps])];
}

/** Minutes to show for a recipe. `atLeast` means only some of the time is known. */
export function recipeTime(recipe: Recipe): { minutes: number; atLeast: boolean } | undefined {
  if (recipe.time?.total !== undefined) return { minutes: recipe.time.total, atLeast: false };
  const minutes = (recipe.steps ?? []).reduce((sum, step) => sum + (step.minutes ?? 0), 0);
  return minutes > 0 ? { minutes, atLeast: true } : undefined;
}

/** "45 min", "1 h 21 min" or "18 h", the same in both languages. */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && `${hours} h`, (minutes || !hours) && `${minutes} min`].filter(Boolean).join(' ');
}

/**
 * The unit word that follows an amount as it is shown, such as "½" or "3–4".
 * A range takes the form of its upper end. A missing form falls back to the basic word.
 * In a Polish sentence one spoon is "łyżkę": "rozgrzać 1 łyżkę oleju".
 */
export function unitWord(unit: Unit, shown: string, lang: keyof Text, sentence = false): string {
  const last = shown.split('–').pop()!;
  const fraction = /[¼⅓½⅔¾,.]/.test(last);
  if (lang === 'en') {
    const many = fraction ? /^[1-9]/.test(last) : Number(last) > 1;
    return (many && unit.en_many) || unit.en!;
  }
  if (fraction) return unit.part ?? unit.pl!;
  const count = Number(last);
  if (count === 1) return (sentence && unit.acc) || unit.pl!;
  const few = [2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100);
  return (few ? unit.few : unit.many) ?? unit.pl!;
}

/** The word that follows a number of meals. */
export function mealWord(count: number, lang: keyof Text): string {
  if (lang === 'en') return count > 1 ? 'meals' : 'meal';
  if (!Number.isInteger(count)) return 'posiłku';
  if (count === 1) return 'posiłek';
  const few = [2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100);
  return few ? 'posiłki' : 'posiłków';
}

/** A recipe's category may be one id or a list of them. */
export const categoriesOf = ({ category }: Pick<Recipe, 'category'>) => [category].flat();
