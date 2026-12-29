import * as THREE from '../vendor/three.module.js';
import { END_Z, PARK_X, JUNCTION_Z, MARK, GABLES, MAIN_GABLES, GAP, GABLE_LENGTH, YAW, TEXT_AT, SIDE_LAMPS } from './path.js';
import { makeBike } from './bike.js';

// Gaten: vei fra x = -3 til 3, fortau til husene ved |x| = 5.5.
const SKY = 0x1b2440;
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
// Våte flekker: lave verdier er blankest. Kornet gir asfalten struktur.
const puddles = (x, y) => {
  const wet = noise(x, y, 32, 128) * 0.7 + noise(x, y, 16, 128) * 0.3;
  const grain = (hash(x, y) - 0.5) * 50;
  return Math.round(Math.max(70, Math.min(255, 110 + (wet - 0.3) * 420 + grain)));
};

// Rund, myk lysflekk laget i kode.
function glowTexture() {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - 31.5, y - 31.5) / 31.5;
    data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 2)], (y * n + x) * 4);
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function makeWorld() {
  seed = 7;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 16, 75);
  scene.add(new THREE.HemisphereLight(0x8ea6e0, 0x2a2018, 1.3));
  const moon = new THREE.DirectionalLight(0xaebfff, 0.9);
  moon.position.set(-6, 10, 5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 });
  moon.shadow.bias = -0.0005;
  scene.add(moon, moon.target);

  const length = 220, mid = -80;
  box(scene, 130, 0.2, length, -35, -0.16, mid, std(0x1a1d22));
  const wet = new THREE.MeshStandardMaterial({ color: 0x202329, roughness: 0.48, metalness: 0, roughnessMap: pattern(128, 128, puddles, 1.5, 55) });
  box(scene, 6, 0.1, length, 0, -0.05, mid, wet).name = 'veibane';
  const paving = std(0x4a4640), kerb = std(0x77716a);
  const run = (s, from, to) => {
    box(scene, 2.5, 0.12, from - to, 4.25 * s, -0.03, (from + to) / 2, paving);
    box(scene, 0.14, 0.14, from - to, 3.05 * s, -0.02, (from + to) / 2, kerb);
  };
  run(1, mid + length / 2, mid - length / 2);
  run(-1, mid + length / 2, JUNCTION_Z + 3);
  run(-1, JUNCTION_Z - 3, mid - length / 2);
  const stripes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.01, 1.6), std(0x8f8a7e), 49);
  for (let i = 0; i < 49; i++) {
    const z = 14 - i * 4, place = new THREE.Matrix4().makeTranslation(-1.6, 0.006, z);
    // Ingen stripe tvers gjennom veimerkingen.
    if (Math.abs(z - MARK.z) < MARK.length / 2 + 1 || Math.abs(z - JUNCTION_Z) < 4) place.scale(new THREE.Vector3(0, 0, 0));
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
  const put = (name, material, w, h, d, x, y, z) => {
    const key = name + material.uuid;
    if (!bits.has(key)) bits.set(key, { name, material, list: [] });
    bits.get(key).list.push([w, h, d, x, y, z, street]);
  };

  const plaster = pattern(64, 64, rough, 1, 1);
  const stone = pattern(96, 64, brick, 1, 1);
  const boards = pattern(64, 64, planks, 1, 1);
  // [farge, mønster, bredde og høyde på én flis]
  const facades = [[0x8a453a, stone, 1.3, 0.45], [0xc4bba9, plaster, 2, 2], [0x49647a, boards, 1, 2],
    [0x9a7743, plaster, 2, 2], [0x56654f, boards, 1, 2], [0xa89c92, stone, 1.3, 0.45]]
    .map(([color, map, tw, th]) => ({ material: new THREE.MeshStandardMaterial({ color, map, roughness: 0.9 }), tw, th }));

  const roof = std(0x232329), frame = std(0xb9ae98), metal = std(0x3a3f47), stoneStep = std(0x6d675f);
  const doors = [0x4a2f1e, 0x2f4a44, 0x6a2a26, 0x23324a].map(std);
  const lit = [0xffc878, 0xe89a55, 0xf4dcae].map(flat), dark = flat(0x1d2634), curtain = flat(0x9a5a3c);
  const lampGlass = flat(0xffe2a8), soil = std(0x5a3a22), leaf = std(0x2f5a34), bloom = [0xc0453a, 0xd9a13b, 0xd8d2c4].map(flat);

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

      for (let wy = 1.25; wy < h - 0.4; wy += 1.5) {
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
    }
  };
  const taken = (s) => MAIN_GABLES.filter((g) => Math.sign(g.x) === s).map((g) => [g.z - GABLE_LENGTH, g.z + GAP]);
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
  street = null;

  // Liv på fortauet.
  for (const [z, s] of [[-12, -1], [-52, 1], [-88, -1], [-116, -1]]) {
    put('benk', soil, 0.45, 0.07, 1.6, s * 5, 0.47, z);
    put('benk', soil, 0.07, 0.4, 1.6, s * 5.24, 0.75, z);
    for (const dz of [-0.7, 0.7]) put('benk', metal, 0.4, 0.45, 0.07, s * 5.02, 0.23, z + dz);
  }
  const red = std(0x8d2a24);
  for (const [z, s] of [[-24, 1], [-104, 1]]) {
    put('postkasse', metal, 0.1, 0.8, 0.1, s * 5.1, 0.4, z);
    put('postkasse', red, 0.34, 0.46, 0.42, s * 5.1, 1, z);
    put('postkasse', flat(0xe8c56a), 0.02, 0.04, 0.24, s * 4.92, 1.08, z);
  }
  const parked = makeBike({ goods: false }).group;
  parked.position.set(-4.9, 0.04, -44);
  parked.rotation.y = 0.12;
  scene.add(parked);

  const unit = new THREE.BoxGeometry(1, 1, 1), dummy = new THREE.Object3D();
  for (const { name, material, list } of bits.values()) {
    const mesh = new THREE.InstancedMesh(unit, material, list.length);
    mesh.name = name;
    list.forEach(([w, h, d, x, y, z, frameOf], i) => {
      dummy.scale.set(w, h, d);
      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      if (frameOf) dummy.matrix.premultiply(frameOf.matrix);
      mesh.setMatrixAt(i, dummy.matrix);
    });
    scene.add(mesh);
  }

  const glow = glowTexture(), lamps = [];
  const soft = (opacity) => ({ map: glow, color: 0xffb860, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.SpriteMaterial(soft(0.7)), pool = new THREE.MeshBasicMaterial(soft(0.38));
  const iron = std(0x15171b);
  // Lange, svake striper i asfalten under lys.
  const streak = new THREE.MeshBasicMaterial(soft(0.3));
  const reflect = (parent, x, z, w, l) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), streak);
    mesh.name = 'speiling';
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, Math.abs(x) > 3 ? 0.046 : 0.012, z);
    parent.add(mesh);
  };
  for (let z = 6, i = 0; z > -170; z -= 14, i++) {
    const s = i % 2 ? 1 : -1;
    box(scene, 0.12, 3.4, 0.12, 3.6 * s, 1.7, z, iron);
    box(scene, 0.7, 0.06, 0.06, 3.3 * s, 3.4, z, iron);
    box(scene, 0.22, 0.16, 0.22, 3 * s, 3.3, z, flat(0xffdfa0));
    const sprite = new THREE.Sprite(halo);
    sprite.position.set(3 * s, 3.3, z);
    sprite.scale.set(1.8, 1.8, 1);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), pool);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(2.6 * s, 0.045, z);
    scene.add(sprite, spot);
    reflect(scene, 2.1 * s, z + 3, 0.7, 11);
    lamps.push(new THREE.Vector3(3 * s, 3.1, z));
  }

  // Sidegaten: vei, fortau og lykter. Skiltene settes opp i signs.js.
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x202329, roughness: 0.55, roughnessMap: pattern(128, 128, puddles, 12, 1.5) });
  box(scene, 75, 0.1, 6, -40.5, -0.05, JUNCTION_Z, asphalt);
  for (const s of [-1, 1]) {
    box(scene, 72.5, 0.12, 2.5, -41.75, -0.031, JUNCTION_Z + 4.25 * s, paving);
    box(scene, 72.5, 0.14, 0.14, -41.75, -0.021, JUNCTION_Z + 3.05 * s, kerb);
  }
  for (const [x, s] of SIDE_LAMPS) {
    const z = JUNCTION_Z + 3.6 * s;
    box(scene, 0.12, 3.4, 0.12, x, 1.7, z, iron);
    box(scene, 0.06, 0.06, 0.7, x, 3.4, JUNCTION_Z + 3.3 * s, iron);
    box(scene, 0.22, 0.16, 0.22, x, 3.3, JUNCTION_Z + 3 * s, flat(0xffdfa0));
    const sprite = new THREE.Sprite(halo);
    sprite.position.set(x, 3.3, JUNCTION_Z + 3 * s);
    sprite.scale.set(1.8, 1.8, 1);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), pool);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(x, 0.045, JUNCTION_Z + 2.6 * s);
    scene.add(sprite, spot);
    lamps.push(new THREE.Vector3(x, 3.1, JUNCTION_Z + 3 * s));
  }

  const wood = std(0x5a3a22), trim = std(0xd9c7a0), brass = new THREE.MeshStandardMaterial({ color: 0xbd8b3b, roughness: 0.3, metalness: 0.7 });

  // Gavlhus med gavlen mot den som kommer. Teksten males på i signs.js.
  const edge = std(0x8a7a6a), slate = std(0x3b3440);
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
    box(house, 0.04, 0.95, 2.4, 0.01, 0.95, 0, flat(0xc98a4a)).name = 'vindu';
    box(house, 0.22, 0.07, 2.6, 0.08, 0.45, 0, trim);
    box(house, 0.08, 0.07, 2.6, 0.04, 1.46, 0, trim);
    for (const z of [-1.23, 0, 1.23]) box(house, 0.08, 1, 0.06, 0.04, 0.95, z, wood);
    // Lampe over teksten.
    box(house, 0.35, 0.04, 0.04, 0.17, 5.15, 0, iron);
    box(house, 0.14, 0.1, 0.6, 0.36, 5.1, 0, flat(0xffe2a8));
    const shine = new THREE.Sprite(new THREE.SpriteMaterial(soft(0.5)));
    shine.position.set(0.45, 5.05, 0);
    shine.scale.set(1.4, 0.8, 1);
    house.add(shine);
    return house;
  };
  [[0x6b332b, 'spiss', 'tegl'], [0x2f4f42, 'trapp', 'puss'], [0x7d5a2a, 'slak', 'bord'], [0x2f425c, 'flat', 'bord']].forEach(([color, form, kledning], i) => {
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
  [[0x5c3f4a, 'spiss', 'tegl'], [0x3f5560, 'trapp', 'puss'], [0x6a5134, 'slak', 'bord']].forEach(([color, form, kledning], i) => {
    const place = MAIN_GABLES[i], house = gableHouse(place, color, Math.sign(place.x), form, kledning);
    house.name = `hovedgavl${i}`;
    writable(house, Math.sign(place.x) * (place.width / 2 - TEXT_AT));
  });

  // Kaféen: fasaden vender mot gaten (-x), med et grunt rom bak vinduene.
  const cafe = new THREE.Group();
  cafe.name = 'kafé';
  const bricks = (w, h) => new THREE.MeshStandardMaterial({ color: 0x3d6258, roughness: 0.85, map: pattern(96, 64, brick, w / 1.3, h / 0.45) });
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
  const bulb = new THREE.SpriteMaterial(soft(0.9));
  for (const z of [-3.4, -2, 1.3, 2.9]) {
    box(inside, 0.01, 0.45, 0.01, 5.95, 2.08, at(z), iron);
    box(inside, 0.13, 0.11, 0.13, 5.95, 1.82, at(z), flat(0xfff2cf));
    const lit = new THREE.Sprite(bulb);
    lit.position.set(5.9, 1.82, at(z));
    lit.scale.set(0.7, 0.7, 1);
    inside.add(lit);
  }
  cafe.add(inside);

  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.14, depthWrite: false });
  const haloWindow = new THREE.MeshBasicMaterial(soft(0.22));
  for (const [z, w] of [[-2.7, 2.9], [2.1, 2.9]]) {
    box(cafe, 0.34, 0.6, w, 5.65, 0.3, at(z), wood);
    box(cafe, 0.42, 0.07, w + 0.1, 5.6, 0.63, at(z), trim);
    box(cafe, 0.02, 1.65, w, 5.6, 1.48, at(z), glass).name = 'glass';
    for (let k = -2; k <= 2; k += 2) box(cafe, 0.09, 1.65, 0.06, 5.55, 1.48, at(z + k * w / 4), wood);
    for (const y of [1.95, 2.31]) box(cafe, 0.09, 0.06, w, 5.55, y, at(z), wood);
    const glowing = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, 3), haloWindow);
    glowing.name = 'glød';
    glowing.rotation.y = -Math.PI / 2;
    glowing.position.set(5.45, 1.5, at(z));
    cafe.add(glowing);
    // Markise i striper.
    for (let k = 0; k < 9; k++) {
      const cloth = box(cafe, 0.95, 0.05, (w + 0.3) / 9, 5.1, 2.55, at(z - (w + 0.3) / 2 + (k + 0.5) * (w + 0.3) / 9), k % 2 ? trim : std(0x9a3d32));
      cloth.rotation.z = 0.32;
    }
    reflect(cafe, 2.4, at(z), 5, 1.1);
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
  // Lyslenke langs gesimsen.
  const spark = new THREE.SpriteMaterial(soft(0.85));
  for (let z = -4.8; z <= 4.8; z += 0.6) {
    const y = 2.98 - Math.abs(Math.sin(z * 1.3)) * 0.14;
    box(cafe, 0.05, 0.05, 0.05, 5.45, y, at(z), flat(0xfff2cf));
    const lit = new THREE.Sprite(spark);
    lit.position.set(5.42, y, at(z));
    lit.scale.set(0.28, 0.28, 1);
    cafe.add(lit);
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
  const front = new THREE.Mesh(new THREE.PlaneGeometry(9, 11), pool);
  front.rotation.x = -Math.PI / 2;
  front.position.set(4.2, 0.05, CAFE_Z);
  // Varmt lys ut fra kaféen, som får bord og sykkel til å kaste skygge.
  const warm = new THREE.SpotLight(0xffc070, 80, 18, 1.15, 0.6);
  warm.position.set(5.3, 2.9, CAFE_Z + 1.5);
  warm.target.position.set(2.5, 0, CAFE_Z + 3.5);
  warm.castShadow = true;
  warm.shadow.mapSize.set(512, 512);
  warm.shadow.bias = -0.001;
  cafe.add(front, warm, warm.target);
  scene.add(cafe);

  // Fire lys som flyttes til de nærmeste lyktene.
  const moving = [0, 1, 2, 3].map(() => {
    const light = new THREE.PointLight(0xffb860, 22, 14);
    scene.add(light);
    return light;
  });
  scene.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true;
    if (o.isMesh && o.material.isMeshBasicMaterial) o.castShadow = false;
  });
  scene.userData = { lamps, lights: moving, moon };
  return scene;
}

export function lightLamps(scene, z, x = 0, heading = 0) {
  const { lamps, lights, moon } = scene.userData;
  // Skyggen følger sykkelen.
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  moon.position.set(x - 6, 10, z + 5);
  moon.target.position.set(x + fx * 4, 0, z + fz * 4);
  const far = (lamp) => Math.hypot(lamp.x - x - fx * 6, lamp.z - z - fz * 6);
  [...lamps].sort((a, b) => far(a) - far(b))
    .slice(0, lights.length).forEach((at, i) => lights[i].position.copy(at));
}
