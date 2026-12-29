import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('index.html');

// Alle filene main.js drar med seg.
function modules(path, seen = new Set()) {
  seen.add(path);
  for (const [, to] of read(path).matchAll(/(?:from|import)\s*["'](\.[^"']+)["']/g)) {
    const next = new URL(to, `file:///${path}`).pathname.slice(1);
    if (!seen.has(next)) modules(next, seen);
  }
  return seen;
}

test('nettleseren får beskjed om å hente alle modulene med en gang', () => {
  const all = [...modules('js/main.js')];
  assert.ok(all.includes('vendor/three.core.js') && all.includes('js/shops.js'), all.join(' '));
  for (const path of all.filter((p) => p !== 'js/main.js')) assert.match(html, new RegExp(`<link rel="modulepreload" href="${path}">`), path);
});
test('three.js er komprimert og har lisensen med', () => {
  const files = ['vendor/three.core.js', 'vendor/three.module.js'].map(read);
  assert.ok(files.reduce((sum, f) => sum + gzipSync(f).length, 0) < 260000);
  for (const file of files) assert.match(file, /SPDX-License-Identifier: MIT/);
});
test('man ser at gaten bygges, og riktig hjelpetekst fra start', () => {
  const css = read('css/style.css');
  assert.match(html, /class="loading" role="status">Gaten bygges …</);
  assert.match(css, /\.is-ready \.loading/);
  assert.match(css, /\.is-static \.loading/);
  assert.match(html, /class="touch">Dra fingeren nedover for å sykle/);
  assert.match(css, /pointer: coarse/);
  assert.match(read('js/main.js'), /classList\.add\('is-ready'\)/);
});
