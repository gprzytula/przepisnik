import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBackup, writeBackup } from './backup.ts';
import { dayAfter, dayOf, isDay, planDay } from './days.ts';
import { cleanMine, cookedLately, favourites, mergeMine, withOwn } from './mine.ts';
import { cleanPlan, dayKcal, mergePlan, planDays, planToList, toBuy, withEaten, withMeal, withoutMeal } from './plan.ts';

const TODAY = '2026-12-29';

test('days follow the calendar', () => {
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(dayAfter(TODAY, 3), '2027-01-01');
  assert.equal(dayAfter('2026-03-28', 2), '2026-03-30');
  assert.equal(planDays(TODAY).length, 7);
  assert.ok(isDay('2028-02-29') && !isDay('2026-02-30') && !isDay('soon') && !isDay(5));
  assert.equal(planDay(TODAY, TODAY, 'en'), 'today, 29 Dec');
  assert.equal(planDay('2026-12-31', TODAY, 'pl'), 'czwartek, 31 gru');
});

test('a recipe with nothing to remember is left out', () => {
  let mine = withOwn({}, 'ramen', { favourite: true });
  mine = withOwn(mine, 'ramen', { cooked: ['2026-12-01', '2026-12-20', '2026-12-20'] });
  assert.deepEqual(mine, { ramen: { favourite: true, cooked: ['2026-12-20', '2026-12-01'] } });
  assert.deepEqual(favourites(mine), ['ramen']);
  assert.deepEqual(withOwn(mine, 'ramen', { favourite: undefined, cooked: [], note: ' ' }), {});
  assert.deepEqual(cleanMine({ a: null, b: { cooked: 'x', note: 3, favourite: 'yes' }, c: [] }), {});
  assert.deepEqual(cleanMine('broken'), {});
});

test('meals of the last two weeks are recent', () => {
  const mine = { old: { cooked: ['2026-12-14'] }, new: { cooked: ['2026-12-15'] }, never: { note: 'x' } };
  assert.deepEqual(cookedLately(mine, TODAY), ['new']);
});

test('a backup comes back whole, adds to what is there, and can be restored twice', () => {
  const mine = { ramen: { favourite: true as const, cooked: ['2026-12-20'], note: 'less salt' } };
  const plan = { [TODAY]: [{ id: 'ramen', amount: 2 }], '2026-12-01': [{ id: 'taco', amount: 4 }] };
  const backup = readBackup(writeBackup({ mine, plan }), TODAY)!;
  assert.deepEqual(backup, { mine, plan: { [TODAY]: plan[TODAY] } });

  const ours = { ramen: { cooked: ['2026-12-28'], note: 'more egg' }, taco: { note: 'good' } };
  const once = mergeMine(ours, backup.mine);
  assert.deepEqual(once, {
    ramen: { favourite: true, cooked: ['2026-12-28', '2026-12-20'], note: 'more egg\nless salt' },
    taco: { note: 'good' },
  });
  assert.deepEqual(mergeMine(once, backup.mine), once);
  assert.deepEqual(mergePlan({ [TODAY]: [{ id: 'taco', amount: 4 }] }, backup.plan)[TODAY][0].id, 'taco');

  assert.equal(readBackup('not json', TODAY), undefined);
  assert.equal(readBackup('{"mine":{}}', TODAY), undefined);
});

test('meals are planned, changed and removed; broken and past ones are dropped', () => {
  let plan = withMeal({}, TODAY, 'ramen', 2);
  plan = withMeal(withMeal(plan, TODAY, 'taco', 4), TODAY, 'ramen', 3);
  assert.deepEqual(plan, { [TODAY]: [{ id: 'ramen', amount: 3 }, { id: 'taco', amount: 4 }] });
  assert.deepEqual(withoutMeal(withoutMeal(plan, TODAY, 'ramen'), TODAY, 'taco'), {});
  assert.deepEqual(
    cleanPlan({ '2026-12-28': [{ id: 'a', amount: 1 }], [TODAY]: [{ id: 'a', amount: 0 }, null, { id: 'b', amount: 1 }], x: 1 }, TODAY),
    { [TODAY]: [{ id: 'b', amount: 1 }] },
  );
});

test('the calories of a day count one serving of each meal, unless changed', () => {
  const kcal: Record<string, number> = { ramen: 584.4, taco: 416.5 };
  const perServing = (id: string) => kcal[id];
  let plan = withMeal(withMeal({}, TODAY, 'ramen', 2), TODAY, 'taco', 4);
  assert.deepEqual(dayKcal(plan[TODAY], perServing), { total: 584 + 417, uncounted: [] });

  plan = withEaten(withEaten(plan, TODAY, 'ramen', 1.5), TODAY, 'taco', 0);
  plan = withMeal(withMeal(plan, TODAY, 'ramen', 6), TODAY, 'ketchup', 1);
  assert.deepEqual(dayKcal(plan[TODAY], perServing), { total: 877, uncounted: ['ketchup'] });
  assert.deepEqual(dayKcal([], perServing), { total: 0, uncounted: [] });

  // Kept in a backup and after filling the shopping list; a broken number is dropped.
  assert.deepEqual(cleanPlan(plan, TODAY), plan);
  const listed = planToList(plan, { recipes: {}, ticks: [], own: [] }, () => []).plan;
  assert.deepEqual(listed[TODAY].map(({ eaten }) => eaten), [1.5, 0, undefined]);
  assert.deepEqual(cleanPlan({ [TODAY]: [{ id: 'a', amount: 1, eaten: -1 }] }, TODAY), { [TODAY]: [{ id: 'a', amount: 1 }] });
});

test('the plan fills the shopping list, and later only adds what is new', () => {
  const ingredientsOf = (id: string) => (id === 'gone' ? undefined : ['egg']);
  const empty = { recipes: {}, ticks: ['egg', 'milk'], own: ['tea'] };
  let plan = withMeal(withMeal(withMeal({}, TODAY, 'ramen', 2), '2026-12-30', 'ramen', 4), TODAY, 'gone', 1);

  const first = planToList(plan, empty, ingredientsOf);
  assert.deepEqual(first.list, { recipes: { ramen: 6 }, ticks: ['milk'], own: ['tea'] });
  assert.equal(toBuy(first.plan), 0);
  assert.deepEqual(planToList(first.plan, first.list, ingredientsOf), first);

  // One serving more, after the list was bought and cleared.
  plan = withMeal(first.plan, TODAY, 'ramen', 3);
  assert.equal(toBuy(plan), 1);
  assert.deepEqual(planToList(plan, empty, ingredientsOf).list.recipes, { ramen: 1 });
  assert.deepEqual(planToList(plan, first.list, ingredientsOf).list.recipes, { ramen: 7 });
  assert.deepEqual(planToList(plan, first.list, ingredientsOf, true).list.recipes, { ramen: 7 });
});
