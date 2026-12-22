import { DEFAULT_FRYING, toGrams, unitGrams } from './amounts.ts';
import { textPieces } from './stepText.ts';
import { partKey } from './uses.ts';
import type { CatalogEntry, Ingredient, Labels, Recipe } from './types.ts';

export interface CheckInput {
  recipes: { file: string; recipe: Recipe }[];
  catalog: Record<string, CatalogEntry>;
  labels: Labels;
  icons: Set<string>;
  /** File names in photos/ with what is wrong with each, if anything. */
  photos?: Map<string, string | undefined>;
}

export interface CheckResult {
  errors: string[];
  warnings: string[];
}

// Units that are already a weight and never need one in the catalog.
const WEIGHT_UNITS = new Set(['g', 'kg']);

const QTY = /^\d+(\.\d+)?(\/\d+)?(-\d+(\.\d+)?(\/\d+)?)?$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function checkRecipes({ recipes, catalog, labels, icons, photos = new Map() }: CheckInput): CheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const recipeIds = new Set(recipes.map(({ recipe }) => recipe?.id));

  // Every file there gets published with the repo, used by a recipe or not.
  for (const [name, problem] of photos) {
    if (problem) errors.push(`photos/${name}: ${problem}`);
  }

  for (const [id, { tag }] of Object.entries(catalog)) {
    if (tag !== undefined && !Object.hasOwn(labels.tags, tag)) {
      errors.push(`data/ingredients.yaml: ${id}: unknown tag "${tag}"`);
    }
  }

  for (const { file, recipe } of recipes) {
    const error = (field: string, message: string) => errors.push(`${file}: ${field}: ${message}`);

    const known = (field: string, kind: string, value: unknown, table: object) => {
      if (typeof value !== 'string' || !Object.hasOwn(table, value)) {
        error(field, value === undefined ? `missing ${kind}` : `unknown ${kind} "${value}"`);
      }
    };

    const list = (field: string, value: unknown): unknown[] => {
      if (value === undefined) return [];
      if (Array.isArray(value)) return value;
      error(field, 'must be a list');
      return [];
    };

    // Catches typos, and unquoted commas that silently split a text in { pl, en }.
    const text = (field: string, value: unknown, extra: string[] = []) => {
      if (!isObject(value) || !(value.pl || value.en)) {
        error(field, 'needs a "pl" or "en" text');
        return;
      }
      for (const key of Object.keys(value)) {
        if (!['pl', 'en', ...extra].includes(key)) {
          error(`${field}.${key}`, 'unexpected key (a text with a comma must be in quotes)');
        }
      }
    };

    const equipment = (field: string, value: unknown) =>
      list(field, value).forEach((item, i) =>
        known(`${field}[${i}]`, 'equipment', item, labels.equipment),
      );

    const ingredient = (field: string, item: unknown) => {
      if (!isObject(item)) return error(field, 'must be an ingredient { id, qty, unit }');
      const { id, qty, unit, note } = item;
      // A line typed as it is, for something the catalog does not have.
      if (id === undefined && item.text !== undefined) return text(`${field}.text`, item.text);
      known(`${field}.id`, 'ingredient', id, catalog);
      if (note !== undefined) text(`${field}.note`, note);
      if (qty !== undefined && !(typeof qty === 'number' || (typeof qty === 'string' && QTY.test(qty)))) {
        error(`${field}.qty`, `"${qty}" is not a number, fraction or range`);
      }
      if (unit === undefined) {
        if (qty !== undefined) error(`${field}.unit`, 'an amount needs a unit');
        return;
      }
      known(`${field}.unit`, 'unit', unit, labels.units);
      const entry = typeof id === 'string' ? catalog[id] : undefined;
      if (
        entry &&
        typeof unit === 'string' &&
        Object.hasOwn(labels.units, unit) &&
        !WEIGHT_UNITS.has(unit) &&
        entry.added === undefined &&
        entry.grams?.[unit] === undefined
      ) {
        error(`${field}.unit`, `"${id}" has no weight for unit "${unit}" in ingredients.yaml`);
      }
    };

    if (!isObject(recipe)) {
      error('(file)', 'is empty or not a recipe');
      continue;
    }

    const positive = (field: string, value: unknown) => {
      if (value !== undefined && !(typeof value === 'number' && value > 0 && Number.isFinite(value))) {
        error(field, `"${value}" must be a number above 0, without quotes`);
      }
    };

    text('title', recipe.title);
    positive('servings', recipe.servings);
    positive('kcal_per_serving', recipe.kcal_per_serving);
    positive('time.active', recipe.time?.active);
    positive('time.total', recipe.time?.total);
    const yields = recipe.makes?.qty;
    if (typeof yields !== 'string' || !QTY.test(yields)) positive('makes.qty', yields);
    const categories = [recipe.category].flat();
    if (categories.length === 0) error('category', 'at least one category is required');
    categories.forEach((id) => known('category', 'category', id, labels.categories));
    list('tags', recipe.tags).forEach((tag, i) => known(`tags[${i}]`, 'tag', tag, labels.tags));
    if (recipe.icon !== undefined && !icons.has(recipe.icon)) {
      error('icon', `unknown icon "${recipe.icon}" (no icons/${recipe.icon}.svg)`);
    }
    if (recipe.color !== undefined) known('color', 'color', recipe.color, labels.colors);
    if (recipe.image !== undefined && !photos.has(recipe.image)) {
      error('image', `no photo "photos/${recipe.image}"`);
    }
    list('review', recipe.review).forEach((note, i) => text(`review[${i}]`, note));
    if (recipe.notes !== undefined) text('notes', recipe.notes);
    if (recipe.makes !== undefined) text('makes', recipe.makes, ['qty']);
    list('goes_with', recipe.goes_with).forEach((id, i) => {
      if (!recipeIds.has(id as string)) error(`goes_with[${i}]`, `unknown recipe "${id}"`);
    });
    equipment('equipment', recipe.equipment);

    const parts = list('parts', recipe.parts);
    if (parts.length === 0) error('parts', 'at least one part is required');

    let hasFryingPart = false;
    parts.forEach((part, p) => {
      const field = `parts[${p}]`;
      if (!isObject(part)) return error(field, 'must be a part with ingredients');
      if (part.name !== undefined) text(`${field}.name`, part.name);
      if (part.type !== undefined) known(`${field}.type`, 'part type', part.type, labels.part_types);
      if (part.type === 'frying') hasFryingPart = true;

      if (part.ingredients === undefined) {
        if (part.type === 'frying') ingredient(`${field} (default oil)`, DEFAULT_FRYING);
        else error(`${field}.ingredients`, 'missing ingredients');
        return;
      }
      list(`${field}.ingredients`, part.ingredients).forEach((item, i) =>
        ingredient(`${field}.ingredients[${i}]`, item),
      );
    });

    // What a step may list as used: ingredient ids, and groups by name ("sauce").
    const usable = new Set<string>();
    // The lines each ingredient id and "id@group" stands for.
    const named = new Map<string, Ingredient[]>();
    for (const part of parts) {
      if (!isObject(part)) continue;
      const key = partKey(part);
      usable.add(key);
      const items = Array.isArray(part.ingredients)
        ? part.ingredients
        : part.type === 'frying'
          ? [DEFAULT_FRYING]
          : [];
      for (const item of items) {
        if (isObject(item) && typeof item.id === 'string') {
          for (const name of [item.id, `${item.id}@${key}`]) {
            usable.add(name);
            named.set(name, [...(named.get(name) ?? []), item as unknown as Ingredient]);
          }
        }
      }
    }

    /** A step that uses only a part of an ingredient: { id, qty, unit }. */
    const partOf = (field: string, use: Record<string, unknown>) => {
      const lines = named.get(use.id as string) ?? [];
      if (lines.length !== 1) {
        return error(`${field}.id`, `"${use.id}" must be one ingredient line of this recipe ("ingredient@group" if it is in several groups)`);
      }
      const [whole] = lines;
      if (use.qty === undefined) return error(`${field}.qty`, 'a part of an ingredient needs an amount');
      const before = errors.length;
      ingredient(field, { ...use, id: whole.id });
      const entry = catalog[whole.id];
      if (errors.length > before || !entry || whole.qty === undefined || whole.unit === undefined) return;
      const part = { qty: use.qty as string | number, unit: use.unit as string };
      const weighed = [part.unit, whole.unit].every((unit) => unitGrams(unit, entry) !== undefined);
      if (weighed && toGrams(part.qty, part.unit, entry) > toGrams(whole.qty, whole.unit, entry) * 1.001) {
        error(field, `uses more "${whole.id}" than the recipe has`);
      }
    };

    let fries = Array.isArray(recipe.equipment) && recipe.equipment.includes('frying-pan');
    list('steps', recipe.steps).forEach((step, s) => {
      const field = `steps[${s}]`;
      if (!isObject(step)) return error(field, 'must be a step with text and phase');
      text(`${field}.text`, step.text);
      // Text from an issue may hold any characters; braces that are no amount are shown as typed.
      if (recipe.issue === undefined && isObject(step.text)) {
        for (const [lang, words] of Object.entries(step.text)) {
          if (textPieces(String(words), labels.units).some((piece) => typeof piece === 'string' && /[{}]/.test(piece))) {
            error(`${field}.text.${lang}`, 'an amount in the text must look like {1/2 tbsp}');
          }
        }
      }
      positive(`${field}.minutes`, step.minutes);
      known(`${field}.phase`, 'phase', step.phase, labels.phases);
      equipment(`${field}.equipment`, step.equipment);
      list(`${field}.uses`, step.uses).forEach((item, i) => {
        if (isObject(item)) return partOf(`${field}.uses[${i}]`, item);
        if (typeof item !== 'string' || !usable.has(item)) {
          error(`${field}.uses[${i}]`, `"${item}" is not an ingredient or group of this recipe, nor "ingredient@group"`);
        }
      });
      if (step.phase === 'fry' || (Array.isArray(step.equipment) && step.equipment.includes('frying-pan'))) {
        fries = true;
      }
    });

    if (fries && !hasFryingPart) {
      warnings.push(`${file}: parts: the recipe fries but has no "type: frying" part`);
    }
  }

  return { errors, warnings };
}
