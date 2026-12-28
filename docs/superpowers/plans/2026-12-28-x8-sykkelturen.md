# X8 Sykkelturen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En egen side der scrollen spiller en 3D-sykkeltur fra en parkert sykkel til en kafé.

**Architecture:** All kameraføring er rene funksjoner av scrollposisjonen `p` (0–1) i `js/path.js`, testet med Node. Scene og sykkel bygges i kode med three.js, og `js/main.js` kobler scroll til tegning.

**Tech Stack:** HTML, CSS, ES-moduler, three.js 0.188.0, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-28-x8-sykkeltur-design.md`

## Global Constraints

- Mappen `/home/ricky/Dokumenter/Koding/X8`, ingen byggesteg, ingen CDN ved visning.
- `vendor/three.module.js` og `vendor/three.core.js` fra `cdn.jsdelivr.net/npm/three@0.188.0/build/` (nedlasting godkjent).
- Alle 3D-former lages i kode. Ingen nedlastede modeller eller bilder.
- Språk norsk bokmål. Kafé og sidetittel har plassholdernavn («Kaféen», «Turen»).
- Ikke med: folk, biler, lyd, ekte steder.
- Ingen commit, push eller GitHub-repo før Ricky sier ja.

## Review Focus

- Mobil i stående format: hele sykkelen skal være synlig i Hero.
- Omlasting midt på siden: scenen viser riktig sted med en gang.
- Raske hopp i scrollen (lenke, End-tast): ingen kjøring gjennom husvegger.
- Ingen WebGL eller mistet kontekst: tittel og tekster kan leses.
- Redusert bevegelse: fem stillbilder, ingen kjøring.

---

### Task 1: Kamerabanen

**Files:** Create `package.json` (`{"type":"module"}`), `js/path.js`, `test/path.test.js`

**Interfaces (Produces):**
- `progress(scrollY, top, height, viewport) -> number` (klippet til 0–1)
- `bikeZ(p) -> number`: 0 til p=0.42, jevnt akselerert og bremset til -140 ved p=0.86
- `cameraAt(p) -> {pos:[x,y,z], look:[x,y,z]}`
- `fovFor(aspect) -> number` (grader, loddrett)
- `captionAt(p) -> 0..4` (grenser 0.12, 0.32, 0.42, 0.86)

Banen: Hero 0–0.12 (sett fra siden, avstand ca. 4), runde sykkelen 0.12–0.32, opp i setet 0.32–0.42 (øye `[0, 1.55, bikeZ+0.35]`), sykle 0.42–0.86, stå av og se sykkel og kafé 0.86–1.

- [ ] **Step 1: Skriv testene**

```js
test('progress klippes', () => {
  assert.equal(progress(0, 100, 1000, 500), 0);
  assert.equal(progress(350, 100, 1000, 500), 0.5);
  assert.equal(progress(9999, 100, 1000, 500), 1);
});
test('sykkelen står, kjører og stopper', () => {
  assert.equal(bikeZ(0.42), 0);
  assert.ok(Math.abs(bikeZ(0.86) + 140) < 0.01);
  assert.equal(bikeZ(1), bikeZ(0.86));
});
test('ingen hopp, og kameraet holder seg i gaten', () => {
  let a = cameraAt(0);
  for (let i = 1; i <= 2000; i++) {
    const b = cameraAt(i / 2000);
    assert.ok(Math.hypot(...b.pos.map((v, k) => v - a.pos[k])) < 0.5);
    assert.ok(Math.abs(b.pos[0]) <= 4.5);
    a = b;
  }
});
test('i setet under turen', () => {
  const c = cameraAt(0.6);
  assert.ok(Math.abs(c.pos[1] - 1.55) < 0.05 && c.look[2] < c.pos[2]);
});
test('stående skjerm får videre utsnitt', () => {
  assert.ok(fovFor(0.46) > fovFor(1.78));
});
test('fem tekster', () => {
  assert.deepEqual([0, .2, .35, .6, .95].map(captionAt), [0, 1, 2, 3, 4]);
});
```

- [ ] **Step 2:** `node --test` → FAIL (modulen finnes ikke)
- [ ] **Step 3:** Skriv `js/path.js` med signaturene over. Smoothstep mellom fasene.
- [ ] **Step 4:** `node --test` → 6 PASS

### Task 2: Gaten, sykkelen og kaféen

**Files:** Create `vendor/three.module.js`, `vendor/three.core.js`, `js/bike.js`, `js/world.js`

**Interfaces (Produces):**
- `makeBike() -> {group: THREE.Group, wheels: THREE.Group[], bars: THREE.Group}` (fremover er -z, hjul på y=0, ca. 1,8 lang)
- `makeWorld() -> THREE.Scene` (himmel, tåke, vei bredde 6, fortau, hus på begge sider med |x| ≥ 5.5, lykt hver 14. enhet, kafé ved z=-146 på høyre side med varmt lys og stativ)

- [ ] **Step 1:** Last ned de to filene, sjekk at størrelsene er ca. 675 KB og 1,5 MB.
- [ ] **Step 2:** Skriv `bike.js` (hjul med eiker, rørramme, sete, styre) og `world.js`. Fast tallfrø, så gaten er lik hver gang. Få ekte lys (maks 6); resten lyser med eget materiale.
- [ ] **Step 3:** Kontroll: `node -e "import('./js/world.js').then(m=>console.log(m.makeWorld().children.length>20))"` → `true`

### Task 3: Siden og scrollen

**Files:** Create `index.html`, `css/style.css`, `js/main.js`, `README.md`

**Interfaces (Consumes):** alt fra task 1 og 2.

- [ ] **Step 1:** `index.html`: fast lerret, fem `section.scene` med `data-i="0".."4"` og korte tekster, total høyde ca. 700svh. Mørk bakgrunn og Webdesignbyricky-gull `#BD8B3B`.
- [ ] **Step 2:** `main.js`: `p` leses fra scrollen ved start (ingen innspilling fra 0), glattes `+= (mål - p) * 0.14`, men settes direkte ved hopp større enn 0.15. Tegner bare når `p` eller størrelsen endres. Hjulene roteres etter `bikeZ`.
- [ ] **Step 3:** Fallback: klassen `is-static` uten WebGL eller ved `webglcontextlost`. Redusert bevegelse tegner stillbildene p = 0, .22, .42, .64, 1 når teksten byttes.
- [ ] **Step 4:** Kontroll på `python3 -m http.server 8732`: skjermbilder ved p = 0, .22, .42, .64, .95 på pc og mobil; tom konsoll; omlasting midt på siden; hopp til bunnen; redusert bevegelse; uten WebGL; målt tegnetid per bilde under 16 ms.
