// All kameraføring er rene funksjoner av scrollposisjonen p (0–1).
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, p) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

export const PARK_X = 3.5;
export const END_Z = -140;

export const progress = (scrollY, top, height, viewport) => clamp((scrollY - top) / (height - viewport || 1));
// Skiltene: d er hvor langt sykkelen har kommet når man leser, x er siden av gaten.
export const SIGNS = [[38.5, 2.3], [67.5, -2.3], [95.5, 2.3]].map(([d, x]) => ({ d, x, z: -(d + 8) }));

// Scrollen fordeles tettere der det går sakte: ved skiltene, i starten og i slutten.
// Krysset der Tjenester går ut til venstre.
export const JUNCTION_Z = -57;
export const SIDE_SIGNS = [-16, -23, -30, -37].map((x, i) => ({ x, z: JUNCTION_Z + (i % 2 ? -2.3 : 2.3) }));
const SIDE_START = -8, SIDE_END = -33;

const STEPS = 1400;
const bump = (d, at, width, k) => k * Math.exp(-(((d - at) / width) ** 2));
const table = [0];
for (let i = 1; i <= STEPS; i++) {
  const d = (i - 0.5) / STEPS * -END_Z;
  const density = SIGNS.reduce((sum, s) => sum + bump(d, s.d, 2.5, 8), 1 + bump(d, 0, 4, 3) + bump(d, -END_Z, 4, 3) + bump(d, 36, 5, 1.5));
  table.push(table[i - 1] + density);
}
const share = table.map((v) => v / table[STEPS]);

function distance(u) {
  if (u <= 0) return 0;
  if (u >= 1) return -END_Z;
  let lo = 0, hi = STEPS;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (share[mid] < u) lo = mid; else hi = mid; }
  return (lo + (u - share[lo]) / (share[hi] - share[lo])) / STEPS * -END_Z;
}

export const bikeZ = (p) => 0 - distance((p - 0.42) / 0.44);
// Sykkelen svinger inn til kanten mot slutten.
export const bikeX = (p) => PARK_X * smooth(118, -END_Z, -bikeZ(p));
export const signP = (i) => 0.42 + 0.44 * share[Math.round(SIGNS[i].d / -END_Z * STEPS)];

const gaze = (d, sign) => 1 - smooth(2, 16, Math.abs(d - sign.d));
export const signAt = (p) => (p < 0.42 || p > 0.86 ? -1 : SIGNS.findIndex((s) => gaze(-bikeZ(p), s) >= 0.5));

// Scroll (0–1) til sted i filmen (p). Turen får det meste av scrollen.
const KNOTS = [[0, 0], [0.09, 0.12], [0.235, 0.32], [0.308, 0.42], [0.9, 0.86], [1, 1]];
export function warp(q) {
  const i = Math.max(1, KNOTS.findIndex(([at]) => at >= q));
  const [[q0, p0], [q1, p1]] = [KNOTS[i - 1], KNOTS[i]];
  return mix(p0, p1, clamp((q - q0) / (q1 - q0)));
}

// På berøringsskjerm drar man veien mot seg: fingeren nedover er fremover.
export const directed = (scrolled, reversed) => (reversed ? 1 - scrolled : scrolled);

// Drar man mot venstre, ser man mot høyre (positiv vinkel).
export const dragYaw = (dx, width) => Math.max(-60, Math.min(60, -dx / width * 150)) + 0;
export function turn({ pos, look }, degrees) {
  const a = degrees * Math.PI / 180, dx = look[0] - pos[0], dz = look[2] - pos[2];
  return { pos, look: [pos[0] + dx * Math.cos(a) - dz * Math.sin(a), look[1], pos[2] + dx * Math.sin(a) + dz * Math.cos(a)] };
}
export const fovFor = (aspect) => Math.max(58, Math.min(82, 2 * Math.atan(0.4 / aspect) * 180 / Math.PI));
export const captionAt = (p) => [0.12, 0.32, 0.42, 0.86].filter((limit) => p >= limit).length;

// Bane rundt den parkerte sykkelen: vinkel 0 er rett bak.
function orbit(t) {
  const a = mix(-140, 0, t) * Math.PI / 180;
  const r = mix(4.8, 2.9, t);
  return { pos: [Math.sin(a) * r, mix(1.3, 2.3, t), Math.cos(a) * r], look: [0, mix(0.5, 0.75, t), 0] };
}
const saddle = (x, z) => ({ pos: [x, 2.1, z + 1.6], look: [x, 0.9, z - 5] });

export function cameraAt(p) {
  // Rask fra start og myk inn mot slutten, så første hakk merkes.
  const x = clamp(p / 0.32);
  if (p < 0.32) return orbit(x * (2 - x));
  if (p < 0.42) {
    const from = orbit(1), to = saddle(0, 0), t = smooth(0.32, 0.42, p);
    return { pos: mix3(from.pos, to.pos, t), look: mix3(from.look, to.look, t) };
  }
  const seat = saddle(bikeX(p), bikeZ(p));
  if (p <= 0.86) return seat;
  const t = smooth(0.86, 0.99, p);
  return { pos: mix3(seat.pos, [-0.6, 1.8, END_Z + 7], t), look: mix3(seat.look, [4.4, 1.1, END_Z - 2.5], t) };
}

// heading 0 er mot -z, π/2 er mot -x.
export const sideAt = (u) => ({ x: mix(SIDE_START, SIDE_END, clamp(u)), z: JUNCTION_Z, heading: Math.PI / 2 });

// Myk sving (Bézier) fra stedet man trykket til starten av sidegaten.
export function turnAt(t, z0) {
  const points = [[0, z0], [0, JUNCTION_Z], [-2, JUNCTION_Z], [SIDE_START, JUNCTION_Z]];
  const e = smooth(0, 1, t), f = 1 - e;
  const value = (k) => f ** 3 * points[0][k] + 3 * f * f * e * points[1][k] + 3 * f * e * e * points[2][k] + e ** 3 * points[3][k];
  const slope = (k) => 3 * f * f * (points[1][k] - points[0][k]) + 6 * f * e * (points[2][k] - points[1][k]) + 3 * e * e * (points[3][k] - points[2][k]);
  const heading = t <= 0 ? 0 : t >= 1 ? Math.PI / 2 : Math.atan2(-slope(0), -slope(1));
  return { x: value(0), z: value(1), heading };
}

export function rideView({ x, z, heading }) {
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  return { pos: [x - fx * 1.6, 2.1, z - fz * 1.6], look: [x + fx * 5, 0.9, z + fz * 5] };
}
