import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { makeWorld } from '../js/world.js';
import { JUNCTION_Z, MARK, UTURN, ARROWS, GABLES, MAIN_GABLES, BACK_SIGNS } from '../js/path.js';

const scene = makeWorld();
const all = (match) => { const hits = []; scene.traverse((o) => match(o) && hits.push(o)); return hits; };

test('bare sola kaster skygge, og antall lys holdes nede', () => {
  assert.equal(all((o) => o.isLight && o.castShadow).length, 1);
  assert.ok(all((o) => o.isLight).length <= 3);
});
test('det er sommer og dag: blå himmel, varm sol, tørr vei og ingen lysglorier', () => {
  const sky = scene.background.image.data;
  const top = sky.slice(-4), horizon = sky.slice(0, 4);
  assert.ok(top[2] > 200 && top[2] > top[0] + 60, 'blå øverst');
  assert.ok(horizon[0] > top[0] && horizon[1] > top[1], 'lysere mot horisonten');
  const sun = all((o) => o.isDirectionalLight)[0];
  assert.ok(sun.intensity >= 2 && sun.color.r > sun.color.b);
  assert.ok(scene.getObjectByName('veibane').material.roughness > 0.8);
  assert.equal(all((o) => o.isSprite && o.material.blending === THREE.AdditiveBlending).length, 0);
  assert.ok(all((o) => o.name === 'sky').length >= 6);
});
test('kaféen har dør, innside og glass', () => {
  const cafe = scene.getObjectByName('kafé');
  for (const name of ['innside', 'dør', 'glass']) assert.ok(cafe.getObjectByName(name), name);
});
test('husene har dører, karmer, takrenner og ulike materialer', () => {
  const count = (name) => all((o) => o.name === name).reduce((n, o) => n + (o.count ?? 1), 0);
  assert.ok(count('dører') >= 30);
  assert.ok(count('karmer') >= 200);
  assert.ok(count('takrenner') >= 30);
  const facades = new Set(all((o) => o.name === 'fasade').map((o) => o.material.map));
  assert.equal(facades.size, 3);
});
test('fortauet har liv', () => {
  for (const name of ['benk', 'postkasse', 'blomsterkasse']) assert.ok(all((o) => o.name === name).length, name);
});
test('detaljene tegnes samlet', () => {
  assert.ok(all((o) => o.isMesh || o.isSprite).length < 790);
});
test('butikkfasader med markiser og varer i vinduene, i begge gatene', () => {
  scene.updateMatrixWorld(true);
  const places = (name) => all((o) => o.name.startsWith(name)).flatMap((o) => Array.from({ length: o.count ?? 1 }, (_, i) => {
    const m = new THREE.Matrix4();
    if (o.isInstancedMesh) o.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld));
  }));
  for (const name of ['butikkvindu', 'markise', 'varer']) {
    const at = places(name);
    assert.ok(at.some((p) => Math.abs(p.x) < 7 && p.z > -50), `${name} på hovedveien`);
    assert.ok(at.some((p) => p.x < -12 && Math.abs(p.z + 57) < 7), `${name} i sidegaten`);
  }
  assert.ok(places('butikkvindu').length >= 16);
  assert.ok(places('varer').length >= 200);
});
test('brostein i gatene, asfalt i krysset og ved U-svingen', () => {
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const under = (x, z) => {
    ray.set(new THREE.Vector3(x, 0.5, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObjects(all((o) => o.name === 'brostein' || o.name === 'veibane'), false)[0]?.object.name;
  };
  for (const [x, z] of [[0, 0], [1, -20], [-1, -100], [0, -150], [-20, JUNCTION_Z], [-45, JUNCTION_Z + 1]]) assert.equal(under(x, z), 'brostein', `${x} ${z}`);
  for (const at of [MARK, UTURN, ARROWS.kafe, ARROWS.start]) assert.equal(under(at.x, at.z), 'veibane', `${at.x} ${at.z}`);
  const stone = all((o) => o.name === 'brostein')[0].material;
  assert.ok(stone.map && stone.bumpMap);
});
test('fortauet har heller med småsteinstriper, i begge gatene', () => {
  scene.updateMatrixWorld(true);
  const walks = all((o) => o.name === 'fortau'), ray = new THREE.Raycaster();
  for (const [x, z] of [[4.25, -20], [-4.25, -100], [-30, JUNCTION_Z + 4.25], [-30, JUNCTION_Z - 4.25]]) {
    ray.set(new THREE.Vector3(x, 0.5, z), new THREE.Vector3(0, -1, 0));
    assert.ok(ray.intersectObjects(walks, false).length, `${x} ${z}`);
  }
  assert.ok(walks.every((w) => w.material.map));
});
test('trær langs gatene, uten å skjule gavltekster, lykter eller krysset', () => {
  scene.updateMatrixWorld(true);
  const trunks = all((o) => o.name === 'stamme').flatMap((o) => Array.from({ length: o.count }, (_, i) => {
    const m = new THREE.Matrix4();
    o.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld));
  }));
  const main = trunks.filter((t) => Math.abs(t.x) < 5.5), side = trunks.filter((t) => t.x < -6);
  assert.ok(main.length >= 16, main.length);
  assert.ok(main.some((t) => t.x > 0) && main.some((t) => t.x < 0));
  assert.ok(side.length >= 2, side.length);
  for (const t of trunks) assert.ok(!(Math.abs(t.z - JUNCTION_Z) < 8 && Math.abs(t.x) < 8), 'i krysset');
  for (const g of MAIN_GABLES) assert.ok(!main.some((t) => Math.sign(t.x) === Math.sign(g.x) && t.z > g.z - 1 && t.z < g.z + 14), `foran ${g.z}`);
  const along = (t, s) => Math.sign(t.z - JUNCTION_Z) === s;
  for (const g of GABLES) assert.ok(!side.some((t) => along(t, Math.sign(g.z - JUNCTION_Z)) && t.x > g.x - 1 && t.x < g.x + 12), `foran ${g.x}`);
  for (const b of BACK_SIGNS) assert.ok(!side.some((t) => along(t, Math.sign(b.z - JUNCTION_Z)) && t.x < b.x + 1 && t.x > b.x - 12), `foran bakgavl ${b.x}`);
  for (let z = 6, i = 0; z > -170; z -= 14, i++) assert.ok(!main.some((t) => Math.sign(t.x) === (i % 2 ? 1 : -1) && Math.abs(t.z - z) < 1.5), `i lykten ${z}`);
  const leaves = all((o) => o.name === 'løv').reduce((n, o) => n + o.count, 0);
  assert.ok(leaves > 3000, leaves);
});
test('hver butikk finnes bare én gang, spredt langs begge gatene', () => {
  scene.updateMatrixWorld(true);
  const spots = all((o) => o.name === 'skiltplass').map((o) => ({ type: o.userData.type, at: o.getWorldPosition(new THREE.Vector3()) }));
  const types = ['bakeri', 'blomster', 'bok', 'elektronikk', 'fisk', 'frisør', 'frukt', 'garn', 'is', 'kiosk', 'ost', 'slakter', 'sykkel'];
  assert.deepEqual(spots.map((s) => s.type).sort(), types);
  const main = spots.filter((s) => Math.abs(s.at.x) < 7);
  assert.equal(main.length, 9);
  assert.ok(main.every((s) => s.at.z < 0 && s.at.z > -140), 'alle langs turen');
  assert.ok(main.some((s) => s.at.z > -30) && main.some((s) => s.at.z < -115));
  assert.ok(main.some((s) => s.at.x > 0) && main.some((s) => s.at.x < 0));
  for (const s of spots) assert.ok(s.at.y > 2.3 && s.at.y < 2.75, s.at.y);
  for (const type of types) assert.ok(all((o) => o.name === `varer-${type}`).length, type);
});
test('biblioteket er et stort bygg for seg selv, uten trær foran', () => {
  scene.updateMatrixWorld(true);
  const body = scene.getObjectByName('bibliotek'), size = new THREE.Box3().setFromObject(body);
  assert.ok(size.max.z - size.min.z >= 13 && size.max.y >= 6.5 && size.max.x < -5.4);
  for (const o of all((o) => o.name === 'fasade')) {
    const other = new THREE.Box3().setFromObject(o);
    assert.ok(other.max.x > 0 || other.min.z >= size.max.z - 0.01 || other.max.z <= size.min.z + 0.01 || other.min.x < -30, 'hus inni biblioteket');
  }
  const trunks = all((o) => o.name === 'stamme')[0], m = new THREE.Matrix4();
  for (let i = 0; i < trunks.count; i++) {
    trunks.getMatrixAt(i, m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    assert.ok(!(at.x < 0 && at.x > -6 && at.z > size.min.z && at.z < size.max.z), `tre foran ${at.z}`);
  }
  assert.ok(scene.getObjectByName('bibliotekskilt'));
});
test('det butikkene setter ut, står inntil veggen og ikke i gangbanen', () => {
  scene.updateMatrixWorld(true);
  const out = all((o) => o.name.startsWith('ute-'));
  assert.ok(out.length >= 4);
  for (const mesh of out) {
    for (let i = 0; i < mesh.count; i++) {
      const m = new THREE.Matrix4();
      mesh.getMatrixAt(i, m);
      const box = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5)).applyMatrix4(m.premultiply(mesh.matrixWorld));
      const near = box.min.x < -8 ? Math.min(Math.abs(box.min.z - JUNCTION_Z), Math.abs(box.max.z - JUNCTION_Z)) : Math.min(Math.abs(box.min.x), Math.abs(box.max.x));
      assert.ok(near > 4.63, `${mesh.name} ${near}`);
    }
  }
});
