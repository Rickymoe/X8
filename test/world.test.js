import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { makeWorld } from '../js/world.js';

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
  assert.ok(all((o) => o.isMesh || o.isSprite).length < 720);
});
test('butikkfasader med markiser og varer i vinduene, i begge gatene', () => {
  scene.updateMatrixWorld(true);
  const places = (name) => all((o) => o.name === name).flatMap((o) => Array.from({ length: o.count ?? 1 }, (_, i) => {
    const m = new THREE.Matrix4();
    if (o.isInstancedMesh) o.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld));
  }));
  for (const name of ['butikkvindu', 'markise', 'varer']) {
    const at = places(name);
    assert.ok(at.some((p) => Math.abs(p.x) < 7 && p.z > -50), `${name} på hovedveien`);
    assert.ok(at.some((p) => p.x < -12 && Math.abs(p.z + 57) < 7), `${name} i sidegaten`);
  }
  assert.ok(places('butikkvindu').length >= 20);
  assert.ok(places('varer').length >= 200);
});
