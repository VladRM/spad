/**
 * 'ball': a plump scarab on its hind legs rolls a huge ball of stolen lamps and scrap down a lane (two of them for two lanes). 'ladder': two small beetles on stilts carry a long ladder across the road at head height.
 * Bodies: blender/cast_scarab.py; legs, arms, stilts and brows are one limb drawn many times, the pupils live by themselves (startled: small; hit: they spin).
 */
import { Color, Euler, Quaternion } from 'three';
import { Memory, V, type Frame, type Kit, type MakeActor, type Thing } from './kit.ts';
import { clamp, DUST, hash, mix, PALE, smooth, VIOLET, type P3, type Tone } from '../things-ink.ts';
import type { Many } from '../things-solid.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const TEAL = tone('#2AA897'), DEEP = tone('#15605C'), CORAL = tone('#E8743A'), RUST = tone('#A8481F'), BEAN = tone('#1E1730'), WOOD = tone('#C98A48'), PALEWOOD = tone('#F0BC74'), ASIS: Tone = [1, 1, 1];
/** As in blender/cast_scarab.py. */
const LAMPS = [[0.30, 0.62, -0.72], [-0.52, -0.18, -0.83], [0.50, -0.72, -0.46], [-0.42, 0.72, 0.52], [0.12, -0.50, 0.86], [-0.20, 0.99, -0.12]].map(([x, y, z]) => V(x, y, z).normalize());
const EYE = V(0.21, 0.07, -0.27), ER = 0.2, ROLL_R = 0.9;

interface Mind { seed: number; side: number; seen: number /* seconds since it saw him */; puff: number; tau: number }
const DOWN = V(0, -1, 0), AX = V(1, 0, 0), E = new Euler(0, 0, 0, 'YXZ');
const A = V(), B = V(), C = V(), D = V(), H = V(), T = V(), P = V(), O = V(), Q = new Quaternion(), QH = new Quaternion(), QB = new Quaternion(), W = new Quaternion();
/** The whole beetle may be thrown about: turned by `TQ` round `PIVOT`, then moved by `MOVE`. */
const TQ = new Quaternion(), PIVOT = V(), MOVE = V();
const out = (p: P3) => p.sub(PIVOT).applyQuaternion(TQ).add(PIVOT).add(MOVE);
const still = () => { TQ.identity(); PIVOT.set(0, 0, 0); MOVE.set(0, 0, 0); };
const turn = (q: Quaternion, pitch: number, yaw: number, roll: number) => q.setFromEuler(E.set(pitch, yaw, roll));

