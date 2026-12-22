// Days as text, "2026-12-22", in the phone's own time zone.
import type { Text } from './types.ts';

export function dayOf(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The day so many days later. Noon, so a clock change cannot move it to another day. */
export function dayAfter(day: string, days: number): string {
  const date = new Date(`${day}T12:00`);
  date.setDate(date.getDate() + days);
  return dayOf(date);
}

export const isDay = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  dayAfter(value, 0) === value;

export function dayName(day: string, lang: keyof Text, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(lang === 'pl' ? 'pl' : 'en-GB', options).format(new Date(`${day}T12:00`));
}

/** "today", "tomorrow", or the weekday, and the date. */
export function planDay(day: string, today: string, lang: keyof Text): string {
  const date = dayName(day, lang, { day: 'numeric', month: 'short' });
  const near = [
    { pl: 'dzisiaj', en: 'today' },
    { pl: 'jutro', en: 'tomorrow' },
  ].find((_, i) => dayAfter(today, i) === day);
  return `${near ? near[lang] : dayName(day, lang, { weekday: 'long' })}, ${date}`;
}
