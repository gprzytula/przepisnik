// Turns the text of a "recipe" GitHub issue into recipe data. The text is typed by
// a person and is only ever read as data.
import { QTY, stepParts, tidyQty } from './lines.ts';
import { normalize, slug } from './search.ts';
import type { CatalogEntry, Ingredient, Recipe, Text } from './types.ts';

export { slug };

const HEADINGS = {
  name: 'Nazwa / Name',
  category: 'Kategoria / Category',
  ingredients: 'Składniki / Ingredients',
  steps: 'Przygotowanie / Steps',
  servings: 'Liczba porcji / Servings',
  time: 'Czas / Time',
  source: 'Od kogo lub skąd / From whom or where',
  icon: 'Ikonka / Icon',
  color: 'Kolor ikonki / Icon colour',
  photo: 'Zdjęcie / Photo',
  new_ingredients: 'Nowe składniki / New ingredients',
  // Read so that it does not run into the answer before it.
  notes: 'Uwagi / Notes',
};

type Field = keyof typeof HEADINGS;

/** The answers of an issue form: "### Heading" followed by the text. */
export function issueFields(body: string): Partial<Record<Field, string>> {
  const fields: Partial<Record<Field, string>> = {};
  let current: Field | undefined;
  for (const line of body.split(/\r?\n/)) {
    const heading = line.startsWith('### ') ? line.slice(4).trim() : undefined;
    const field = (Object.keys(HEADINGS) as Field[]).find((key) => HEADINGS[key] === heading);
    if (field) current = field;
    else if (current) fields[current] = `${fields[current] ?? ''}${line}\n`;
  }
  for (const key of Object.keys(fields) as Field[]) {
    const value = fields[key]!.trim();
    fields[key] = value === '_No response_' ? '' : value;
  }
  return fields;
}

// The ways a unit is written, without accents.
const UNITS: Record<string, string> = {
  g: 'g', gram: 'g', gramy: 'g', gramow: 'g',
  kg: 'kg',
  ml: 'ml',
  lyzeczka: 'tsp', lyzeczki: 'tsp', lyzeczek: 'tsp', tsp: 'tsp',
  lyzka: 'tbsp', lyzki: 'tbsp', lyzek: 'tbsp', tbsp: 'tbsp',
  szklanka: 'cup', szklanki: 'cup', szklanek: 'cup', 'szkl.': 'cup', cup: 'cup', cups: 'cup',
  szt: 'pcs', 'szt.': 'pcs', sztuka: 'pcs', sztuki: 'pcs', sztuk: 'pcs', pcs: 'pcs',
  zabek: 'clove', zabki: 'clove', zabkow: 'clove', clove: 'clove', cloves: 'clove',
  glowka: 'head', glowki: 'head', glowek: 'head', head: 'head', heads: 'head',
  szczypta: 'pinch', szczypty: 'pinch', pinch: 'pinch',
  puszka: 'can', puszki: 'can', puszek: 'can', can: 'can',
  sloiczek: 'jar', sloiczki: 'jar', sloiczkow: 'jar', jar: 'jar', 'small jar': 'jar',
  kostka: 'block', kostki: 'block', kostek: 'block', block: 'block',
  peczek: 'bunch', peczki: 'bunch', peczkow: 'bunch', bunch: 'bunch',
  'opak.': 'pack', opakowanie: 'pack', opakowania: 'pack', pack: 'pack', packs: 'pack',
};

/**
 * "mąka pszenna 3/4 szklanki" or "2 łyżki sosu" become a catalog ingredient when
 * the name is exactly one of the catalog. Anything else is kept as typed.
 */
export function ingredientLine(line: string, catalog: Record<string, CatalogEntry>): Ingredient {
  const typed = line.replace(/^\s*[-*•]\s*/, '').trim().slice(0, 200);
  const tidy = typed.replace(/(\d),(\d)/g, '$1.$2').replace(/\d*\s*[¼⅓½⅔¾]/g, (part) => ` ${tidyQty(part)}`).trim();
  const amount = new RegExp(`(?:^|\\s)(${QTY})\\s*(small jar|[^\\d\\s]+)?(?=\\s|$)`).exec(tidy);
  const unit = amount?.[2] ? UNITS[normalize(amount[2])] : undefined;
  // A number without a known unit means pieces: "2 jajka", "marchew 1".
  const rest = amount
    ? tidy.slice(0, amount.index) + ' ' + (unit ? '' : (amount[2] ?? '')) + tidy.slice(amount.index + amount[0].length)
    : tidy;
  const find = (words: string) => {
    const name = normalize(words).replace(/[,:;–-]+/g, ' ').replace(/\s+/g, ' ').trim();
    return Object.keys(catalog).find((key) =>
      Object.values(catalog[key].name).some((known) => normalize(known) === name),
    );
  };
  let id = find(rest);
  let used = unit ?? 'pcs';
  // "1 kostka rosołowa": the word that looks like a unit belongs to the name.
  if (!id && amount && unit) {
    id = find(tidy.slice(0, amount.index) + ' ' + amount[2] + tidy.slice(amount.index! + amount[0].length));
    if (id) used = 'pcs';
  }
  const asTyped = { text: { pl: typed } } as Ingredient;
  if (!id) return asTyped;
  if (!amount) return { id };

  // An ingredient added in the form has no weights yet; its amount is still kept.
  const weighed = used === 'g' || used === 'kg' || catalog[id].grams[used] !== undefined || catalog[id].added !== undefined;
  if (!weighed) return asTyped;
  const qty = /^\d+(\.\d+)?$/.test(amount[1]) ? Number(amount[1]) : amount[1];
  return { id, qty, unit: used };
}

