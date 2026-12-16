import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { checkRecipes } from './checks.ts';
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

  const { errors, warnings } = checkRecipes({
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
    for (const note of recipe.review ?? []) console.log(`Review: ${file}: ${note}`);
  }
  console.log(`Loaded ${files.length} recipes`);

  return { recipes: files.map(({ recipe }) => recipe), catalog, labels };
}

let cache: ReturnType<typeof load> | undefined;

export const loadData = () => (cache ??= load());
