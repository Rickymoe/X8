import * as THREE from '../vendor/three.module.js';
import { END_Z, PARK_X, JUNCTION_Z, MARK, GABLES, MAIN_GABLES, BACK_SIGNS, GAP, GABLE_LENGTH, YAW, TEXT_AT, SIDE_LAMPS } from './path.js';
import { makeBike } from './bike.js';
import { addPeople } from './people.js';
import { SHOPS, SIDE_SHOPS, SHAPES, makeShops } from './shops.js';
import { LIBRARY, addLibrary } from './library.js';

// Gaten: vei fra x = -3 til 3, fortau til husene ved |x| = 5.5.
// Himmelen: lys ved horisonten, dyp blå øverst.
const HORIZON = [196, 228, 250], ZENITH = [62, 140, 226];
const CAFE_Z = END_Z - 4;

// Fast tallfrø, så gaten er lik hver gang.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rnd() * list.length)];

const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
const flat = (color) => new THREE.MeshBasicMaterial({ color });

function box(parent, w, h, d, x, y, z, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Mønster laget i kode. shade(x, y) gir en gråtone 0–255.
function pattern(w, h, shade, rx, ry) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = shade(x, y);
    data.set([v, v, v, 255], (y * w + x) * 4);
  }
  const texture = new THREE.DataTexture(data, w, h);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.repeat.set(rx, ry);
  texture.needsUpdate = true;
  return texture;
}
const brick = (x, y) => {
  const row = Math.floor(y / 8), offset = (row % 2) * 12;
  if (y % 8 === 0 || (x + offset) % 24 === 0) return 120;
  return 200 + ((row * 37 + Math.floor((x + offset) / 24) * 53) % 56);
};
// Jevnt støymønster som går opp i kantene, så det kan gjentas.
const hash = (x, y) => (((x * 374761393 + y * 668265263) ^ (x * y * 1274126177)) >>> 0) % 1000 / 1000;
function noise(x, y, cell, size) {
  const n = size / cell, gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy);
  const ease = (t) => t * t * (3 - 2 * t), tx = ease(gx - ix), ty = ease(gy - iy);
  const at = (dx, dy) => hash((ix + dx) % n, (iy + dy) % n);
  return (at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty;
}
const rough = (x, y) => Math.round(215 + noise(x, y, 8, 64) * 30 + (hash(x, y) - 0.5) * 20);
const planks = (x) => (x % 16 < 2 ? 130 : 215 + (Math.floor(x / 16) % 2) * 30);
// Kornet gir asfalten struktur.
const grain = (x, y) => Math.round(225 + (noise(x, y, 16, 128) - 0.5) * 30 + (hash(x, y) - 0.5) * 40);

// Loddrett fargeovergang bak hele bildet.
function skyTexture() {
  const n = 64, data = new Uint8Array(n * 4);
  for (let y = 0; y < n; y++) {
    // Rad 0 er nederst. Det meste av overgangen ligger over hustakene.
    const t = Math.max(0, y / (n - 1) - 0.4) / 0.6;
    data.set([...HORIZON.map((v, i) => Math.round(v + (ZENITH[i] - v) * t)), 255], y * 4);
  }
  const texture = new THREE.DataTexture(data, 1, n);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Brostein: forskjøvne rader med mørke fuger, runde kanter og litt ulik tone per stein.
const cobbles = (x, y) => {
  const row = Math.floor(y / 16), shifted = x + (row % 2) * 16;
  const column = Math.floor(shifted / 32) % 4, dx = shifted % 32, dy = y % 16;
  const edge = Math.min(dx, 31 - dx, dy, 15 - dy);
  if (edge < 1) return 105;
  const tone = 190 + hash(column + 1, row + 7) * 55 + (hash(x, y) - 0.5) * 24;
  return Math.round(Math.max(105, Math.min(255, tone - Math.max(0, 4 - edge) * 16)));
};

// Fortau: lyse heller med to striper av mørk småstein, på tvers av bredden (x).
const slabs = (x, y) => {
  const stripe = (x >= 30 && x < 40) || (x >= 88 && x < 98);
  if (stripe) return x % 5 === 0 || y % 8 === 0 ? 95 : 135 + hash(x >> 2, y >> 3) * 40;
  const column = x < 30 ? 0 : x < 88 ? 1 : 2, shifted = y + column * 21;
  if (shifted % 64 < 1 || x === 29 || x === 40 || x === 87 || x === 98) return 160;
  return Math.round(218 + hash(column + 3, Math.floor(shifted / 64) % 2) * 25 + (hash(x, y) - 0.5) * 18);
};

// Rund, myk flekk laget i kode, brukt til skyene.
function glowTexture() {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - 31.5, y - 31.5) / 31.5;
    data.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(0, 1 - d) * 1.8))], (y * n + x) * 4);
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Der det kan stå trær: langs kantsteinen, unna gavltekster, lykter og krysset.
function treeSpots() {
  const spots = [];
  for (const s of [-1, 1]) {
    for (let z = 2; z > -130; z -= 7) {
      if (Math.abs(z - JUNCTION_Z) < 10) continue;
      if (s === LIBRARY.side && Math.abs(z - LIBRARY.z) < LIBRARY.width / 2 + 1.5) continue;
      if (MAIN_GABLES.some((g) => Math.sign(g.x) === s && z > g.z - 2 && z < g.z + 15)) continue;
      // Lyktene står annenhver side hver 14. meter.
      const lamp = Math.round((6 - z) / 14);
      if ((lamp % 2 ? 1 : -1) === s && Math.abs(z - (6 - lamp * 14)) < 2) continue;
      spots.push([3.75 * s, z]);
    }
    for (let x = -9; x > -76; x -= 3.5) {
      const near = (g) => Math.sign(g.z - JUNCTION_Z) === s;
      if (GABLES.some((g) => near(g) && x > g.x - 2 && x < g.x + 13)) continue;
      if (BACK_SIGNS.some((b) => near(b) && x < b.x + 2 && x > b.x - 13)) continue;
      spots.push([x, JUNCTION_Z + 3.75 * s]);
    }
  }
  return spots;
}

