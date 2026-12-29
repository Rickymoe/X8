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
export const SIDE_SIGNS = [-22, -35, -48, -61].map((x, i) => ({ x, z: JUNCTION_Z + (i % 2 ? -2.3 : 2.3) }));
// På vei tilbake byttes skiltene ut med to nye.
export const EXIT_Z = JUNCTION_Z - 8;
// Veimerkingen man trykker på for å svinge.
export const MARK = { x: -1.55, z: JUNCTION_Z + 7, width: 2.4, length: 6 };
export const canTurn = (p) => p >= 0.42 && bikeZ(p) - MARK.z > 2 && bikeZ(p) - MARK.z < 18;
// U-sving-tegnet i enden av sidegaten.
export const UTURN = { x: -64.5, z: JUNCTION_Z, width: 2.6, length: 5 };
// Pilene i T-krysset, sett på vei tilbake fra sidegaten.
export const ARROWS = {
  kafe: { x: -2, z: JUNCTION_Z - 1.5, width: 2.2, length: 6 },
  start: { x: -2, z: JUNCTION_Z + 1.5, width: 2.2, length: 6 },
};
// Gavlhusene står i husrekken. Huset foran er tatt ut, så gavlen kommer frem.
export const FRONT = 5.5, GAP = 6.5, GABLE_LENGTH = 7.5;
export const YAW = 0.2;
// Midten av gavlen, målt fra midten av gaten. Sideveggen står i flukt med rekken.
const gableOffset = (width) => FRONT + width / 2;
// Teksten står så langt inn fra veisiden av gavlen.
export const TEXT_AT = 1.8;
export const GABLES = SIDE_SIGNS.map(({ x }, i) => {
  const side = i % 2 ? -1 : 1, width = 6, height = [5.4, 5.8, 5.2, 6][i];
  return { x, z: JUNCTION_Z + side * gableOffset(width), yaw: YAW * side, width, height };
});
// Hovedgaten: gavlen står litt forbi lesestedet, så hele veggen synes.
// Returtekstene males på baksiden av Te og Kaffe, som ligger åpne mot glipen bak.
export const BACK_SIGNS = [GABLES[1], GABLES[0]].map(({ x, z, yaw, width, height }) => ({
  x: x - GABLE_LENGTH + Math.tan(YAW) * TEXT_AT, z: z - Math.sign(z - JUNCTION_Z) * (width / 2 - TEXT_AT), yaw, width, height,
}));
export const MAIN_GABLES = SIGNS.map(({ x, z }) => {
  const side = Math.sign(x), width = 6;
  return { x: side * gableOffset(width), z: z - 5, yaw: -Math.PI / 2 - side * YAW, width, height: 5 };
});
// Lyktene i sidegaten: [x, side].
export const SIDE_LAMPS = [[-7, -1], [-60, 1], [-70, -1]];
const SIDE_START = -8, SIDE_END = -67, LANE = 1.2;
// Andeler av scrollen i sidegaten: ut, U-sving, tilbake.
const TURN_IN = 0.42, TURN_OUT = 0.66;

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
// Med mus: drar man ned, ser man opp.
export const dragPitch = (dy, height) => Math.max(-20, Math.min(30, dy / height * 90)) + 0;
export function turn({ pos, look }, degrees, pitch = 0) {
  const a = degrees * Math.PI / 180, dx = look[0] - pos[0], dz = look[2] - pos[2];
  const x = dx * Math.cos(a) - dz * Math.sin(a), z = dx * Math.sin(a) + dz * Math.cos(a);
  const far = Math.hypot(dx, dz);
  const y = pitch ? pos[1] + far * Math.tan(Math.atan2(look[1] - pos[1], far) + pitch * Math.PI / 180) : look[1];
  return { pos, look: [pos[0] + x, y, pos[2] + z] };
}
export const fovFor = (aspect) => Math.max(58, Math.min(82, 2 * Math.atan(0.4 / aspect) * 180 / Math.PI));
export const captionAt = (p) => [0.12, 0.32, 0.42, 0.86].filter((limit) => p >= limit).length;

