// All kameraføring er rene funksjoner av scrollposisjonen p (0–1).
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, p) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

export const PARK_X = 3.5;
export const END_Z = -140;

export const progress = (scrollY, top, height, viewport) => clamp((scrollY - top) / (height - viewport || 1));
export const bikeZ = (p) => END_Z * smooth(0.42, 0.86, p) + 0;
// Sykkelen svinger inn til kanten mens den bremser.
export const bikeX = (p) => PARK_X * smooth(0.76, 0.86, p);
export const fovFor = (aspect) => Math.max(45, Math.min(72, 2 * Math.atan(0.33 / aspect) * 180 / Math.PI));
export const captionAt = (p) => [0.12, 0.32, 0.42, 0.86].filter((limit) => p >= limit).length;

// Bane rundt den parkerte sykkelen: vinkel 0 er rett bak.
function orbit(t) {
  const a = mix(-140, 0, t) * Math.PI / 180;
  const r = mix(4.2, 2.4, t);
  return { pos: [Math.sin(a) * r, mix(1.15, 2.05, t), Math.cos(a) * r], look: [0, mix(0.5, 0.75, t), 0] };
}
const saddle = (x, z) => ({ pos: [x, 1.55, z + 0.35], look: [x, 0.6, z - 4] });

export function cameraAt(p) {
  if (p < 0.32) return orbit(smooth(0.12, 0.32, p));
  if (p < 0.42) {
    const from = orbit(1), to = saddle(0, 0), t = smooth(0.32, 0.42, p);
    return { pos: mix3(from.pos, to.pos, t), look: mix3(from.look, to.look, t) };
  }
  const seat = saddle(bikeX(p), bikeZ(p));
  if (p <= 0.86) return seat;
  const t = smooth(0.86, 0.99, p);
  return { pos: mix3(seat.pos, [-0.6, 1.8, END_Z + 7], t), look: mix3(seat.look, [4.4, 1.1, END_Z - 2.5], t) };
}
