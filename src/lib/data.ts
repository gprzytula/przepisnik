import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { checkRecipes } from './checks.ts';
import { photoProblem } from './photos.ts';
import type { CatalogEntry, Labels, Recipe } from './types.ts';

// Astro moves this module while building, so paths start at the project folder.
const root = process.cwd();

function readYaml<T>(file: string): T {
  try {
    return parse(readFileSync(join(root, file), 'utf8')) as T;
  } catch (cause) {
    throw new Error(`${file}: ${(cause as Error).message}`, { cause });
  }
}

const names = (dir: string, extension: string) =>
  readdirSync(join(root, dir))
    .filter((name) => name.endsWith(extension))
    .map((name) => name.slice(0, -extension.length))
    .sort();

function load() {
  const catalog = readYaml<Record<string, CatalogEntry>>('data/ingredients.yaml');
  const labels = readYaml<Labels>('data/labels.yaml');
  const files = names('data/recipes', '.yaml').map((id) => {
    const file = `data/recipes/${id}.yaml`;
    const content = readYaml<Omit<Recipe, 'id'> | null>(file);
    // The file name is the recipe id.
    return { file, recipe: (content && { ...content, id }) as Recipe };
  });

  const photos = new Map(
    readdirSync(join(root, 'photos'))
      .filter((name) => name !== 'README.md')
      .map((name) => [name, photoProblem(name, readFileSync(join(root, 'photos', name)))]),
  );

  const { errors, warnings } = checkRecipes({
    photos,
    recipes: files,
    catalog,
    labels,
    icons: new Set(names('icons', '.svg')),
  });

  for (const warning of warnings) console.warn(`Warning: ${warning}`);
  if (errors.length > 0) {
    throw new Error(`Recipe data has ${errors.length} error(s):\n${errors.join('\n')}`);
  }

  for (const { file, recipe } of files) {
    for (const note of recipe.review ?? []) console.log(`Review: ${file}: ${note.en ?? note.pl}`);
  }
  console.log(`Loaded ${files.length} recipes`);
  addTypedIngredients(files.map(({ recipe }) => recipe), catalog);

  return { recipes: files.map(({ recipe }) => recipe), catalog, labels };
}

/** Gives each typed line a catalog entry, so lists and search treat it like any other. */
function addTypedIngredients(recipes: Recipe[], catalog: Record<string, CatalogEntry>) {
  for (const item of recipes.flatMap((r) => r.parts).flatMap((part) => part.ingredients ?? [])) {
    if (item.id !== undefined || !item.text) continue;
    item.id = `typed:${item.text.pl ?? item.text.en}`;
    catalog[item.id] = { name: item.text, kcal: 0, grams: {}, aisle: 'other', custom: true };
  }
}

let cache: ReturnType<typeof load> | undefined;

export const loadData = () => (cache ??= load());
