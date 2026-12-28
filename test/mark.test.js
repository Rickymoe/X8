import test from 'node:test';
import assert from 'node:assert/strict';
import { canUturn, returning, AFTER_UTURN, MARK, UTURN, SIDE_SIGNS, sideAt, JUNCTION_Z, canTurn, scrollFor, warp, bikeZ } from '../js/path.js';

test('merkingen ligger i venstre felt, rett før krysset', () => {
  assert.ok(MARK.x < -0.8 && MARK.x > -3);
  assert.ok(MARK.z - MARK.length / 2 >= JUNCTION_Z + 3);
});
test('man kan bare svinge når merkingen ligger foran', () => {
  const at = (z) => warp(scrollFor(z));
  assert.ok(canTurn(at(MARK.z + 8)));
  assert.ok(!canTurn(at(MARK.z + 25)));
  assert.ok(!canTurn(at(MARK.z - 1)));
  assert.ok(!canTurn(0.2));
});
test('U-sving-tegnet ligger etter siste skilt, der sykkelen begynner å snu', () => {
  assert.ok(UTURN.x < SIDE_SIGNS.at(-1).x && UTURN.x > sideAt(0.54).x);
  assert.equal(UTURN.z, JUNCTION_Z);
});
test('U-sving-tegnet kan trykkes når det ligger foran, og ender etter svingen', () => {
  assert.ok(canUturn(0.3));
  assert.ok(!canUturn(0));
  assert.ok(!canUturn(0.5));
  assert.ok(!canUturn(0.9));
  assert.ok(returning(AFTER_UTURN) && sideAt(AFTER_UTURN).z > JUNCTION_Z);
});
