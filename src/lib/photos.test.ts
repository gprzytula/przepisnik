import assert from 'node:assert/strict';
import { test } from 'node:test';
import { photoProblem } from './photos.ts';

const jpeg = (type: number) => new Uint8Array([0xff, 0xd8, 0xff, type, 0, 4, 0, 0, 0xff, 0xda, 0, 2]);

test('a photo without metadata is accepted', () => {
  assert.equal(photoProblem('a.jpg', jpeg(0xe0)), undefined);
});

test('camera metadata and other file types are refused', () => {
  assert.match(photoProblem('a.jpg', jpeg(0xe1))!, /metadata/);
  assert.match(photoProblem('a.png', jpeg(0xe0))!, /not a \.jpg/);
});
