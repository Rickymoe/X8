import test from 'node:test';
import assert from 'node:assert/strict';
import { JUNCTION_Z, turnAt, sideAt, rideView, SIDE_SIGNS } from '../js/path.js';
import { makeWorld } from '../js/world.js';
import { makeBike } from '../js/bike.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('svingen går fra hovedgaten inn i sidegaten', () => {
  const a = turnAt(0, -40), b = turnAt(1, -40);
  near(a.x, 0); near(a.z, -40); near(a.heading, 0);
  near(b.x, sideAt(0).x); near(b.z, JUNCTION_Z); near(b.heading, Math.PI / 2);
});
test('scroll kjører vestover, og siste skilt ligger fortsatt foran', () => {
  assert.ok(sideAt(1).x < sideAt(0.5).x && sideAt(0.5).x < sideAt(0).x);
  assert.ok(sideAt(1).x - SIDE_SIGNS.at(-1).x > 3);
  assert.equal(SIDE_SIGNS.length, 4);
});
test('kameraet sitter bak sykkelen uansett retning', () => {
  const v = rideView({ x: -20, z: JUNCTION_Z, heading: Math.PI / 2 });
  assert.ok(v.pos[0] > -20 && v.look[0] < -20);
  near(v.pos[2], JUNCTION_Z);
});
test('åpningen inn til sidegaten er fri for hus', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  assert.ok(scene.getObjectByName('sidegate'));
  scene.traverse((o) => {
    if (o.name !== 'fasade') return;
    const { min, max } = o.geometry.boundingBox ?? (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
    const box = { min: min.clone().applyMatrix4(o.matrixWorld), max: max.clone().applyMatrix4(o.matrixWorld) };
    const xs = [box.min.x, box.max.x].sort((p, q) => p - q), zs = [box.min.z, box.max.z].sort((p, q) => p - q);
    assert.ok(!(xs[0] < -3 && xs[1] > -40 && zs[0] < JUNCTION_Z + 3 && zs[1] > JUNCTION_Z - 3), `hus i veien ${xs} ${zs}`);
  });
});
test('lastesykkel med tre hjul, kopper og wienerbrød', () => {
  const { group, wheels } = makeBike();
  assert.equal(wheels.length, 3);
  for (const name of ['lad', 'kopp', 'wienerbrød']) assert.ok(group.getObjectByName(name), name);
});
