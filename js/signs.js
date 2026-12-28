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
  g.font = '700 88px system-ui, sans-serif';
  g.fillText(title, 48, 130);
  g.font = '56px system-ui, sans-serif';
  let line = '', y = 240;
  for (const word of body.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > 690) {
      g.fillText(line, 48, y);
      line = word;
      y += 72;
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
  SIGNS.forEach(({ x, z, d }, i) => {
    const sign = new THREE.Group();
    sign.position.set(x, 0, z);
    sign.rotation.y = Math.atan2(-x, 0.35 - d - z);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7),
      new THREE.MeshBasicMaterial({ map: face(texts[i].title, texts[i].body), fog: false }));
    board.position.set(0, 1.75, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.8, 0.06), iron);
    back.position.y = 1.75;
    sign.add(back, board);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.9, 0.07), iron);
      post.position.set(side, 0.45, 0);
      sign.add(post);
    }
    scene.add(sign);
  });
}
