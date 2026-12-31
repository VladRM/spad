/**
 * How the great dragon holds himself in the flight (numbers of src/solar/art/dragon-rig.ts; side R = +x of the figure; mirror() makes the other side). Made after the poses of the road (src/pod/art/flyer-poses.ts).
 * Two ways to see him: he flees with his back to us, face over the shoulder; to burn, spit and strike he swings round, three quarters to us, the tail in one sweep to the other side (docs/concept/zbor/2.jpg, 3.jpg).
 * His hands hold the chains wherever he turns (Want.tip), so the poses say nothing of them but how they are closed.
 */
import { BACK as OVER, DART as OFF, JEER as LAUGH, OUCH as SHOCK, SORE as CROSS } from '../../pod/art/flyer-poses.ts';
import { def, type Key } from '../../solar/art/dragon-rig.ts';

/** Claws point down and are shut round the chain. */
const GRIP: Partial<Record<Key, number>> = { rp: 1.15, rw: 0, rr: 0, rk: 1.25, lp: 1.15, lw: 0, lr: 0, lk: 1.25 };
/** The tail far aside and up, so that it stands free against the sky. */
const SWEEP: Partial<Record<Key, number>> = { Ax: -0.5, Ay: 1.4, Az: -2.6, Bx: -2.2, By: 1.6, Bz: -4.6, Cx: -4.2, Cy: 4.0, Cz: -6.4 };
export const FLEE = def(OVER, { ...GRIP, hx: 3.0, hy: 0.9, hz: 0.7, bp: 0.36, tR: -1.0, tL: -1.15, jaw: 0.55, mouth: 0.9 });
export const TAUNT = def(LAUGH, { ...GRIP, hy: 1.2, hz: 0.6, bp: 0.32, tR: -1.0, tL: -1.15 });
export const CROSSLY = def(FLEE, { jaw: 0.95, brow: 0.42, lid: 0.42, low: 0.35, hy: 0.6, hz: 1.0, uR: 1.05, uL: 0.95, mouth: 1.7, sun: 1.3 });
/** Round to us: nothing burns yet. */
export const FACE = def(FLEE, { ...GRIP, ...SWEEP, yaw: 0, bp: 0.3, cw: 0, cp: -0.1, hx: 0.5, hy: 0.7, hz: 1.7, look: 1, nx: 0.5, ny: 1.0, nz: -0.2, hp: 0, hr: 0, jaw: 0.35, lid: 0.32, brow: 0.42, uR: 0.85, fR: 0.6, sR: 0.05, uL: 0.85, fL: 0.6, sL: 0.05 });
/** Draws breath: chest out, neck like a bow, wings high. */
export const DRAW = def(FACE, { by: 0.2, bp: 0.02, cp: -0.38, hy: 1.75, hz: 0.65, hp: -0.12, jaw: 0.8, lid: 0.4, uR: 1.2, fR: 1.05, uL: 1.15, fL: 1.0, sR: -0.15, sL: -0.15, swell: 0.18, mouth: 1.9, sun: 1.8 });
/** ... and pours it out. */
export const POUR = def(FACE, { by: -0.15, bp: 0.5, cp: 0.12, hx: 0.3, hy: 0.0, hz: 2.5, hp: -0.05, jaw: 1.12, low: 0.1, lid: 0.22, uR: 1.05, fR: 0.85, sR: 0.45, uL: 0.95, fL: 0.75, sL: 0.45, mouth: 2.3, sun: 1.4 });
/** A ball leaves him: head forward, at once back again. */
export const SPIT = def(FACE, { bp: 0.42, hy: 0.25, hz: 2.4, jaw: 1.05, lid: 0.3, mouth: 2.1 });
/** Coils, and the tail comes round. */
export const WIND = def(FACE, { by: 0.2, bw: -0.3, br: 0.16, hy: 1.2, hz: 1.0, jaw: 0.3, lid: 0.42, uR: 1.15, fR: 0.95, uL: 1.15, fL: 0.95 });
export const WHIP = def(FACE, { bw: 0.4, br: -0.24, cr: 0.16, hx: 0.9, hy: 1.0, hz: 1.4, jaw: 1.0, uR: 0.6, fR: 0.25, uL: 0.95, fL: 0.75, mouth: 1.4 });
export const OUCH = def(SHOCK, { ...GRIP, tR: 0.1, tL: -0.1 });
export const SORE = def(CROSS, { ...GRIP, hy: 0.9, hz: 0.7 });
/** The net is gone: he looks after the sun, and roars. */
export const LOSS = def(FACE, { yaw: 0, bp: 0.2, cp: -0.2, hx: 0.2, hy: 1.4, hz: 1.7, hp: -0.1, jaw: 0.7, lid: 0, low: 0, brow: -0.34, browY: 0.16, rx: 2.6, ry: 1.2, rz: 2.4, rp: 0.2, rk: -0.7, lx: -2.6, ly: 1.2, lz: 2.4, lp: 0.2, lk: -0.7, uR: 1.15, fR: 1.0, uL: 1.1, fL: 0.95, Bx: 1, Cx: 1.6, Cy: 2.4 });
export const ROAR = def(LOSS, { bp: -0.08, cp: -0.4, hy: 1.9, hz: 1.1, hp: -0.5, jaw: 1.2, lid: 0.3, brow: 0.42, browY: 0, rx: 3.7, ry: 2.2, rz: 0.8, lx: -3.7, ly: 2.2, lz: 0.8, uR: 1.0, fR: 0.8, uL: 1.0, fL: 0.8, mouth: 2.2, sun: 1.6 });
/** Drawn back like a snake; his neck goes where Want.mouth says. */
export const REAR = def(FACE, { bp: 0.15, cp: -0.25, hx: 0, hy: 1.6, hz: 0.8, jaw: 0.75, lid: 0.12, low: 0, brow: 0.42, rx: 2.0, ry: 1.0, rz: 0.6, rp: 0.5, rk: -0.5, lx: -2.0, ly: 1.0, lz: 0.6, lp: 0.5, lk: -0.5, uR: 1.25, fR: 1.1, sR: -0.55, uL: 1.25, fL: 1.1, sL: -0.55, mouth: 2.2, sun: 1.4 });
export const RISE = def(OFF, { bp: -0.1, cp: -0.2, hx: 1.5, hy: 1.4, hz: 1.4, look: 0.8, jaw: 0.8, brow: 0.42, lid: 0.42, uR: 0.9, fR: 0.6, sR: -0.1, uL: 0.9, fL: 0.6, sL: -0.1, mouth: 1.5 });

