// All kameraføring er rene funksjoner av scrollposisjonen p (0–1).
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, p) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

export const PARK_X = 3.5;
export const END_Z = -140;

export const progress = (scrollY, top, height, viewport) => clamp((scrollY - top) / (height - viewport || 1));
// Skiltene: d er hvor langt sykkelen har kommet når man leser, x er siden av gaten.
export const SIGNS = [[38.5, 3.9], [67.5, -3.9], [95.5, 3.9]].map(([d, x]) => ({ d, x, z: -(d + 4.5) }));

// Scrollen fordeles tettere der det går sakte: ved skiltene, i starten og i slutten.
const STEPS = 1400;
const bump = (d, at, width, k) => k * Math.exp(-(((d - at) / width) ** 2));
const table = [0];
for (let i = 1; i <= STEPS; i++) {
  const d = (i - 0.5) / STEPS * -END_Z;
  const density = SIGNS.reduce((sum, s) => sum + bump(d, s.d, 2.5, 8), 1 + bump(d, 0, 4, 3) + bump(d, -END_Z, 4, 3));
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

// Drar man mot venstre, ser man mot høyre (positiv vinkel).
export const dragYaw = (dx, width) => Math.max(-60, Math.min(60, -dx / width * 150)) + 0;
export function turn({ pos, look }, degrees) {
  const a = degrees * Math.PI / 180, dx = look[0] - pos[0], dz = look[2] - pos[2];
  return { pos, look: [pos[0] + dx * Math.cos(a) - dz * Math.sin(a), look[1], pos[2] + dx * Math.sin(a) + dz * Math.cos(a)] };
}
export const fovFor = (aspect) => Math.max(45, Math.min(72, 2 * Math.atan(0.33 / aspect) * 180 / Math.PI));
export const captionAt = (p) => [0.12, 0.32, 0.42, 0.86].filter((limit) => p >= limit).length;

// Bane rundt den parkerte sykkelen: vinkel 0 er rett bak.
function orbit(t) {
  const a = mix(-140, 0, t) * Math.PI / 180;
  const r = mix(4.2, 2.4, t);
  return { pos: [Math.sin(a) * r, mix(1.15, 2.05, t), Math.cos(a) * r], look: [0, mix(0.5, 0.75, t), 0] };
}
const saddle = (x, z) => ({ pos: [x, 1.55, z + 0.35], look: [x, 0.6, z - 4] });

// Hodet dreier mot skiltet man nærmer seg.
function toSigns(seat, d) {
  let yaw = 0, up = 0;
  for (const sign of SIGNS) {
    const w = gaze(d, sign);
    yaw += w * Math.atan2(sign.x, 4.85) * 180 / Math.PI;
    up += w;
  }
  const view = turn(seat, yaw);
  view.look[1] = mix(view.look[1], 1.68, Math.min(1, up));
  return view;
}

export function cameraAt(p) {
  if (p < 0.32) return orbit(smooth(0.12, 0.32, p));
  if (p < 0.42) {
    const from = orbit(1), to = saddle(0, 0), t = smooth(0.32, 0.42, p);
    return { pos: mix3(from.pos, to.pos, t), look: mix3(from.look, to.look, t) };
  }
  const seat = saddle(bikeX(p), bikeZ(p));
  if (p <= 0.86) return toSigns(seat, -bikeZ(p));
  const t = smooth(0.86, 0.99, p);
  return { pos: mix3(seat.pos, [-0.6, 1.8, END_Z + 7], t), look: mix3(seat.look, [4.4, 1.1, END_Z - 2.5], t) };
}
