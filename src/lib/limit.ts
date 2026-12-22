// The optional daily calorie limit from the settings, kept only on the phone.
const KEY = 'kcal-limit';

/** "2500", "2 500" or "2,500 kcal" as a number; undefined, so no limit, for anything else. */
export function readLimit(text: string | null | undefined): number | undefined {
  const digits = (text ?? '').replace(/(?<=\d)[\s.,](?=\d{3}(?!\d))/g, '').match(/^\s*(\d+)/)?.[1];
  const limit = Number(digits);
  return limit > 0 && limit <= 20_000 ? limit : undefined;
}

export function loadLimit(): number | undefined {
  try {
    return readLimit(localStorage.getItem(KEY));
  } catch {
    return undefined;
  }
}

export function saveLimit(limit: number | undefined) {
  try {
    if (limit === undefined) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(limit));
  } catch {}
}