// Bane rundt den parkerte sykkelen: vinkel 0 er rett bak.
function orbit(t) {
  const a = mix(-140, 0, t) * Math.PI / 180;
  const r = mix(4.8, 2.9, t);
  return { pos: [Math.sin(a) * r, mix(1.3, 2.3, t), Math.cos(a) * r], look: [0, mix(0.5, 0.75, t), 0] };
}
// Blikket fra setet: nesten rett frem, litt ned mot lasten.
const EYE = 2.1, AIM = 1.5;
const saddle = (x, z) => ({ pos: [x, EYE, z + 1.6], look: [x, AIM, z - 5] });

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
function sidePos(u) {
  if (u < TURN_IN) {
    const x = mix(SIDE_START, SIDE_END, u / TURN_IN);
    return [x, JUNCTION_Z - LANE * smooth(SIDE_END + 4, SIDE_END, x)];
  }
  if (u <= TURN_OUT) {
    const a = Math.PI * (u - TURN_IN) / (TURN_OUT - TURN_IN);
    return [SIDE_END - LANE * Math.sin(a), JUNCTION_Z - LANE * Math.cos(a)];
  }
  const x = mix(SIDE_END, SIDE_START, (u - TURN_OUT) / (1 - TURN_OUT));
  return [x, JUNCTION_Z + LANE * (1 - smooth(SIDE_END, SIDE_END + 8, x))];
}
export const returning = (u) => u > (TURN_IN + TURN_OUT) / 2;
export function sideAt(u) {
  const at = clamp(u), [x, z] = sidePos(at);
  const [ax, az] = sidePos(Math.max(0, at - 1e-5)), [bx, bz] = sidePos(Math.min(1, at + 1e-5));
  return { x, z, heading: Math.atan2(ax - bx, az - bz) };
}

// Myk sving (Bézier) mellom to steder, med retningen lest av kurven.
function curve(points, t) {
  const e = smooth(0, 1, t), f = 1 - e;
  const value = (k) => f ** 3 * points[0][k] + 3 * f * f * e * points[1][k] + 3 * f * e * e * points[2][k] + e ** 3 * points[3][k];
  const slope = (k) => 3 * f * f * (points[1][k] - points[0][k]) + 6 * f * e * (points[2][k] - points[1][k]) + 3 * e * e * (points[3][k] - points[2][k]);
  const heading = Math.atan2(-slope(0), -slope(1));
  return { x: value(0), z: value(1), heading };
}
// Inn i sidegaten fra stedet man trykket, og til venstre ut igjen etter returen.
export const turnAt = (t, z0) => curve([[0, z0], [0, JUNCTION_Z], [-2, JUNCTION_Z], [SIDE_START, JUNCTION_Z]], t);
export const exitAt = (t, right = false) => curve([[SIDE_START, JUNCTION_Z], [-2, JUNCTION_Z], [0, JUNCTION_Z], [0, right ? 2 * JUNCTION_Z - EXIT_Z : EXIT_Z]], t);

export function rideView({ x, z, heading }) {
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  return { pos: [x - fx * 1.6, EYE, z - fz * 1.6], look: [x + fx * 5, AIM, z + fz * 5] };
}

// Omvendt av warp: hvor langt man må scrolle for å stå ved z på hovedgaten.
export function scrollFor(z) {
  let lo = 0.42, hi = 0.86;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (bikeZ(mid) > z) lo = mid; else hi = mid; }
  const i = Math.max(1, KNOTS.findIndex(([, p]) => p >= lo));
  const [[q0, p0], [q1, p1]] = [KNOTS[i - 1], KNOTS[i]];
  return mix(q0, q1, (lo - p0) / (p1 - p0));
}

// Trykker man på U-sving-tegnet, scrolles det hit.
export const AFTER_UTURN = 0.7;
export const canUturn = (u) => u < TURN_IN && sideAt(u).x - UTURN.x > 2 && sideAt(u).x - UTURN.x < 20;
export const junctionAhead = (u) => returning(u) && sideAt(u).x > -24;

// Stedene menyen og logoen flyr til: kamera og sykkel.
export function destination(name) {
  if (name === 'tjenester') {
    const bike = sideAt(0);
    return { ...rideView(bike), bike };
  }
  const p = name === 'om' ? signP(0) : 0;
  return { ...cameraAt(p), bike: { x: bikeX(p), z: bikeZ(p), heading: 0 } };
}

// Flyturen: kamera og sykkel løftes over takene og lander på målet.
export function flight(t, from, to = destination('start')) {
  const e = smooth(0, 1, t);
  const far = Math.hypot(to.bike.x - from.bike.x, to.bike.z - from.bike.z);
  // Roten gjør at man stiger raskt og er over takene tidlig.
  const up = Math.sqrt(Math.max(0, Math.sin(Math.PI * e))) * Math.min(14, 9 + far * 0.05);
  const raise = ([x, y, z], by) => [x, y + by, z];
  const d = to.bike.heading - from.bike.heading;
  const turn = Math.atan2(Math.sin(d), Math.cos(d));
  return {
    pos: raise(mix3(from.pos, to.pos, e), up),
    look: raise(mix3(from.look, to.look, e), up * 0.7),
    bike: { x: mix(from.bike.x, to.bike.x, e), y: up * 0.8, z: mix(from.bike.z, to.bike.z, e), heading: from.bike.heading + turn * e },
  };
}
