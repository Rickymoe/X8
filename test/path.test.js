import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, bikeZ, cameraAt, fovFor, captionAt } from '../js/path.js';

test('progress klippes', () => {
  assert.equal(progress(0, 100, 1000, 500), 0);
  assert.equal(progress(350, 100, 1000, 500), 0.5);
  assert.equal(progress(9999, 100, 1000, 500), 1);
});
test('sykkelen står, kjører og stopper', () => {
  assert.equal(bikeZ(0.42), 0);
  assert.ok(Math.abs(bikeZ(0.86) + 140) < 0.01);
  assert.equal(bikeZ(1), bikeZ(0.86));
});
test('ingen hopp, og kameraet holder seg i gaten', () => {
  let a = cameraAt(0);
  for (let i = 1; i <= 2000; i++) {
    const b = cameraAt(i / 2000);
    assert.ok(Math.hypot(...b.pos.map((v, k) => v - a.pos[k])) < 0.5);
    assert.ok(Math.abs(b.pos[0]) <= 4.5);
    a = b;
  }
});
test('litt bak og over setet under turen, med videre utsnitt', () => {
  const c = cameraAt(0.6);
  assert.ok(Math.abs(c.pos[1] - 2.1) < 0.05 && c.pos[2] - bikeZ(0.6) >= 1.5 && c.look[2] < c.pos[2]);
  assert.ok(fovFor(1.78) >= 55);
});
test('stående skjerm får videre utsnitt', () => {
  assert.ok(fovFor(0.46) > fovFor(1.78));
});
test('fem tekster', () => {
  assert.deepEqual([0, .2, .35, .6, .95].map(captionAt), [0, 1, 2, 3, 4]);
});
