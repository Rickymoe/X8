// Folk: enkle figurer. Hvor de er, er en ren funksjon av tiden.
import * as THREE from '../vendor/three.module.js';
import { END_Z, JUNCTION_Z } from './path.js';

const CAFE_Z = END_Z - 4;
// Fortauet har to baner, så de som møtes ikke går gjennom hverandre.
const LANES = [4.12, 4.42];

// Strekk man går frem og tilbake på: [side, fra, til, antall, sidegate?]
const STRETCHES = [
  [1, -128, 8, 8], [-1, JUNCTION_Z + 6, 8, 4], [-1, -130, JUNCTION_Z - 6, 5],
  [1, -74, -9, 3, true], [-1, -74, -9, 3, true],
];

const WALKERS = STRETCHES.flatMap(([side, from, to, count, turned], s) => Array.from({ length: count }, (_, i) => ({
  side, from, to, turned,
  start: ((i + 0.37 * s) / count) * 2 * (to - from),
  speed: 0.75 + ((i * 7 + s * 3) % 5) * 0.1,
})));

function walker({ side, from, to, turned, start, speed }, t) {
  const length = to - from, run = (start + speed * t) % (2 * length), back = run >= length;
  const along = back ? to - (run - length) : from + run, off = side * LANES[back ? 1 : 0];
  const step = (start + speed * t) * 4.4;
  // heading 0 ser mot -z.
  return turned
    ? { kind: 'gående', x: along, z: JUNCTION_Z + off, heading: back ? Math.PI / 2 : -Math.PI / 2, step }
    : { kind: 'gående', x: off, z: along, heading: back ? 0 : Math.PI, step };
}

// Gjester på stolene, to bord. heading π ser mot +z.
const GUESTS = [2.75, 4.05, 0.75, 2.05].slice(0, 3).map((z) => ({
  kind: 'sitter', x: 4.9, z: CAFE_Z + z, heading: z === 2.75 || z === 0.75 ? Math.PI : 0, step: 0,
}));
const SERVERS = [[4.4, 2.4, -Math.PI / 2], [4.45, -2.4, Math.PI / 2]].map(([x, z, heading]) => ({ kind: 'servitør', x, z: CAFE_Z + z, heading, step: 0 }));

export const peopleAt = (t) => [...WALKERS.map((w) => walker(w, t)), ...GUESTS, ...SERVERS];

const SHIRTS = [0xc0453a, 0x2f5f92, 0xd9a13b, 0x3f7a4e, 0xe8e2d4, 0x7a4a7c, 0x2a8a8a, 0xd97a5a];
const TROUSERS = [0x2c3440, 0x4a4038, 0x35517a, 0x6b6b6b, 0x8a7458];
const SKIN = [0xf0c9a4, 0xd9a47a, 0xa8714c, 0x70482f, 0xf5d5b8];
const HAIR = [0x2a1d14, 0x6b4526, 0xc9a25a, 0x8a3b1e, 0x111111, 0x9a9a9a];

export function addPeople(scene) {
  const count = peopleAt(0).length;
  const many = (name, geometry, per) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.9 }), count * per);
    mesh.name = name;
    // Figurene flytter seg, så hele samlingen tegnes alltid.
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const ball = new THREE.IcosahedronGeometry(1, 1);
  const thighs = many('folk-lår', box(0.14, 0.42, 0.16), 2), shins = many('folk-legg', box(0.12, 0.42, 0.13), 2);
  const arms = many('folk-arm', box(0.09, 0.56, 0.11), 2), torsos = many('folk-overkropp', box(0.38, 0.58, 0.24), 1);
  const heads = many('folk-hode', ball, 1), hair = many('folk-hår', ball, 1), aprons = many('folk-forkle', box(0.34, 0.6, 0.03), 1);

  const color = new THREE.Color();
  peopleAt(0).forEach((p, i) => {
    const shirt = p.kind === 'servitør' ? 0xf4f1e8 : SHIRTS[(i * 5 + 1) % SHIRTS.length];
    const trousers = p.kind === 'servitør' ? 0x222222 : TROUSERS[(i * 3) % TROUSERS.length];
    for (const k of [0, 1]) {
      thighs.setColorAt(i * 2 + k, color.set(trousers));
      shins.setColorAt(i * 2 + k, color.set(trousers));
      arms.setColorAt(i * 2 + k, color.set(shirt));
    }
    torsos.setColorAt(i, color.set(shirt));
    heads.setColorAt(i, color.set(SKIN[(i * 7) % SKIN.length]));
    hair.setColorAt(i, color.set(HAIR[(i * 11 + 2) % HAIR.length]));
    aprons.setColorAt(i, color.set(0x6b3a2a));
  });

  const body = new THREE.Object3D(), part = new THREE.Object3D(), matrix = new THREE.Matrix4();
  // Sett en del på figuren: punktet (x, y, z), eventuelt hengende i et ledd med vinkel.
  const set = (mesh, i, x, y, z, angle = 0, hang = 0, sx = 1, sy = 1, sz = 1) => {
    part.position.set(x, y - Math.cos(angle) * hang, z - Math.sin(angle) * hang);
    part.rotation.set(angle, 0, 0);
    part.scale.set(sx, sy, sz);
    part.updateMatrix();
    mesh.setMatrixAt(i, matrix.multiplyMatrices(body.matrix, part.matrix));
  };

  const walk = (t) => {
    peopleAt(t).forEach((p, i) => {
      const sits = p.kind === 'sitter';
      body.position.set(p.x, 0.03 + (p.kind === 'gående' ? Math.abs(Math.sin(p.step)) * 0.035 : 0), p.z);
      body.rotation.set(0, p.heading, 0);
      body.updateMatrix();
      const hip = sits ? 0.57 : 0.84, rise = hip - 0.84;
      for (const k of [0, 1]) {
        const side = k ? 1 : -1, swing = p.kind === 'gående' ? Math.sin(p.step) * 0.5 * side : 0;
        const thigh = sits ? Math.PI / 2 : swing;
        set(thighs, i * 2 + k, side * 0.09, hip, 0, thigh, 0.21);
        // Kneet: der låret slutter. Sitter man, henger leggen rett ned.
        const knee = { y: hip - Math.cos(thigh) * 0.42, z: -Math.sin(thigh) * 0.42 };
        set(shins, i * 2 + k, side * 0.09, knee.y, knee.z, sits ? 0 : swing * 0.6, 0.21);
        set(arms, i * 2 + k, side * 0.24, 1.38 + rise, 0, sits ? 0.7 : -swing * 0.8, 0.27);
      }
      set(torsos, i, 0, 1.13 + rise, 0);
      set(heads, i, 0, 1.58 + rise, 0, 0, 0, 0.13, 0.14, 0.13);
      set(hair, i, 0, 1.65 + rise, 0.025, 0, 0, 0.145, 0.11, 0.145);
      const apron = p.kind === 'servitør' ? 1 : 0;
      set(aprons, i, 0, 0.9, -0.135, 0, 0, apron, apron, apron);
    });
    for (const mesh of [thighs, shins, arms, torsos, heads, hair, aprons]) mesh.instanceMatrix.needsUpdate = true;
  };
  walk(0);
  return walk;
}
