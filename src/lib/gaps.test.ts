import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadData } from './data.ts';
import { gaps } from './gaps.ts';

const { recipes, catalog } = loadData();
const of = (id: string) => gaps(recipes.find((r) => r.id === id)!, catalog).map((gap) => gap.en);

test('a missing time and a missing amount are named', () => {
  assert.deepEqual(of('bibimguksu'), ['cooking time', 'amount: kimchi']);
});

test('open questions of a recipe are listed', () => {
  assert.equal(of('ogorki-z-chilli').length, 1);
});
