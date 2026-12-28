import test from 'node:test';
import assert from 'node:assert/strict';
import { flight, cameraAt, bikeZ } from '../js/path.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const from = { pos: [0, 2.1, -90], look: [0, 0.9, -96], bike: { x: 0, z: -91.6, heading: Math.PI / 2 } };

test('flyturen starter der man er', () => {
  const a = flight(0, from);
  a.pos.forEach((v, i) => near(v, from.pos[i]));
  near(a.bike.y, 0); near(a.bike.z, from.bike.z); near(a.bike.heading, from.bike.heading);
});
test('den går høyt over gaten', () => {
  const mid = flight(0.5, from);
  assert.ok(mid.pos[1] > 9 && mid.bike.y > 6);
});
test('og lander ved den parkerte sykkelen', () => {
  const b = flight(1, from), start = cameraAt(0);
  b.pos.forEach((v, i) => near(v, start.pos[i]));
  near(b.bike.x, 0); near(b.bike.y, 0); near(b.bike.z, bikeZ(0)); near(Math.sin(b.bike.heading), 0);
});
