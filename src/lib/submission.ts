/** A recipe typed into the form, before the owner adds it to the app. */
export interface Submission {
  name: string;
  name_en?: string;
  category: string;
  ingredients: string;
  /** Descriptions of ingredients the catalog does not have. */
  new_ingredients?: string;
  steps: string;
  servings: string;
  time: string;
  source: string;
  icon: string;
  color?: string;
  notes: string;
  notes_en?: string;
}

/** The message that is shared. Headings let a person or an assistant read it. */
export function submissionText(recipe: Submission): string {
  const fields: [string, string | undefined][] = [
    ['Nazwa po angielsku / Name in English', recipe.name_en],
    ['Kategoria / Category', recipe.category],
    ['Porcje / Servings', recipe.servings],
    ['Czas w minutach / Time in minutes', recipe.time],
    ['Od kogo / From', recipe.source],
    ['Ikonka / Icon', recipe.icon],
    ['Kolor ikonki / Icon colour', recipe.color],
    ['Składniki / Ingredients', recipe.ingredients],
    ['Nowe składniki / New ingredients', recipe.new_ingredients],
    ['Przygotowanie / Steps', recipe.steps],
    ['Uwagi / Notes', recipe.notes],
    ['Uwagi po angielsku / Notes in English', recipe.notes_en],
  ];
  const filled = fields
    .filter((field): field is [string, string] => Boolean(field[1]?.trim()))
    .map(([label, value]) => `${label}:\n${value.trim()}`);
  return [`Przepis / Recipe: ${recipe.name.trim()}`, ...filled].join('\n\n');
}
