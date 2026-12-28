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

export function makeBike() {
  const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const paint = std(0xbd8b3b, 0.35, 0.55), steel = std(0xc9d2dc, 0.3, 0.85), rubber = std(0x14161a, 0.9), leather = std(0x5a3520, 0.7);
  const group = new THREE.Group();

  const wheels = [0.56, -0.56].map((z) => {
    const wheel = new THREE.Group();
    wheel.position.set(0, WHEEL_R, z);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.028, 0.028, 10, 48), rubber);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.065, 0.01, 8, 48), steel);
    tyre.rotation.y = rim.rotation.y = Math.PI / 2;
    wheel.add(tyre, rim, tube([-0.05, 0, 0], [0.05, 0, 0], 0.03, steel));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      wheel.add(tube([0, 0, 0], [0, Math.cos(a) * 0.3, Math.sin(a) * 0.3], 0.0035, steel));
    }
    group.add(wheel);
    return wheel;
  });

  const rear = [0, WHEEL_R, 0.56], front = [0, WHEEL_R, -0.56];
  const crank = [0, 0.32, 0.08], seatTop = [0, 0.86, 0.22], headTop = [0, 0.9, -0.38], headLow = [0, 0.72, -0.43];
  [[rear, crank], [rear, seatTop], [crank, seatTop], [crank, headLow], [seatTop, headTop], [headLow, headTop]]
    .forEach(([a, b]) => group.add(tube(a, b, 0.022, paint)));
  group.add(tube(seatTop, [0, 0.96, 0.25], 0.014, steel));
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.3), leather);
  saddle.position.set(0, 0.98, 0.25);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 32), steel);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(0.04, crank[1], crank[2]);
  group.add(saddle, ring,
    tube([0.06, 0.32, 0.08], [0.06, 0.17, 0], 0.012, steel), tube([0.06, 0.17, 0], [0.18, 0.17, 0], 0.025, rubber),
    tube([-0.06, 0.32, 0.08], [-0.06, 0.47, 0.16], 0.012, steel), tube([-0.06, 0.47, 0.16], [-0.18, 0.47, 0.16], 0.025, rubber));

  const bars = new THREE.Group();
  bars.add(tube(front, headLow, 0.018, steel), tube(headTop, [0, 1.03, -0.42], 0.016, steel),
    tube([-0.22, 1.05, -0.42], [0.22, 1.05, -0.42], 0.016, steel));
  for (const s of [-1, 1]) {
    bars.add(tube([0.22 * s, 1.05, -0.42], [0.3 * s, 1.07, -0.28], 0.016, steel),
      tube([0.27 * s, 1.063, -0.33], [0.31 * s, 1.073, -0.26], 0.024, leather));
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));
  lamp.position.set(0, 0.95, -0.47);
  bars.add(lamp);
  group.add(bars);
  return { group, wheels, bars };
}
