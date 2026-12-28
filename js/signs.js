import * as THREE from '../vendor/three.module.js';
import { SIGNS } from './path.js';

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

export function addSigns(scene, texts) {
  const iron = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.8 });
  return SIGNS.map(({ x, z }, i) => {
    const sign = new THREE.Group();
    sign.position.set(x, 0, z);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.57),
      new THREE.MeshBasicMaterial({ map: face(texts[i].title, texts[i].body), fog: false, toneMapped: false }));
    board.position.set(0, 1.75, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.67, 0.06), iron);
    back.position.y = 1.75;
    sign.add(back, board);
    for (const side of [-0.9, 0.9]) {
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
