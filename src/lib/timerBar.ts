// The running timers at the bottom of every page, with their sound and vibration.
import { keepAwake } from './awake.ts';
import { recipeUrl } from './site.ts';
import { clock, isDone, isRinging, readTimers, timerStep, withMinute, withTimer } from './timers.ts';
import type { Timer } from './timers.ts';
import type { Text } from './types.ts';

const KEY = 'timers';
const RING_EVERY = 2500;

let timers: Timer[] = [];
let ticking: number | undefined;
let lastRing = 0;

let sound: AudioContext | undefined;
/** Browsers allow sound only after a tap, so every tap while a timer runs prepares it. */
function prepareSound() {
  try {
    sound ??= new AudioContext();
    if (sound.state !== 'running') sound.resume().catch(() => {});
  } catch {}
}

/** Three short beeps. */
function ring() {
  prepareSound();
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
  } catch {}
  if (sound?.state !== 'running') return;
  for (const i of [0, 1, 2]) {
    const start = sound.currentTime + i * 0.35;
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    tone.type = 'triangle';
    tone.frequency.value = 988;
    // Fading in and out avoids clicks.
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.8, start + 0.02);
    volume.gain.setValueAtTime(0.8, start + 0.18);
    volume.gain.linearRampToValueAtTime(0, start + 0.25);
    tone.connect(volume).connect(sound.destination);
    tone.start(start);
    tone.stop(start + 0.25);
  }
}

// The screen stays on until the last timer has rung: a sleeping phone does not ring.
const needed = () => timers.some((timer) => !isDone(timer, Date.now()) || isRinging(timer, Date.now()));
let awake = false;
const checkAwake = keepAwake(needed);

const list = document.querySelector<HTMLElement>('#timers')!;
const template = document.querySelector<HTMLTemplateElement>('#timer')!;

function row(timer: Timer): HTMLElement {
  const li = (template.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
  const { recipe, number } = timerStep(timer);
  li.dataset.id = timer.id;
  li.querySelector('a')!.href = `${recipeUrl(recipe)}#cook`;
  for (const lang of ['pl', 'en'] as const) {
    li.querySelector(`.title [data-l="${lang}"]`)!.textContent = timer.title[lang] ?? timer.title.pl ?? timer.title.en!;
  }
  li.querySelector('.step')!.textContent = String(number);
  return li;
}

/** The rows are kept while they count down, so a tap never lands on a replaced button. */
function show() {
  const now = Date.now();
  const rows = new Map([...list.children].map((li) => [(li as HTMLElement).dataset.id!, li as HTMLElement]));
  timers.forEach((timer, i) => {
    const li = rows.get(timer.id) ?? row(timer);
    rows.delete(timer.id);
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null);
    const done = isDone(timer, now);
    li.classList.toggle('done', done);
    li.querySelector('.clock')!.textContent = clock(timer, now);
    li.querySelector<HTMLElement>('.up')!.hidden = !done;
  });
  for (const li of rows.values()) li.remove();
  list.hidden = timers.length === 0;

  // The button in the step gives way to a note while its timer is there.
  for (const button of document.querySelectorAll<HTMLElement>('[data-timer]')) {
    const running = timers.some(({ id }) => id === button.dataset.timer);
    button.hidden = running;
    (button.nextElementSibling as HTMLElement).hidden = !running;
  }
}

function tick() {
  show();
  const now = Date.now();
  if (timers.some((timer) => isRinging(timer, now)) && now - lastRing >= RING_EVERY) {
    lastRing = now;
    ring();
  }
  if (needed() !== awake) {
    awake = !awake;
    checkAwake();
  }
  if (timers.length > 0) ticking ??= window.setInterval(tick, 500);
  else {
    clearInterval(ticking);
    ticking = undefined;
  }
}

/** Another page or window may have changed the timers. */
function load() {
  try {
    timers = readTimers(localStorage.getItem(KEY), Date.now());
  } catch {}
  tick();
}

function change(next: Timer[]) {
  timers = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(timers));
  } catch {}
  tick();
}

export function startTimer(id: string, title: Text, minutes: number) {
  prepareSound();
  change(withTimer(timers, id, title, minutes, Date.now()));
}

list.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  const id = button?.closest('li')!.dataset.id!;
  if (!button) return;
  try {
    navigator.vibrate?.(0);
  } catch {}
  if (button.dataset.more !== undefined) change(withMinute(timers, id, Date.now()));
  else change(timers.filter((timer) => timer.id !== id));
});

document.addEventListener('pointerup', () => {
  if (timers.length > 0) prepareSound();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') load();
});
addEventListener('pageshow', load);
addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) load();
});
load();