// Trær: stamme med greiner, jord rundt og mange små blader i tre grønntoner.
function addTrees(scene) {
  let n = 11;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const spots = treeSpots(), dummy = new THREE.Object3D();
  const many = (name, geometry, color, count) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }), count);
    mesh.name = name;
    scene.add(mesh);
    return mesh;
  };
  const place = (mesh, i, x, y, z, sx, sy, sz, rx = 0, rz = 0) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rx, random() * Math.PI, rz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const wood = new THREE.CylinderGeometry(0.7, 1, 1, 7);
  const trunks = many('stamme', wood, 0x6b5340, spots.length), branches = many('greiner', wood, 0x6b5340, spots.length * 4);
  const soil = many('jord', new THREE.BoxGeometry(1, 1, 1), 0xa98c62, spots.length);
  const leaf = new THREE.TetrahedronGeometry(1), each = 130;
  const crowns = [0x4f8f34, 0x6aab3c, 0x3f7a30].map((color) => many('løv', leaf, color, spots.length * each));
  spots.forEach(([x, z], t) => {
    place(trunks, t, x, 1.5, z, 0.17, 3, 0.17);
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 0.035, z);
    dummy.scale.set(0.9, 0.012, 0.9);
    dummy.updateMatrix();
    soil.setMatrixAt(t, dummy.matrix);
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2, lean = 0.55;
      place(branches, t * 4 + b, x + Math.cos(a) * 0.35, 3.3, z + Math.sin(a) * 0.35, 0.07, 1.3, 0.07, Math.sin(a) * lean, -Math.cos(a) * lean);
    }
    const size = 0.85 + random() * 0.3;
    crowns.forEach((crown, c) => {
      for (let k = 0; k < each; k++) {
        // Jevnt fordelt i en litt flattrykt kule.
        const u = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.cbrt(random()) * size, q = Math.sqrt(1 - u * u);
        const leafSize = 0.13 + random() * 0.09;
        place(crown, t * each + k, x + q * Math.cos(a) * r * 1.5, 4.3 + u * r * 1.2 + (c - 1) * 0.15, z + q * Math.sin(a) * r * 1.5, leafSize, leafSize * 0.5, leafSize, random() * 2, random() * 2);
      }
    });
  });
}

