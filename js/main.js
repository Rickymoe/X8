import * as THREE from '../vendor/three.module.js';
import { progress, bikeX, bikeZ, cameraAt, fovFor, captionAt } from './path.js';
import { makeBike, WHEEL_R } from './bike.js';
import { makeWorld, lightLamps } from './world.js';

const STILLS = [0, 0.22, 0.42, 0.64, 1];
const film = document.querySelector('.film');
const canvas = document.querySelector('canvas');
const scenes = [...document.querySelectorAll('.scene')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

const fallback = () => root.classList.add('is-static');

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = makeWorld();
  const bike = makeBike();
  scene.add(bike.group);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 160);
  let shown = null, dirty = true, caption = -1;

  const target = () => progress(scrollY, film.offsetTop, film.offsetHeight, canvas.clientHeight);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = fovFor(w / h);
    camera.updateProjectionMatrix();
    dirty = true;
  }

  function draw(p) {
    const x = bikeX(p), z = bikeZ(p), view = cameraAt(p);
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
    const i = captionAt(goal);
    if (i !== caption) {
      caption = i;
      scenes.forEach((el, k) => el.classList.toggle('is-on', k === i));
    }
    let next;
    if (calm.matches) next = STILLS[i];
    // Direkte ved første bilde og ved hopp, ellers glattet.
    else if (shown === null || Math.abs(goal - shown) > 0.15 || Math.abs(goal - shown) < 0.0004) next = goal;
    else next = shown + (goal - shown) * 0.14;
    if (next === shown && !dirty) return;
    shown = next;
    dirty = false;
    draw(shown);
  }

  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', fallback);
  resize();
  frame();
}

try { start(); } catch (error) { console.warn('Viser siden uten 3D:', error.message); fallback(); }
