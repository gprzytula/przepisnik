// One ingredient or step of the "add" form is one line of text, so the same text
// goes to GitHub, into the shared message and into the phone's draft.

export const QTY = String.raw`\d+(?:\.\d+)?(?:\/\d+)?(?:-\d+(?:\.\d+)?(?:\/\d+)?)?`;

const FRACTIONS: Record<string, [number, number]> = {
  '¼': [1, 4],
  '⅓': [1, 3],
  '½': [1, 2],
  '⅔': [2, 3],
  '¾': [3, 4],
};

/** "1,5", "½", "1 1/2" or "2 - 3" written the way a line is read; "" stays "". */
export function tidyQty(typed: string): string | undefined {
  const qty = typed
    .trim()
    .replace(/,/g, '.')
    .replace(/(\d*)\s*([¼⅓½⅔¾])/g, (_, whole, part) => {
      const [top, bottom] = FRACTIONS[part];
      return whole ? String(Math.round((Number(whole) + top / bottom) * 100) / 100) : `${top}/${bottom}`;
    })
    .replace(/(\d+)\s+(\d+)\/(\d+)/g, (_, whole, top, bottom) => String(Math.round((Number(whole) + top / bottom) * 100) / 100))
    .replace(/\s*[-–]\s*/, '-');
  return qty === '' || new RegExp(`^(?:${QTY})$`).test(qty) ? qty : undefined;
}

export const ingredientText = (name: string, qty: string, unit: string) =>
  [name.replace(/\s+/g, ' ').trim(), qty, qty ? unit : ''].filter(Boolean).join(' ');

/** A line split back into the fields; anything unusual stays whole in the name. */
export function ingredientParts(line: string, units: string[]) {
  const found = new RegExp(`^(.+?) (${QTY})(?: (small jar|\\S+))?$`).exec(line);
  if (!found || (found[3] && !units.includes(found[3]))) return { name: line, qty: '', unit: '' };
  return { name: found[1], qty: found[2], unit: found[3] ?? '' };
}

export const stepText = (phase: string, text: string) => `[${phase}] ${text.replace(/\s+/g, ' ').trim()}`;

export function stepParts(line: string) {
  const found = /^\[([^\]]*)\]\s*(.*)$/.exec(line);
  return found ? { phase: found[1], text: found[2] } : { phase: '', text: line };
}