export function makeWorld() {
  seed = 7;
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(new THREE.Color().setRGB(...HORIZON.map((v) => v / 255), THREE.SRGBColorSpace), 40, 170);
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x9a8a70, 1.5));
  const sun = new THREE.DirectionalLight(0xffefd0, 2.4);
  sun.position.set(-6, 10, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 45 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  // Noen få sommerskyer rundt hele byen.
  const puff = glowTexture();
  const cloud = new THREE.SpriteMaterial({ map: puff, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  for (const [x, y, z, w] of [[-45, 34, -175, 46], [30, 45, -180, 34], [70, 30, -120, 40], [-95, 36, -80, 44], [55, 42, 40, 36], [-30, 38, 70, 40], [-130, 30, -30, 42]]) {
    for (const [dx, dy, size] of [[0, 0, 1], [-0.3, -0.06, 0.65], [0.32, -0.04, 0.7]]) {
      const part = new THREE.Sprite(cloud);
      part.name = 'sky';
      part.position.set(x + dx * w, y + dy * w, z);
      part.scale.set(w * size, w * size * 0.42, 1);
      scene.add(part);
    }
  }

  const length = 220, mid = -80;
  box(scene, 130, 0.2, length, -35, -0.16, mid, std(0x8a8477));
  // Veien legges i strekk: brostein, med asfalt der det er malt i veien.
  // turned: strekket går langs x, i sidegaten.
  const surface = (name, length, x, z, turned) => {
    const stone = name === 'brostein';
    const map = stone ? pattern(128, 128, cobbles, 6 / 1.2, length / 1.2) : pattern(128, 128, grain, 1.5, length / 4);
    map.anisotropy = 8;
    const material = new THREE.MeshStandardMaterial({ color: stone ? 0x9d9c97 : 0x6b6e74, roughness: 0.95, map });
    if (stone) Object.assign(material, { bumpMap: map, bumpScale: 2 });
    const mesh = box(scene, 6, 0.1, length, x, -0.05, z, material);
    mesh.rotation.y = turned ? Math.PI / 2 : 0;
    mesh.name = name;
  };
  const along = (name, from, to) => surface(name, from - to, 0, (from + to) / 2);
  along('brostein', mid + length / 2, JUNCTION_Z + 12);
  along('veibane', JUNCTION_Z + 12, JUNCTION_Z - 6);
  along('brostein', JUNCTION_Z - 6, mid - length / 2);
  const kerb = std(0xd6cfc2);
  // Et strekk fortau med kantstein. turned: strekket går langs x, i sidegaten.
  const walk = (s, length, x, z, turned) => {
    const map = pattern(128, 128, slabs, 1, length / 2.4);
    map.anisotropy = 8;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = turned ? Math.PI / 2 : 0;
    box(group, 2.5, 0.12, length, 4.25 * s, -0.03, 0, new THREE.MeshStandardMaterial({ color: 0xc9c1b2, roughness: 0.95, map })).name = 'fortau';
    box(group, 0.14, 0.14, length, 3.05 * s, -0.02, 0, kerb);
    scene.add(group);
  };
  const run = (s, from, to) => walk(s, from - to, 0, (from + to) / 2);
  run(1, mid + length / 2, mid - length / 2);
  run(-1, mid + length / 2, JUNCTION_Z + 3);
  run(-1, JUNCTION_Z - 3, mid - length / 2);
  const stripes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.01, 1.6), std(0xf2eee2), 49);
  for (let i = 0; i < 49; i++) {
    const z = 14 - i * 4, place = new THREE.Matrix4().makeTranslation(-1.6, 0.006, z);
    // Ingen stripe tvers gjennom veimerkingen.
    // Bare asfalten har stripe.
    const paved = z < JUNCTION_Z + 11 && z > JUNCTION_Z - 5;
    if (!paved || Math.abs(z - MARK.z) < MARK.length / 2 + 1 || Math.abs(z - JUNCTION_Z) < 4) place.scale(new THREE.Vector3(0, 0, 0));
    stripes.setMatrixAt(i, place);
  }
  scene.add(stripes);

  // Like deler samles og tegnes i ett kall per navn og farge.
  const bits = new Map();
  // Sidegaten bygges som hovedgaten og vris 90 grader på plass.
  const side = new THREE.Group();
  side.name = 'sidegate';
  side.position.z = JUNCTION_Z;
  side.rotation.y = Math.PI / 2;
  side.updateMatrix();
  scene.add(side);
  let street = null;
  // shape: annen form enn kloss. color: egen farge per del. lean: helning langs gaten.
  const put = (name, material, w, h, d, x, y, z, tilt = 0, { shape = 'box', color, lean = 0 } = {}) => {
    const key = name + material.uuid + shape;
    if (!bits.has(key)) bits.set(key, { name, material, shape, list: [] });
    bits.get(key).list.push([w, h, d, x, y, z, street, tilt, lean, color]);
  };

  const plaster = pattern(64, 64, rough, 1, 1);
  const stone = pattern(96, 64, brick, 1, 1);
  const boards = pattern(64, 64, planks, 1, 1);
  // [farge, mønster, bredde og høyde på én flis]
  const facades = [[0xc4614c, stone, 1.3, 0.45], [0xf1e4c6, plaster, 2, 2], [0x6f9fc0, boards, 1, 2],
    [0xe8b04f, plaster, 2, 2], [0x8fae7a, boards, 1, 2], [0xe6d3c4, stone, 1.3, 0.45]]
    .map(([color, map, tw, th]) => ({ material: new THREE.MeshStandardMaterial({ color, map, roughness: 0.9 }), tw, th }));

  const roof = std(0x7d4a3c), frame = std(0xfaf6ec), metal = std(0x3a3f47), stoneStep = std(0x6d675f);
  const doors = [0x4a2f1e, 0x2f4a44, 0x6a2a26, 0x23324a].map(std);
  // Vindusglass som speiler himmelen.
  const lit = [0x9cc4de, 0xb8d8ea, 0x87b0cc].map(flat), dark = flat(0x55768f), curtain = flat(0xe9e0d0);
  const lampGlass = flat(0xdfe8ee), soil = std(0x5a3a22), leaf = std(0x2f5a34), bloom = [0xc0453a, 0xd9a13b, 0xd8d2c4].map(flat);

  const shopFront = makeShops(put);
  const gableCloth = std(0xd2453a), gableWhite = std(0xfbf7ee);
  // Husene fullføres til slutt, når vi vet hvilke som får butikk.
  const lots = [];
  // Benker og postkasser på hovedveien: [z, side].
  const BENCHES = [[-12, -1], [-52, 1], [-88, -1], [-116, -1]], POST = [[-24, 1], [-104, 1]];
  const free = (s) => (z) => street !== null || ![...BENCHES, ...POST].some(([at, side]) => side === s && Math.abs(at - z) < 2);

  // front er avstanden fra midten av gaten til fasaden.
  // taken: strekk [fra, til] som gavlhus og glipene foran dem har tatt.
  const houses = (s, from, to, skip, front = 5.5, taken = []) => {
    let z = from;
    while (z > to) {
      let d = 5 + rnd() * 4;
      const h = 3.2 + rnd() * 2.6, depth = 4 + rnd() * 2;
      const inside = taken.find(([lo, hi]) => z <= hi && z > lo);
      if (inside) {
        z = inside[0];
        continue;
      }
      // Huset kortes inn så det stopper der neste strekk begynner.
      const next = Math.max(to, ...taken.map(([, hi]) => hi).filter((hi) => hi < z));
      d = Math.min(d, z - next);
      if (d < 2.6) {
        z = next;
        continue;
      }
      const centre = z - d / 2;
      z -= d;
      if (z > next) z -= Math.min(z - next, 0.3 + rnd() * 1.2);
      // Plass til kaféen på høyre side.
      if (skip(centre, d)) continue;
      const x = s * (front + depth / 2), face = pick(facades);
      // Flisene får samme størrelse på alle hus: skaler UV etter veggens mål.
      const shell = new THREE.BoxGeometry(depth, h, d), uv = shell.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < 8 ? d : depth) / face.tw, uv.getY(i) * h / face.th);
      const wall = new THREE.Mesh(shell, face.material);
      wall.name = 'fasade';
      wall.position.set(x, h / 2, centre);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(depth * 0.62, depth * 0.62, d + 0.2, 3), roof);
      top.rotation.x = -Math.PI / 2;
      top.scale.z = 0.55;
      top.position.set(x, h + depth * 0.62 * 0.55 * 0.5, centre);
      (street ?? scene).add(wall, top);

      // Utstikk regnet fra veggen og ut mot gaten.
      const out = (n) => s * (front - n);
      put('sokler', stoneStep, 0.08, 0.35, d, out(0.04), 0.17, centre);
      put('takrenner', metal, 0.16, 0.1, d + 0.2, out(0.08), h - 0.03, centre);
      put('takrenner', metal, 0.08, h, 0.08, out(0.06), h / 2, centre - d / 2 + 0.15);
      put('piper', face.material.map === stone ? stoneStep : soil, 0.4, 0.9, 0.4, s * (front + depth * 0.55), h + 1, centre + d * 0.2);

      const door = centre + (rnd() - 0.5) * (d - 2.4);
      put('karmer', frame, 0.06, 1.95, 1.06, out(0.03), 0.98, door);
      put('dører', pick(doors), 0.08, 1.82, 0.86, out(0.05), 0.92, door);
      put('vinduer', lit[0], 0.02, 0.3, 0.5, out(0.1), 1.55, door);
      put('trapper', stoneStep, 0.5, 0.1, 1.2, out(0.25), 0.08, door);
      put('lykter', lampGlass, 0.1, 0.14, 0.1, out(0.08), 2.15, door);

      const spans = [[centre - d / 2 + 0.3, door - 0.75], [door + 0.75, centre + d / 2 - 0.3]].filter(([from, to]) => to - from >= 1.1);
      const frameOf = street;
      lots.push({ s, z: centre, frameOf, spans, finish: (type) => {
      street = frameOf;
      const shop = Boolean(type);
      if (shop) {
        shopFront(type, out, s, { centre, d, door, spans, free: free(s) });
        const spot = new THREE.Object3D();
        spot.name = 'skiltplass';
        spot.userData = { type: type.type, width: d - 0.4 };
        spot.position.set(out(0.11), 2.52, centre);
        spot.rotation.y = -s * Math.PI / 2;
        (frameOf ?? scene).add(spot);
      }
      // Over butikken begynner vinduene høyere, så skiltet får plass.
      for (let wy = shop ? 3.35 : 1.25; wy < h - (shop ? 0.55 : 0.4); wy += 1.5) {
        for (let wz = centre - d / 2 + 1; wz < centre + d / 2 - 0.6; wz += 1.6) {
          if (wy < 2 && Math.abs(wz - door) < 1) continue;
          const on = rnd() < 0.45;
          put('karmer', frame, 0.05, 0.99, 0.84, out(0.025), wy, wz);
          put('vinduer', on ? pick(lit) : dark, 0.02, 0.85, 0.7, out(0.06), wy, wz);
          put('karmer', frame, 0.02, 0.85, 0.04, out(0.075), wy, wz);
          put('karmer', frame, 0.02, 0.04, 0.7, out(0.075), wy + 0.14, wz);
          put('karmer', frame, 0.14, 0.06, 0.92, out(0.07), wy - 0.5, wz);
          if (on && rnd() < 0.45) for (const side of [-0.25, 0.25]) put('gardiner', curtain, 0.02, 0.85, 0.17, out(0.072), wy, wz + side);
          if (wy < 2 && rnd() < 0.35) {
            put('blomsterkasse', soil, 0.2, 0.14, 0.8, out(0.14), wy - 0.62, wz);
            put('planter', leaf, 0.18, 0.1, 0.74, out(0.14), wy - 0.5, wz);
            const flower = pick(bloom);
            for (let k = -0.3; k <= 0.3; k += 0.15) put('blomster', flower, 0.07, 0.07, 0.07, out(0.18), wy - 0.43, wz + k);
          }
        }
      }
      } });
    }
  };
  const taken = (s) => MAIN_GABLES.filter((g) => Math.sign(g.x) === s).map((g) => [g.z - GABLE_LENGTH, g.z + GAP])
    .concat(s === LIBRARY.side ? [[LIBRARY.z - LIBRARY.width / 2, LIBRARY.z + LIBRARY.width / 2]] : []);
  houses(1, 16, -185, (c) => c > CAFE_Z - 9 && c < CAFE_Z + 9, 5.5, taken(1));
  houses(-1, 16, -185, (c, d) => c - d / 2 < JUNCTION_Z + 5.5 && c + d / 2 > JUNCTION_Z - 5.5, 5.5, taken(-1));
  street = side;
  // Inne i sidegaten går z-aksen langs gaten, og s = 1 er gavlenes side -1.
  for (const s of [-1, 1]) {
    // Kaffe og Te har en glipe bak seg også, så teksten på bakgavlen synes på returen.
    const own = GABLES.map((g, i) => [g, i < 2 ? GAP : 0]).filter(([g]) => Math.sign(g.z - JUNCTION_Z) === -s)
      .map(([g, rear]) => [g.x - GABLE_LENGTH - rear, g.x + GAP]);
    houses(s, -12, -76, () => false, 5.5, own);
  }

  // Hver butikk får det ledige huset nærmest sin plass, annenhver side.
  const chosen = new Map();
  const place = (shops, inSide, first, step, start) => shops.forEach((type, i) => {
    const wanted = first - i * step, s = i % 2 ? -start : start;
    const free = lots.filter((lot) => Boolean(lot.frameOf) === inSide && lot.spans.length && !chosen.has(lot));
    const same = free.filter((lot) => lot.s === s);
    const best = (same.length ? same : free).sort((a, b) => Math.abs(a.z - wanted) - Math.abs(b.z - wanted))[0];
    if (best) chosen.set(best, type);
  });
  place(SHOPS.filter((shop) => !SIDE_SHOPS.includes(shop.type)), false, -8, 15.2, 1);
  place(SHOPS.filter((shop) => SIDE_SHOPS.includes(shop.type)), true, -16, 15, -1);
  lots.forEach((lot) => lot.finish(chosen.get(lot)));
  street = null;
  addLibrary(scene, put, new THREE.MeshStandardMaterial({ color: 0xded5c0, roughness: 0.9, map: pattern(96, 64, brick, 14 / 2.4, 6.6 / 0.7) }));

  // Liv på fortauet.
  for (const [z, s] of BENCHES) {
    put('benk', soil, 0.45, 0.07, 1.6, s * 5, 0.47, z);
    put('benk', soil, 0.07, 0.4, 1.6, s * 5.24, 0.75, z);
    for (const dz of [-0.7, 0.7]) put('benk', metal, 0.4, 0.45, 0.07, s * 5.02, 0.23, z + dz);
  }
  const red = std(0x8d2a24);
  for (const [z, s] of POST) {
    put('postkasse', metal, 0.1, 0.8, 0.1, s * 5.1, 0.4, z);
    put('postkasse', red, 0.34, 0.46, 0.42, s * 5.1, 1, z);
    put('postkasse', flat(0xe8c56a), 0.02, 0.04, 0.24, s * 4.92, 1.08, z);
  }
  const parked = makeBike({ goods: false }).group;
  parked.position.set(-4.9, 0.04, -44);
  parked.rotation.y = 0.12;
  scene.add(parked);

  addTrees(scene);
  const stroll = addPeople(scene);

  const shapes = {}, dummy = new THREE.Object3D(), tint = new THREE.Color();
  for (const { name, material, shape, list } of bits.values()) {
    const mesh = new THREE.InstancedMesh(shapes[shape] ??= SHAPES[shape](), material, list.length);
    mesh.name = name;
    list.forEach(([w, h, d, x, y, z, frameOf, tilt, lean, color], i) => {
      if (color !== undefined) mesh.setColorAt(i, tint.set(color));
      dummy.rotation.set(lean, 0, tilt);
      dummy.scale.set(w, h, d);
      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      if (frameOf) dummy.matrix.premultiply(frameOf.matrix);
      mesh.setMatrixAt(i, dummy.matrix);
    });
    scene.add(mesh);
  }

  const iron = std(0x2b3238);
  for (let z = 6, i = 0; z > -170; z -= 14, i++) {
    const s = i % 2 ? 1 : -1;
    box(scene, 0.12, 3.4, 0.12, 3.6 * s, 1.7, z, iron);
    box(scene, 0.7, 0.06, 0.06, 3.3 * s, 3.4, z, iron);
    box(scene, 0.22, 0.16, 0.22, 3 * s, 3.3, z, flat(0xdfe8ee));
  }

  // Sidegaten: vei, fortau og lykter. Skiltene settes opp i signs.js.
  for (const [name, from, to] of [['veibane', -3, -10], ['brostein', -10, -58], ['veibane', -58, -78]]) {
    surface(name, from - to, (from + to) / 2, JUNCTION_Z, true);
  }
  for (const s of [-1, 1]) walk(s, 72.5, -41.75, JUNCTION_Z, true);
  for (const [x, s] of SIDE_LAMPS) {
    const z = JUNCTION_Z + 3.6 * s;
    box(scene, 0.12, 3.4, 0.12, x, 1.7, z, iron);
    box(scene, 0.06, 0.06, 0.7, x, 3.4, JUNCTION_Z + 3.3 * s, iron);
    box(scene, 0.22, 0.16, 0.22, x, 3.3, JUNCTION_Z + 3 * s, flat(0xdfe8ee));
  }

  const wood = std(0x5a3a22), trim = std(0xd9c7a0), brass = new THREE.MeshStandardMaterial({ color: 0xbd8b3b, roughness: 0.3, metalness: 0.7 });

  // Gavlhus med gavlen mot den som kommer. Teksten males på i signs.js.
  const edge = std(0xfaf6ec), slate = std(0x6e4a40);
  const gableHouse = ({ x, z, yaw, width: gw, height: gh }, color, inward, form, kledning) => {
    const house = new THREE.Group();
    house.userData = { form, kledning };
    // Sideveggene går rett langs gaten. Bare gavlen skjæres, så den vender litt inn mot veien.
    const base = Math.abs(yaw) < 1 ? 0 : -Math.PI / 2, k = -inward * Math.tan(YAW);
    const shear = new THREE.Matrix4().set(1, 0, k, -k * inward * gw / 2, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    house.matrixAutoUpdate = false;
    house.matrix.makeRotationY(base).setPosition(x, 0, z).multiply(shear);
    house.matrixWorldNeedsUpdate = true;
    const [map, tw, th] = { tegl: [brick, 1.3, 0.45], bord: [planks, 1, 2], puss: [rough, 2, 2] }[kledning];
    const skin = (u, v) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, map: pattern(map === brick ? 96 : 64, 64, map, u, v) });
    const paint = skin(gw / tw, gh / th);
    const length = GABLE_LENGTH, rise = { spiss: 2, slak: 1, trapp: 1.5, flat: 0 }[form];
    box(house, length, gh, gw, -length / 2, gh / 2, 0, paint);
    if (rise) {
      const peak = new THREE.Shape([new THREE.Vector2(-gw / 2, 0), new THREE.Vector2(gw / 2, 0), new THREE.Vector2(0, rise)]);
      const attic = new THREE.Mesh(new THREE.ExtrudeGeometry(peak, { depth: length, bevelEnabled: false }), std(color));
      attic.rotation.y = -Math.PI / 2;
      attic.position.set(0, gh, 0);
      house.add(attic);
      // Takflatene, med en lys vindski så formen synes i mørket.
      const slope = Math.atan2(rise, gw / 2), span = Math.hypot(rise, gw / 2) + 0.25;
      for (const side of [-1, 1]) {
        const roofing = box(house, length + 0.2, 0.1, span, -length / 2 + 0.1, gh + rise / 2 + 0.08, side * gw / 4, slate);
        const board = box(house, 0.08, 0.14, span, 0.22, gh + rise / 2 + 0.08, side * gw / 4, edge);
        roofing.rotation.x = board.rotation.x = side * slope;
      }
    }
    // Trappegavl og flat fasade går opp foran taket, med lyse dekkbord.
    const steps = form === 'trapp' ? [[gw, 0.5], [gw * 0.68, 0.5], [gw * 0.36, 0.5], [gw * 0.12, 0.5]] : form === 'flat' ? [[gw, 0.6]] : [];
    let top = gh;
    for (const [w, h] of steps) {
      box(house, 0.3, h, w, -0.15, top + h / 2, 0, std(color));
      box(house, 0.45, 0.09, w + 0.12, -0.15, top + h, 0, edge);
      top += h;
    }
    // Vinduer i veggen mot gaten.
    street = house;
    for (const wx of [-1.3, -3.6, -5.9]) for (const wy of [1.3, 3]) {
      // Samles med de andre vinduene, så de tegnes i ett kall.
      put('karmer', frame, 0.9, 0.99, 0.05, wx, wy, inward * (gw / 2 + 0.02));
      put('vinduer', rnd() < 0.5 ? pick(lit) : dark, 0.74, 0.83, 0.03, wx, wy, inward * (gw / 2 + 0.04));
    }
    street = null;
    scene.add(house);
    return house;
  };

  // Varene i vinduet, én sort per tjeneste.
  const can = (r, h, material) => new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, h, 12), material);
  const loaf = std(0xc98a3e), bun = new THREE.SphereGeometry(0.17, 14, 10);
  const goods = [
    ['kanne', (z, i) => can(0.14, 0.36, i % 2 ? iron : brass)],
    ['teboks', (z, i) => can(0.12, 0.3, i % 2 ? std(0x2f5a34) : std(0x8d2a24))],
    ['brød', () => { const m = new THREE.Mesh(bun, loaf); m.scale.set(1, 0.6, 1.3); return m; }],
    ['matpakke', (z, i) => new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18 + (i % 2) * 0.1, 0.32), i % 2 ? trim : std(0xb98a5a))],
  ];
  // Veggen med plass til tekst, vindu under og lampe over.
  const writable = (wall, towardRoad, name = 'veggplass') => {
    // Alt på veggen samles mot veisiden.
    const house = new THREE.Group();
    house.name = 'vegg';
    house.position.z = towardRoad;
    wall.add(house);
    const spot = new THREE.Object3D();
    spot.name = name;
    spot.position.set(0.03, 3.15, 0);
    house.add(spot);
    box(house, 0.04, 0.95, 2.4, 0.01, 0.95, 0, flat(0xfaedd2)).name = 'vindu';
    // Liten stripet markise over vinduet.
    for (let i = 0; i < 10; i++) {
      const slat = box(house, 0.5, 0.04, 0.27, 0.24, 1.66, -1.215 + i * 0.27, i % 2 ? gableWhite : gableCloth);
      slat.rotation.z = -0.3;
      slat.name = 'markise';
    }
    box(house, 0.22, 0.07, 2.6, 0.08, 0.45, 0, trim);
    box(house, 0.08, 0.07, 2.6, 0.04, 1.46, 0, trim);
    for (const z of [-1.23, 0, 1.23]) box(house, 0.08, 1, 0.06, 0.04, 0.95, z, wood);
    // Lampe over teksten.
    box(house, 0.35, 0.04, 0.04, 0.17, 5.15, 0, iron);
    box(house, 0.14, 0.1, 0.6, 0.36, 5.1, 0, iron);
    return house;
  };
  [[0x9c3f32, 'spiss', 'tegl'], [0x2f6b55, 'trapp', 'puss'], [0xa8701f, 'slak', 'bord'], [0x2f5f92, 'flat', 'bord']].forEach(([color, form, kledning], i) => {
    const place = GABLES[i], house = gableHouse(place, color, -Math.sign(place.z - JUNCTION_Z), form, kledning);
    house.name = `gavl${i}`;
    const wall = writable(house, -Math.sign(place.z - JUNCTION_Z) * (place.width / 2 - TEXT_AT));
    const [name, make] = goods[i];
    [-0.85, -0.4, 0.4, 0.85].forEach((z, k) => {
      const item = make(z, k);
      item.name = name;
      item.position.set(0.12, name === 'brød' ? 0.6 : 0.66, z);
      wall.add(item);
    });
  });
  // Returen: Kaffe og Te har en åpen bakgavl, med samme vindu og lampe.
  for (const i of [0, 1]) {
    const rear = new THREE.Group();
    rear.position.x = -GABLE_LENGTH;
    rear.rotation.y = Math.PI;
    scene.getObjectByName(`gavl${i}`).add(rear);
    // Bakveggen er vendt, så veisiden ligger motsatt vei.
    writable(rear, Math.sign(GABLES[i].z - JUNCTION_Z) * (GABLES[i].width / 2 - TEXT_AT), 'bakplass');
  }
  [[0x844457, 'spiss', 'tegl'], [0x2f6a7d, 'trapp', 'puss'], [0x8a6328, 'slak', 'bord']].forEach(([color, form, kledning], i) => {
    const place = MAIN_GABLES[i], house = gableHouse(place, color, Math.sign(place.x), form, kledning);
    house.name = `hovedgavl${i}`;
    writable(house, Math.sign(place.x) * (place.width / 2 - TEXT_AT));
  });

  // Kaféen: fasaden vender mot gaten (-x), med et grunt rom bak vinduene.
  const cafe = new THREE.Group();
  cafe.name = 'kafé';
  const bricks = (w, h) => new THREE.MeshStandardMaterial({ color: 0x4f8a76, roughness: 0.85, map: pattern(96, 64, brick, w / 1.3, h / 0.45) });
  const at = (z) => CAFE_Z + z;
  box(cafe, 4.1, 4.4, 10, 8.55, 2.2, CAFE_Z, bricks(10, 4.4));
  box(cafe, 0.3, 2.1, 10, 5.65, 3.35, CAFE_Z, bricks(10, 2.1));
  box(cafe, 5.4, 0.3, 10.4, 8.1, 4.55, CAFE_Z, roof);
  box(cafe, 0.5, 0.16, 10.3, 5.55, 4.36, CAFE_Z, trim);
  for (const [z, w] of [[-4.575, 0.85], [-1, 0.5], [0.5, 0.3], [4.275, 1.45]]) box(cafe, 0.3, 2.3, w, 5.65, 1.15, at(z), bricks(w, 2.3));
  for (const z of [-5, 5]) box(cafe, 1, 2.3, 0.1, 6, 1.15, at(z), bricks(1, 2.3));

  const inside = new THREE.Group();
  inside.name = 'innside';
  box(inside, 0.05, 2.3, 9.9, 6.46, 1.15, CAFE_Z, flat(0xc98a4a));
  box(inside, 0.9, 0.05, 9.9, 6, 0.03, CAFE_Z, wood);
  for (const y of [1.35, 1.75]) {
    box(inside, 0.16, 0.04, 8.6, 6.35, y, CAFE_Z, wood);
    for (let z = -4; z <= 4; z += 0.27) {
      const h = 0.12 + rnd() * 0.16;
      box(inside, 0.09, h, 0.09, 6.34, y + 0.02 + h / 2, at(z), pick([trim, wood, brass]));
    }
  }
  box(inside, 0.45, 0.95, 3, 6.15, 0.48, at(2.1), wood);
  box(inside, 0.55, 0.06, 3.1, 6.12, 0.99, at(2.1), trim);
  box(inside, 0.3, 0.36, 0.5, 6.12, 1.2, at(1.3), brass);
  for (const z of [-3.4, -2, 1.3, 2.9]) {
    box(inside, 0.01, 0.45, 0.01, 5.95, 2.08, at(z), iron);
    box(inside, 0.13, 0.11, 0.13, 5.95, 1.82, at(z), flat(0xfff2cf));
  }
  cafe.add(inside);

  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.14, depthWrite: false });
  for (const [z, w] of [[-2.7, 2.9], [2.1, 2.9]]) {
    box(cafe, 0.34, 0.6, w, 5.65, 0.3, at(z), wood);
    box(cafe, 0.42, 0.07, w + 0.1, 5.6, 0.63, at(z), trim);
    box(cafe, 0.02, 1.65, w, 5.6, 1.48, at(z), glass).name = 'glass';
    for (let k = -2; k <= 2; k += 2) box(cafe, 0.09, 1.65, 0.06, 5.55, 1.48, at(z + k * w / 4), wood);
    for (const y of [1.95, 2.31]) box(cafe, 0.09, 0.06, w, 5.55, y, at(z), wood);
    // Markise i striper.
    for (let k = 0; k < 9; k++) {
      const cloth = box(cafe, 0.95, 0.05, (w + 0.3) / 9, 5.1, 2.55, at(z - (w + 0.3) / 2 + (k + 0.5) * (w + 0.3) / 9), k % 2 ? trim : std(0x9a3d32));
      cloth.rotation.z = 0.32;
    }
  }

  const door = new THREE.Group();
  door.name = 'dør';
  box(door, 0.08, 2.25, 1.1, 5.66, 1.13, at(-0.2), wood);
  box(door, 0.05, 1.1, 0.7, 5.6, 1.5, at(-0.2), flat(0xe8b468));
  box(door, 0.06, 0.04, 0.7, 5.57, 1.5, at(-0.2), wood);
  box(door, 0.08, 0.05, 0.2, 5.55, 1.02, at(-0.55), brass);
  box(door, 0.6, 0.08, 1.4, 5.3, 0.06, at(-0.2), std(0x6d675f));
  cafe.add(door);

  for (const z of [-4.6, 0.55]) {
    box(cafe, 0.36, 0.42, 0.36, 5.25, 0.24, at(z), std(0x7a3b32));
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), std(0x2f5a34));
    bush.position.set(5.25, 0.68, at(z));
    cafe.add(bush);
  }
  for (const z of [3.4, 1.4]) {
    box(cafe, 0.65, 0.05, 0.65, 4.9, 0.74, at(z), wood);
    box(cafe, 0.07, 0.72, 0.07, 4.9, 0.37, at(z), iron);
    box(cafe, 0.08, 0.14, 0.08, 4.9, 0.84, at(z), flat(0xfff0c8));
    for (const side of [-0.65, 0.65]) {
      box(cafe, 0.36, 0.05, 0.36, 4.9, 0.46, at(z + side), wood);
      box(cafe, 0.36, 0.4, 0.04, 4.9, 0.7, at(z + side * 1.27), wood);
      for (const dx of [-0.15, 0.15]) for (const dz of [-0.15, 0.15]) box(cafe, 0.03, 0.45, 0.03, 4.9 + dx, 0.23, at(z + side + dz), iron);
    }
  }
  // Sykkelstativet bak og foran der sykkelen settes.
  for (const z of [-0.75, 0.75]) {
    box(cafe, 0.05, 0.5, 0.05, PARK_X + 0.65, 0.25, END_Z + z, iron);
    box(cafe, 0.05, 0.5, 0.05, PARK_X + 1.05, 0.25, END_Z + z, iron);
    box(cafe, 0.45, 0.05, 0.05, PARK_X + 0.85, 0.5, END_Z + z, iron);
  }
  scene.add(cafe);

  scene.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true;
    if (o.isMesh && o.material.isMeshBasicMaterial) o.castShadow = false;
  });
  scene.userData = { sun, walk: stroll };
  return scene;
}

export function lightLamps(scene, z, x = 0, heading = 0) {
  const { sun } = scene.userData;
  // Skyggen følger sykkelen.
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  sun.position.set(x - 6, 10, z + 5);
  sun.target.position.set(x + fx * 4, 0, z + fz * 4);
}
