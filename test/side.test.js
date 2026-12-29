import test from 'node:test';
import assert from 'node:assert/strict';
import { JUNCTION_Z, turnAt, sideAt, rideView, cameraAt, SIDE_SIGNS } from '../js/path.js';
import * as THREE from '../vendor/three.module.js';
import { makeWorld } from '../js/world.js';
import { makeBike } from '../js/bike.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('svingen går fra hovedgaten inn i sidegaten', () => {
  const a = turnAt(0, -40), b = turnAt(1, -40);
  near(a.x, 0); near(a.z, -40); near(a.heading, 0);
  near(b.x, sideAt(0).x); near(b.z, JUNCTION_Z); near(b.heading, Math.PI / 2);
});
test('scroll kjører vestover forbi alle fire skiltene', () => {
  assert.ok(sideAt(0.4).x < sideAt(0.2).x && sideAt(0.2).x < sideAt(0).x);
  assert.ok(sideAt(0.42).x < SIDE_SIGNS.at(-1).x - 3);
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
test('vei og bakke rekker så langt sykkelen og husene i sidegaten går', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const under = (x, z) => ray.set(new THREE.Vector3(x, 0.5, z), down) ?? ray.intersectObjects(scene.children.filter((o) => o.isMesh), false)[0];
  for (let i = 0; i <= 100; i++) {
    const { x, z } = sideAt(i / 100);
    assert.ok(under(x, z)?.point.y > -0.01, `ingen vei ved ${x.toFixed(1)}`);
  }
  assert.ok(under(-85, JUNCTION_Z + 10), 'ingen bakke bak husene');
});
test('fra sykkelsetet ser man nesten rett frem, litt ned, i begge gatene', () => {
  const down = ({ pos, look }) => Math.atan2(pos[1] - look[1], Math.hypot(look[0] - pos[0], look[2] - pos[2])) * 180 / Math.PI;
  for (const view of [cameraAt(0.6), rideView({ x: -20, z: JUNCTION_Z, heading: Math.PI / 2 })]) {
    assert.ok(down(view) > 4 && down(view) < 6, down(view));
  }
});
