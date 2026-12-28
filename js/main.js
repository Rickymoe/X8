import * as THREE from '../vendor/three.module.js';
import { progress, warp, bikeX, bikeZ, cameraAt, fovFor, captionAt, signAt, signP, dragYaw, turn, directed, SIGNS, SIDE_SIGNS, sideAt, turnAt, rideView } from './path.js';
import { addSigns, addSideSigns, addStreetSign, addCafeSign } from './signs.js';
import { makeBike, WHEEL_R } from './bike.js';
import { makeWorld, lightLamps } from './world.js';

const STILLS = [0, 0.22, 0.42, 0.64, 1];
const film = document.querySelector('.film');
const canvas = document.querySelector('canvas');
const scenes = [...document.querySelectorAll('.scene')];
const infos = [...document.querySelectorAll('.info[data-sign]')];
const services = [...document.querySelectorAll('.info[data-service]')];
const turnButton = document.querySelector('.turn');
const backButton = document.querySelector('.back');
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
  const read = (el) => ({ title: el.querySelector('h3').textContent, body: el.querySelector('p').textContent });
  const signs = addSigns(scene, infos.map(read));
  const sideSigns = addSideSigns(scene, services.map(read));
  const streetSign = addStreetSign(scene, 'Tjenester');
  const tip = new THREE.Vector3();
  // Når man er inne i sidegaten: hvor man kom fra, og hvor langt svingen har kommet.
  let away = null;
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 160);
  let shown = null, dirty = true, caption, reading;
  let grab = null, yawGoal = 0, yaw = 0;

  const target = () => warp(directed(progress(scrollY, film.offsetTop, film.offsetHeight, canvas.clientHeight), reversed));

  const release = () => { grab = null; yawGoal = 0; };
  const startOfFilm = () => (reversed ? film.offsetTop + film.offsetHeight - canvas.clientHeight : film.offsetTop);
  turnButton.addEventListener('click', () => {
    away = { scrollY, z0: bikeZ(shown), began: performance.now() };
    turnButton.hidden = true;
    backButton.hidden = false;
    film.classList.add('is-side');
    scrollTo({ top: startOfFilm(), behavior: 'instant' });
    [...scenes, ...infos].forEach((el) => el.classList.remove('is-on'));
    caption = reading = shown = undefined;
    shown = null;
    backButton.focus({ preventScroll: true });
  });
  backButton.addEventListener('click', () => {
    film.classList.remove('is-side');
    scrollTo({ top: away.scrollY, behavior: 'instant' });
    away = null;
    backButton.hidden = true;
    services.forEach((el) => el.classList.remove('is-on'));
    shown = null;
    dirty = true;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (!away && shown < 0.32) return;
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
    const narrow = w / h < 0.8;
    signs.forEach((sign, k) => { sign.position.x = Math.sign(SIGNS[k].x) * (narrow ? 1.7 : Math.abs(SIGNS[k].x)); });
    sideSigns.forEach((sign, k) => { sign.position.z = SIDE_SIGNS[k].z + (narrow ? (k % 2 ? 0.6 : -0.6) : 0); });
    streetSign.position.x = narrow ? -2.4 : -3.2;
    dirty = true;
  }

  function paint(spot, view) {
    const aimed = turn(view, yaw);
    camera.position.set(...aimed.pos);
    camera.lookAt(...aimed.look);
    bike.group.position.set(spot.x, 0, spot.z);
    bike.group.rotation.y = spot.heading;
    bike.wheels.forEach((wheel) => { wheel.rotation.x = (spot.z + spot.x) / WHEEL_R; });
    lightLamps(scene, spot.z, spot.x, spot.heading);
    renderer.render(scene, camera);
  }

  const draw = (p) => paint({ x: bikeX(p), z: bikeZ(p), heading: 0 }, cameraAt(p));

  // Legg knappen under gateskiltet mens krysset ligger foran.
  function placeButton(p) {
    const ahead = bikeZ(p) - streetSign.position.z;
    const show = p >= 0.42 && ahead > 2 && ahead < 24;
    turnButton.hidden = !show;
    if (!show) return;
    camera.updateMatrixWorld();
    tip.set(streetSign.position.x, 2, streetSign.position.z).project(camera);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    turnButton.style.left = `${Math.max(120, Math.min(w - 120, (tip.x + 1) / 2 * w))}px`;
    turnButton.style.top = `${Math.max(16, Math.min(h * 0.6, (1 - tip.y) / 2 * h))}px`;
  }

  function sideFrame() {
    const t = calm.matches ? 1 : Math.min(1, (performance.now() - away.began) / 1600);
    const goal = t < 1 ? 0 : directed(progress(scrollY, film.offsetTop, film.offsetHeight, canvas.clientHeight), reversed);
    const next = shown === null || calm.matches ? goal : shown + (goal - shown) * 0.14;
    yaw += (yawGoal - yaw) * 0.15;
    shown = next;
    const spot = t < 1 ? turnAt(t, away.z0) : sideAt(next);
    paint(spot, rideView(spot));
    // Teksten til skiltet man nærmer seg, på smale skjermer og uten bevegelse.
    const k = SIDE_SIGNS.findIndex((s) => spot.x - s.x > 2 && spot.x - s.x <= 9);
    services.forEach((el, i) => el.classList.toggle('is-on', t === 1 && (calm.matches || camera.aspect < 0.8) && i === k));
  }

  function frame() {
    if (root.classList.contains('is-static')) return;
    requestAnimationFrame(frame);
    if (away) return sideFrame();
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
    placeButton(shown);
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
