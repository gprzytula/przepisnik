// Turns the text of a "recipe" GitHub issue into recipe data. The text is typed by
// a person and is only ever read as data.
import { groupParts, lineExtras, QTY, stepParts, tidyQty } from './lines.ts';
import { normalize, slug } from './search.ts';
import type { CatalogEntry, Ingredient, Part, Recipe, Text } from './types.ts';

export { slug };

const HEADINGS = {
  name: 'Nazwa / Name',
  name_en: 'Nazwa po angielsku / Name in English',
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
  notes: 'Uwagi / Notes',
  notes_en: 'Uwagi po angielsku / Notes in English',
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
  const { optional, rest, bare, note, noteEn } = lineExtras(typed);
  const extra = optional ? { optional } : {};
  const whole = catalogLine(rest, catalog);
  if (whole) return { ...whole, ...extra };
  const noted = (note || noteEn) && catalogLine(bare, catalog);
  if (noted) return { ...noted, note: { ...(note && { pl: note }), ...(noteEn && { en: noteEn }) }, ...extra };
  return { text: { pl: typed } } as Ingredient;
}

/** The catalog ingredient a line without note means, if there is one. */
function catalogLine(typed: string, catalog: Record<string, CatalogEntry>): Ingredient | undefined {
  const tidy = typed.replace(/(\d),(\d)/g, '$1.$2').replace(/\d*\s*[¼⅓½⅔¾]/g, (part) => ` ${tidyQty(part)}`).trim();
  const amount = new RegExp(`(?:^|\\s)(${QTY})\\s*(small jar|[^\\d\\s]+)?(?=\\s|$)`).exec(tidy);
  const unit = amount?.[2] ? UNITS[normalize(amount[2])] : undefined;
  // A number without a known unit means pieces: "2 jajka", "marchew 1".
  const rest = amount
    ? tidy.slice(0, amount.index) + ' ' + (unit ? '' : (amount[2] ?? '')) + tidy.slice(amount.index + amount[0].length)
    : tidy;
  const find = (words: string) => {
    const name = normalize(words).replace(/[,:;–-]+/g, ' ').replace(/\s+/g, ' ').trim();
    // A typed line of another recipe is not a catalog ingredient.
    return Object.keys(catalog).find((key) =>
      !catalog[key].custom && Object.values(catalog[key].name).some((known) => normalize(known) === name),
    );
  };
  let id = find(rest);
  let used = unit ?? 'pcs';
  // "1 kostka rosołowa": the word that looks like a unit belongs to the name.
  if (!id && amount && unit) {
    id = find(tidy.slice(0, amount.index) + ' ' + amount[2] + tidy.slice(amount.index! + amount[0].length));
    if (id) used = 'pcs';
  }
  if (!id) return undefined;
  if (!amount) return { id };

  // An ingredient added in the form has no weights yet; its amount is still kept.
  const weighed = used === 'g' || used === 'kg' || catalog[id].grams[used] !== undefined || catalog[id].added !== undefined;
  if (!weighed) return undefined;
  const qty = /^\d+(\.\d+)?$/.test(amount[1]) ? Number(amount[1]) : amount[1];
  return { id, qty, unit: used };
}

/** A guess from the words of a step; the owner can correct it in the file. */
function phaseOf(step: string): string {
  const text = normalize(step);
  if (/smaz|\bfry|saute/.test(text)) return 'fry';
  // Not "pieczarki" (mushrooms) or "pieczywo" (bread).
  if (/piekarnik|upiec|\bpiec(?!zar|zyw)|\bbake/.test(text)) return 'bake';
  if (/odstaw|chlodz|marynuj|\brest\b|marinate|chill for/.test(text)) return 'rest';
  // Not "przygotuj" (prepare) or "gotowe" (ready).
  if (/(?<!przy)got(?:u|ow(?!(?:y|e|a|ych|ym)\b))|\bboil|\bcook|simmer/.test(text)) return 'cook';
  if (/podaw|podac|\bserve/.test(text)) return 'serve';
  return 'prep';
}

function minutesOf(text: string): number | undefined {
  const hours = /(\d+(?:[.,/]\d+)?)\s*(?:h|godz)/i.exec(text);
  const minutes = /(\d+)\s*min/i.exec(text) ?? (hours ? null : /^\s*(\d+)\s*$/.exec(text));
  // "2", "1,5" or "1/2".
  const [top, bottom = '1'] = (hours?.[1] ?? '0').replace(',', '.').split('/');
  const total = Math.round((Number(top) / Number(bottom)) * 60) + Number(minutes?.[1] ?? 0);
  return total > 0 && Number.isFinite(total) ? total : undefined;
}

const lines = (text = '') => text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 80);

/** Ingredient lines, split into parts at the lines that name a group. */
function partsOf(typed: string[], catalog: Record<string, CatalogEntry>): Part[] {
  const parts: { name?: Text; ingredients: Ingredient[] }[] = [{ ingredients: [] }];
  for (const line of typed) {
    const group = groupParts(line.replace(/^\s*(?:[-*•]|#+)\s*/, ''));
    if (group) {
      const pl = group.pl.slice(0, 80);
      const en = group.en.slice(0, 80);
      parts.push({ name: { ...(pl && { pl }), ...(en && { en }) }, ingredients: [] });
    } else parts.at(-1)!.ingredients.push(ingredientLine(line, catalog));
  }
  return parts.filter((part) => part.ingredients.length > 0);
}

const oneLine = (text = '', length = 100) => text.replace(/\s+/g, ' ').trim().slice(0, length);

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
  const title = oneLine(fields.name);
  const titleEn = oneLine(fields.name_en);
  if (!title) throw new Error('Brak nazwy. / The name is missing.');
  const parts = partsOf(lines(fields.ingredients), catalog);
  const ingredients = parts.flatMap((part) => part.ingredients!);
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
    // A list mark or number, but not the start of a number such as "1.5".
    const typed = line.replace(/^(\d+[.)](?!\d)|[-*•])\s*/, '');
    // "[smażenie] ..." names the phase; otherwise it is guessed from the words.
    const chosen = stepParts(typed);
    const en = chosen.en?.slice(0, 500);
    const word = normalize(chosen.phase);
    const phase = Object.keys(phases).find((id) =>
      [id, phases[id].pl, phases[id].en].some((known) => known && normalize(known) === word),
    );
    // Without a known phase, whatever is in the brackets stays part of the text.
    const known = phase && chosen.text;
    const pl = (known ? chosen.text : typed.split('||')[0].trim()).slice(0, 500);
    return { phase: known ? phase : phaseOf(pl), text: { pl, ...(en && { en }) } };
  });
  // The household rule: frying takes a spoon of oil unless oil is already listed.
  const oil = steps.some((step) => step.phase === 'fry') && !ingredients.some(({ id }) => id === 'oil');

  const notes = fields.notes?.slice(0, 1000);
  const notesEn = fields.notes_en?.slice(0, 1000);

  return {
    title: { pl: title, ...(titleEn && { en: titleEn }) },
    category,
    ...(icon && icons.has(icon) && { icon }),
    ...(color && { color }),
    issue,
    ...(servings > 0 && servings <= 100 && { servings }),
    ...(minutes && { time: { total: minutes } }),
    ...(fields.source && { source: fields.source.replace(/\s+/g, ' ').slice(0, 100) }),
    parts: [...parts, ...(oil ? [{ type: 'frying' }] : [])],
    ...(steps.length > 0 && { steps }),
    ...((notes || notesEn) && { notes: { ...(notes && { pl: notes }), ...(notesEn && { en: notesEn }) } }),
  };
}
