// Butikkene: felles fasade, med egne farger, varer og ting på fortauet.
import * as THREE from '../vendor/three.module.js';

export const SHOPS = [
  { type: 'bakeri', name: 'Bakeri', board: 0x24211f, inside: 0xf6cf86 },
  { type: 'blomster', name: 'Blomster', board: 0x2f4a38, inside: 0xfaedd2, cloth: 0xd46a86 },
  { type: 'bok', name: 'Bokhandel', board: 0x23324a, inside: 0xf3e2bd },
  { type: 'frukt', name: 'Frukt & grønt', board: 0x4a2a22, inside: 0xfaedd2, cloth: 0x2f8f6b },
  { type: 'sykkel', name: 'Sykkelbutikk', board: 0x2b3238, inside: 0xe4eef2 },
  { type: 'slakter', name: 'Slakter', board: 0x6a1f1f, inside: 0xf2f4f2, cloth: 0xb23a32 },
  { type: 'garn', name: 'Garn & søm', board: 0x54345c, inside: 0xfaedd2 },
  { type: 'fisk', name: 'Hav & Fisk', board: 0x1d4a66, inside: 0xdcedf4, cloth: 0x2f6fb0 },
  { type: 'elektronikk', name: 'Elektronikk', board: 0x151a22, inside: 0xc9d6e4 },
  { type: 'ost', name: 'Ost', board: 0x7a5a14, inside: 0xfbefc8, cloth: 0xd99a1c },
  { type: 'frisør', name: 'Frisør', board: 0x1f4a4a, inside: 0xeaf4f2 },
  { type: 'kiosk', name: 'Kiosk', board: 0x2a2f6e, inside: 0xfff2d0 },
  { type: 'is', name: 'Iskrem', board: 0xa8436a, inside: 0xfdf0ee, cloth: 0xe77d9c },
];
// Sidegaten får disse. Hver butikk finnes bare én gang, så resten ligger langs hovedveien.
export const SIDE_SHOPS = ['sykkel', 'slakter', 'garn', 'fisk'];

// Former ut over kloss. Skive og ring vender flaten mot gaten.
export const SHAPES = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  ball: () => new THREE.IcosahedronGeometry(0.5, 1),
  disc: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateZ(Math.PI / 2),
  post: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  ring: () => new THREE.TorusGeometry(0.45, 0.05, 6, 20).rotateY(Math.PI / 2),
  cone: () => new THREE.ConeGeometry(0.5, 1, 12).rotateX(Math.PI),
};

const METAL = 0x2b2a28, WHITE = 0xfbf7ee, FRAME = 0xfaf6ec, WOOD = 0x6b4a30, CLAY = 0xb06a47, GREEN = 0x3f7a3a, CARD = 0xc49a63;
const BREAD = [0xc98a45, 0xe0a85c, 0xa9672f], BLOOMS = [0xd8483c, 0xf0b429, 0xd46a86, 0x8a6ac4, 0xf4efe2];
const BOOKS = [0xd8483c, 0x3f9d6a, 0x3b7fc4, 0xf0e3c4, 0x9b5fb5], FRUIT = [0xd23b30, 0xf29a1f, 0x8fbf3f, 0xf2d23a];
const YARN = [0xd8483c, 0xf0b429, 0x3f9d6a, 0x3b7fc4, 0xd46a86, 0x8a6ac4, 0xf08a5d], FISH = [0x9fb4c4, 0x5f86a8, 0xe0805a];
const CHEESE = [0xf2c84b, 0xe9b23a, 0xf6dc8a], PAINT = [0xd8483c, 0x3b7fc4, 0x3f9d6a, 0xf0b429];
const ICE = [0xf4a6c0, 0xfff0c2, 0x9fd8b0, 0x8a5a3a, 0xb9a0e0, 0xf7b26a], CONE = 0xd9a25a;

