/** A recipe typed into the form, before the owner adds it to the app. */
export interface Submission {
  name: string;
  category: string;
  ingredients: string;
  steps: string;
  servings: string;
  time: string;
  source: string;
  icon: string;
  notes: string;
}

/** The message that is shared. Headings let a person or an assistant read it. */
export function submissionText(recipe: Submission): string {
  const fields: [string, string][] = [
    ['Kategoria / Category', recipe.category],
    ['Porcje / Servings', recipe.servings],
    ['Czas w minutach / Time in minutes', recipe.time],
    ['Od kogo / From', recipe.source],
    ['Ikonka / Icon', recipe.icon],
    ['Składniki / Ingredients', recipe.ingredients],
    ['Przygotowanie / Steps', recipe.steps],
    ['Uwagi / Notes', recipe.notes],
  ];
  const filled = fields
    .filter(([, value]) => value.trim())
    .map(([label, value]) => `${label}:\n${value.trim()}`);
  return [`Przepis / Recipe: ${recipe.name.trim()}`, ...filled].join('\n\n');
}
