// The backup buttons in the settings panel of every page.
import { readBackup, writeBackup } from './backup.ts';
import { dayOf } from './days.ts';
import { loadMine, mergeMine, saveMine } from './mine.ts';
import { loadPlan, mergePlan, savePlan } from './plan.ts';

const panel = document.querySelector<HTMLElement>('#settings')!;
const file = panel.querySelector<HTMLInputElement>('#backup-file')!;

function say(result?: 'saved' | 'loaded' | 'wrong' | 'failed') {
  for (const text of panel.querySelectorAll<HTMLElement>('[data-backup]')) {
    text.hidden = text.dataset.backup !== result;
  }
}

panel.addEventListener('toggle', () => say());

panel.querySelector('#backup')!.addEventListener('click', () => {
  const today = dayOf(new Date());
  const text = writeBackup({ mine: loadMine(), plan: loadPlan(today) });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = `przepisnik-${today}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  say('saved');
});

panel.querySelector('#restore')!.addEventListener('click', () => file.click());

file.addEventListener('change', async () => {
  const [chosen] = file.files!;
  if (!chosen) return;
  const today = dayOf(new Date());
  const backup = readBackup(await chosen.text().catch(() => ''), today);
  file.value = ''; // the same file can be chosen again
  if (!backup) return say('wrong');
  const ok = saveMine(mergeMine(loadMine(), backup.mine)) && savePlan(mergePlan(loadPlan(today), backup.plan));
  say(ok ? 'loaded' : 'failed');
  // The page shows what came in.
  dispatchEvent(new Event('restored'));
});
