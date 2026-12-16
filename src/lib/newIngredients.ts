// An ingredient the catalog does not have, described in the "add" form. Like the
// ingredients and steps it is one line of text: "kalafior | cauliflower | vegetables | 25".
import { stringify } from 'yaml';
import { normalize, slug } from './search.ts';
import type { CatalogEntry, Text } from './types.ts';

export interface NewIngredient {
  pl: string;
  en: string;
  aisle: string;
  kcal: string;
}

const tidy = (text = '') => text.replace(/[|\s]+/g, ' ').trim().slice(0, 60);

export const newText = ({ pl, en, aisle, kcal }: NewIngredient) =>
  [pl, en, aisle, kcal].map(tidy).join(' | ');

export function newParts(line: string): NewIngredient {
  const [pl, en, aisle, kcal] = line.split('|').map(tidy);
  return { pl: pl ?? '', en: en ?? '', aisle: aisle ?? '', kcal: kcal ?? '' };
}

/**
 * Catalog entries for the lines of one issue. A name the catalog already has is
 * skipped, so nothing typed here changes what other recipes use. Only entries
 * made by the same issue are written again.
 */
export function newEntries(
  lines: string[],
  catalog: Record<string, CatalogEntry>,
  aisles: Record<string, Text>,
  issue: number,
): Record<string, CatalogEntry> {
  const made: Record<string, CatalogEntry> = {};
  for (const line of lines) {
    const { pl, en, aisle, kcal } = newParts(line);
    if (!pl || !en) continue;
    const names = [pl, en].map(normalize);
    const same = Object.entries({ ...catalog, ...made }).filter(
      ([, entry]) => !entry.custom && Object.values(entry.name).some((name) => names.includes(normalize(name))),
    );
    if (same.some(([, entry]) => entry.added !== issue)) continue;
    let id = same[0]?.[0];
    if (!id) {
      const base = slug(en) || slug(pl) || `added-${issue}`;
      id = base;
      for (let n = 2; Object.hasOwn(catalog, id) || Object.hasOwn(made, id); n++) id = `${base}-${n}`;
    }
    const section = Object.keys(aisles).find((key) =>
      [key, aisles[key].pl, aisles[key].en].some((word) => word && normalize(word) === normalize(aisle)),
    );
    const number = /^\d+([.,]\d+)?$/.test(kcal) ? Number(kcal.replace(',', '.')) : undefined;
    made[id] = {
      name: { pl, en },
      ...(number !== undefined && number <= 900 && { kcal: number }),
      grams: {},
      aisle: section ?? 'other',
      added: issue,
    };
  }
  return made;
}

const HEADING = '# --- added through the app ---';

/** The catalog file with these entries in it; everything else stays as it was. */
export function catalogWith(file: string, entries: Record<string, CatalogEntry>): string {
  const lines = file.replace(/\s+$/, '').split(/\r?\n/);
  for (const [id, entry] of Object.entries(entries)) {
    const line = `${id}: ${stringify(entry, { collectionStyle: 'flow', lineWidth: 0 }).trim()}`;
    const at = lines.findIndex((old) => old.startsWith(`${id}:`));
    if (at >= 0) lines[at] = line;
    else {
      if (!lines.includes(HEADING)) lines.push('', HEADING);
      lines.push(line);
    }
  }
  return `${lines.join('\n')}\n`;
}
