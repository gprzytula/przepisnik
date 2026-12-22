// What is ticked off while cooking, kept on the phone until cooking is finished.

const KEY = 'cooking';

/** Ticks nobody has touched for this long are from an earlier meal. */
const FORGET_AFTER = 3 * 24 * 60 * 60 * 1000;

export interface Cooking {
  /** Servings, or the multiplier of a recipe without them. */
  amount: number;
  ticks: string[];
  /** When it last changed. */
  at: number;
}

type Saved = Record<string, Cooking>;

/** The saved text as recipes being cooked, without broken and forgotten ones. */
export function readCooking(text: string | null, now: number): Saved {
  let saved: unknown;
  try {
    saved = JSON.parse(text ?? '');
  } catch {}
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(
    Object.entries(saved as Saved).filter(
      ([, one]) =>
        Array.isArray(one?.ticks) && one.ticks.length > 0 && one.amount > 0 && now - one.at < FORGET_AFTER,
    ),
  );
}

/** Replaces what is known about one recipe. Without ticks it is not being cooked. */
export function withCooking(saved: Saved, id: string, amount: number, ticks: string[], now: number): Saved {
  const { [id]: _, ...others } = saved;
  return ticks.length > 0 ? { ...others, [id]: { amount, ticks, at: now } } : others;
}

export function loadCooking(id: string): Cooking | undefined {
  try {
    const saved = readCooking(localStorage.getItem(KEY), Date.now());
    return Object.hasOwn(saved, id) ? saved[id] : undefined;
  } catch {}
  return undefined;
}

export function saveCooking(id: string, amount: number, ticks: string[]) {
  try {
    const now = Date.now();
    const saved = readCooking(localStorage.getItem(KEY), now);
    localStorage.setItem(KEY, JSON.stringify(withCooking(saved, id, amount, ticks, now)));
  } catch {}
}
