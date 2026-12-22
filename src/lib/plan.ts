// The week plan: what to cook on the next seven days, kept only on the phone.
import { dayAfter, isDay } from './days.ts';
import { addRecipe, type Saved } from './shopping.ts';

const KEY = 'plan';

export interface Meal {
  id: string;
  /** Servings, or the multiplier of a recipe without them, as on the shopping list. */
  amount: number;
  /** How much of it was already put on the shopping list. */
  listed?: number;
  /** Servings one person eats that day, for the calories. One when left out. */
  eaten?: number;
}

/** Meals by day. */
export type Plan = Record<string, Meal[]>;

export const planDays = (today: string) => [0, 1, 2, 3, 4, 5, 6].map((days) => dayAfter(today, days));

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && value > 0 && value <= 1000;

/** What was saved, or is in a backup file, without broken meals and past days. */
export function cleanPlan(saved: unknown, today: string): Plan {
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(
    Object.entries(saved).flatMap(([day, meals]) => {
      if (!isDay(day) || day < today || !Array.isArray(meals)) return [];
      const good = meals
        .filter((meal) => typeof meal?.id === 'string' && isAmount(meal.amount))
        .map(({ id, amount, listed, eaten }): Meal => ({
          id,
          amount,
          ...(isAmount(listed) && { listed }),
          ...((eaten === 0 || isAmount(eaten)) && { eaten }),
        }));
      return good.length > 0 ? [[day, good]] : [];
    }),
  );
}

/** Plans a recipe for a day, or changes how much of it. */
export function withMeal(plan: Plan, day: string, id: string, amount: number): Plan {
  const meals = plan[day] ?? [];
  const known = meals.some((meal) => meal.id === id);
  return {
    ...plan,
    [day]: known ? meals.map((meal) => (meal.id === id ? { ...meal, amount } : meal)) : [...meals, { id, amount }],
  };
}

/** Changes how many servings of a planned meal one person eats. */
export const withEaten = (plan: Plan, day: string, id: string, eaten: number): Plan => ({
  ...plan,
  [day]: (plan[day] ?? []).map((meal) => (meal.id === id ? { ...meal, eaten } : meal)),
});

/** kcal one person eats from a meal, rounded. Undefined when a serving cannot be counted. */
export const mealKcal = ({ eaten = 1 }: Meal, perServing: number | undefined) =>
  perServing === undefined ? undefined : Math.round(perServing * eaten);

/** kcal one person eats in a day: the sum of the numbers shown, and the meals left out of it. */
export function dayKcal(meals: Meal[], perServingOf: (id: string) => number | undefined) {
  let total = 0;
  const uncounted: string[] = [];
  for (const meal of meals) {
    const kcal = mealKcal(meal, perServingOf(meal.id));
    if (kcal === undefined) uncounted.push(meal.id);
    else total += kcal;
  }
  return { total, uncounted };
}

export function withoutMeal(plan: Plan, day: string, id: string): Plan {
  const { [day]: meals = [], ...others } = plan;
  const left = meals.filter((meal) => meal.id !== id);
  return left.length > 0 ? { ...others, [day]: left } : others;
}

/** Fills the days that have nothing planned yet from a backup. */
export const mergePlan = (ours: Plan, other: Plan): Plan => ({ ...other, ...ours });

const extra = ({ amount, listed = 0 }: Meal) => Math.max(0, amount - listed);

/** How many planned meals are not on the shopping list yet, or need more than is there. */
export const toBuy = (plan: Plan) =>
  Object.values(plan)
    .flat()
    .filter((meal) => extra(meal) > 0).length;

/**
 * Puts the planned meals on the shopping list. Normally only what is new since the last
 * time, on top of what is there; with `again` the whole plan, for a list that was cleared.
 */
export function planToList(
  plan: Plan,
  list: Saved,
  ingredientsOf: (id: string) => string[] | undefined,
  again = false,
): { plan: Plan; list: Saved } {
  const amounts = new Map<string, number>();
  for (const meal of Object.values(plan).flat()) {
    const more = again ? meal.amount : extra(meal);
    if (more > 0) amounts.set(meal.id, (amounts.get(meal.id) ?? 0) + more);
  }
  let filled = list;
  for (const [id, amount] of amounts) {
    const ingredients = ingredientsOf(id);
    if (!ingredients) continue; // the recipe is gone
    const there = again ? 0 : (list.recipes[id] ?? 0);
    filled = addRecipe(filled, id, there + amount, ingredients);
  }
  const listed = Object.entries(plan).map(([day, meals]) => [
    day,
    meals.map((meal) => ({ ...meal, listed: again ? meal.amount : Math.max(meal.amount, meal.listed ?? 0) })),
  ]);
  return { plan: Object.fromEntries(listed), list: filled };
}

export function loadPlan(today: string): Plan {
  try {
    return cleanPlan(JSON.parse(localStorage.getItem(KEY) ?? 'null'), today);
  } catch {
    return {};
  }
}

export function savePlan(plan: Plan): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}
