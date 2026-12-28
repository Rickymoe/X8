import * as THREE from '../vendor/three.module.js';

// Sykkelen: fremover er -z, hjulene står på y = 0.
export const WHEEL_R = 0.36;
const UP = new THREE.Vector3(0, 1, 0);

function tube(a, b, r, material) {
  const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 10), material);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  return mesh;
}

// Lastesykkel: ett hjul bak, to foran med lad imellom.
export function makeBike({ goods = true } = {}) {
  const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const paint = std(0xbd8b3b, 0.35, 0.55), steel = std(0xc9d2dc, 0.3, 0.85), rubber = std(0x14161a, 0.9), leather = std(0x5a3520, 0.7);
  const wood = std(0x8a5a32, 0.75), edge = std(0x5a3a22, 0.8);
  const group = new THREE.Group();
  const block = (parent, w, h, d, x, y, z, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const wheels = [[0, 0.56], [-0.46, -0.68], [0.46, -0.68]].map(([x, z]) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, WHEEL_R, z);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.028, 0.028, 10, 40), rubber);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.065, 0.01, 8, 40), steel);
    tyre.rotation.y = rim.rotation.y = Math.PI / 2;
    wheel.add(tyre, rim, tube([-0.05, 0, 0], [0.05, 0, 0], 0.03, steel));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      wheel.add(tube([0, 0, 0], [0, Math.cos(a) * 0.3, Math.sin(a) * 0.3], 0.0035, steel));
    }
    group.add(wheel);
    return wheel;
  });

  const rear = [0, WHEEL_R, 0.56], crank = [0, 0.32, 0.08], seatTop = [0, 0.86, 0.22], join = [0, 0.4, -0.22];
  [[rear, crank], [rear, seatTop], [crank, seatTop], [crank, join], [seatTop, join], [join, [0, 0.36, -0.68]]]
    .forEach(([a, b]) => group.add(tube(a, b, 0.024, paint)));
  group.add(tube([-0.46, WHEEL_R, -0.68], [0.46, WHEEL_R, -0.68], 0.022, steel));
  group.add(tube(seatTop, [0, 0.96, 0.25], 0.014, steel));
  block(group, 0.14, 0.05, 0.3, 0, 0.98, 0.25, leather);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 32), steel);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(0.04, crank[1], crank[2]);
  group.add(ring,
    tube([0.06, 0.32, 0.08], [0.06, 0.17, 0], 0.012, steel), tube([0.06, 0.17, 0], [0.18, 0.17, 0], 0.025, rubber),
    tube([-0.06, 0.32, 0.08], [-0.06, 0.47, 0.16], 0.012, steel), tube([-0.06, 0.47, 0.16], [-0.18, 0.47, 0.16], 0.025, rubber));

  const lad = new THREE.Group();
  lad.name = 'lad';
  block(lad, 0.72, 0.04, 0.78, 0, 0.42, -0.69, wood);
  for (const x of [-0.35, 0.35]) block(lad, 0.035, 0.3, 0.78, x, 0.57, -0.69, wood);
  for (const z of [-1.07, -0.31]) block(lad, 0.72, 0.3, 0.035, 0, 0.57, z, wood);
  for (const x of [-0.35, 0.35]) block(lad, 0.055, 0.035, 0.8, x, 0.73, -0.69, edge);
  for (const z of [-1.07, -0.31]) block(lad, 0.73, 0.035, 0.055, 0, 0.73, z, edge);
  group.add(lad);

  if (goods) {
    block(group, 0.64, 0.02, 0.68, 0, 0.65, -0.69, std(0xd9c7a0, 0.9));
    const paper = std(0xf2ede2, 0.6), coffee = std(0x3a2216, 0.3), sleeve = std(0x8a453a, 0.8);
    const dough = std(0xd69a45, 0.55), jam = std(0xb03a2e, 0.35), icing = std(0xf6f0dc, 0.4);
    const cylinder = (parent, top, bottom, h, y, material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 18), material);
      mesh.position.y = y;
      parent.add(mesh);
    };
    for (const [x, z] of [[-0.2, -0.9], [0, -0.93], [0.2, -0.88]]) {
      const cup = new THREE.Group();
      cup.name = 'kopp';
      cup.position.set(x, 0.66, z);
      cylinder(cup, 0.068, 0.05, 0.17, 0.085, paper);
      cylinder(cup, 0.066, 0.058, 0.06, 0.09, sleeve);
      cylinder(cup, 0.058, 0.058, 0.008, 0.172, coffee);
      group.add(cup);
    }
    for (const [x, z] of [[-0.18, -0.6], [0.06, -0.66], [0.2, -0.48], [-0.06, -0.45]]) {
      const bun = new THREE.Group();
      bun.name = 'wienerbrød';
      bun.position.set(x, 0.685, z);
      cylinder(bun, 0.085, 0.095, 0.04, 0, dough);
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 24), dough);
      swirl.rotation.x = Math.PI / 2;
      swirl.position.y = 0.025;
      const ice = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 24), icing);
      ice.rotation.x = Math.PI / 2;
      ice.position.y = 0.045;
      bun.add(swirl, ice);
      cylinder(bun, 0.028, 0.032, 0.02, 0.028, jam);
      group.add(bun);
    }
  }

  const bars = new THREE.Group();
  bars.add(tube([-0.3, 0.57, -0.29], [-0.3, 1.02, -0.2], 0.016, steel), tube([0.3, 0.57, -0.29], [0.3, 1.02, -0.2], 0.016, steel),
    tube([-0.36, 1.02, -0.2], [0.36, 1.02, -0.2], 0.018, steel));
  for (const s of [-1, 1]) bars.add(tube([0.28 * s, 1.02, -0.2], [0.4 * s, 1.02, -0.2], 0.026, leather));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));
  lamp.position.set(0, 0.6, -1.11);
  bars.add(lamp);
  group.add(bars);
  return { group, wheels, bars };
}
