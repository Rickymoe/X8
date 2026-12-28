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
  scene.add(moon);

  const length = 220, mid = -80;
  box(scene, 60, 0.2, length, 0, -0.16, mid, std(0x1a1d22));
  box(scene, 6, 0.1, length, 0, -0.05, mid, std(0x2b2f38));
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
    lamps.push(new THREE.Vector3(3 * s, 3.1, z));
  }

  // Kaféen: fasaden vender mot gaten (-x).
  const cafe = new THREE.Group();
  cafe.name = 'kafé';
  box(cafe, 5, 4.4, 10, 8.1, 2.2, CAFE_Z, std(0x2f4a44));
  box(cafe, 5.4, 0.3, 10.4, 8.1, 4.55, CAFE_Z, roof);
  for (const z of [-2.7, 2.1]) {
    box(cafe, 0.06, 1.7, 2.9, 5.57, 1.45, CAFE_Z + z, flat(0xffd596));
    for (let k = -1; k <= 1; k++) box(cafe, 0.08, 1.7, 0.06, 5.55, 1.45, CAFE_Z + z + k * 0.72, iron);
    box(cafe, 1.1, 0.1, 3.3, 5.1, 2.55, CAFE_Z + z, std(0xbd8b3b)).rotation.z = 0.25;
  }
  box(cafe, 0.06, 2.3, 1.1, 5.57, 1.15, CAFE_Z - 0.2, flat(0xe8b468));
  box(cafe, 0.08, 0.6, 4.2, 5.55, 3.35, CAFE_Z, flat(0xf3e2bd));
  for (const z of [3.4, 1.4]) {
    box(cafe, 0.65, 0.05, 0.65, 4.9, 0.74, CAFE_Z + z, std(0x8a6a3a));
    box(cafe, 0.07, 0.72, 0.07, 4.9, 0.37, CAFE_Z + z, iron);
    box(cafe, 0.08, 0.14, 0.08, 4.9, 0.84, CAFE_Z + z, flat(0xfff0c8));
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
  const warm = new THREE.PointLight(0xffc070, 30, 16);
  warm.position.set(4.2, 2.4, CAFE_Z + 1.5);
  cafe.add(front, warm);
  scene.add(cafe);

  // Fire lys som flyttes til de nærmeste lyktene.
  const moving = [0, 1, 2, 3].map(() => {
    const light = new THREE.PointLight(0xffb860, 22, 14);
    scene.add(light);
    return light;
  });
  scene.userData = { lamps, lights: moving };
  return scene;
}

export function lightLamps(scene, z) {
  const { lamps, lights } = scene.userData;
  [...lamps].sort((a, b) => Math.abs(a.z - z + 6) - Math.abs(b.z - z + 6))
    .slice(0, lights.length).forEach((at, i) => lights[i].position.copy(at));
}
