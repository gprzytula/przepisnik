import type { Line } from './shopping.ts';
import type { Text } from './types.ts';

/*
 * Shopka is our shopping app at the same address, so both apps see the same storage of the phone.
 * The list is left there as plain text, one thing per line, and Shopka asks before adding it.
 */
export const SHOPKA_KEY = 'shopka.inbox';
export const SHOPKA_URL = '/shopka/#/inbox';

const WORDS = {
  pcs: { pl: 'szt.', en: 'pcs' },
  more: { pl: 'i więcej', en: 'and more' },
  optional: { pl: 'opcjonalnie', en: 'optional' },
  home: { pl: 'sprawdź w domu', en: 'check at home' },
};

/**
 * "mleko 250 ml", "jajko 4 szt.", "kumin (2 łyżeczki, sprawdź w domu)". Shopka counts grams, millilitres and
 * pieces, so other units go in the note, as `shown`. A range or a part is rounded up: that much is to be bought.
 */
export function shopkaLine(
  name: string,
  { amount, more, optional }: Pick<Line, 'amount' | 'more' | 'optional'>,
  shown: string,
  atHome: boolean,
  lang: keyof Text,
): string {
  const word = (key: keyof typeof WORDS) => WORDS[key][lang];
  const max = amount && Math.ceil(amount.range.max * (amount.unit === 'kg' ? 1000 : 1) - 0.01);
  const size =
    amount &&
    { g: `${max} g`, kg: `${max} g`, ml: `${max} ml`, pcs: `${max} ${word('pcs')}` }[amount.unit];
  const notes = [!size && shown, more && word('more'), optional && word('optional'), atHome && word('home')].filter(Boolean);
  return [name, size, notes.length && `(${notes.join(', ')})`].filter(Boolean).join(' ');
}
