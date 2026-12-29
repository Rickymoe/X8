import test from 'node:test';
import assert from 'node:assert/strict';
import { JUNCTION_Z, EXIT_Z, sideAt, exitAt, scrollFor, warp, bikeZ, BACK_SIGNS, SIDE_SIGNS } from '../js/path.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
const facing = (heading) => [-Math.sin(heading), -Math.cos(heading)];

test('ut, U-sving og tilbake til krysset', () => {
  near(sideAt(0).x, -8);
  near(sideAt(1).x, -8);
  near(sideAt(1).z, JUNCTION_Z);
  assert.ok(sideAt(0.54).x < SIDE_SIGNS.at(-1).x - 6);
  near(facing(sideAt(0).heading)[0], -1, 1e-3);
  near(facing(sideAt(1).heading)[0], 1, 1e-3);
});
test('ingen hopp eller rykk i retningen', () => {
  let a = sideAt(0);
  for (let i = 1; i <= 2000; i++) {
    const b = sideAt(i / 2000);
    assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 0.2);
    const [ax, az] = facing(a.heading), [bx, bz] = facing(b.heading);
    assert.ok(Math.acos(Math.min(1, ax * bx + az * bz)) < 0.12, `rykk ved ${i / 2000}`);
    a = b;
  }
});
test('til venstre ut på hovedgaten igjen', () => {
  const a = exitAt(0), b = exitAt(1);
  near(a.x, -8); near(facing(a.heading)[0], 1);
  near(b.x, 0); near(b.z, EXIT_Z); near(facing(b.heading)[1], -1);
  assert.ok(EXIT_Z < JUNCTION_Z);
});
test('scrollposisjonen etter svingen treffer samme sted', () => {
  near(bikeZ(warp(scrollFor(EXIT_Z))), EXIT_Z, 0.05);
});
test('to skilt på returen', () => {
  assert.equal(BACK_SIGNS.length, 2);
});
