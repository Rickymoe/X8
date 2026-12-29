import test from 'node:test';
import assert from 'node:assert/strict';
import { GABLES, MAIN_GABLES, GAP, FRONT, JUNCTION_Z, SIDE_SIGNS, SIGNS, SIDE_LAMPS, BACK_SIGNS, GABLE_LENGTH, TEXT_AT } from '../js/path.js';
import { makeWorld } from '../js/world.js';

const inner = (offset, g) => offset - g.width / 2;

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
    assert.ok(Math.abs(inner(Math.abs(g.x), g) - FRONT) < 0.01);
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
test('returtekstene står på baksiden av Te og Kaffe, mot den som kommer tilbake', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  [1, 0].forEach((gavl, i) => {
    const spot = scene.getObjectByName(`gavl${gavl}`).getObjectByName('bakplass');
    assert.ok(spot, `bakplass på gavl${gavl}`);
    const at = spot.getWorldPosition(spot.position.clone());
    assert.ok(Math.abs(at.x - BACK_SIGNS[i].x) < 0.2 && Math.abs(at.z - BACK_SIGNS[i].z) < 0.2, `${at.x} ${at.z}`);
    // Teksten vender mot den som sykler mot +x, altså mot -x.
    // Teksten legges mot spotens +x.
    assert.ok(spot.localToWorld(spot.position.clone().set(1, 0, 0)).x < at.x);
  });
});
test('bak disse gavlene er det åpent', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  const walls = [];
  scene.traverse((o) => { if (o.name === 'fasade') walls.push(o); });
  for (const b of BACK_SIGNS) for (let before = 0.5; before < 6; before += 0.5) {
    const open = walls.every((w) => {
      w.geometry.computeBoundingBox();
      return !w.geometry.boundingBox.containsPoint(w.worldToLocal(w.position.clone().set(b.x - before, 1.5, JUNCTION_Z + Math.sign(b.z - JUNCTION_Z) * (FRONT + 1))));
    });
    assert.ok(open, `${b.x} -${before}`);
  }
});
test('husrekken fortsetter på begge sider av hver gavl i sidegaten', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  const walls = [];
  scene.traverse((o) => { if (o.name === 'fasade') walls.push(o); });
  const house = (x, z) => walls.some((w) => {
    w.geometry.computeBoundingBox();
    return w.geometry.boundingBox.containsPoint(w.worldToLocal(w.position.clone().set(x, 1.5, z)));
  });
  GABLES.forEach((g, i) => {
    const z = JUNCTION_Z + Math.sign(g.z - JUNCTION_Z) * (FRONT + 1);
    const within = (from, to) => { for (let x = from; x > to; x -= 0.25) if (house(x, z)) return true; return false; };
    // Foran glipen, og bak gavlhuset (etter bakgavlens glipe på Kaffe og Te).
    assert.ok(within(g.x + GAP + 4, g.x + GAP), `ingen hus foran ${g.x}`);
    const rear = g.x - GABLE_LENGTH - (i < 2 ? GAP : 0);
    assert.ok(within(rear, rear - 4), `ingen hus bak ${g.x}`);
  });
});
test('sidegaten har bare én husrekke, som hovedveien', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  scene.getObjectByName('sidegate').traverse((o) => {
    if (o.name !== 'fasade') return;
    const at = o.getWorldPosition(o.position.clone());
    assert.ok(Math.abs(at.z - JUNCTION_Z) < 10, `hus i andre rekke ved ${at.x.toFixed(1)}`);
  });
});
test('gavlhusene fyller hele tomta, med sideveggen i flukt med rekken', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  const all = [...GABLES.map((g, i) => [`gavl${i}`, g]), ...MAIN_GABLES.map((g, i) => [`hovedgavl${i}`, g])];
  for (const [name, g] of all) {
    assert.ok(g.width >= 6, `${name} smalere enn naboene`);
    const house = scene.getObjectByName(name), side = name.startsWith('gavl');
    const inward = side ? -Math.sign(g.z - JUNCTION_Z) : Math.sign(g.x);
    for (const x of [0, -GABLE_LENGTH]) {
      const at = house.localToWorld(house.position.clone().set(x, 0, inward * g.width / 2));
      const lateral = Math.abs(side ? at.z - JUNCTION_Z : at.x);
      assert.ok(Math.abs(lateral - FRONT) < 0.01, `${name} hjørne ${lateral}`);
    }
    // Teksten er vridd litt inn mot veien.
    const spot = house.getObjectByName('veggplass');
    const a = spot.localToWorld(spot.position.clone().set(0, 0, 0));
    const along = spot.localToWorld(spot.position.clone().set(0, 0, 1)).sub(a);
    const normal = spot.localToWorld(spot.position.clone().set(1, 0, 0)).sub(a);
    const face = along.cross(house.position.clone().set(0, 1, 0)).normalize();
    if (face.dot(normal) < 0) face.negate();
    const road = side ? -Math.sign(g.z - JUNCTION_Z) * face.z : -Math.sign(g.x) * face.x;
    assert.ok(road > 0.1 && road < 0.3, `${name} vinkel ${road}`);
  }
});
test('gavlhusene har ulik form og kledning', () => {
  const scene = makeWorld();
  const houses = [0, 1, 2, 3].map((i) => scene.getObjectByName(`gavl${i}`));
  assert.equal(new Set(houses.map((h) => h.userData.form)).size, 4);
  assert.ok(new Set(houses.map((h) => h.userData.kledning)).size >= 3);
});
test('teksten står på veisiden av gavlen, så huset foran ikke skjuler den', () => {
  const scene = makeWorld();
  scene.updateMatrixWorld(true);
  const lateral = (name, part, along) => {
    const at = scene.getObjectByName(name).getObjectByName(part);
    const p = at.getWorldPosition(at.position.clone());
    return Math.abs(along ? p.z - JUNCTION_Z : p.x);
  };
  GABLES.forEach((g, i) => assert.ok(Math.abs(lateral(`gavl${i}`, 'veggplass', true) - FRONT - TEXT_AT) < 0.2));
  MAIN_GABLES.forEach((g, i) => assert.ok(Math.abs(lateral(`hovedgavl${i}`, 'veggplass', false) - FRONT - TEXT_AT) < 0.2));
});
