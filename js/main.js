import * as THREE from '../vendor/three.module.js';
import { progress, warp, bikeX, bikeZ, cameraAt, fovFor, captionAt, signAt, signP, dragYaw, turn, directed, SIGNS, SIDE_SIGNS, BACK_SIGNS, EXIT_Z, sideAt, turnAt, exitAt, returning, scrollFor, rideView, canTurn, canUturn, AFTER_UTURN, MARK, UTURN } from './path.js';
import { addSigns, addSideSigns, addBackSigns, addRoadMark, addUturnMark, addCafeSign } from './signs.js';
import { makeBike, WHEEL_R } from './bike.js';
import { makeWorld, lightLamps } from './world.js';

const STILLS = [0, 0.22, 0.42, 0.64, 1];
const film = document.querySelector('.film');
const canvas = document.querySelector('canvas');
const scenes = [...document.querySelectorAll('.scene')];
const infos = [...document.querySelectorAll('.info[data-sign]')];
const services = [...document.querySelectorAll('.info[data-service]')];
const offers = [...document.querySelectorAll('.info[data-back]')];
const turnButton = document.querySelector('.turn:not(.uturn)');
const uturnButton = document.querySelector('.uturn');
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
  const backSigns = addBackSigns(scene, offers.map(read));
  const uturn = addUturnMark(scene);
  const showBack = (back) => {
    uturn.visible = !back;
    sideSigns.forEach((sign) => { sign.visible = !back; });
    backSigns.forEach((sign) => { sign.visible = back; });
  };
  showBack(false);
  let spin = 0, last = null;
  const roadMark = addRoadMark(scene, 'Tjenester');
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
  // Ut av sidegaten: tilbake til et sted på hovedgaten.
  function leave(place) {
    stopRide();
    uturnButton.hidden = true;
    film.classList.remove('is-side');
    scrollTo({ top: place(), behavior: 'instant' });
    away = null;
    backButton.hidden = true;
    [...services, ...offers].forEach((el) => el.classList.remove('is-on'));
    showBack(false);
    shown = null;
    yaw = yawGoal = 0;
    dirty = true;
  }
  // Trykk på U-sving-tegnet: siden scroller selv gjennom svingen.
  let ride = 0;
  const stopRide = () => { cancelAnimationFrame(ride); ride = 0; };
  uturnButton.addEventListener('click', () => {
    const from = scrollY;
    const to = film.offsetTop + (reversed ? 1 - AFTER_UTURN : AFTER_UTURN) * (film.offsetHeight - canvas.clientHeight);
    const began = performance.now();
    const step = () => {
      const t = calm.matches ? 1 : Math.min(1, (performance.now() - began) / 3000);
      scrollTo({ top: from + (to - from) * t * t * (3 - 2 * t), behavior: 'instant' });
      ride = t < 1 ? requestAnimationFrame(step) : 0;
    };
    stopRide();
    step();
  });
  // Scroller man selv underveis, overtar man.
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, stopRide, { passive: true });
  backButton.addEventListener('click', () => { const y = away.scrollY; leave(() => y); });
  const scrollAt = (z) => {
    const q = scrollFor(z);
    return film.offsetTop + (reversed ? 1 - q : q) * (film.offsetHeight - canvas.clientHeight);
  };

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
    const middle = (SIDE_SIGNS[0].z + SIDE_SIGNS[1].z) / 2;
    for (const [list, places] of [[sideSigns, SIDE_SIGNS], [backSigns, BACK_SIGNS]]) {
      list.forEach((sign, k) => { sign.position.z = places[k].z - (narrow ? Math.sign(places[k].z - middle) * 0.6 : 0); });
    }
    roadMark.position.x = narrow ? -1.15 : MARK.x;
    roadMark.scale.x = narrow ? 0.8 : 1;
    dirty = true;
  }

  function paint(spot, view) {
    const aimed = turn(view, yaw);
    camera.position.set(...aimed.pos);
    camera.lookAt(...aimed.look);
    bike.group.position.set(spot.x, 0, spot.z);
    bike.group.rotation.y = spot.heading;
    // Hjulene ruller etter avstanden, bakover når man scroller tilbake.
    if (last) spin += ((spot.x - last.x) * Math.sin(spot.heading) + (spot.z - last.z) * Math.cos(spot.heading)) / WHEEL_R;
    last = spot;
    bike.wheels.forEach((wheel) => { wheel.rotation.x = spin; });
    lightLamps(scene, spot.z, spot.x, spot.heading);
    renderer.render(scene, camera);
  }

  const draw = (p) => paint({ x: bikeX(p), z: bikeZ(p), heading: 0 }, cameraAt(p));

  // Knappen legges oppå merkingen i veien, så man trykker rett på den.
  function place(button, x, z, halfX, halfZ) {
    button.hidden = false;
    camera.updateMatrixWorld();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => {
      tip.set(x + sx * halfX, 0, z + sz * halfZ).project(camera);
      return [(tip.x + 1) / 2 * w, (1 - tip.y) / 2 * h];
    }));
    // Minst stor nok til en finger, og alltid innenfor skjermen.
    const span = (values, limit) => {
      const low = Math.min(...values), high = Math.max(...values), size = Math.max(56, high - low);
      return [Math.max(8, Math.min(limit - size - 8, (low + high - size) / 2)), size];
    };
    const [left, width] = span(corners.map((c) => c[0]), w), [top, height] = span(corners.map((c) => c[1]), h);
    Object.assign(button.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  }

  function placeButton(p) {
    if (!canTurn(p)) { turnButton.hidden = true; return; }
    place(turnButton, roadMark.position.x, MARK.z, MARK.width * roadMark.scale.x / 2, MARK.length / 2);
  }

  function sideFrame() {
    const since = (at) => (calm.matches ? 1 : Math.min(1, (performance.now() - at) / 1600));
    const t = since(away.began);
    const goal = t < 1 ? 0 : directed(progress(scrollY, film.offsetTop, film.offsetHeight, canvas.clientHeight), reversed);
    const next = shown === null || calm.matches ? goal : shown + (goal - shown) * 0.14;
    yaw += (yawGoal - yaw) * 0.15;
    shown = next;
    // Ved enden av returen svinger sykkelen selv ut på hovedgaten.
    if (!away.leaving && goal > 0.997 && next > 0.99) {
      away.leaving = performance.now();
      backButton.hidden = true;
    }
    const out = away.leaving ? since(away.leaving) : 0;
    const spot = out ? exitAt(out) : t < 1 ? turnAt(t, away.z0) : sideAt(next);
    const back = out > 0 || returning(next);
    showBack(back);
    paint(spot, rideView(spot));
    // Tegnet ligger på tvers av verden: lengden går langs x.
    if (t === 1 && !out && canUturn(next)) place(uturnButton, UTURN.x, UTURN.z, UTURN.length / 2, UTURN.width / 2);
    else uturnButton.hidden = true;
    // Teksten til skiltet man nærmer seg, på smale skjermer og uten bevegelse.
    const places = back ? BACK_SIGNS : SIDE_SIGNS, boxes = back ? offers : services;
    const fx = -Math.sin(spot.heading);
    const k = places.findIndex((s) => (s.x - spot.x) * fx > 2 && (s.x - spot.x) * fx <= 9);
    const reading = t === 1 && !out && (calm.matches || camera.aspect < 0.8);
    [services, offers].forEach((list) => list.forEach((el, i) => el.classList.toggle('is-on', reading && list === boxes && i === k)));
    if (out === 1) leave(() => scrollAt(EXIT_Z));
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
