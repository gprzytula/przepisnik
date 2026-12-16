import assert from 'node:assert/strict';
import { test } from 'node:test';
import { submissionText } from './submission.ts';

test('empty fields are left out of the message', () => {
  const text = submissionText({
    name: ' Zupa ',
    category: 'main',
    ingredients: 'woda 1 l\nsól',
    steps: '',
    servings: '',
    time: ' ',
    source: 'mama',
    icon: '',
    notes: '',
  });
  assert.equal(
    text,
    'Przepis / Recipe: Zupa\n\nKategoria / Category:\nmain\n\nOd kogo / From:\nmama\n\nSkładniki / Ingredients:\nwoda 1 l\nsól',
  );
});
