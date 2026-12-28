import test from 'node:test';
import assert from 'node:assert/strict';
import { JUNCTION_Z, EXIT_Z, ARROWS, junctionAhead, exitAt } from '../js/path.js';

test('to piler i krysset: kaféen til venstre, start til høyre', () => {
  // Man kommer østover, så venstre er -z.
  assert.ok(ARROWS.kafe.z < JUNCTION_Z && ARROWS.start.z > JUNCTION_Z);
});
test('pilene vises bare på vei tilbake, nær krysset', () => {
  assert.ok(junctionAhead(0.95) && junctionAhead(1));
  assert.ok(!junctionAhead(0.7));
  assert.ok(!junctionAhead(0.05), 'ikke på vei ut');
});
test('høyresvingen ender sørover', () => {
  const end = exitAt(1, true);
  assert.ok(Math.abs(end.x) < 1e-6 && end.z > JUNCTION_Z);
  assert.ok(Math.abs(-Math.cos(end.heading) - 1) < 1e-6);
  assert.equal(exitAt(1).z, EXIT_Z);
});
