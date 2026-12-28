import test from 'node:test';
import assert from 'node:assert/strict';
import { GABLE, JUNCTION_Z, BACK_SIGNS, SIDE_SIGNS } from '../js/path.js';
import { makeWorld } from '../js/world.js';

test('gavlveggen står der Kaffe sto, klar av sykkelen og foran husrekken', () => {
  assert.equal(GABLE.x, SIDE_SIGNS[0].x);
  assert.ok(GABLE.z - GABLE.width / 2 >= JUNCTION_Z + 2.3);
  // Bak z = 5.5 skjuler husene foran teksten.
  assert.ok(GABLE.z + GABLE.width / 2 <= JUNCTION_Z + 5.5);
});
test('verden har tilbygget med vindu og kanner', () => {
  const gable = makeWorld().getObjectByName('gavl');
  assert.ok(gable);
  for (const name of ['vindu', 'kanne', 'veggplass']) assert.ok(gable.getObjectByName(name), name);
});
test('ingen returskilt kolliderer med tilbygget', () => {
  for (const s of BACK_SIGNS) assert.ok(Math.abs(s.x - (GABLE.x - 1.5)) > 2, s.x);
});
