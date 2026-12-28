import * as THREE from '../vendor/three.module.js';
import { SIGNS, SIDE_SIGNS, BACK_SIGNS, MARK, UTURN, ARROWS, GABLE } from './path.js';

// Teksten tegnes på et lerret og legges på skiltet. Kilden er HTML-en.
function face(title, body) {
  const canvas = document.createElement('canvas');
  canvas.width = 780;
  canvas.height = 510;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f3e2bd';
  g.fillRect(0, 0, 780, 510);
  g.fillStyle = '#8a6328';
  g.fillRect(0, 0, 780, 18);
  g.fillStyle = '#1b2440';
  g.font = '700 96px system-ui, sans-serif';
  g.fillText(title, 48, 130);
  g.font = '68px system-ui, sans-serif';
  let line = '', y = 250;
  for (const word of body.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > 690) {
      g.fillText(line, 48, y);
      line = word;
      y += 86;
    } else line = next;
  }
  g.fillText(line, 48, y);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function addSigns(scene, texts, places = SIGNS, facing = 0) {
  const iron = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.8 });
  return places.map(({ x, z }, i) => {
    const sign = new THREE.Group();
    sign.position.set(x, 0, z);
    sign.rotation.y = facing;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.96),
      new THREE.MeshBasicMaterial({ map: face(texts[i].title, texts[i].body), fog: false, toneMapped: false }));
    board.position.set(0, 1.75, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.06, 0.06), iron);
    back.position.y = 1.75;
    sign.add(back, board);
    for (const side of [-1.1, 1.1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.9, 0.07), iron);
      post.position.set(side, 0.45, 0);
      sign.add(post);
    }
    scene.add(sign);
    return sign;
  });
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

// Kaffe står malt på gavlen, så bare de andre tjenestene har skilt.
export const addSideSigns = (scene, texts) => addSigns(scene, texts.slice(1), SIDE_SIGNS.slice(1), Math.PI / 2);
export const addBackSigns = (scene, texts) => addSigns(scene, texts, BACK_SIGNS, -Math.PI / 2);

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

// Tekst malt rett på mursteinen.
export function paintGable(scene, { title, body }) {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 500;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f6e4b8';
  g.textAlign = 'center';
  g.font = '800 150px Georgia, serif';
  g.fillText(title.toUpperCase(), 280, 140, 530);
  g.fillRect(90, 180, 380, 10);
  g.font = '600 62px system-ui, sans-serif';
  let line = '', y = 275;
  for (const word of body.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > 520) {
      g.fillText(line, 280, y);
      line = word;
      y += 76;
    } else line = next;
  }
  g.fillText(line, 280, y);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const width = GABLE.width - 0.2;
  const paint = new THREE.Mesh(new THREE.PlaneGeometry(width, width * canvas.height / canvas.width),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
  paint.rotation.y = Math.PI / 2;
  scene.getObjectByName('veggplass').add(paint);
  return paint;
}
