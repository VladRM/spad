/**
 * Key poses of the great dragon in flight over the bridge (numbers of src/solar/art/dragon-rig.ts, units of the model; all for his side R = +x, which is LEFT on the screen when he flies away from us; mirror() makes the other side).
 * He is seen from behind and below most of the time. So he flies half across the road (docs/concept/pod/segment-3.jpg): head and open mouth to one side, over the shoulder and always ours, the tail in one clear sweep up to the other side,
 * one wing behind the head, one behind the tail, and nothing crosses anything else.
 */
import { bump, clamp01, ease } from '../../comun/load.ts';
import { def, I, N, type Pose } from '../../solar/art/dragon-rig.ts';

/** Everything that hangs in the air alike. */
export const AIR = def(null, { by: 0, bp: 0.62, cp: -0.05, hy: 0.7, hz: 1.9, look: 1, nx: 0.3, ny: 1.0, nz: -0.3, jaw: 0.25, lid: 0.3, low: 0.12, brow: 0.3, rx: 2.3, ry: 1.7, rz: 1.9, rp: 0.5, rk: 0.2, lx: -2.3, ly: 1.7, lz: 1.9, lp: 0.5, lk: 0.2,
  uR: 0.7, fR: 0.5, oR: 1, sR: -0.05, pR: 0.05, uL: 0.7, fL: 0.5, oL: 1, sL: -0.05, pL: 0.05, tR: -0.8, tL: -0.65, kR: 0.7, kL: 0.7, Ax: 0.1, Ay: 1.5, Az: -2.9, Bx: 1.0, By: 1.9, Bz: -4.8, Cx: -0.6, Cy: 3.3, Cz: -6.6, wag: 1.8, sun: 0.7, mouth: 0.5 });
/** Away over the bridge, neck stretched, eyes on the way. */
export const AHEAD = def(AIR, { bp: 0.82, hy: 0.5, hz: 2.5, look: 0, hp: 0.05, jaw: 0.2, rx: 2.0, ry: 1.2, rz: 2.4, lx: -2.0, ly: 1.2, lz: 2.4 });
/** Away as well, but his face is ours: the neck swings out over his shoulder and comes back like a swan's. */
export const BACK = def(AIR, { yaw: 0.7, bp: 0.42, cw: 0.35, cr: -0.1, br: -0.06, hx: 3.3, hy: 0.25, hz: 0.45, nx: 1.3, ny: 1.0, nz: 1.3, hr: -0.1, hp: -0.4, jaw: 0.9, lid: 0.26, low: 0.3, brow: 0.36, rx: 3.3, ry: 1.5, rz: 1.3, rp: 0.2, rk: -0.2, lx: -1.7, ly: 1.7, lz: 2.3, uR: 0.95, fR: 0.7, sR: 0.35, uL: 0.8, fL: 0.45, sL: -0.3, tR: -0.55, tL: -0.95,
  Ax: -0.6, Ay: 1.2, Az: -1.8, Bx: -1.8, By: 1.5, Bz: -3.6, Cx: -3.3, Cy: 5.2, Cz: -5.2, mouth: 1.5 });
