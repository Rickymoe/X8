import test from 'node:test';
import assert from 'node:assert/strict';
import { flight, destination, JUNCTION_Z, SIDE_SIGNS, SIGNS } from '../js/path.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const from = { pos: [0, 2.1, -18], look: [0, 0.9, -25], bike: { x: 0, z: -20, heading: 0 } };

test('Tjenester: inne i sidegaten med Kaffe foran', () => {
  const to = destination('tjenester');
  near(to.bike.z, JUNCTION_Z);
  assert.ok(to.bike.x - SIDE_SIGNS[0].x > 5);
});
test('Om oss: skiltet ligger foran sykkelen', () => {
  const to = destination('om');
  const ahead = to.pos[2] - SIGNS[0].z;
  assert.ok(ahead > 6 && ahead < 14, ahead);
});
test('flyturen lander på målet og går over takene underveis', () => {
  const to = destination('tjenester'), end = flight(1, from, to);
  end.pos.forEach((v, i) => near(v, to.pos[i]));
  near(end.bike.x, to.bike.x); near(end.bike.y, 0); near(Math.sin(end.bike.heading), 1);
  assert.ok(flight(0.25, from, to).pos[1] > 7.5);
});
