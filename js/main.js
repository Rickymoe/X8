import * as THREE from '../vendor/three.module.js';
import { progress, warp, bikeX, bikeZ, cameraAt, fovFor, captionAt, signAt, signP, dragYaw, turn, directed, SIGNS } from './path.js';
import { addSigns, addCafeSign } from './signs.js';
import { makeBike, WHEEL_R } from './bike.js';
import { makeWorld, lightLamps } from './world.js';

const STILLS = [0, 0.22, 0.42, 0.64, 1];
const film = document.querySelector('.film');
const canvas = document.querySelector('canvas');
const scenes = [...document.querySelectorAll('.scene')];
const infos = [...document.querySelectorAll('.info')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const reversed = matchMedia('(pointer: coarse)').matches;

const fallback = () => {
  root.classList.add('is-static');
  root.classList.remove('is-reversed');
  scrollTo(0, 0);
};

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  const scene = makeWorld();
  const bike = makeBike();
  bike.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(bike.group);
  addCafeSign(scene);
  const signs = addSigns(scene, infos.map((el) => ({ title: el.querySelector('h3').textContent, body: el.querySelector('p').textContent })));
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 160);
  let shown = null, dirty = true, caption, reading;
  let grab = null, yawGoal = 0, yaw = 0;

  const target = () => warp(directed(progress(scrollY, film.offsetTop, film.offsetHeight, canvas.clientHeight), reversed));

  const release = () => { grab = null; yawGoal = 0; };
  canvas.addEventListener('pointerdown', (e) => {
    if (shown < 0.32) return;
    grab = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (grab !== null) yawGoal = dragYaw(e.clientX - grab, canvas.clientWidth);
  });
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = fovFor(w / h);
    camera.updateProjectionMatrix();
    // Smal skjerm: skiltene rykker inn mot midten, så hele skiltet synes.
    signs.forEach((sign, k) => { sign.position.x = Math.sign(SIGNS[k].x) * (w / h < 0.8 ? 1.5 : Math.abs(SIGNS[k].x)); });
    dirty = true;
  }

  function draw(p) {
    const x = bikeX(p), z = bikeZ(p), view = turn(cameraAt(p), yaw);
    camera.position.set(...view.pos);
    camera.lookAt(...view.look);
    bike.group.position.set(x, 0, z);
    bike.wheels.forEach((wheel) => { wheel.rotation.x = z / WHEEL_R; });
    lightLamps(scene, z);
    renderer.render(scene, camera);
  }

  function frame() {
    if (root.classList.contains('is-static')) return;
    requestAnimationFrame(frame);
    const goal = target();
    const sign = signAt(goal);
    // Tekstboksen viker plassen mens man leser et skilt.
    const i = sign < 0 ? captionAt(goal) : -1;
    if (i !== caption || sign !== reading) {
      caption = i;
      reading = sign;
      scenes.forEach((el, k) => el.classList.toggle('is-on', k === i));
      // På smale skjermer blir skiltet lite, så teksten vises også i en boks.
      infos.forEach((el, k) => el.classList.toggle('is-on', (calm.matches || camera.aspect < 0.8) && k === sign));
    }
    let next;
    if (calm.matches) next = sign < 0 ? STILLS[i] : signP(sign);
    // Direkte ved første bilde og ved hopp, ellers glattet.
    else if (shown === null || Math.abs(goal - shown) > 0.15 || Math.abs(goal - shown) < 0.0004) next = goal;
    else next = shown + (goal - shown) * 0.14;
    const nextYaw = calm.matches || Math.abs(yawGoal - yaw) < 0.05 ? yawGoal : yaw + (yawGoal - yaw) * 0.15;
    if (next === shown && nextYaw === yaw && !dirty) return;
    shown = next;
    yaw = nextYaw;
    dirty = false;
    draw(shown);
  }

  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', fallback);
  resize();
  if (reversed) {
    // Turen begynner nederst på siden, så fingeren kan dras nedover.
    root.classList.add('is-reversed');
    document.querySelector('.hint').textContent = 'Dra fingeren nedover for å sykle. Dra sidelengs for å se deg om.';
    const toStart = () => {
      if (scrollY === 0) scrollTo({ top: film.offsetTop + film.offsetHeight - canvas.clientHeight, behavior: 'instant' });
    };
    toStart();
    // Nettleseren kan gjenopprette posisjonen øverst etter at siden er lastet.
    addEventListener('load', () => setTimeout(toStart, 60));
  }
  frame();
}

try { start(); } catch (error) { console.warn('Viser siden uten 3D:', error.message); fallback(); }