// ───────────────────────── chapter 2, the tower (dragon-tower.ts): his head goes where Want.mouth says, so the poses speak of all but the neck. Side R is the far one, L the near one, when he has come out of the wall at our left; mirror() makes the other side
/** Out of the wall at the sun, arms first; the near wing stands up and back like a sail behind him, the far one high: nothing hangs before the sun or before us. */
export const GRAB = def(REAR, { by: 0, bp: 0.75, cp: 0.05, cw: -0.12, nx: 0, ny: 0.7, nz: 0, jaw: 1.3, lid: 0.12, low: 0.2, brow: 0.42, rx: 2.3, ry: 2.6, rz: 3.3, rp: 0.15, rr: 0.2, rk: -0.7, lx: -2.5, ly: 0.7, lz: 3.0, lp: 0.35, lr: -0.2, lk: -0.7, uR: 1.05, fR: 0.85, sR: 0.1, uL: 0.95, fL: 0.75, sL: -1.05, tR: -0.9, tL: -1.1, Ax: 0.3, Ay: 1.2, Az: -2.4, Bx: 1.6, By: 0.4, Bz: -4.2, Cx: 3.4, Cy: -0.6, Cz: -5.4, mouth: 2.2, sun: 1.5 });
/** The same from below: upright like a cobra, both wings wide, arms up to both sides of it. */
export const COBRA = def(GRAB, { bp: 0.05, cp: -0.15, cw: -0.1, rx: 2.9, ry: 3.6, rz: 2.4, rp: -0.5, rr: 0, lx: -3.5, ly: 2.6, lz: 1.5, lp: -0.3, lr: 0, uR: 0.55, fR: 0.45, sR: -0.15, uL: 0.85, fL: 0.75, sL: -0.55, tR: 0.1, tL: -0.15, Ay: 0.2, By: -0.8, Cy: -1.5 });
/** Down along the wall, wings half drawn in, his face still ours. */
export const SPIRAL = def(FLEE, { yaw: 0.35, bp: 0.75, rp: 0.9, rx: 1.9, ry: 1.2, rz: 1.6, rk: 0.3, lp: 0.9, lx: -1.9, ly: 1.2, lz: 1.6, lk: 0.3, hx: 2.6, hy: 0.8, hz: 1.1, jaw: 0.75, brow: 0.42, lid: 0.42, low: 0.3, uR: 0.32, fR: 0.1, oR: 0.9, sR: -0.55, uL: 0.32, fL: 0.1, oL: 0.9, sL: -0.55, mouth: 1.7 });
/** It is down. Oh. */
export const FULL = def(FACE, { bp: -0.02, cp: -0.2, hx: 0.15, hy: 1.5, hz: 1.6, hp: 0.05, jaw: 0.06, lid: 0, low: 0, brow: -0.36, browY: 0.17, gx: 0, rx: 2.5, ry: 1.5, rz: 1.7, rp: 0.1, rw: -0.7, rk: 0.4, lx: -2.5, ly: 1.5, lz: 1.7, lp: 0.1, lw: 0.7, lk: 0.4, uR: 0.55, fR: 0.2, sR: -0.25, uL: 0.55, fL: 0.2, sL: -0.25, tR: 0.35, tL: 0.2, sun: 2, mouth: 2 });
/** It wants out again. */
export const BURSTING = def(FULL, { by: 0.15, bp: -0.12, cp: -0.42, hy: 1.9, hz: 1.2, hp: -0.1, jaw: 0.16, lid: 0.55, low: 0.5, brow: 0.2, browY: 0.05, rx: 3.3, ry: 2.6, rz: 0.8, rw: 0, rk: -0.7, lx: -3.3, ly: 2.6, lz: 0.8, lw: 0, lk: -0.7, uR: 1.05, fR: 0.95, uL: 1.05, fL: 0.95 });
export const HURL = def(POUR, { bp: 0.15, cp: -0.05, hz: 2.9, jaw: 1.3, lid: 0.05, brow: -0.3, browY: 0.12, rx: 3.4, ry: 2.4, rz: 0.4, rk: -0.7, lx: -3.4, ly: 2.4, lz: 0.4, lk: -0.7, tR: 0.5, tL: 0.35 });
/** Hangs by the tail, head down (the frame turns him over), and swims in the air with both arms. */
export const CAUGHT = def(FACE, { bp: 0.1, cp: -0.15, hx: 0, hy: 1.1, hz: 1.5, jaw: 0.95, lid: 0.15, low: 0.35, brow: 0.42, rx: 3.0, ry: 4.4, rz: 1.8, rp: -0.9, rk: -0.6, lx: -3.0, ly: 4.4, lz: 1.8, lp: -0.9, lk: -0.6, uR: 0.6, fR: 0.4, sR: -0.3, uL: 0.6, fL: 0.4, sL: -0.3, tR: 0.3, tL: -0.3, mouth: 1.8 });
