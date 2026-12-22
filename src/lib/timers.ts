// Kitchen timers: what is saved on the phone and how it is shown. The bar itself is in timerBar.ts.
import type { Text } from './types.ts';

const MINUTE = 60 * 1000;

/** Longer waits (pickles overnight) get no timer: it only rings while the app is open. */
export const LONGEST_TIMER = 180;

/** How long a finished timer keeps ringing if nobody stops it. */
export const RING_FOR = 2 * MINUTE;

/** A finished timer nobody has touched for this long is from an earlier meal. */
const FORGET_AFTER = 180 * MINUTE;

export interface Timer {
  /** `<recipe>/<step index>`: a step has at most one timer. */
  id: string;
  title: Text;
  /** When it rings, so that it is right after the page was closed or asleep. */
  end: number;
}

export const timerId = (recipe: string, step: number) => `${recipe}/${step}`;

/** The recipe and the step number, as shown, of a timer. */
export function timerStep({ id }: Timer): { recipe: string; number: number } {
  const [recipe, step] = id.split('/');
  return { recipe, number: Number(step) + 1 };
}

/** The saved text as timers, the next to ring first, without broken and forgotten ones. */
export function readTimers(text: string | null, now: number): Timer[] {
  let saved: unknown;
  try {
    saved = JSON.parse(text ?? '');
  } catch {}
  if (!Array.isArray(saved)) return [];
  return (saved as Timer[])
    .filter(
      (timer) =>
        typeof timer?.id === 'string' &&
        typeof timer.title === 'object' &&
        timer.title !== null &&
        now - timer.end < FORGET_AFTER,
    )
    .sort((a, b) => a.end - b.end);
}

/** Starts a timer. A step whose timer is already running keeps it. */
export function withTimer(timers: Timer[], id: string, title: Text, minutes: number, now: number): Timer[] {
  if (timers.some((timer) => timer.id === id)) return timers;
  return [...timers, { id, title, end: now + minutes * MINUTE }].sort((a, b) => a.end - b.end);
}

/** One more minute; for a finished timer, from now. */
export function withMinute(timers: Timer[], id: string, now: number): Timer[] {
  return timers
    .map((timer) => (timer.id === id ? { ...timer, end: Math.max(timer.end, now) + MINUTE } : timer))
    .sort((a, b) => a.end - b.end);
}

export const isDone = ({ end }: Timer, now: number) => now >= end;
export const isRinging = ({ end }: Timer, now: number) => now >= end && now - end < RING_FOR;

/** "9:41" or "1:20:00" left; "+0:15" is the time since it finished. */
export function clock({ end }: Timer, now: number): string {
  const done = now >= end;
  // Rounded so that a new timer starts at its full time and ends exactly at 0:00.
  const seconds = done ? Math.floor((now - end) / 1000) : Math.ceil((end - now) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const shown = hours ? `${hours}:${two(minutes)}` : `${minutes}`;
  return `${done ? '+' : ''}${shown}:${two(seconds % 60)}`;
}
