import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraAt, warp } from '../js/path.js';

// Ett hakk på musehjulet er ca. 100 px av en scroll på ca. 8400 px.
test('kameraet nærmer seg sykkelen fra første hakk', () => {
  const near = (p) => Math.hypot(cameraAt(p).pos[0], cameraAt(p).pos[2]);
  assert.ok(near(0) - near(warp(100 / 8400)) > 0.1);
});