/** He laughs at who runs behind him. */
export const JEER = def(BACK, { hy: 0.75, hp: -0.6, jaw: 1.05, lid: 0.12, low: 0.8, brow: -0.05, browY: 0.1, uR: 1.05, fR: 0.85, uL: 0.95, fL: 0.75, mouth: 1.2 });
/** Lifts something heavy over his head. */
export const LIFT = def(BACK, { by: 0.25, bp: 0.2, cp: -0.2, hx: 2.2, hy: 0.2, jaw: 0.35, lid: 0.42, brow: 0.42, rx: 2.3, ry: 5.4, rz: 0.7, rp: -0.8, rk: -0.4, lx: -1.4, ly: 5.4, lz: 0.9, lp: -0.8, lk: -0.4, uR: 1.25, fR: 1.05, uL: 1.2, fL: 1.0, sR: -0.35, sL: -0.35 });
/** ... and flings it back at us. */
export const HURL = def(BACK, { by: -0.3, bp: 0.75, cp: 0.15, cw: 1.0, cr: 0.15, hx: 2.6, hy: 0.6, hz: -0.4, jaw: 1.0, brow: 0.42, rx: 3.2, ry: 0.9, rz: -1.3, rp: 0.7, rk: -0.6, lx: 1.2, ly: 0.8, lz: 1.2, lp: 0.6, lk: -0.6, uR: 0.45, fR: 0.05, uL: 0.4, fL: 0.0, sR: 0.3, sL: 0.3, mouth: 1.3 });
/** The tail is drawn aside / comes round. */
export const COIL = def(BACK, { by: 0.15, bw: -0.25, br: 0.14, hy: 0.6, jaw: 0.3, brow: 0.42, lid: 0.42, uR: 1.1, fR: 0.9, uL: 1.1, fL: 0.9 });
export const LASH = def(BACK, { yaw: 0.1, bw: 0.35, br: -0.22, cr: 0.15, hx: 2.7, hy: 1.0, jaw: 0.95, brow: 0.42, uR: 0.6, fR: 0.2, uL: 0.95, fL: 0.75, mouth: 1.2 });
/** Draws in fire. */
export const SIP = def(BACK, { by: 0.2, bp: 0.2, cp: -0.3, hx: 2.4, hy: 1.1, hz: 0.7, hp: -0.55, jaw: 0.65, lid: 0.4, brow: 0.42, uR: 1.2, fR: 1.05, uL: 1.15, fL: 1.0, sun: 1.8, mouth: 1.7, swell: 0.18 });
/** ... and pours it out over his shoulder. */
export const POUR = def(BACK, { by: -0.1, bp: 0.45, hx: 3.5, hy: 0.1, hz: -0.1, hp: -0.12, jaw: 1.05, lid: 0.3, brow: 0.42, low: 0.1, rx: 0.7, ry: 1.1, rz: 1.2, uR: 1.3, fR: 1.15, sR: 0.6, uL: 0.9, fL: 0.5, mouth: 2.2, sun: 1.3 });
/** Fire to the sky, facing us, chest out. */
export const SKY = def(AIR, { bp: 0.1, cp: -0.35, hx: 0.4, hy: 0.95, hz: 1.3, look: 1, jaw: 1.1, lid: 0.2, brow: 0.42, rx: 3.7, ry: 1.5, rz: 0.7, rp: -0.2, rk: -0.7, lx: -3.6, ly: 1.7, lz: 0.7, lp: -0.2, lk: -0.7, uR: 0.75, fR: 0.5, uL: 0.85, fL: 0.65, sR: 0.1, sL: 0.1, tR: 0.1, tL: -0.1, Cy: 1.6, mouth: 2.2, sun: 1.8, swell: 0.08 });
/** Spent: he has turned to us, hangs on tired wings, tongue out, the sun in his chest bare. Arms wide: nothing before it. */
export const SPENT = def(AIR, { bp: 0.12, cp: -0.16, hx: -2.35, hy: 0.35, hz: 0.75, hr: -0.24, hp: -0.02, look: 0.85, nx: -1.6, ny: 0.9, nz: -0.3, jaw: 0.66, lid: 0.62, low: 0.08, brow: -0.22, browY: 0.04, rx: 3.3, ry: 1.5, rz: 0.5, rp: 0.9, rr: -0.3, rk: 0.2, lx: -3.3, ly: 1.4, lz: 0.5, lp: 0.9, lr: 0.3, lk: 0.2,
  uR: 0.75, fR: 0.35, oR: 0.92, sR: -0.35, uL: 0.75, fL: 0.35, oL: 0.92, sL: -0.35, tR: 0.15, tL: -0.05, Ay: 0.8, Az: -2.4, Bx: 1.6, By: 0.6, Bz: -3.8, Cx: 2.6, Cy: 1.6, Cz: -5, wag: 1, sun: 1.6, mouth: 0.3 });
/** The blow has landed: head thrown aside, everything open. */
export const OUCH = def(AIR, { bp: -0.05, cp: -0.35, cw: 0.6, cr: -0.35, br: -0.2, hx: -1.9, hy: 1.2, hz: 0.5, hp: -0.55, hr: -0.55, look: 0.35, nx: -1.7, jaw: 1.15, lid: 0.05, low: 0, brow: -0.36, browY: 0.16, rx: 3.9, ry: 4.6, rz: 0.4, rp: -1.1, rk: -0.7, lx: -3.4, ly: 3.4, lz: 1.4, lp: -0.8, lk: -0.7, uR: 1.35, fR: 1.25, uL: 1.1, fL: 0.95, sR: -0.3, tR: 0.5, tL: 0.2, By: 1, Cx: 3, Cy: 3, sun: 1.2, mouth: 1 });
/** Shakes himself, holds his side, very cross. */
export const SORE = def(BACK, { hx: 2.2, hy: 0.4, hp: 0.12, hr: -0.3, jaw: 0.5, lid: 0.5, low: 0.35, brow: 0.42, rx: 1.0, ry: 2.2, rz: 1.7, rw: -0.8, uR: 0.75, fR: 0.4 });
/** He sees his light fly away and snatches at it. */
export const SNATCH = def(AIR, { bp: 0.0, cp: -0.35, hx: 0.3, hy: 1.6, hz: 1.2, hp: -0.7, look: 0.3, jaw: 0.8, lid: 0, low: 0, brow: -0.34, browY: 0.16, rx: 1.4, ry: 6.4, rz: 1.8, rp: -1.2, rk: -0.7, lx: -2.8, ly: 5.0, lz: 1.4, lp: -1.0, lk: -0.7, uR: 1.3, fR: 1.15, uL: 1.2, fL: 1.05, tR: 0.3, tL: 0.1 });
/** Furious: leans at us, one fist up. */
export const FIST = def(AIR, { bp: 0.42, cp: 0.0, cr: 0.1, hx: -0.6, hy: 0.15, hz: 2.2, hr: 0.1, look: 1, jaw: 0.85, lid: 0.44, low: 0.3, brow: 0.42, rx: 2.9, ry: 4.4, rz: 1.9, rp: -0.55, rk: 2.1, lx: -2.7, ly: 1.6, lz: 1.2, lk: 1.6, uR: 1.1, fR: 0.9, uL: 1.05, fL: 0.85, tR: 0.0, tL: -0.3, sun: 0, mouth: 1.4 });
/** Stretched out, wings half drawn in: he is off. */
export const DART = def(AIR, { bp: 1.05, cp: 0.05, hy: 0.1, hz: 2.9, look: 0, jaw: 0.35, brow: 0.42, lid: 0.4, rx: 1.5, ry: 1.2, rz: 1.2, rp: 0.9, lx: -1.5, ly: 1.2, lz: 1.2, lp: 0.9, uR: 0.5, fR: 0.25, sR: -0.55, uL: 0.5, fL: 0.25, sL: -0.55, tR: -1.0, tL: -0.95, Ay: 1.6, Az: -3.2, By: 1.6, Bz: -5.6, Bx: 0.4, Cx: -0.2, Cy: 2.0, Cz: -8 });