/** A guess from the words of a step; the owner can correct it in the file. */
function phaseOf(step: string): string {
  const text = normalize(step);
  if (/smaz|\bfry|saute/.test(text)) return 'fry';
  if (/piekarnik|upiec|\bpiec|\bbake/.test(text)) return 'bake';
  if (/odstaw|chlodz|marynuj|\brest\b|marinate|chill for/.test(text)) return 'rest';
  if (/gotu|gotow|zagot|\bboil|\bcook|simmer/.test(text)) return 'cook';
  if (/podaw|podac|\bserve/.test(text)) return 'serve';
  return 'prep';
}

function minutesOf(text: string): number | undefined {
  const hours = /(\d+)\s*(?:h|godz)/i.exec(text);
  const minutes = /(\d+)\s*min/i.exec(text) ?? (hours ? null : /^\s*(\d+)\s*$/.exec(text));
  const total = Number(hours?.[1] ?? 0) * 60 + Number(minutes?.[1] ?? 0);
  return total > 0 ? total : undefined;
}

const lines = (text = '') => text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 60);

/** The GitHub address of a picture attached to the issue, if there is one. */
export const photoLink = (text = '') =>
  /https:\/\/github\.com\/user-attachments\/assets\/[0-9a-f-]+/.exec(text)?.[0];

export function recipeFromIssue(
  body: string,
  issue: number,
  catalog: Record<string, CatalogEntry>,
  categories: Record<string, Text>,
  icons: Set<string> = new Set(),
  phases: Record<string, Text> = {},
  colors: Record<string, Text> = {},
): Omit<Recipe, 'id'> {
  const fields = issueFields(body);
  const title = fields.name?.replace(/\s+/g, ' ').slice(0, 100);
  if (!title) throw new Error('Brak nazwy. / The name is missing.');
  const ingredients = lines(fields.ingredients).map((line) => ingredientLine(line, catalog));
  if (ingredients.length === 0) throw new Error('Brak składników. / The ingredients are missing.');

  // The id or its name in either language: "przetwory", "preserve (przetwory)".
  const typed = normalize(fields.category?.trim().split(/[\s(]+/)[0] ?? '');
  const category = Object.keys(categories).find((id) =>
    [id, categories[id].pl, categories[id].en?.split(' ')[0]].some((word) => word && normalize(word) === typed),
  );
  if (!category) throw new Error(`Nieznana kategoria. / Unknown category: "${fields.category ?? ''}"`);
  // Only a name of an existing icon; anything else typed there is ignored.
  const icon = fields.icon?.toLowerCase();
  // The id or its name in either language; without an icon there is nothing to colour.
  const shade = normalize(fields.color ?? '');
  const color = Object.keys(colors).find((id) =>
    [id, colors[id].pl, colors[id].en].some((known) => known && normalize(known) === shade),
  );
  const servings = Number(/\d+/.exec(fields.servings ?? '')?.[0] ?? 0);
  const minutes = minutesOf(fields.time ?? '');
  const steps = lines(fields.steps).map((line) => {
    const text = line.replace(/^(\d+[.)]|[-*•])\s*/, '').slice(0, 500);
    // "[smażenie] ..." names the phase; otherwise it is guessed from the words.
    const chosen = stepParts(text);
    const word = normalize(chosen.phase);
    const phase = Object.keys(phases).find((id) =>
      [id, phases[id].pl, phases[id].en].some((known) => known && normalize(known) === word),
    );
    return phase && chosen.text
      ? { phase, text: { pl: chosen.text } }
      : { phase: phaseOf(text), text: { pl: text } };
  });
  // The household rule: frying takes a spoon of oil unless oil is already listed.
  const oil = steps.some((step) => step.phase === 'fry') && !ingredients.some(({ id }) => id === 'oil');

  return {
    title: { pl: title },
    category,
    ...(icon && icons.has(icon) && { icon }),
    ...(color && { color }),
    issue,
    ...(servings > 0 && servings <= 100 && { servings }),
    ...(minutes && { time: { total: minutes } }),
    ...(fields.source && { source: fields.source.replace(/\s+/g, ' ').slice(0, 100) }),
    parts: [{ ingredients }, ...(oil ? [{ type: 'frying' }] : [])],
    ...(steps.length > 0 && { steps }),
  };
}
