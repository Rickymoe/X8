import test from 'node:test';
import assert from 'node:assert/strict';
import { SIGNS, warp, signP, signAt, bikeZ, cameraAt, dragYaw, dragPitch, turn } from '../js/path.js';

const yaw = (c) => Math.atan2(c.look[0] - c.pos[0], c.pos[2] - c.look[2]) * 180 / Math.PI;

test('tre skilt, annenhver side', () => {
  assert.deepEqual(SIGNS.map((s) => Math.sign(s.x)), [1, -1, 1]);
});
test('blikket holdes rett frem hele turen', () => {
  for (let i = 0; i <= 1000; i++) assert.equal(yaw(cameraAt(0.42 + 0.44 * i / 1000)), 0);
});
test('skiltet er i synsfeltet uten å snu hodet', () => {
  SIGNS.forEach((s, i) => {
    const c = cameraAt(signP(i));
    const angle = Math.atan2(Math.abs(s.x) + 1.5, c.pos[2] - s.z) * 180 / Math.PI;
    assert.ok(angle < 25, `skilt ${i}: ${angle}`);
    assert.equal(signAt(signP(i)), i);
  });
  assert.equal(signAt(0.2), -1);
});
test('farten senkes ved skiltet', () => {
  const speed = (p) => Math.abs(bikeZ(p + 0.001) - bikeZ(p - 0.001));
  assert.ok(speed(signP(1)) < speed((signP(0) + signP(1)) / 2) / 4);
});
test('scrollen går jevnt fra 0 til 1 og gir turen mest plass', () => {
  assert.equal(warp(0), 0);
  assert.equal(warp(1), 1);
  for (let i = 1; i <= 100; i++) assert.ok(warp(i / 100) > warp((i - 1) / 100));
  assert.ok(warp(0.9) - warp(0.308) < 0.45);
});
test('dra for å se seg om, høyst 60 grader', () => {
  assert.equal(dragYaw(0, 400), 0);
  assert.equal(dragYaw(-4000, 400), 60);
  assert.equal(dragYaw(4000, 400), -60);
  const c = turn({ pos: [0, 1, 0], look: [0, 1, -4] }, 90);
  assert.ok(Math.abs(c.look[0] - 4) < 1e-9 && Math.abs(c.look[2]) < 1e-9);
});
test('drar man ned, ser man opp, innenfor grensene', () => {
  assert.equal(dragPitch(0, 400), 0);
  assert.ok(dragPitch(40, 400) > 0 && dragPitch(-40, 400) < 0);
  assert.equal(dragPitch(4000, 400), 30);
  assert.equal(dragPitch(-4000, 400), -20);
});
test('blikket løftes uten å flytte kameraet eller snu det', () => {
  const view = { pos: [0, 2, 0], look: [0, 2, -4] };
  const up = turn(view, 0, 30);
  assert.deepEqual(up.pos, view.pos);
  assert.ok(Math.abs(up.look[1] - (2 + 4 * Math.tan(Math.PI / 6))) < 1e-9);
  assert.ok(Math.abs(up.look[0]) < 1e-9 && Math.abs(up.look[2] + 4) < 1e-9);
  assert.deepEqual(turn(view, 0).look, view.look);
});
