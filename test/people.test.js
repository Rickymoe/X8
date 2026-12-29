import test from 'node:test';
import assert from 'node:assert/strict';
import { peopleAt } from '../js/people.js';
import { makeWorld } from '../js/world.js';
import { END_Z, JUNCTION_Z } from '../js/path.js';

const walkers = (t) => peopleAt(t).filter((p) => p.kind === 'gående');

test('folk går på fortauet i begge gatene, aldri i veien eller i krysset', () => {
  assert.ok(walkers(0).length >= 16, walkers(0).length);
  assert.ok(walkers(0).filter((p) => p.x < -8).length >= 4, 'sidegaten');
  for (let t = 0; t < 600; t += 1.3) {
    for (const p of walkers(t)) {
      if (p.x < -6) {
        const off = Math.abs(p.z - JUNCTION_Z);
        assert.ok(off > 4 && off < 4.6 && p.x > -76, `${p.x} ${p.z}`);
      } else {
        assert.ok(Math.abs(p.x) > 4 && Math.abs(p.x) < 4.6, `${p.x} ${p.z}`);
        assert.ok(p.x > 0 || Math.abs(p.z - JUNCTION_Z) > 4, `i krysset ${p.z}`);
        assert.ok(p.x < 0 || p.z > END_Z + 6, `gjennom kaféen ${p.z}`);
      }
    }
  }
});

test('de går dit de ser, rolig', () => {
  const a = walkers(10), b = walkers(10.5);
  a.forEach((p, i) => {
    const dx = b[i].x - p.x, dz = b[i].z - p.z, far = Math.hypot(dx, dz);
    if (far > 1) return; // snur og bytter side av fortauet
    assert.ok(far > 0.2 && far < 0.8, far);
    assert.ok(-Math.sin(p.heading) * dx - Math.cos(p.heading) * dz > 0.9 * far);
  });
});

test('gjester sitter ved kafébordene og ser mot bordet, med servitører hos seg', () => {
  const seated = peopleAt(0).filter((p) => p.kind === 'sitter');
  assert.ok(seated.length >= 3);
  for (const p of seated) {
    assert.ok(Math.abs(p.x - 4.9) < 0.01 && Math.abs(p.z - (END_Z - 4)) < 5, `${p.x} ${p.z}`);
    const table = [-0.6, -2.6].map((d) => END_Z + d).sort((m, n) => Math.abs(m - p.z) - Math.abs(n - p.z))[0];
    assert.ok(-Math.cos(p.heading) * (table - p.z) > 0.5, 'ser mot bordet');
  }
  assert.ok(peopleAt(0).some((p) => p.kind === 'servitør'));
});

test('figurene ligger i gaten og beveger seg med tiden', () => {
  const scene = makeWorld(), legs = scene.getObjectByName('folk-lår');
  assert.equal(legs.count, peopleAt(0).length * 2);
  const before = [...legs.instanceMatrix.array];
  scene.userData.walk(5);
  assert.notDeepEqual([...legs.instanceMatrix.array], before);
});
