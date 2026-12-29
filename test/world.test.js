import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from '../js/world.js';

const scene = makeWorld();
const all = (match) => { const hits = []; scene.traverse((o) => match(o) && hits.push(o)); return hits; };

test('to lys kaster skygge, og antall lys holdes nede', () => {
  assert.equal(all((o) => o.isLight && o.castShadow).length, 2);
  assert.ok(all((o) => o.isLight).length <= 9);
});
test('asfalten er våt: blank, med speilinger', () => {
  assert.ok(scene.getObjectByName('veibane').material.roughness < 0.5);
  assert.ok(all((o) => o.name === 'speiling').length >= 10);
});
test('kaféen har dør, innside, glass og glød', () => {
  const cafe = scene.getObjectByName('kafé');
  for (const name of ['innside', 'dør', 'glass', 'glød']) assert.ok(cafe.getObjectByName(name), name);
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
