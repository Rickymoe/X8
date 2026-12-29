import test from 'node:test';
import assert from 'node:assert/strict';
import { GABLES, MAIN_GABLES, GAP, FRONT, JUNCTION_Z, SIDE_SIGNS, SIGNS, SIDE_LAMPS } from '../js/path.js';
import { makeWorld } from '../js/world.js';

const inner = (offset, g) => offset - (g.width / 2) * Math.cos(g.yaw);

test('gavlhusene i sidegaten står i husrekken, ikke på fortauet', () => {
  assert.equal(GABLES.length, 4);
  GABLES.forEach((g, i) => {
    assert.equal(g.x, SIDE_SIGNS[i].x);
    assert.equal(Math.sign(g.z - JUNCTION_Z), i % 2 ? -1 : 1);
    assert.ok(Math.abs(inner(Math.abs(g.z - JUNCTION_Z), g) - FRONT) < 0.01);
  });
});
test('gavlene på hovedgaten står i rekken, på hver sin side, foran der man leser', () => {
  assert.equal(MAIN_GABLES.length, 3);
  MAIN_GABLES.forEach((g, i) => {
    assert.equal(Math.sign(g.x), Math.sign(SIGNS[i].x));
    assert.ok(Math.abs(inner(Math.abs(g.x), { width: g.width, yaw: Math.abs(g.yaw) - Math.PI / 2 }) - FRONT) < 0.01);
    const ahead = SIGNS[i].z + 8 - g.z;
    assert.ok(ahead > 11 && ahead < 16, ahead);
    // Vridd litt inn mot veien.
    assert.ok(-Math.sign(g.x) * Math.cos(g.yaw) > 0.15);
  });
});
test('foran hver gavl er det åpent: ingen hus i glipen', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  const walls = [];
  scene.traverse((o) => { if (o.name === 'fasade') walls.push(o); });
  const open = (x, z) => walls.every((w) => {
    const local = w.worldToLocal(w.position.clone().set(x, 1.5, z));
    w.geometry.computeBoundingBox();
    return !w.geometry.boundingBox.containsPoint(local);
  });
  for (const g of MAIN_GABLES) for (let ahead = 0.5; ahead < GAP; ahead += 0.5) {
    assert.ok(open(Math.sign(g.x) * (FRONT + 1), g.z + ahead), `hovedgaten ${g.z} +${ahead}`);
  }
  for (const g of GABLES) for (let ahead = 0.5; ahead < GAP; ahead += 0.5) {
    const side = Math.sign(g.z - JUNCTION_Z);
    assert.ok(open(g.x + ahead, JUNCTION_Z + side * (FRONT + 1)), `sidegaten ${g.x} +${ahead}`);
  }
});
test('hver gavl har plass til tekst, og tjenestene har sine varer', () => {
  const scene = makeWorld();
  ['kanne', 'teboks', 'brød', 'matpakke'].forEach((name, i) => {
    const gable = scene.getObjectByName(`gavl${i}`);
    assert.ok(gable.getObjectByName(name), name);
    assert.ok(gable.getObjectByName('veggplass'));
  });
  MAIN_GABLES.forEach((g, i) => assert.ok(scene.getObjectByName(`hovedgavl${i}`).getObjectByName('veggplass')));
});
test('ingen lykt står foran teksten på en gavl', () => {
  for (const [x, s] of SIDE_LAMPS) for (const g of GABLES) {
    if (s !== Math.sign(g.z - JUNCTION_Z)) continue;
    // Enten bak fasaden, eller så tidlig at man har passert den.
    assert.ok(x < g.x - 3 || x > -8, `lykt ${x} foran gavl ${g.x}`);
  }
});
