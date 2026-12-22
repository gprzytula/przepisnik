// Amounts inside the text of a step, written {1/2 tbsp}, so they can follow the servings.
import { QTY } from './lines.ts';
import type { Unit } from './types.ts';

export interface Amount {
  qty: string;
  unit: string;
}

/** The text cut at its amounts. Braces that do not hold an amount stay part of the text. */
export function textPieces(text: string, units: Record<string, Unit>): (string | Amount)[] {
  const pieces: (string | Amount)[] = [];
  let end = 0;
  for (const found of text.matchAll(new RegExp(String.raw`\{(${QTY}) (\w+)\}`, 'g'))) {
    const [whole, qty, unit] = found;
    if (!Object.hasOwn(units, unit)) continue;
    if (found.index > end) pieces.push(text.slice(end, found.index));
    pieces.push({ qty, unit });
    end = found.index + whole.length;
  }
  if (end < text.length) pieces.push(text.slice(end));
  return pieces;
}
