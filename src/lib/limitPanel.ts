// The daily calorie limit in the settings panel of every page.
import { loadLimit, readLimit, saveLimit } from './limit.ts';

const input = document.querySelector<HTMLInputElement>('#kcal-limit')!;
const show = () => (input.value = String(loadLimit() ?? ''));

// Saved while typing, so closing the panel in any way keeps it.
input.addEventListener('input', () => {
  saveLimit(readLimit(input.value));
  // The week plan under the panel follows.
  dispatchEvent(new Event('limit'));
});
// Then the field shows what was understood.
input.addEventListener('change', show);
document.querySelector('#settings')!.addEventListener('toggle', show);
show();
