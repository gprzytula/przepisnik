// What is ticked off while cooking, kept on the phone until cooking is finished.

const KEY = 'cooking';

/** Ticks nobody has touched for this long are from an earlier meal. */
const FORGET_AFTER = 3 * 24 * 60 * 60 * 1000;

export interface Cooking {
  /** Servings, or the multiplier of a recipe without them. */
  amount: number;
  ticks: string[];
  /** Index of the step shown in cooking mode, once it was opened. */
  step?: number;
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
        Array.isArray(one?.ticks) &&
        (one.ticks.length > 0 || Number.isInteger(one.step)) &&
        one.amount > 0 &&
        now - one.at < FORGET_AFTER,
    ),
  );
}

/** Replaces what is known about one recipe. Without ticks and a step it is not being cooked. */
export function withCooking(
  saved: Saved,
  id: string,
  amount: number,
  ticks: string[],
  now: number,
  step?: number,
): Saved {
  const { [id]: _, ...others } = saved;
  if (ticks.length === 0 && step === undefined) return others;
  return { ...others, [id]: { amount, ticks, ...(step !== undefined && { step }), at: now } };
}

/** The step to open: where cooking was left, or else the first one not ticked off. */
export function stepToOpen(left: number | undefined, done: boolean[]): number {
  if (left !== undefined && done[left] === false) return left;
  const next = done.indexOf(false);
  return next === -1 ? done.length - 1 : next;
}

/** Everything being cooked, the last touched first. */
export function allCooking(): (Cooking & { id: string })[] {
  try {
    return Object.entries(readCooking(localStorage.getItem(KEY), Date.now()))
      .map(([id, one]) => ({ id, ...one }))
      .sort((a, b) => b.at - a.at);
  } catch {}
  return [];
}

export function loadCooking(id: string): Cooking | undefined {
  return allCooking().find((one) => one.id === id);
}

export function saveCooking(id: string, amount: number, ticks: string[], step?: number) {
  try {
    const now = Date.now();
    const saved = readCooking(localStorage.getItem(KEY), now);
    localStorage.setItem(KEY, JSON.stringify(withCooking(saved, id, amount, ticks, now, step)));
  } catch {}
}
