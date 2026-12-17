// Who a recipe is from. Names listed in labels.yaml get their link and filter;
// any other name, for example typed in the add form, is shown as written.
import { normalize, slug } from './search.ts';
import type { Labels, Recipe, Source, Text } from './types.ts';

export function sourceOf({ source }: Recipe, known: Labels['sources']): (Source & { id: string }) | undefined {
  if (!source) return undefined;
  const text: Text = typeof source === 'string' ? { pl: source, en: source } : source;
  const names = [text.pl, text.en].filter((name): name is string => Boolean(name)).map(normalize);
  const id = Object.keys(known).find((key) =>
    [known[key].pl, known[key].en].some((name) => name && names.includes(normalize(name))),
  );
  return id ? { id, ...known[id] } : { id: slug(names[0]), ...text };
}