export function makeShops(put) {
  // Alt deles i to hvite materialer, og fargen ligger på hver del.
  const solid = new THREE.MeshStandardMaterial({ roughness: 0.85 }), glow = new THREE.MeshBasicMaterial();
  let n = 0;
  const next = (list) => list[n++ % list.length];
  const piece = (name, color, w, h, d, x, y, z, shape, more) => put(name, solid, w, h, d, x, y, z, 0, { shape, color, ...more });
  const lamp = (name, color, w, h, d, x, y, z, shape) => put(name, glow, w, h, d, x, y, z, 0, { shape, color });
  // Rør mellom to punkter (høyde, langs gaten) i samme avstand fra veggen.
  const bar = (name, color, x, [y1, z1], [y2, z2], thick = 0.035) => {
    piece(name, color, thick, Math.hypot(y2 - y1, z2 - z1), thick, x, (y1 + y2) / 2, (z1 + z2) / 2, 'box', { lean: Math.atan2(z2 - z1, y2 - y1) });
  };
  const bike = (name, x, y, z, color) => {
    for (const k of [-0.33, 0.33]) piece(name, METAL, 0.5, 0.5, 0.5, x, y, z + k, 'ring');
    const rear = [y, z - 0.33], front = [y, z + 0.33], crank = [y - 0.02, z - 0.03], seat = [y + 0.3, z - 0.13], head = [y + 0.3, z + 0.21];
    for (const [a, b] of [[rear, crank], [rear, seat], [crank, seat], [crank, head], [seat, head], [head, front]]) bar(name, color, x, a, b);
    bar(name, METAL, x, head, [y + 0.4, z + 0.2], 0.025);
    piece(name, METAL, 0.3, 0.03, 0.04, x, y + 0.4, z + 0.2);
    piece(name, METAL, 0.07, 0.04, 0.16, x, y + 0.33, z - 0.14);
  };

  // Varer på hyller bak glasset. shelves: høydene. row: varene på én hylle.
  const shelved = (shelves, row) => (out, from, to) => {
    for (const y of shelves) {
      piece('hyller', WOOD, 0.14, 0.04, to - from, out(0.09), y, (from + to) / 2);
      row(out, from, to, y);
    }
  };
  const along = (from, to, edge, step, each) => {
    for (let z = from + edge; z < to - edge * 0.7; z += step) each(z);
  };

  const display = {
    bakeri: shelved([0.55, 1.08], (out, from, to, y) => along(from, to, 0.2, 0.25, (z) => {
      piece('varer-bakeri', next(BREAD), 0.16, 0.13 + (n % 2) * 0.05, 0.22, out(0.13), y + 0.09, z, 'ball');
    })),
    blomster: shelved([0.55, 1.08], (out, from, to, y) => along(from, to, 0.2, 0.3, (z) => {
      piece('krukker', CLAY, 0.12, 0.13, 0.14, out(0.12), y + 0.08, z, 'post');
      piece('kvister', GREEN, 0.1, 0.12, 0.2, out(0.12), y + 0.19, z, 'ball');
      const colour = next(BLOOMS);
      for (const [dy, dz] of [[0.27, -0.05], [0.31, 0.02], [0.25, 0.07]]) piece('varer-blomster', colour, 0.09, 0.09, 0.09, out(0.14), y + dy, z + dz, 'ball');
    })),
    bok: shelved([0.55, 1.08], (out, from, to, y) => along(from, to, 0.1, 0.085, (z) => {
      const h = 0.24 + (n % 4) * 0.035;
      piece('varer-bok', next(BOOKS), 0.1, h, 0.065, out(0.11), y + 0.02 + h / 2, z);
    })),
    frukt: shelved([0.55, 1.08], (out, from, to, y) => along(from, to, 0.26, 0.46, (z) => {
      piece('kasser', WOOD, 0.15, 0.11, 0.4, out(0.12), y + 0.07, z);
      const colour = next(FRUIT);
      for (let k = -0.13; k <= 0.14; k += 0.09) piece('varer-frukt', colour, 0.1, 0.1, 0.1, out(0.15), y + 0.16, z + k, 'ball');
    })),
    sykkel: (out, from, to) => {
      const count = Math.max(1, Math.floor((to - from) / 1.05)), room = (to - from) / count;
      for (let i = 0; i < count; i++) bike('varer-sykkel', out(0.16), 0.82, from + room * (i + 0.5), next(PAINT));
      piece('hyller', WOOD, 0.14, 0.05, to - from, out(0.09), 0.52, (from + to) / 2);
    },
    slakter: (out, from, to) => {
      // Flisfuger, stang med pølser og skinker, og fat på disken.
      for (const y of [0.95, 1.3]) piece('fliser', 0xc9d2cc, 0.01, 0.015, to - from, out(0.05), y, (from + to) / 2);
      piece('stang', METAL, 0.03, 0.03, to - from, out(0.14), 1.56, (from + to) / 2);
      along(from, to, 0.18, 0.2, (z) => {
        if (n++ % 3 === 2) {
          piece('varer-slakter', 0xb8603f, 0.17, 0.32, 0.17, out(0.14), 1.33, z, 'ball');
          return;
        }
        for (let i = 0; i < 3; i++) piece('varer-slakter', 0x8f2f26, 0.07, 0.13, 0.07, out(0.14), 1.47 - i * 0.12, z, 'ball');
      });
      piece('hyller', WHITE, 0.16, 0.05, to - from, out(0.09), 0.66, (from + to) / 2);
      along(from, to, 0.22, 0.34, (z) => {
        piece('fat', 0x8a9298, 0.15, 0.03, 0.28, out(0.11), 0.7, z);
        for (const k of [-0.07, 0.07]) piece('varer-slakter', next([0xc0453a, 0xd9746a]), 0.12, 0.1, 0.13, out(0.13), 0.76, z + k, 'ball');
      });
    },
    garn: shelved([0.55, 0.92, 1.29], (out, from, to, y) => along(from, to, 0.14, 0.17, (z) => {
      piece('varer-garn', next(YARN), 0.14, 0.14, 0.14, out(0.12), y + 0.09, z, 'ball');
    })),
    fisk: (out, from, to) => {
      for (const y of [0.6, 1.1]) {
        piece('is', 0xf4fbff, 0.18, 0.09, to - from, out(0.11), y, (from + to) / 2);
        along(from, to, 0.24, 0.4, (z) => {
          const colour = next(FISH);
          piece('varer-fisk', colour, 0.08, 0.11, 0.28, out(0.15), y + 0.1, z, 'ball');
          piece('varer-fisk', colour, 0.03, 0.09, 0.07, out(0.15), y + 0.1, z - 0.16);
          piece('øyne', METAL, 0.025, 0.025, 0.025, out(0.2), y + 0.12, z + 0.09, 'ball');
        });
      }
    },
    elektronikk: shelved([0.55, 1.14], (out, from, to, y) => along(from, to, 0.34, 0.62, (z) => {
      piece('varer-elektronikk', 0x14161b, 0.06, 0.34, 0.5, out(0.11), y + 0.24, z);
      lamp('skjermer', next([0x4aa8e8, 0x8a6ae0, 0x3fc48a]), 0.01, 0.28, 0.44, out(0.145), y + 0.24, z);
      piece('varer-elektronikk', METAL, 0.09, 0.05, 0.14, out(0.11), y + 0.045, z);
    })),
    ost: shelved([0.55, 1.08], (out, from, to, y) => along(from, to, 0.22, 0.34, (z) => {
      const colour = next(CHEESE);
      if (n % 3) {
        for (let i = 0; i < 2; i++) piece('varer-ost', colour, 0.14, 0.26 - i * 0.05, 0.26 - i * 0.05, out(0.12), y + 0.15 + i * 0.13, z, 'post');
      } else {
        piece('varer-ost', colour, 0.09, 0.3, 0.3, out(0.12), y + 0.17, z, 'disc');
      }
    })),
    frisør: (out, from, to) => {
      along(from, to, 0.45, 0.95, (z) => {
        piece('speil', WOOD, 0.03, 0.72, 0.5, out(0.05), 1.25, z);
        lamp('speilglass', 0xbfe0ee, 0.01, 0.64, 0.42, out(0.075), 1.25, z);
        piece('varer-frisør', 0xa8322c, 0.14, 0.34, 0.3, out(0.12), 0.93, z);
        piece('varer-frisør', 0xa8322c, 0.16, 0.08, 0.34, out(0.13), 0.73, z);
        piece('varer-frisør', 0x9aa0a6, 0.08, 0.2, 0.08, out(0.12), 0.59, z, 'post');
      });
      piece('hyller', WOOD, 0.14, 0.04, to - from, out(0.09), 0.48, (from + to) / 2);
    },
    kiosk: (out, from, to) => {
      // To hyller med blader, og godteriglass øverst.
      shelved([0.55, 0.95], (o, a, b, y) => along(a, b, 0.14, 0.2, (z) => {
        piece('varer-kiosk', next(BOOKS), 0.03, 0.3, 0.17, o(0.12), y + 0.17, z);
        piece('varer-kiosk', WHITE, 0.01, 0.05, 0.13, o(0.14), y + 0.27, z);
      }))(out, from, to);
      shelved([1.35], (o, a, b, y) => along(a, b, 0.14, 0.21, (z) => {
        piece('varer-kiosk', next(FRUIT), 0.13, 0.17, 0.13, o(0.12), y + 0.11, z, 'post');
        piece('varer-kiosk', METAL, 0.14, 0.03, 0.14, o(0.12), y + 0.21, z, 'post');
      }))(out, from, to);
    },
    is: (out, from, to) => {
      // Kjeks på hylla øverst, bøtter med kuler i disken.
      piece('hyller', WOOD, 0.14, 0.04, to - from, out(0.09), 1.18, (from + to) / 2);
      along(from, to, 0.18, 0.24, (z) => {
        piece('varer-is', CONE, 0.13, 0.22, 0.13, out(0.12), 1.33, z, 'cone');
        piece('varer-is', next(ICE), 0.15, 0.15, 0.15, out(0.12), 1.49, z, 'ball');
      });
      piece('disk', WHITE, 0.16, 0.22, to - from, out(0.09), 0.62, (from + to) / 2);
      along(from, to, 0.19, 0.3, (z) => {
        const colour = next(ICE);
        piece('bøtter', 0x9aa0a6, 0.16, 0.05, 0.25, out(0.12), 0.75, z);
        for (const k of [-0.06, 0.06]) piece('varer-is', colour, 0.13, 0.11, 0.13, out(0.13), 0.81, z + k, 'ball');
      });
    },
  };

  // Det som står ute, holder seg innenfor 0,85 fra veggen.
  const tub = (out, z, fill) => {
    piece('ute-tønne', WOOD, 0.44, 0.55, 0.44, out(0.45), 0.29, z, 'post');
    fill();
  };
  const outside = {
    bakeri: (out, z) => {
      piece('ute-bord', WOOD, 0.46, 0.05, 0.46, out(0.5), 0.72, z, 'post');
      piece('ute-bordfot', METAL, 0.06, 0.7, 0.06, out(0.5), 0.36, z, 'post');
      for (const k of [-0.52, 0.52]) {
        piece('ute-sete', GREEN, 0.32, 0.05, 0.32, out(0.5), 0.46, z + k);
        piece('ute-rygg', GREEN, 0.32, 0.4, 0.04, out(0.5), 0.68, z + k * 1.3);
        for (const dx of [-0.13, 0.13]) piece('ute-bein', METAL, 0.03, 0.44, 0.03, out(0.5 + dx), 0.23, z + k);
      }
    },
    blomster: (out, z) => {
      for (let k = -0.6; k <= 0.6; k += 0.4) {
        piece('ute-bøtte', CLAY, 0.28, 0.34, 0.28, out(0.45), 0.19, z + k, 'post');
        piece('ute-grønt', GREEN, 0.3, 0.2, 0.3, out(0.45), 0.44, z + k, 'ball');
        const colour = next(BLOOMS);
        for (const [dx, dz] of [[-0.07, -0.06], [0.06, 0.02], [-0.02, 0.08]]) piece('ute-blomst', colour, 0.11, 0.11, 0.11, out(0.45 + dx), 0.55, z + k + dz, 'ball');
      }
    },
    bok: (out, z) => {
      for (const y of [0.35, 0.72]) {
        piece('ute-hylle', WOOD, 0.3, 0.04, 1, out(0.35), y, z);
        for (let k = -0.42; k <= 0.43; k += 0.085) piece('ute-bok', next(BOOKS), 0.2, 0.24, 0.06, out(0.35), y + 0.14, z + k);
      }
      for (const k of [-0.52, 0.52]) piece('ute-gavl', WOOD, 0.32, 1, 0.04, out(0.35), 0.52, z + k);
    },
    frukt: (out, z, s) => {
      for (const k of [-0.45, 0.45]) {
        piece('ute-bukk', METAL, 0.3, 0.3, 0.05, out(0.45), 0.17, z + k);
        put('ute-kasse', solid, 0.55, 0.14, 0.78, out(0.45), 0.4, z + k, 0.25 * s, { color: WOOD });
        const colour = next(FRUIT);
        for (let dx = -0.18; dx <= 0.19; dx += 0.12) {
          for (let dz = -0.3; dz <= 0.31; dz += 0.12) piece('ute-frukt', colour, 0.11, 0.1, 0.11, out(0.45 + dx), 0.5 - dx * 0.25, z + k + dz, 'ball');
        }
      }
    },
    sykkel: (out, z) => {
      bike('ute-sykkel', out(0.45), 0.29, z, next(PAINT));
      for (const k of [-0.33, 0.33]) piece('ute-stativ', METAL, 0.42, 0.06, 0.07, out(0.45), 0.05, z + k);
    },
    slakter: (out, z) => {
      for (const side of [-1, 1]) piece('ute-tavle', 0x23282a, 0.04, 0.75, 0.55, out(0.45 + side * 0.09), 0.4, z, 'box', {});
      piece('ute-krittskrift', WHITE, 0.01, 0.05, 0.36, out(0.57), 0.58, z);
      piece('ute-krittskrift', WHITE, 0.01, 0.04, 0.26, out(0.57), 0.45, z);
    },
    garn: (out, z) => {
      piece('ute-kurv', CARD, 0.55, 0.3, 0.55, out(0.45), 0.2, z, 'post');
      for (const [dx, dz] of [[-0.1, -0.1], [0.1, -0.08], [-0.08, 0.11], [0.11, 0.1], [0, 0]]) {
        piece('ute-garn', next(YARN), 0.17, 0.17, 0.17, out(0.45 + dx), dx || dz ? 0.4 : 0.5, z + dz, 'ball');
      }
    },
    fisk: (out, z) => {
      for (const k of [-0.35, 0.35]) {
        tub(out, z + k, () => {
          piece('ute-is', 0xf4fbff, 0.4, 0.08, 0.4, out(0.45), 0.59, z + k, 'post');
          for (const dz of [-0.08, 0.08]) piece('ute-fisk', next(FISH), 0.3, 0.07, 0.09, out(0.45), 0.66, z + k + dz, 'ball');
        });
      }
    },
    elektronikk: (out, z) => {
      for (const [y, dz, w] of [[0.23, -0.25, 0.46], [0.19, 0.32, 0.38], [0.6, -0.22, 0.3]]) {
        piece('ute-eske', CARD, 0.4, y > 0.5 ? 0.28 : y * 2, w, out(0.4), y, z + dz);
        piece('ute-teip', WOOD, 0.01, 0.05, w, out(0.61), y, z + dz);
      }
    },
    ost: (out, z) => tub(out, z, () => {
      for (let i = 0; i < 2; i++) piece('ute-ost', CHEESE[i], 0.4 - i * 0.08, 0.14, 0.4 - i * 0.08, out(0.45), 0.64 + i * 0.14, z, 'post');
    }),
    frisør: (out, z) => {
      piece('ute-fot', METAL, 0.26, 0.08, 0.26, out(0.4), 0.06, z, 'post');
      for (let i = 0; i < 9; i++) piece('ute-stolpe', [0xc0392f, WHITE, 0x2f5f9a][i % 3], 0.14, 0.13, 0.14, out(0.4), 0.17 + i * 0.13, z, 'post');
      piece('ute-kule', 0xd9c7a0, 0.18, 0.18, 0.18, out(0.4), 1.36, z, 'ball');
    },
    kiosk: (out, z) => {
      piece('ute-avisstativ', METAL, 0.3, 1.05, 0.62, out(0.35), 0.54, z);
      for (const y of [0.35, 0.65, 0.95]) {
        piece('ute-avis', WHITE, 0.02, 0.24, 0.52, out(0.51), y, z);
        piece('ute-avisside', next(BOOKS), 0.01, 0.06, 0.44, out(0.525), y + 0.06, z);
      }
    },
    is: (out, z) => {
      // Stor kjeks med tre kuler, så butikken synes på avstand.
      piece('ute-fot', METAL, 0.3, 0.06, 0.3, out(0.42), 0.05, z, 'post');
      piece('ute-kjeks', CONE, 0.36, 0.85, 0.36, out(0.42), 0.5, z, 'cone');
      for (const [dy, size, color] of [[1.05, 0.44, ICE[0]], [1.35, 0.38, ICE[1]], [1.6, 0.3, ICE[2]]]) {
        piece('ute-kule', color, size, size * 0.9, size, out(0.42), dy, z, 'ball');
      }
    },
  };

  const shopWindow = (shop, out, s, from, to) => {
    const w = to - from, mid = (from + to) / 2;
    lamp('butikkvindu', shop.inside, 0.02, 1.56, w, out(0.03), 1.2, mid);
    piece('butikkdetalj', METAL, 0.12, 0.36, w + 0.14, out(0.06), 0.25, mid);
    piece('butikkdetalj', FRAME, 0.2, 0.07, w + 0.2, out(0.1), 0.46, mid);
    for (const y of [1.66, 1.99]) piece('butikkdetalj', METAL, 0.1, 0.07, w + 0.14, out(0.08), y, mid);
    for (const z of [from, mid, to]) piece('butikkdetalj', METAL, 0.08, 1.56, 0.06, out(0.11), 1.21, z);
    // Smårutene øverst.
    for (let z = from + 0.22; z < to - 0.12; z += 0.22) piece('butikkdetalj', METAL, 0.04, 0.3, 0.025, out(0.09), 1.82, z);
    display[shop.type](out, from, to);
    if (!shop.cloth) return;
    const stripes = Math.round((w + 0.3) / 0.26), step = (w + 0.3) / stripes;
    for (let i = 0; i < stripes; i++) {
      const z = from - 0.15 + (i + 0.5) * step, color = i % 2 ? WHITE : shop.cloth;
      put('markise', solid, 0.62, 0.04, step, out(0.3), 2.17, z, 0.3 * s, { color });
      piece('markise', color, 0.03, 0.12, step, out(0.6), 2.02, z);
    }
  };

  // spans: feltene på hver side av døren. free(z) sier om det er ledig foran.
  return (shop, out, s, { centre, d, door, spans, free }) => {
    spans.forEach(([from, to]) => shopWindow(shop, out, s, from, to));
    piece('skiltplanke', shop.board, 0.08, 0.44, d - 0.4, out(0.06), 2.52, centre);
    piece('butikkdetalj', METAL, 0.14, 0.05, d - 0.36, out(0.08), 2.76, centre);
    // Lykt ved døren og en krukke på hver side.
    piece('butikkdetalj', METAL, 0.14, 0.26, 0.16, out(0.1), 1.6, door + 0.64);
    lamp('butikklykt', 0xffd98a, 0.1, 0.16, 0.1, out(0.16), 1.6, door + 0.64);
    for (const k of [-0.66, 0.66]) {
      piece('krukker', CLAY, 0.24, 0.3, 0.24, out(0.2), 0.17, door + k, 'post');
      piece('kvister', GREEN, 0.28, 0.46, 0.28, out(0.2), 0.52, door + k, 'ball');
    }
    const [from, to] = spans.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    const mid = (from + to) / 2;
    if (to - from >= 1.6 && free(mid)) outside[shop.type](out, mid, s);
  };
}
