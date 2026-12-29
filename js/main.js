import * as THREE from '../vendor/three.module.js';
import { progress, warp, bikeX, bikeZ, cameraAt, fovFor, captionAt, signAt, signP, dragYaw, dragPitch, turn, directed, SIGNS, GABLES, MAIN_GABLES, SIDE_SIGNS, BACK_SIGNS, EXIT_Z, sideAt, turnAt, exitAt, returning, scrollFor, rideView, canTurn, canUturn, AFTER_UTURN, MARK, UTURN, ARROWS, junctionAhead, flight, destination } from './path.js';
import { paintGables, addRoadMark, addUturnMark, addArrows, addCafeSign, addShopSigns } from './signs.js';
import { makeBike, WHEEL_R } from './bike.js';
import { makeWorld, lightLamps } from './world.js';

const STILLS = [0, 0.22, 0.42, 0.64, 1];
const film = document.querySelector('.film');
const canvas = document.querySelector('canvas');
const scenes = [...document.querySelectorAll('.scene')];
const infos = [...document.querySelectorAll('.info[data-sign]')];
const services = [...document.querySelectorAll('.info[data-service]')];
const offers = [...document.querySelectorAll('.info[data-back]')];
const turnButton = document.querySelector('.turn:not(.uturn):not(.choice)');
const choices = [...document.querySelectorAll('.choice')];
const uturnButton = document.querySelector('.uturn');
const backButton = document.querySelector('.back');
const logo = document.querySelector('.logo');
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
  renderer.toneMappingExposure = 1;
  const scene = makeWorld();
  const bike = makeBike();
  bike.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(bike.group);
  addCafeSign(scene);
  addShopSigns(scene);
  const read = (el) => ({ title: el.querySelector('h3').textContent, body: el.querySelector('p').textContent });
  paintGables(scene, MAIN_GABLES.map((g, i) => `hovedgavl${i}`), infos.map(read), MAIN_GABLES);
  paintGables(scene, GABLES.map((g, i) => `gavl${i}`), services.map(read), GABLES);
  paintGables(scene, ['gavl1', 'gavl0'], offers.map(read), BACK_SIGNS, 'bakplass');
  const uturn = addUturnMark(scene);
  const arrows = addArrows(scene);
  // Maling i veien vises bare når den trengs, og toner inn over fire meter.
  const reveal = (mark, metres) => {
    mark.material.opacity = Math.max(0, Math.min(1, metres / 4));
    mark.visible = metres > 0;
  };
  const hideArrows = () => {
    Object.values(arrows).forEach((mark) => { mark.visible = false; });
    choices.forEach((button) => { button.hidden = true; });
  };
  uturn.visible = false;
  hideArrows();
  let spin = 0, last = null;
  // Det som sist ble tegnet, og flyturen til start når den pågår.
  let seen = null, flying = null;
  const roadMark = addRoadMark(scene, 'Tjenester');
  const tip = new THREE.Vector3();
  // Når man er inne i sidegaten: hvor man kom fra, og hvor langt svingen har kommet.
  let away = null;
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 400);
  let shown = null, dirty = true, caption, reading;
  let grab = null, yawGoal = 0, yaw = 0, pitchGoal = 0, pitch = 0;

  const target = () => warp(directed(progress(scrollY, film.offsetTop, film.offsetHeight, canvas.clientHeight), reversed));

  const release = () => { grab = null; yawGoal = pitchGoal = 0; };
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
    uturn.visible = false;
    hideArrows();
    film.classList.remove('is-side');
    scrollTo({ top: place(), behavior: 'instant' });
    away = null;
    backButton.hidden = true;
    [...services, ...offers].forEach((el) => el.classList.remove('is-on'));
    shown = null;
    yaw = yawGoal = pitch = pitchGoal = 0;
    dirty = true;
  }
  // Trykk på U-sving-tegnet: siden scroller selv gjennom svingen.
  let ride = 0;
  const stopRide = () => { cancelAnimationFrame(ride); ride = 0; };
  // La siden scrolle selv til u (0–1) i sidegaten.
  function rideTo(u, duration) {
    const from = scrollY;
    const to = film.offsetTop + (reversed ? 1 - u : u) * (film.offsetHeight - canvas.clientHeight);
    const began = performance.now();
    const step = () => {
      const t = calm.matches ? 1 : Math.min(1, (performance.now() - began) / duration);
      scrollTo({ top: from + (to - from) * t * t * (3 - 2 * t), behavior: 'instant' });
      ride = t < 1 ? requestAnimationFrame(step) : 0;
    };
    stopRide();
    step();
  }
  uturnButton.addEventListener('click', () => rideTo(AFTER_UTURN, 3000));
  choices.forEach((button) => button.addEventListener('click', () => {
    away.choice = button.dataset.to;
    hideArrows();
    rideTo(1, Math.max(300, (1 - shown) * 9000));
  }));
  // Scroller man selv underveis, overtar man.
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, () => {
    // Avbrutt tur: valget i krysset kommer tilbake.
    if (ride && away && !away.leaving) away.choice = null;
    stopRide();
  }, { passive: true });
  backButton.addEventListener('click', () => { const y = away.scrollY; leave(() => y); });
  const scrollAt = (z) => {
    const q = scrollFor(z);
    return film.offsetTop + (reversed ? 1 - q : q) * (film.offsetHeight - canvas.clientHeight);
  };

  // Fly til start, Om oss eller Tjenester.
  function fly(name) {
    if (flying || !seen) return;
    const from = seen;
    stopRide();
    canvas.classList.remove('is-faded');
    if (away) leave(startOfFilm);
    if (name === 'tjenester') {
      // Rett inn i sidegaten. «Tilbake til krysset» fører til rett før svingen.
      away = { scrollY: scrollAt(MARK.z + 8), z0: MARK.z + 8, began: -Infinity };
      film.classList.add('is-side');
    }
    const y = name === 'om' ? scrollAt(-SIGNS[0].d) : startOfFilm();
    scrollTo({ top: y, behavior: 'instant' });
    release();
    yaw = pitch = 0;
    shown = null;
    dirty = true;
    if (calm.matches) return;
    flying = { from, to: destination(name), began: performance.now() };
    turnButton.hidden = backButton.hidden = true;
    roadMark.visible = false;
    uturn.visible = false;
    [...scenes, ...infos].forEach((el) => el.classList.remove('is-on'));
    caption = reading = undefined;
  }
  logo.addEventListener('click', () => { if (away || shown >= 0.02) fly('start'); });
  for (const item of document.querySelectorAll('.menu button')) item.addEventListener('click', () => fly(item.dataset.go));

  function flyFrame() {
    const t = Math.min(1, (performance.now() - flying.began) / 2600);
    const { pos, look, bike: at } = flight(t, flying.from, flying.to);
    camera.position.set(...pos);
    camera.lookAt(...look);
    bike.group.position.set(at.x, at.y, at.z);
    bike.group.rotation.y = at.heading;
    lightLamps(scene, at.z, at.x, at.heading);
    renderer.render(scene, camera);
    if (t === 1) {
      flying = null;
      last = null;
      backButton.hidden = !away;
      dirty = true;
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!away && shown < 0.32) return;
    // På berøringsskjerm er loddrett drag det samme som å scrolle.
    grab = { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (grab === null) return;
    yawGoal = dragYaw(e.clientX - grab.x, canvas.clientWidth);
    if (grab.mouse) pitchGoal = dragPitch(e.clientY - grab.y, canvas.clientHeight);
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
    // Smal skjerm: veimerkingen rykker inn mot midten.
    const narrow = w / h < 0.8;
    roadMark.position.x = narrow ? -1.15 : MARK.x;
    roadMark.scale.x = narrow ? 0.8 : 1;
    dirty = true;
  }

  function paint(spot, view) {
    const aimed = turn(view, yaw, pitch);
    camera.position.set(...aimed.pos);
    camera.lookAt(...aimed.look);
    bike.group.position.set(spot.x, 0, spot.z);
    bike.group.rotation.y = spot.heading;
    // Hjulene ruller etter avstanden, bakover når man scroller tilbake.
    if (last) spin += ((spot.x - last.x) * Math.sin(spot.heading) + (spot.z - last.z) * Math.cos(spot.heading)) / WHEEL_R;
    last = spot;
    bike.wheels.forEach((wheel) => { wheel.rotation.x = spin; });
    lightLamps(scene, spot.z, spot.x, spot.heading);
    seen = { ...aimed, bike: spot };
    renderer.render(scene, camera);
  }

  const draw = (p) => {
    reveal(roadMark, canTurn(p) ? 18 - (bikeZ(p) - MARK.z) : 0);
    paint({ x: bikeX(p), z: bikeZ(p), heading: 0 }, cameraAt(p));
  };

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
    pitch += (pitchGoal - pitch) * 0.15;
    shown = next;
    // Ved enden av returen svinger sykkelen selv ut på hovedgaten.
    if (!away.leaving && goal > 0.997 && next > 0.99) {
      away.leaving = performance.now();
    }
    const out = away.leaving ? since(away.leaving) : 0;
    const right = away.choice === 'start';
    const spot = out ? exitAt(out, right) : t < 1 ? turnAt(t, away.z0) : sideAt(next);
    const back = out > 0 || returning(next);
    roadMark.visible = false;
    const riding = t === 1 && !out;
    reveal(uturn, riding && canUturn(next) ? 20 - (spot.x - UTURN.x) : 0);
    const atJunction = riding && junctionAhead(next) && !away.choice;
    Object.values(arrows).forEach((mark) => reveal(mark, riding && junctionAhead(next) ? spot.x + 24 : 0));
    // Pilene tar over for knappen i hjørnet.
    backButton.hidden = out > 0 || (riding && junctionAhead(next));
    paint(spot, rideView(spot));
    choices.forEach((button) => {
      const arrow = ARROWS[button.dataset.to];
      if (atJunction) place(button, arrow.x, arrow.z, arrow.length / 2, arrow.width / 2);
      else button.hidden = true;
    });
    // Tegnet ligger på tvers av verden: lengden går langs x.
    if (t === 1 && !out && canUturn(next)) place(uturnButton, UTURN.x, UTURN.z, UTURN.length / 2, UTURN.width / 2);
    else uturnButton.hidden = true;
    // Teksten til skiltet man nærmer seg, på smale skjermer og uten bevegelse.
    const places = back ? BACK_SIGNS : SIDE_SIGNS, boxes = back ? offers : services;
    const fx = -Math.sin(spot.heading);
    const k = places.findIndex((s) => (s.x - spot.x) * fx > 2 && (s.x - spot.x) * fx <= 9);
    const reading = t === 1 && !out && (calm.matches || camera.aspect < 0.8);
    [services, offers].forEach((list) => list.forEach((el, i) => el.classList.toggle('is-on', reading && list === boxes && i === k)));
    // Til start: ton ut under svingen og inn igjen ved den parkerte sykkelen.
    canvas.classList.toggle('is-faded', right && out > 0.55 && out < 1);
    if (out === 1) leave(right ? startOfFilm : () => scrollAt(EXIT_Z));
  }

  function frame() {
    if (root.classList.contains('is-static')) return;
    requestAnimationFrame(frame);
    if (!calm.matches) scene.userData.walk(performance.now() / 1000);
    if (flying) return flyFrame();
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
    // Folk går, så bildet tegnes hele tiden. Med redusert bevegelse står de stille.
    if (!calm.matches) dirty = true;
    let next;
    if (calm.matches) next = sign < 0 ? STILLS[i] : signP(sign);
    // Direkte ved første bilde og ved hopp, ellers glattet.
    else if (shown === null || Math.abs(goal - shown) > 0.15 || Math.abs(goal - shown) < 0.0004) next = goal;
    else next = shown + (goal - shown) * 0.14;
    const nextYaw = calm.matches || Math.abs(yawGoal - yaw) < 0.05 ? yawGoal : yaw + (yawGoal - yaw) * 0.15;
    const nextPitch = calm.matches || Math.abs(pitchGoal - pitch) < 0.05 ? pitchGoal : pitch + (pitchGoal - pitch) * 0.15;
    if (next === shown && nextYaw === yaw && nextPitch === pitch && !dirty) return;
    shown = next;
    yaw = nextYaw;
    pitch = nextPitch;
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
