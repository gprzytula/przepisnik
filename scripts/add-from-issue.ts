// Run by .github/workflows/add-recipe.yml: writes the recipe of one issue into data/recipes.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parse, stringify } from 'yaml';
import { loadData } from '../src/lib/data.ts';
import { catalogWith, newEntries } from '../src/lib/newIngredients.ts';
import { issueFields, photoLink, recipeFromIssue, slug } from '../src/lib/issue.ts';

const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH!, 'utf8'));
const { catalog, labels } = loadData();
const icons = new Set(readdirSync('icons').map((file) => file.replace(/\.svg$/, '')));
const added = newEntries(
  (issueFields(issue.body).new_ingredients ?? '').split('\n').filter(Boolean).slice(0, 30),
  catalog,
  labels.aisles,
  issue.number,
);
Object.assign(catalog, added);
const recipe = recipeFromIssue(issue.body, issue.number, catalog, labels.categories, icons, labels.phases, labels.colors);

// Editing the issue rewrites the recipe it made before.
const read = (file: string) => parse(readFileSync(`data/recipes/${file}`, 'utf8'));
const earlier = readdirSync('data/recipes').find((file) => read(file)?.issue === issue.number);
let id = earlier?.replace(/\.yaml$/, '') ?? (slug(recipe.title.pl!) || `przepis-${issue.number}`);
if (!earlier && existsSync(`data/recipes/${id}.yaml`)) id = `${id}-${issue.number}`;
if (earlier && read(earlier).image) recipe.image = read(earlier).image;
if (earlier && !recipe.icon && read(earlier).icon) recipe.icon = read(earlier).icon;
if (earlier && !recipe.color && read(earlier).color) recipe.color = read(earlier).color;

let note = '';
const link = photoLink(issueFields(issue.body).photo);
if (link) {
  try {
    const bytes = Buffer.from(await (await fetch(link)).arrayBuffer());
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not a jpg');
    writeFileSync('photo.tmp', bytes);
    // Turns it upright, makes it smaller and drops all metadata, including location.
    execFileSync('convert', ['jpg:photo.tmp', '-auto-orient', '-resize', '1200x1200>', '-strip', '-quality', '75', `photos/${id}.jpg`]);
    recipe.image = `${id}.jpg`;
  } catch (error) {
    note = `\n\nZdjęcia nie udało się dodać. / The photo could not be added. (${(error as Error).message})`;
  } finally {
    rmSync('photo.tmp', { force: true });
  }
}

// Only what the recipe really uses goes into the catalog.
const used = new Set(recipe.parts.flatMap((part) => part.ingredients ?? []).map((item) => item.id));
const entries = Object.fromEntries(Object.entries(added).filter(([key]) => used.has(key)));
if (Object.keys(entries).length > 0) {
  const file = 'data/ingredients.yaml';
  writeFileSync(file, catalogWith(readFileSync(file, 'utf8'), entries));
}
writeFileSync(`data/recipes/${id}.yaml`, stringify(recipe, { lineWidth: 0 }));
writeFileSync(
  process.env.COMMENT_FILE!,
  `Dodane! Za kilka minut będzie w aplikacji. / Added! It will be in the app in a few minutes.\n\nhttps://gprzytula.github.io/przepisnik/recipe/${id}/\n\nCoś nie tak? Popraw to zgłoszenie. / Something wrong? Edit this issue.${note}\n`,
);
