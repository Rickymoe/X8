import * as THREE from '../vendor/three.module.js';
import { MARK, UTURN, ARROWS } from './path.js';
import { SHOPS } from './shops.js';

// Navnet på butikken, malt på planken over vinduet. Ett bilde per butikktype.
export function addShopSigns(scene) {
  const paint = ({ name, board }, ink = '#f3e3bd') => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 72;
    const g = canvas.getContext('2d');
    g.fillStyle = `#${board.toString(16).padStart(6, '0')}`;
    g.fillRect(0, 0, 512, 72);
    g.fillStyle = ink;
    g.font = '600 52px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, 256, 40, 490);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  };
  const materials = Object.fromEntries(SHOPS.map((shop) => [shop.type, paint(shop)]));
  const spots = [];
  scene.traverse((o) => { if (o.name === 'skiltplass') spots.push(o); });
  const library = scene.getObjectByName('bibliotekskilt');
  const carved = paint({ name: 'BIBLIOTEK', board: 0xe9e2d0 }, '#3a3128');
  library.add(new THREE.Mesh(new THREE.PlaneGeometry(library.userData.width, library.userData.width * 72 / 512), carved));
  for (const spot of spots) {
    const width = Math.min(2.6, spot.userData.width - 0.2);
    spot.add(new THREE.Mesh(new THREE.PlaneGeometry(width, width * 72 / 512), materials[spot.userData.type]));
  }
}

export function addCafeSign(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 140;
  const g = canvas.getContext('2d');
  g.fillStyle = '#14201d';
  g.fillRect(0, 0, 840, 140);
  g.strokeStyle = g.fillStyle = '#f3d9a0';
  g.lineWidth = 6;
  g.strokeRect(10, 10, 820, 120);
  g.font = 'italic 700 92px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Kaféen', 420, 74);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  const cafe = scene.getObjectByName('kafé');
  board.position.set(5.48, 3.5, cafe.getObjectByName('dør').children[0].position.z);
  board.rotation.y = -Math.PI / 2;
  cafe.add(board);
}


// Maling på asfalten. draw tegner på et lerret der toppen peker fremover.
function paintOnRoad(scene, { x, z, width, length }, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * length / width);
  const g = canvas.getContext('2d');
  g.strokeStyle = g.fillStyle = '#f5d98a';
  g.lineWidth = 74;
  draw(g, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(width, length),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(x, 0.02, z);
  scene.add(mark);
  return mark;
}

const head = (g, ...points) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};

// Svingpil med navnet på dit den fører, under.
const turnArrow = (name, right) => (g) => {
  g.save();
  if (right) { g.translate(512, 0); g.scale(-1, 1); }
  g.beginPath();
  g.moveTo(330, 700);
  g.lineTo(330, 380);
  g.quadraticCurveTo(330, 250, 190, 250);
  g.stroke();
  head(g, [30, 250], [200, 90], [200, 410]);
  g.restore();
  // Bokstavene strekkes, så de kan leses flatt mot veien.
  g.translate(256, 1010);
  g.scale(1, 3);
  g.font = '800 92px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name.toUpperCase(), 0, 0, 496);
};

export const addRoadMark = (scene, name) => paintOnRoad(scene, MARK, turnArrow(name, false));

// De to valgene i T-krysset. Man kommer østover (+x).
export function addArrows(scene) {
  return Object.fromEntries([['kafe', 'Kaféen', false], ['start', 'Start', true]].map(([key, name, right]) => {
    const mark = paintOnRoad(scene, ARROWS[key], turnArrow(name, right));
    mark.rotation.z = -Math.PI / 2;
    return [key, mark];
  }));
}

// Opp til høyre, rundt og ned til venstre.
export function addUturnMark(scene) {
  const mark = paintOnRoad(scene, UTURN, (g, height) => {
    g.beginPath();
    g.moveTo(380, height - 80);
    g.lineTo(380, 300);
    g.bezierCurveTo(380, 40, 132, 40, 132, 300);
    g.lineTo(132, height - 320);
    g.stroke();
    head(g, [132, height - 80], [10, height - 340], [254, height - 340]);
  });
  // Sidegaten går mot -x.
  mark.rotation.z = Math.PI / 2;
  return mark;
}

// Tekst malt rett på mursteinen, én gavl per tekst.
export function paintGables(scene, names, texts, places, spot = 'veggplass') {
  texts.forEach(({ title, body }, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 520;
    const g = canvas.getContext('2d');
    g.fillStyle = '#f6e4b8';
    g.textAlign = 'center';
    g.font = '800 140px Georgia, serif';
    g.fillText(title.toUpperCase(), 320, 140, 620);
    g.fillRect(130, 180, 380, 10);
    g.font = '600 64px system-ui, sans-serif';
    let line = '', y = 275;
    for (const word of body.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > 600) {
        g.fillText(line, 320, y);
        line = word;
        y += 80;
      } else line = next;
    }
    g.fillText(line, 320, y);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    // Samme skriftstørrelse selv om gavlen er bred.
    const width = Math.min(3.4, places[i].width - 0.3);
    const paint = new THREE.Mesh(new THREE.PlaneGeometry(width, width * canvas.height / canvas.width),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
    paint.rotation.y = Math.PI / 2;
    scene.getObjectByName(names[i]).getObjectByName(spot).add(paint);
  });
}
