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

const squash = (text: string) => text.replace(/\s+/g, ' ').trim();
// "|" and brackets divide a line, so they are not kept inside a note or a group name.
const plain = (text: string) => squash(text.replace(/[|()]/g, ' '));
const both = (pl: string, en: string) => (plain(en) ? `${plain(pl)} | ${plain(en)}` : plain(pl));

export interface Extra {
  note?: string;
  noteEn?: string;
  optional?: boolean;
}

/** "skyr 300 g (note | English note) (opcjonalnie)" */
export function ingredientText(name: string, qty: string, unit: string, { note = '', noteEn = '', optional }: Extra = {}) {
  const extra = both(note, noteEn);
  return [squash(name), qty, qty ? unit : '', extra && `(${extra})`, optional ? '(opcjonalnie)' : '']
    .filter(Boolean)
    .join(' ');
}

const OPTIONAL = /\s*\((?:opcjonalnie|optional)\)$/i;
const NOTE = /\s*\(([^()]*)\)$/;

/** Takes "(opcjonalnie)" and then "(a note)" off the end of a line. */
export function lineExtras(line: string) {
  const optional = OPTIONAL.test(line);
  const rest = line.replace(OPTIONAL, '');
  const found = NOTE.exec(rest);
  const [note = '', noteEn = ''] = (found?.[1] ?? '').split('|').map(squash);
  return { optional, rest, bare: found ? rest.slice(0, found.index) : rest, note, noteEn };
}

/**
 * A line split back into the fields; anything unusual stays whole in the name.
 * `isName` keeps a catalog name that ends in brackets, e.g. "curd cheese (twaróg)".
 */
export function ingredientParts(line: string, units: string[], isName: (name: string) => boolean = () => false) {
  const { optional, rest, bare, note, noteEn } = lineExtras(line);
  const noted = !isName(rest) && (note || noteEn);
  const body = noted ? bare : rest;
  const extra = { ...(noted && { note, noteEn }), ...(optional && { optional }) };
  const found = new RegExp(`^(.+?) (${QTY})(?: (small jar|\\S+))?$`).exec(body);
  if (!found || (found[3] && !units.includes(found[3]))) return { name: body, qty: '', unit: '', ...extra };
  return { name: found[1], qty: found[2], unit: found[3] ?? '', ...extra };
}

/** A line ending in a colon starts a group: "Sos | Sauce:". */
export const groupText = (pl: string, en = '') => `${both(pl, en).replace(/:+$/, '')}:`;

export function groupParts(line: string) {
  if (!line.endsWith(':')) return undefined;
  const [pl = '', en = ''] = line.slice(0, -1).split('|').map(squash);
  return pl || en ? { pl, en } : undefined;
}

/** "[phase] text || English text" */
export const stepText = (phase: string, text: string, en = '') =>
  `[${phase}] ${squash(text)}${squash(en) ? ` || ${squash(en)}` : ''}`;

export function stepParts(line: string) {
  const found = /^\[([^\]]*)\]\s*(.*)$/.exec(line);
  const [text, ...english] = (found ? found[2] : line).split('||');
  const en = squash(english.join(' '));
  return { phase: found ? found[1] : '', text: text.trim(), ...(en && { en }) };
}
