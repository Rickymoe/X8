import test from 'node:test';
import assert from 'node:assert/strict';
import { directed } from '../js/path.js';

test('på berøringsskjerm går filmen motsatt vei av scrollen', () => {
  assert.equal(directed(1, true), 0);
  assert.equal(directed(0.25, true), 0.75);
  assert.equal(directed(0.25, false), 0.25);
});
