// Biblioteket: et stort bygg i husrekken, med trapp, søyler og gavlfelt.
import * as THREE from '../vendor/three.module.js';

export const LIBRARY = { side: -1, z: -30, width: 14, height: 6.6 };
const STONE = 0xe9e2d0, BASE = 0x8d877a, DOOR = 0x3f2a1c, GLASS = 0x7fa9c4, TRIM = 0xcfc5ae;

// wall er veggmaterialet. put samler delene, out(n) går n ut fra veggen mot gaten.
export function addLibrary(scene, put, wall) {
  const { side: s, z, width, height } = LIBRARY, front = 5.5, depth = 5;
  const out = (n) => s * (front - n);
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const piece = (color, w, h, d, x, y, at, shape) => put('bibliotekdel', paint, w, h, d, x, y, at, 0, { shape, color });

  const body = new THREE.Mesh(new THREE.BoxGeometry(depth, height, width), wall);
  body.name = 'bibliotek';
  body.position.set(s * (front + depth / 2), height / 2, z);
  scene.add(body);
  piece(TRIM, depth + 0.5, 0.3, width + 0.4, s * (front + depth / 2), height + 0.12, z);
  piece(BASE, 0.16, 0.55, width, out(0.08), 0.27, z);

  // Trapp og søyler foran inngangen.
  for (let i = 0; i < 3; i++) piece(BASE, 0.75 - i * 0.18, 0.1, 6.4 - i * 0.4, out((0.75 - i * 0.18) / 2), 0.05 + i * 0.1, z);
  for (const k of [-2.5, -1.15, 1.15, 2.5]) {
    piece(STONE, 0.34, 3.7, 0.34, out(0.3), 2.15, z + k, 'post');
    for (const y of [0.38, 3.98]) piece(TRIM, 0.46, 0.16, 0.46, out(0.3), y, z + k);
  }
  piece(STONE, 0.6, 0.65, 5.8, out(0.3), 4.4, z);
  piece(TRIM, 0.72, 0.12, 6.1, out(0.34), 4.79, z);
  const peak = new THREE.Shape([new THREE.Vector2(-2.9, 0), new THREE.Vector2(2.9, 0), new THREE.Vector2(0, 1.35)]);
  const pediment = new THREE.Mesh(new THREE.ExtrudeGeometry(peak, { depth: 0.55, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.85 }));
  pediment.rotation.y = -s * Math.PI / 2;
  pediment.position.set(out(0.02), 4.84, z);
  scene.add(pediment);

  // Dobbeltdør og høye buevinduer på hver side.
  piece(DOOR, 0.08, 2.7, 1.6, out(0.05), 1.65, z);
  piece(TRIM, 0.1, 2.7, 0.05, out(0.07), 1.65, z);
  piece(GLASS, 0.05, 1.6, 1.6, out(0.04), 3, z, 'disc');
  for (const k of [-5.7, -4, 4, 5.7]) {
    piece(TRIM, 0.06, 2.9, 1.2, out(0.03), 2.6, z + k);
    piece(TRIM, 0.06, 1.2, 1.2, out(0.03), 4.05, z + k, 'disc');
    piece(GLASS, 0.05, 2.75, 1, out(0.08), 2.62, z + k);
    piece(GLASS, 0.05, 1, 1, out(0.08), 4.02, z + k, 'disc');
    piece(TRIM, 0.05, 3.25, 0.05, out(0.11), 2.87, z + k);
    for (const y of [2.1, 3.1, 4]) piece(TRIM, 0.05, 0.05, 1, out(0.11), y, z + k);
    piece(TRIM, 0.22, 0.12, 1.4, out(0.11), 1.14, z + k);
  }

  const spot = new THREE.Object3D();
  spot.name = 'bibliotekskilt';
  spot.userData = { width: 3.9 };
  spot.position.set(out(0.61), 4.4, z);
  spot.rotation.y = -s * Math.PI / 2;
  scene.add(spot);
}
