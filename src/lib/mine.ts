// Favourites, "cooked on" days and private notes, kept only on the phone.
import { dayAfter, isDay } from './days.ts';

const KEY = 'mine';

/** A meal cooked this many days ago or less is not suggested by "surprise me". */
const RECENT_DAYS = 14;

export interface Own {
  favourite?: true;
  /** Days it was cooked on, the last one first. */
  cooked?: string[];
  note?: string;
}

/** By recipe id, only for recipes there is something to remember about. */
export type Mine = Record<string, Own>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What was saved, or is in a backup file, without anything broken or empty. */
export function cleanMine(saved: unknown): Mine {
  if (!isObject(saved)) return {};
  return Object.fromEntries(
    Object.entries(saved).flatMap(([id, own]) => {
      if (!isObject(own)) return [];
      const cooked = Array.isArray(own.cooked) ? [...new Set(own.cooked.filter(isDay))].sort().reverse() : [];
      const clean: Own = {
        ...(own.favourite === true && { favourite: true as const }),
        ...(cooked.length > 0 && { cooked }),
        ...(typeof own.note === 'string' && own.note.trim() && { note: own.note }),
      };
      return Object.keys(clean).length > 0 ? [[id, clean]] : [];
    }),
  );
}

export const withOwn = (mine: Mine, id: string, change: Own): Mine =>
  cleanMine({ ...mine, [id]: { ...mine[id], ...change } });

export const favourites = (mine: Mine) => Object.keys(mine).filter((id) => mine[id].favourite);

export function cookedLately(mine: Mine, today: string): string[] {
  const since = dayAfter(today, -RECENT_DAYS);
  return Object.keys(mine).filter((id) => mine[id].cooked?.some((day) => day >= since));
}

/** Both together: nothing of either is lost, so a backup can be restored twice. */
export function mergeMine(ours: Mine, other: Mine): Mine {
  const merged: Mine = { ...ours };
  for (const [id, theirs] of Object.entries(other)) {
    const own = ours[id] ?? {};
    const [a = '', b = ''] = [own.note, theirs.note];
    merged[id] = {
      favourite: own.favourite ?? theirs.favourite,
      cooked: [...(own.cooked ?? []), ...(theirs.cooked ?? [])],
      note: a.includes(b) ? a : b.includes(a) ? b : `${a}\n${b}`,
    };
  }
  return cleanMine(merged);
}

export function loadMine(): Mine {
  try {
    return cleanMine(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return {};
  }
}

export function saveMine(mine: Mine): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(mine));
    return true;
  } catch {
    return false;
  }
}

/** Changes what is known about one recipe. */
export const changeOwn = (id: string, change: Own) => saveMine(withOwn(loadMine(), id, change));

export const markCooked = (id: string, day: string) =>
  changeOwn(id, { cooked: [...(loadMine()[id]?.cooked ?? []), day] });
