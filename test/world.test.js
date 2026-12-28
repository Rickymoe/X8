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