export type Way = 'o' | 'i' | 's' | 'b';
export type Track = readonly (readonly [number, Pose, Way?])[];
const WAY: Record<Way, (k: number) => number> = { o: (k) => 1 - (1 - k) ** 3, i: (k) => k * k * k, s: ease, b: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
/** Key poses on a clock. */
export function play(track: Track, t: number, out: Pose) {
  let i = 0; while (i < track.length - 1 && t >= track[i + 1][0]) i++; const a = track[i], b = track[i + 1]; if (!b || t <= a[0]) { out.set(a[1]); return; }
  const k = WAY[b[2] ?? 's']((t - a[0]) / (b[0] - a[0])); for (let j = 0; j < N; j++) out[j] = a[1][j] + (b[1][j] - a[1][j]) * k;
}
export const toward = (p: Pose, q: Pose, k: number) => { if (k > 0) for (let i = 0; i < N; i++) p[i] += (q[i] - p[i]) * k; };

/** Great wings: down fast and hard, up slowly; fingers late, the body rides on them. a: phase of the beat, k: how strongly. */
export function beat(p: Pose, a: number, k: number) {
  const s = Math.sin(a + 0.45 * Math.sin(a)); p[I.uR] += (0.05 + 0.58 * s) * k; p[I.uL] += (0.05 + 0.58 * s) * k; const f = 0.66 * Math.sin(a - 0.95) * k; p[I.fR] += f; p[I.fL] += f; p[I.sR] += 0.16 * Math.cos(a) * k; p[I.sL] += 0.16 * Math.cos(a) * k;
  p[I.Y] -= 0.34 * Math.sin(a - 0.5) * k; p[I.pitch] += 0.05 * Math.sin(a - 1.4) * k; p[I.hy] += 0.14 * Math.sin(a - 0.6) * k; p[I.tR] += 0.14 * Math.sin(a - 1.8) * k; p[I.tL] += 0.14 * Math.sin(a - 2.1) * k; p[I.Cy] += 0.5 * Math.sin(a - 2.4) * k;
}
/** Never still: breath, a head that hangs in the air like a cobra's, a tail that swims. */
export function live(p: Pose, t: number, k: number) {
  const a = Math.sin(t * 2.3), b = Math.sin(t * 1.13 + 1), c = Math.sin(t * 1.71 + 2.2); p[I.cr] += 0.05 * b * k; p[I.cw] += 0.06 * c * k; p[I.swell] += 0.022 * a * k; p[I.hx] += (0.26 * c + 0.12 * b) * k; p[I.hy] += (0.16 * Math.sin(t * 2.3 - 0.9) + 0.1 * c) * k; p[I.hr] += 0.09 * b * k; p[I.jaw] += 0.05 * a * k;
  p[I.Bx] += 0.9 * Math.sin(t * 2.0) * k; p[I.Cx] += 2.1 * Math.sin(t * 2.0 - 0.9) * k; p[I.Cy] += 0.5 * c * k; p[I.sun] += 0.14 * a * k;
}
/** The fist goes up and down, three times a second. */
export function shake(p: Pose, t: number, k: number) { const s = Math.sin(t * 19); p[I.ry] += 0.55 * s * k; p[I.rz] += 0.3 * s * k; p[I.hy] += 0.12 * Math.sin(t * 19 - 1) * k; p[I.jaw] += 0.18 * Math.sin(t * 19 - 0.6) * k; }
export const window = (x: number, from: number, to: number, soft = 0.2) => ease((x - from) / soft) * (1 - ease((x - to + soft) / soft));
export { bump, clamp01, ease };
