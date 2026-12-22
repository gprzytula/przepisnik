// The backup file: what is kept only on the phone and cannot be typed in again.
import { cleanMine, type Mine } from './mine.ts';
import { cleanPlan, type Plan } from './plan.ts';

export interface Backup {
  mine: Mine;
  plan: Plan;
}

export const writeBackup = ({ mine, plan }: Backup) =>
  JSON.stringify({ app: 'przepisnik', version: 1, mine, plan }, null, 2);

/** What a backup file holds, or undefined for any other file. */
export function readBackup(text: string, today: string): Backup | undefined {
  try {
    const file = JSON.parse(text);
    if (file?.app !== 'przepisnik') return undefined;
    return { mine: cleanMine(file.mine), plan: cleanPlan(file.plan, today) };
  } catch {
    return undefined;
  }
}
