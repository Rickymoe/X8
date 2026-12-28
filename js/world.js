import * as THREE from '../vendor/three.module.js';
import { END_Z, PARK_X } from './path.js';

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
  box(scene, 60, 0.2, length, 0, -0.16, mid, std(0x1a1d22));
  const wet = new THREE.MeshStandardMaterial({ color: 0x202329, roughness: 0.48, metalness: 0, roughnessMap: pattern(128, 128, puddles, 1.5, 55) });
  box(scene, 6, 0.1, length, 0, -0.05, mid, wet).name = 'veibane';
  for (const s of [-1, 1]) {
    box(scene, 2.5, 0.12, length, 4.25 * s, -0.03, mid, std(0x4a4640));
    box(scene, 0.14, 0.14, length, 3.05 * s, -0.02, mid, std(0x77716a));
  }
  for (let z = 14; z > -180; z -= 4) box(scene, 0.1, 0.01, 1.6, -1.6, 0.006, z, std(0x8f8a7e));

  const walls = [0x7a3b32, 0xb9b0a0, 0x3f5568, 0x8a6a3a, 0x4d5a45, 0x9a8f86].map(std);
  const roof = std(0x232329), windows = [[], []];
  for (const s of [-1, 1]) {
    let z = 16;
    while (z > -185) {
      const d = 5 + rnd() * 4, h = 3.2 + rnd() * 2.6, depth = 4 + rnd() * 2, centre = z - d / 2;
      z -= d + 0.3 + rnd() * 1.2;
      // Plass til kaféen på høyre side.
      if (s === 1 && centre > CAFE_Z - 9 && centre < CAFE_Z + 9) continue;
      const x = s * (5.5 + depth / 2);
      box(scene, depth, h, d, x, h / 2, centre, pick(walls));
      const top = new THREE.Mesh(new THREE.CylinderGeometry(depth * 0.62, depth * 0.62, d + 0.2, 3), roof);
      top.rotation.x = -Math.PI / 2;
      top.scale.z = 0.55;
      top.position.set(x, h + depth * 0.62 * 0.55 * 0.5, centre);
      scene.add(top);
      for (let wy = 1.25; wy < h - 0.4; wy += 1.5) {
        for (let wz = centre - d / 2 + 1; wz < centre + d / 2 - 0.6; wz += 1.6) {
          windows[rnd() < 0.45 ? 0 : 1].push([s * 5.47, wy, wz]);
        }
      }
    }
  }
  const pane = new THREE.BoxGeometry(0.06, 0.85, 0.7), dummy = new THREE.Object3D();
  [0xffc878, 0x1d2634].forEach((color, i) => {
    const panes = new THREE.InstancedMesh(pane, flat(color), windows[i].length);
    windows[i].forEach((at, k) => {
      dummy.position.set(...at);
      dummy.updateMatrix();
      panes.setMatrixAt(k, dummy.matrix);
    });
    scene.add(panes);
  });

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

  // Kaféen: fasaden vender mot gaten (-x), med et grunt rom bak vinduene.
  const cafe = new THREE.Group();
  cafe.name = 'kafé';
  const bricks = (w, h) => new THREE.MeshStandardMaterial({ color: 0x3d6258, roughness: 0.85, map: pattern(96, 64, brick, w / 1.3, h / 0.45) });
  const wood = std(0x5a3a22), trim = std(0xd9c7a0), brass = new THREE.MeshStandardMaterial({ color: 0xbd8b3b, roughness: 0.3, metalness: 0.7 });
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
    box(cafe, 0.05, 0.5, 0.05, PARK_X + 0.2, 0.25, END_Z + z, iron);
    box(cafe, 0.05, 0.5, 0.05, PARK_X + 0.6, 0.25, END_Z + z, iron);
    box(cafe, 0.45, 0.05, 0.05, PARK_X + 0.4, 0.5, END_Z + z, iron);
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

export function lightLamps(scene, z) {
  const { lamps, lights, moon } = scene.userData;
  // Skyggen følger sykkelen.
  moon.position.set(-6, 10, z + 5);
  moon.target.position.set(0, 0, z - 4);
  [...lamps].sort((a, b) => Math.abs(a.z - z + 6) - Math.abs(b.z - z + 6))
    .slice(0, lights.length).forEach((at, i) => lights[i].position.copy(at));
}