const make: MakeActor = async (kit: Kit) => {
  const model = await kit.load('drum/cast-scarab'), shape = (n: string, max: number, shadow = false) => kit.shape(model, n, max, shadow);
  const ball = shape('ball', 6, true), ladder = shape('ladder', 4, true), limb = shape('limb', 100), paw = shape('paw', 56), pupil = shape('pupil', 32);
  const teal = { body: shape('body', 6, true), head: shape('head', 6) }, coral = { body: shape('body2', 8, true), head: shape('head2', 8) };
  const minds = new Memory<Mind>(() => ({ seed: 0, side: 1, seen: 0, puff: 0, tau: 0 }), (m, o) => { m.seed = hash(o.id, 3) * 3 + 3; m.side = o.id % 2 ? 1 : -1; m.seen = 0; m.puff = 0; m.tau = m.seed; });

  /** A limb from a to b (both already where they are in the world). */
  const rod = (a: P3, b: P3, thick: number, c: Tone) => { D.copy(b).sub(a); const long = D.length(); if (long < 1e-3) return; W.setFromUnitVectors(DOWN, D.divideScalar(long)); limb.color(limb.put(a, W, thick, long), c); };
  /** Two bones from a to b with the knee towards `bend`. Uses a and b up. */
  const leg = (a: P3, b: P3, bone: number, bx: number, by: number, bz: number, thick: number, c: Tone) => {
    D.copy(b).sub(a); const d = D.length(), h = Math.sqrt(Math.max(0.006, bone * bone - d * d / 4));
    C.set(bx, by, bz).addScaledVector(D, -(bx * D.x + by * D.y + bz * D.z) / Math.max(1e-4, d * d)).normalize(); H.copy(a).addScaledVector(D, 0.5).addScaledVector(C, h);
    rod(a, H, thick, c); rod(H, b, thick * 0.82, c);
  };
  /** Head at p: eyes that look (gx, gy), shrink with `wide`, spin; brows that go up with `wide`. */
  const face = (who: Many, p: P3, q: Quaternion, size: number, gx: number, gy: number, wide: number, spin: number) => {
    who.put(p, q, size);
    for (let s = -1; s <= 1; s += 2) {
      const a = spin * 17 * s, u = spin ? Math.cos(a) * 0.075 : gx, v = spin ? Math.sin(a) * 0.075 : gy;
      A.set(EYE.x * s + u, EYE.y + v, EYE.z - ER * 0.95 + (u * u + v * v) * 2.2).multiplyScalar(size).applyQuaternion(q).add(p); pupil.put(A, q, size * mix(1.12, 0.72, wide));
      // the brow: heavy and low at work; up, the inner end highest, when he is seen
      const up = 0.2 + 0.11 * wide; A.set(s * 0.07, EYE.y + up + 0.07 * wide - 0.04, -0.48).multiplyScalar(size).applyQuaternion(q).add(p); B.set(s * 0.37, EYE.y + up - 0.02, -0.4).multiplyScalar(size).applyQuaternion(q).add(p); rod(A, B, 0.042 * size, BEAN);
    }
  };

  /** One scarab and its ball in the lane x. `other` = the lane of the second one, or NaN. */
  const roller = (o: Thing, f: Frame, m: Mind, x: number, z: number, other: number, nth: number) => {
    const since = o.state === 'passed' || o.state === 'hit' ? o.since : 0, lost = o.state === 'passed', hit = o.state === 'hit', away = Math.sign(x - f.hero.x) || (x < 0 ? -1 : 1);
    // it gets out of his way once past; after a crash it hops over him and over the eye
    const gone = lost ? Math.min(3, since * 10) * away : 0, up = hit ? Math.max(clamp((f.hero.z - z) / 3.6), clamp(since / 0.36)) : 0, lift = Math.sin(up * Math.PI / 2) * 4.2;
    const bx = x + gone + up * away * 1.3, hop = hit ? 0 : Math.abs(Math.sin(z * Math.PI / 0.95 + nth)) * 0.08, roll = z / ROLL_R + m.seed + nth * 2;
    // the ball
    still(); Q.setFromAxisAngle(AX, roll); P.set(bx, 0.96 + hop + lift, z); const i = ball.put(P, Q); ball.light(i, 0.85 + 0.15 * Math.sin(f.clock * 7 + nth));
    for (let k = 0; k < LAMPS.length; k++) { A.copy(LAMPS[k]).applyQuaternion(Q); if (A.z < 0.3) { const near = clamp((0.3 - A.z) * 1.6); A.multiplyScalar(1.08).add(P); kit.shine(A, 0.46, VIOLET, 0.8 * near); kit.shine(A, 0.2, PALE, 0.8 * near); } }
    kit.shade(bx, z, 0.82, 0.62, lift, 0.7);
    if (!hit && f.g > 0 && (m.puff += f.g) > 0.1) { m.puff = 0; A.set(bx + hash(f.t * 31, nth) * 0.5, 0.1, z + 0.35); kit.bits.puff(A, hash(f.t * 17, nth) * 0.6, 0.35, 0.7, DUST, 0.19, 0.45); }

    // the scarab: peeks round the ball on one side, then the other
    const peek = Math.sin((f.t + m.seed) * 2.6 + nth * 2.2) > 0 ? 1 : -1; m.side += (peek - m.side) * Math.min(1, f.g * 9);
    const saw = smooth(m.seen, 0, 0.14), jolt = Math.sin(clamp(m.seen / 0.36) * Math.PI) * 0.24, side = m.side, bob = Math.abs(Math.sin(z * Math.PI / 0.55)) * 0.06, sz = z + 1.08;
    PIVOT.set(bx, 1.2, sz); if (hit) { TQ.setFromAxisAngle(AX, -up * 2.4 - since * 5); MOVE.set(0, lift * 0.85, up * 0.4); }
    const flail = lost ? smooth(since, 0, 0.12) : 0;
    turn(QB, mix(-0.36, -0.95, flail), 0, -side * 0.17); T.set(bx + side * 0.2, mix(1.2, 1.36, flail) + bob, sz + 0.06); out(T); W.copy(TQ).multiply(QB); teal.body.put(T, W, 1.06);
    const eachOther = !Number.isNaN(other) && saw < 0.5 ? smooth(Math.sin(f.t * 2.1 + m.seed * 0.3), -0.2, 0.3) : 0, toward = Number.isNaN(other) ? 0 : Math.sign(other - x);
    turn(QH, 0.1 - 0.16 * saw, -toward * 0.75 * eachOther - side * 0.12, -side * 0.24 + (lost ? Math.sin(f.t * 19) * 0.2 : 0));
    T.set(bx + side * 0.62, 2.04 + jolt + 0.05 * saw + bob - flail * 0.1, sz - 0.4); out(T); QH.premultiply(TQ);
    face(teal.head, T, QH, 1.12, toward ? toward * 0.07 * eachOther : -side * 0.035 * (1 - saw), -0.02 * (1 - saw), Math.max(saw, flail), hit ? since + 0.01 : 0);
    for (let s = -1; s <= 1; s += 2) {
      // arms round the ball, hands on its two sides
      A.set(bx + s * 0.5 + side * 0.15, 1.52 + bob, sz - 0.06); P.set(bx + s * 0.83, 1.2 + hop + (lost ? Math.sin(f.t * 15 + s) * 0.07 : Math.sin(z * 3.2 + s) * 0.14), z + 0.12); if (hit) P.z += up * 0.5; out(A); out(P);
      O.copy(P); leg(A, P, 0.56, s, 0.25, 0.5, 0.14, TEAL); turn(W, 0, s * 0.95, s * 0.3).premultiply(TQ); paw.color(paw.put(O, W, 1.15), ASIS);
      // hind legs: a planted step, or a windmill when the ball has run away with him
      A.set(bx + s * 0.33, 0.8 + bob + flail * 0.3, sz + 0.12);
      if (lost || hit) { const a = f.t * 24 + (s > 0 ? Math.PI : 0); P.set(bx + s * 0.55, 0.62 + Math.sin(a) * 0.46, sz + 0.4 + Math.cos(a) * 0.46); }
      else { const u = -z / 1.15 + (s > 0 ? 0.5 : 0), p = u - Math.floor(u), back = p < 0.5; P.set(bx + s * 0.55, 0.11 + (back ? 0 : Math.sin((p - 0.5) * 2 * Math.PI) * 0.26), sz + 0.05 + (back ? p - 0.25 : 0.75 - p) * 1.15); }
      out(A); out(P); O.copy(P); leg(A, P, 0.47, s * 0.8, 0, -0.7, 0.15, DEEP); turn(W, lost ? f.t * 9 : 0, -s * 0.25, 0).premultiply(TQ); paw.color(paw.put(O, W, 1.3), TEAL, 1.5);
    }
    kit.shade(bx, sz + 0.15, 0.5, 0.4, lift, 0.5);
  };

  /** Two little ones and their ladder. */
  const carry = (o: Thing, f: Frame, m: Mind) => {
    const since = o.state === 'passed' || o.state === 'hit' ? o.since : 0, hit = o.state === 'hit', passed = o.state === 'passed', frozen = m.seen > 0;
    if (!frozen && !hit && !passed) m.tau += f.g;
    const tau = m.tau, ring = hit ? Math.exp(-since * 3.5) : 0, saw = smooth(m.seen, 0, 0.16), wob = passed ? Math.exp(-since * 2) * Math.sin(since * 17) : 0;
    const shift = Math.sin(tau * 1.9) * 0.2, lift = ring * Math.abs(Math.sin(since * 21)) * 0.22, rock = Math.sin(tau * 2.6) * 0.017 + ring * Math.sin(since * 30) * 0.045 + wob * 0.028, y = 1.72 + lift;
    still(); Q.setFromEuler(E.set(0, 0, rock)); P.set(shift, y, o.z); ladder.light(ladder.put(P, Q), 0.6 + 0.12 * Math.sin(f.clock * 6));
    for (let k = -1; k <= 1; k++) { A.set(k * 2.2 + (k ? 0 : 0.05), 0.57, -0.14).applyQuaternion(Q).add(P); kit.shine(A, 0.36, VIOLET, 0.7); }
    kit.shade(shift, o.z, 3.4, 0.16, 1.2, 0.5);
    for (let s = -1; s <= 1; s += 2) {
      // each leans his own way: one pulls, the other pushes
      const tug = Math.sin(tau * 3.8 + (s > 0 ? 0 : 2.2)), bx = s * 2.86 + shift + tug * 0.07 + wob * s * 0.12, z = o.z, step = frozen || hit || passed ? 0 : 1, high = s * rock * 2.86 + lift;
      const lean = tug * 0.13 + wob * 0.3 + ring * s * Math.sin(since * 14) * 0.3;
      turn(QB, -0.06, 0, lean); T.set(bx, 1.3 + high + Math.abs(tug) * 0.04, z + 0.34); coral.body.put(T, QB, 0.74);
      // head over the ladder: at the other one while they quarrel, at him when they see him
      const talk = Math.sin(tau * 2.4 + s) > 0 ? 1 : 0, mine = s * 0.62 * (1 - saw);
      turn(QH, -0.05 - 0.12 * saw, mine + Math.sin(tau * 14) * 0.2 * talk * step, lean * 1.3 + (talk ? 0 : s * 0.12 * step));
      T.set(bx - lean * 0.5, 2.3 + high + saw * 0.1 + talk * step * Math.abs(Math.sin(tau * 9)) * 0.05, z + 0.18);
      face(coral.head, T, QH, 0.94, s * 0.075 * (1 - saw), 0, saw, hit ? since + 0.01 : 0);
      for (let k = -1; k <= 1; k += 2) {
        A.set(bx + k * 0.33, 1.52 + high, z + 0.24); P.set(bx + k * 0.5, 2.0 + high + k * rock * 0.5, z - 0.08); O.copy(P); leg(A, P, 0.36, k, -0.2, 0.3, 0.085, CORAL);
        turn(W, -0.5, k * 0.2, 0); paw.color(paw.put(O, W, 0.95), ASIS);
        // stilts, lifted in turn as they shuffle
        const u = step * Math.max(0, Math.sin(tau * 9.5 + (k > 0 ? 0 : Math.PI) + s)), foot = 0.03 + u * 0.17, fx = bx + k * 0.3 + (passed || hit ? k * (ring * 0.15 + Math.abs(wob) * 0.14) : 0);
        A.set(bx + k * 0.2, 1.06 + high, z + 0.32); P.set(fx, foot, z + 0.3); rod(A, P, 0.062, WOOD);
        A.lerp(P, 0.56); turn(W, 0, -k * 0.3, 0); paw.color(paw.put(A, W, 1.0), CORAL, 1.3);
        B.set(bx + k * 0.16, 1.05 + high, z + 0.34); C.copy(A).y += 0.05; rod(B, C, 0.09, RUST);
        P.y += 0.05; A.copy(P); A.x -= 0.09; P.x += 0.09; rod(A, P, 0.06, PALEWOOD);
        kit.shade(fx, z + 0.3, 0.24, 0.24, foot, 0.55);
      }
    }
  };

  return {
    kinds: ['ball', 'ladder'],
    draw(o, f) {
      const m = minds.of(o, f), dz = o.z - f.hero.z;
      if (m.seen > 0 || dz < (o.kind === 'ball' ? 17 : 9.5)) m.seen += f.g;
      if (o.kind === 'ladder') { carry(o, f, m); return; }
      if (o.places.length < 2) { roller(o, f, m, o.x, o.z, NaN, 0); return; }
      const a = -o.places[0] * 1.7, b = -o.places[1] * 1.7;
      // the far one first, one a little ahead of the other
      roller(o, f, m, b, o.z + 0.6, a, 1); roller(o, f, m, a, o.z, b, 0);
    },
    after(f) { minds.sweep(f); },
    reset() { minds.clear(); },
  };
};
export default make;
