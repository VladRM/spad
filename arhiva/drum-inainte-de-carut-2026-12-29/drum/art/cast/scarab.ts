/**
 * 'ball': a plump scarab on its hind legs rolls a huge ball of stolen lamps and scrap down a lane (two of them for two lanes). 'ladder': two small beetles on stilts carry a long ladder across the road at head height.
 * Bodies: blender/cast_scarab.py; legs, arms, stilts and brows are one limb drawn many times, the pupils live by themselves (startled: small; hit: they spin).
 * Far away the scarab is drawn bigger. Once he has dodged, the actor keeps its own `ghost` of the thing (the rules drop it half a second later): a payoff carried along beside him at the kerb.
 */
import { Color, Euler, Quaternion } from 'three';
import { Memory, V, type Frame, type Kit, type MakeActor, type Thing } from './kit.ts';
import { clamp, DUST, hash, HOT, mix, PALE, smooth, VIOLET, type P3, type Tone } from '../things-ink.ts';
import type { Many } from '../things-solid.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const TEAL = tone('#2AA897'), DEEP = tone('#15605C'), CORAL = tone('#E8743A'), RUST = tone('#A8481F'), BEAN = tone('#1E1730'), WOOD = tone('#C98A48'), PALEWOOD = tone('#F0BC74'), ASIS: Tone = [1, 1, 1];
/** As in blender/cast_scarab.py. */
const LAMPS = [[0.30, 0.62, -0.72], [-0.52, -0.18, -0.83], [0.50, -0.72, -0.46], [-0.42, 0.72, 0.52], [0.12, -0.50, 0.86], [-0.20, 0.99, -0.12]].map(([x, y, z]) => V(x, y, z).normalize());
const EYE = V(0.21, 0.07, -0.27), ER = 0.2, ROLL_R = 0.9;

interface Mind { seed: number; side: number; alarm: number /* seconds since it saw him; not `seen`, which is Memory's */; puff: number; tau: number; gone: boolean }
/** What he has dodged: lives by itself for GONE seconds. x0, rel0: where it was; side: its kerb; nth: the second of two lies further on. */
interface Ghost { on: boolean; ladder: boolean; age: number; x0: number; rel0: number; side: number; seed: number; nth: number }
const GONE = 0.88, KERB = 3.3, COOL: Tone = [0.62, 0.9, 1.3], /** far off the ball is one coral lump under the teal beetle, not a heap of colours */ EMBER: Tone = [1.7, 0.5, 0.45], SCRAP: [number, number, number] = [1, 1, 1];
const DOWN = V(0, -1, 0), AX = V(1, 0, 0), E = new Euler(0, 0, 0, 'YXZ');
const A = V(), B = V(), C = V(), D = V(), H = V(), T = V(), P = V(), O = V(), Q = new Quaternion(), QH = new Quaternion(), QB = new Quaternion(), W = new Quaternion();
/** The whole beetle may be thrown about: turned by `TQ` round `PIVOT`, then moved by `MOVE`. */
const TQ = new Quaternion(), PIVOT = V(), MOVE = V();
const out = (p: P3) => p.sub(PIVOT).applyQuaternion(TQ).add(PIVOT).add(MOVE);
/** Drawn `K` times as big, standing on the same spot `BASE`. */
let K = 1; const BASE = V(), big = (p: P3) => p.sub(BASE).multiplyScalar(K).add(BASE);
const still = () => { TQ.identity(); PIVOT.set(0, 0, 0); MOVE.set(0, 0, 0); };
const turn = (q: Quaternion, pitch: number, yaw: number, roll: number) => q.setFromEuler(E.set(pitch, yaw, roll));

const make: MakeActor = async (kit: Kit) => {
  const model = await kit.load('drum/cast-scarab'), shape = (n: string, max: number, shadow = false) => kit.shape(model, n, max, shadow);
  const ball = shape('ball', 6, true), ladder = shape('ladder', 4, true), limb = shape('limb', 100), paw = shape('paw', 56), pupil = shape('pupil', 32);
  const teal = { body: shape('body', 6, true), head: shape('head', 6) }, coral = { body: shape('body2', 8, true), head: shape('head2', 8) };
  const minds = new Memory<Mind>(() => ({ seed: 0, side: 1, alarm: 0, puff: 0, tau: 0, gone: false }), (m, o) => { m.seed = hash(o.id, 3) * 3 + 3; m.side = o.id % 2 ? 1 : -1; m.alarm = 0; m.puff = 0; m.tau = m.seed; m.gone = false; });
  const ghosts: Ghost[] = Array.from({ length: 4 }, () => ({ on: false, ladder: false, age: 0, x0: 0, rel0: 0, side: 1, seed: 0, nth: 0 }));
  const leave = (ladder: boolean, x0: number, rel0: number, side: number, seed: number, nth: number) => { const g = ghosts.find((q) => !q.on) ?? ghosts[0]; g.on = true; g.ladder = ladder; g.age = 0; g.x0 = x0; g.rel0 = Math.min(0, rel0); g.side = side; g.seed = seed; g.nth = nth; };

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
    const since = o.state === 'hit' ? o.since : 0, hit = o.state === 'hit', away = Math.sign(x - f.hero.x) || (x < 0 ? -1 : 1), two = !Number.isNaN(other);
    // far off it is bigger, its ball calm and dark under its lamps; two stand apart. True size from 6 ahead of him
    const far = hit ? 0 : smooth(z - f.hero.z, 6, 15), mid = two ? (x + other) / 2 : x, /** far off its whole head goes up and down over the ball, once for every half turn */ nodding = far * Math.abs(Math.sin(z * Math.PI / 2.6 + nth * 1.3)) * 0.34, unit = two ? 0.86 : 1; K = mix(1, two ? 1.4 : 1.65, far);
    // after a crash it hops over him and over the eye
    const up = hit ? Math.max(clamp((f.hero.z - z) / 3.6), clamp(since / 0.36)) : 0, lift = Math.sin(up * Math.PI / 2) * 4.2;
    const bx = mid + (x - mid) * mix(1, 1.8, far) + up * away * 1.3, hop = hit ? 0 : Math.abs(Math.sin(z * Math.PI / 0.95 + nth)) * 0.08, roll = z / ROLL_R + m.seed + nth * 2;
    BASE.set(bx, lift, z);
    // the ball
    still(); Q.setFromAxisAngle(AX, roll); P.set(bx, 0.96 * unit + hop + lift, z); big(P); const i = ball.put(P, Q, K * unit); ball.light(i, 0.85 + 0.15 * Math.sin(f.clock * 7 + nth));
    const calm = mix(1, 0.6, far); if (!hit) { A.set(bx, 1.5 * K * unit, z + 1); kit.hush(A, 1.35 * K, 1.7 * K, far); } for (let j = 0; j < 3; j++) SCRAP[j] = mix(nth ? COOL[j] : 1, EMBER[j], far); ball.color(i, SCRAP, calm);
    for (let k = 0; k < LAMPS.length; k++) { A.copy(LAMPS[k]).applyQuaternion(Q); if (A.z < 0.3) { /* far off three lamps, so that one sees it roll */ const near = clamp((0.3 - A.z) * 1.6) * (k % 2 ? 1 - far : 1); A.multiplyScalar(1.08 * K * unit).add(P); kit.shine(A, 0.46, VIOLET, mix(0.8, 0.5, far) * near); kit.shine(A, 0.2 * mix(1, 1.3, far), PALE, mix(0.8, 1, far) * near); } }
    kit.shade(bx, z, 0.82 * K * unit, 0.62 * K * unit, lift, 0.7);
    if (!hit && f.g > 0 && (m.puff += f.g) > 0.1) { m.puff = 0; A.set(bx + hash(f.t * 31, nth) * 0.5, 0.1, z + 0.35); kit.bits.puff(A, hash(f.t * 17, nth) * 0.6, 0.35, 0.7, DUST, 0.19, 0.45); }

    // the scarab: peeks round the ball on one side, then the other
    const peek = Math.sin((f.t + m.seed) * 2.6 + nth * 2.2) > 0 ? 1 : -1; m.side += (peek - m.side) * Math.min(1, f.g * 9);
    const saw = smooth(m.alarm, 0, 0.14), jolt = Math.sin(clamp(m.alarm / 0.36) * Math.PI) * 0.24, side = m.side, bob = Math.abs(Math.sin(z * Math.PI / 0.55)) * 0.06, sz = z + 1.08;
    PIVOT.set(bx, 1.2, sz); if (hit) { TQ.setFromAxisAngle(AX, -up * 2.4 - since * 5); MOVE.set(0, lift * 0.85, up * 0.4); BASE.y = 0; }
    turn(QB, -0.36, 0, -side * 0.17); T.set(bx + side * 0.2, 1.2 * unit + bob, sz + 0.06); out(T); big(T); W.copy(TQ).multiply(QB); teal.body.put(T, W, 1.06 * K);
    const eachOther = two && saw < 0.5 ? smooth(Math.sin(f.t * 2.1 + m.seed * 0.3), -0.2, 0.3) : 0, toward = two ? Math.sign(other - x) : 0;
    turn(QH, 0.1 - 0.16 * saw, -toward * 0.75 * eachOther - side * 0.12, -side * 0.24);
    // far off the whole face stands clear above the ball
    T.set(bx + side * mix(0.62, 0.3, far), 2.04 * unit + jolt + 0.05 * saw + bob + far * 0.16 + nodding, sz - 0.4); out(T); big(T); QH.premultiply(TQ);
    face(teal.head, T, QH, mix(1.12, two ? 1.76 : 1.36, far) * K, toward ? toward * 0.07 * eachOther : -side * 0.035 * (1 - saw), -0.02 * (1 - saw), saw, hit ? since + 0.01 : 0);
    for (let s = -1; s <= 1; s += 2) {
      // arms round the ball, hands on its two sides
      A.set(bx + s * 0.5 + side * 0.15, 1.52 * unit + bob, sz - 0.06); P.set(bx + s * 0.83 * unit, 1.2 * unit + hop + Math.sin(z * 3.2 + s) * 0.14, z + 0.12); if (hit) P.z += up * 0.5; out(A); big(A); out(P); big(P);
      O.copy(P); leg(A, P, 0.56 * K, s, 0.25, 0.5, 0.14 * K, TEAL); turn(W, 0, s * 0.95, s * 0.3).premultiply(TQ); paw.color(paw.put(O, W, 1.15 * K), ASIS);
      // hind legs: a planted step, or a windmill when it is thrown
      A.set(bx + s * 0.33, 0.8 * unit + bob, sz + 0.12);
      if (hit) { const a = f.t * 24 + (s > 0 ? Math.PI : 0); P.set(bx + s * 0.55, 0.62 + Math.sin(a) * 0.46, sz + 0.4 + Math.cos(a) * 0.46); }
      else { const u = -z / 1.15 + (s > 0 ? 0.5 : 0), p = u - Math.floor(u), back = p < 0.5; P.set(bx + s * 0.55, 0.11 + (back ? 0 : Math.sin((p - 0.5) * 2 * Math.PI) * 0.26), sz + 0.05 + (back ? p - 0.25 : 0.75 - p) * 1.15); }
      out(A); big(A); out(P); big(P); O.copy(P); leg(A, P, 0.47 * K, s * 0.8, 0, -0.7, 0.15 * K, DEEP); turn(W, 0, -s * 0.25, 0).premultiply(TQ); paw.color(paw.put(O, W, 1.3 * K), TEAL, 1.5);
    }
    kit.shade(bx, sz + 0.15, 0.5 * K, 0.4 * K, lift, 0.5);
  };

  /** Where a ghost is: ahead of him to the kerb, then it stays behind; all of it is over in GONE seconds. */
  const relOf = (g: Ghost) => mix(g.rel0, 3.4 + g.nth * 1.6, smooth(g.age, 0.04, 0.34)) - Math.max(0, g.age - 0.42) * f0speed * 0.8;
  /** And over the kerb, away between the houses: how far out by now. */
  const outOf = (g: Ghost, from: number) => g.side * 5 * clamp((g.age - from) / 0.42) ** 1.4;
  let f0speed = 8.5;
  /** Small lights that go round a dizzy head. */
  const stars = (x: number, y: number, z: number, age: number) => { for (let k = 0; k < 3; k++) { const a = age * 9 + k * 2.1; A.set(x + Math.cos(a) * 0.42, y + Math.sin(a * 2) * 0.05, z + Math.sin(a) * 0.3); kit.shine(A, 0.2, HOT, 1); } };

  /** The scarab has lost hold: over its own ball and onto its back, legs kicking. */
  const sprawl = (g: Ghost, f: Frame) => {
    const s = g.age * 1.5, z = f.hero.z + relOf(g), x = mix(g.x0, g.side * (KERB + g.nth * 0.1), smooth(g.age, 0, 0.28)) + outOf(g, 0.36), u = smooth(s, 0.06, 0.6), /** head over heels again, over the kerb */ over = clamp((g.age - 0.4) / 0.4), land = Math.max(0, s - 0.6), thud = Math.exp(-land * 7) * Math.abs(Math.sin(land * 17));
    still(); K = 1;
    // the ball goes on a little, rocking
    Q.setFromAxisAngle(AX, -s * 7 * Math.exp(-s * 0.9) + g.seed); P.set(x + g.side * 0.25, 0.74 + thud * 0.08, z + 0.9); const i = ball.put(P, Q, 0.76); ball.light(i, 1); if (g.nth) ball.color(i, COOL);
    for (let k = 0; k < LAMPS.length; k++) { A.copy(LAMPS[k]).applyQuaternion(Q); if (A.z < 0.3) { const near = clamp((0.3 - A.z) * 1.6); A.multiplyScalar(0.84).add(P); kit.shine(A, 0.4, VIOLET, 0.8 * near); kit.shine(A, 0.18, PALE, 0.8 * near); } }
    kit.shade(P.x, P.z, 0.65, 0.5, 0, 0.6);
    // the scarab: one tumble over the top, down on the near side of the ball
    const cx = x - g.side * 0.08, cy = mix(1.2, 0.55, u) + Math.sin(u * Math.PI) * 1.1 + thud * 0.22 + Math.sin(over * Math.PI) * 0.7, cz = z + mix(1.4, -0.85, u);
    turn(QB, mix(-0.36, -1.5 * Math.PI, u), 0, Math.sin(s * 9) * 0.16 * u - g.side * over * 5); T.set(cx, cy, cz); teal.body.put(T, QB, 1.04);
    // its head, at last: up, facing him, rolling
    T.set(cx - g.side * 0.12 * u + Math.sin(s * 7) * 0.09 * u, cy + mix(0.85, 0.5, u), cz + mix(-0.4, -0.55, u)); turn(QH, mix(0, -0.22, u), 0, Math.sin(s * 7) * 0.32 - g.side * over * 5);
    face(teal.head, T, QH, 1.08, 0, 0, 1, s + 0.01); if (u > 0.9) stars(T.x, T.y + 0.5, T.z, s);
    for (let k = -1; k <= 1; k += 2) {
      const a = s * 21 + (k > 0 ? Math.PI : 0);
      A.set(cx + k * 0.46, cy + 0.12, cz - 0.2); P.set(cx + k * (0.92 + Math.sin(a) * 0.1), cy + 0.32 + Math.cos(a * 0.7) * 0.32, cz - 0.3); O.copy(P); leg(A, P, 0.4, k, -0.5, 0, 0.13, TEAL); turn(W, 0, k * 0.9, k * 0.6); paw.color(paw.put(O, W, 1.05), ASIS);
      // the hind legs pedal in the air
      A.set(cx + k * 0.3, cy + 0.3, cz + 0.3); P.set(cx + k * 0.82, mix(0.12, cy + 1.12 + Math.sin(a) * 0.36, u), cz - 0.05 + Math.cos(a) * 0.4); O.copy(P); leg(A, P, 0.5, k * 0.8, 0, 0.6, 0.15, DEEP); turn(W, a, -k * 0.25, 0); paw.color(paw.put(O, W, 1.5), ASIS);
    }
    kit.shade(cx, cz, 0.55, 0.5, cy - 0.55, 0.55);
  };

  /** He has slipped through below: the ladder whirls round like a sail of the mill with the two at its ends; they slide down it, bonk heads in the middle, and all of it goes over the kerb. */
  const pile = (g: Ghost, f: Frame) => {
    const s = g.age, z = f.hero.z + relOf(g), x = g.side * 2.7 * smooth(s, 0.02, 0.32) + outOf(g, 0.5), whirl = -g.side * Math.PI * 3 * (1 - (1 - clamp(s / 0.46)) ** 1.6) - g.side * Math.max(0, s - 0.5) * 7;
    const meet = smooth(s, 0.3, 0.46), bonk = s > 0.46 ? Math.exp(-(s - 0.46) * 6) : 0, size = mix(1, 0.5, smooth(s, 0, 0.12)), y = 1.75 + Math.sin(clamp(s / 0.46) * Math.PI) * 0.25 - Math.max(0, s - 0.55) * 1.6, cr = Math.cos(whirl), sr = Math.sin(whirl);
    still(); K = 1; Q.setFromEuler(E.set(0, 0, whirl)); P.set(x, y, z); ladder.light(ladder.put(P, Q, size), 0.8);
    for (let k = -1; k <= 1; k++) { A.set(k * 2.2, 0.57, -0.14).multiplyScalar(size).applyQuaternion(Q).add(P); kit.shine(A, 0.3, VIOLET, 0.7); }
    kit.shade(x, z, 1.1, 0.5, y - 0.6, 0.5);
    for (let k = -1; k <= 1; k += 2) {
      const d = k * mix(2.86 * size, 0.42 + bonk * 0.22, meet), bx = x + cr * d, by = y + sr * d, bz = z - 0.12, to = -Math.sign(cr * k) || 1, tilt = mix(whirl, to * -0.25, meet);
      turn(QB, 0, 0, tilt); T.set(bx, by - 0.3, bz + 0.15); coral.body.put(T, QB, 0.66);
      T.set(bx + to * meet * 0.12 - to * bonk * Math.abs(Math.sin(s * 30)) * 0.2, by + 0.38, bz - 0.12); turn(QH, 0, -to * 0.5 * meet * (1 - bonk), Math.sin(s * 24 + k) * 0.35 * (0.4 + bonk));
      face(coral.head, T, QH, 0.86, 0, 0, 1, s > 0.46 ? s : 0); if (s > 0.46) stars(T.x, T.y + 0.42, T.z, s + k);
      for (let j = -1; j <= 1; j += 2) {
        const w = Math.sin(s * 34 + j + k);
        // hands hold on, stilts fly outwards
        A.set(bx + j * 0.28, by - 0.12, bz); P.set(bx + j * 0.42, by + 0.12 + w * 0.12 * meet, bz - 0.14); O.copy(P); leg(A, P, 0.3, j, -0.3, 0, 0.085, CORAL); turn(W, -0.4, j * 0.4, 0); paw.color(paw.put(O, W, 0.9), ASIS);
        A.set(bx + j * 0.18, by - 0.68, bz + 0.1); P.set(bx + j * (0.34 + 0.12 * w) + cr * k * 0.35 * (1 - meet), by - 1.28 + sr * k * 0.35 + 0.1 * w, bz - 0.1); rod(A, P, 0.07, WOOD); turn(W, 0.5, -j * 0.3, w * 0.4); paw.color(paw.put(P, W, 0.95), CORAL, 1.3);
      }
    }
    if (bonk > 0.2) { A.set(x, y + 0.65, z - 0.5); kit.over.spot(6, A, 1.1 * bonk, HOT, bonk, 0, 0, 0, s * 3); }
  };

  /** Two little ones and their ladder. */
  const carry = (o: Thing, f: Frame, m: Mind) => {
    const since = o.state === 'hit' ? o.since : 0, hit = o.state === 'hit', frozen = m.alarm > 0;
    if (!frozen && !hit) m.tau += f.g;
    const tau = m.tau, ring = hit ? Math.exp(-since * 3.5) : 0, saw = smooth(m.alarm, 0, 0.16), /** the two are drawn fatter while they are far */ plump = hit ? 1 : mix(1, 1.4, smooth(o.z - f.hero.z, 7, 15)); K = 1;
    /* far off they march in step: up and down, both leaning to the same side */ const drill = hit ? 0 : (plump - 1) / 0.4, beat = Math.sin(tau * 5), shift = Math.sin(tau * 1.9) * 0.2, lift = ring * Math.abs(Math.sin(since * 21)) * 0.22 + drill * Math.abs(beat) * 0.26, rock = Math.sin(tau * 2.6) * 0.017 + ring * Math.sin(since * 30) * 0.045, y = 1.72 + lift;
    still(); Q.setFromEuler(E.set(0, 0, rock)); P.set(shift, y, o.z); ladder.light(ladder.put(P, Q), 0.6 + 0.12 * Math.sin(f.clock * 6));
    for (let k = -1; k <= 1; k++) { A.set(k * 2.2 + (k ? 0 : 0.05), 0.57, -0.14).applyQuaternion(Q).add(P); kit.shine(A, mix(0.36, 0.48, drill), VIOLET, 0.7); if (drill > 0) kit.shine(A, 0.22, PALE, 0.8 * drill); }
    kit.shade(shift, o.z, 3.4, 0.16, 1.2, 0.5); if (!hit) { A.set(shift, 1.7, o.z + 0.4); kit.hush(A, 3.6, 1.5, smooth(o.z - f.hero.z, 8, 15), 0.36); }
    for (let s = -1; s <= 1; s += 2) {
      // each leans his own way: one pulls, the other pushes
      const tug = Math.sin(tau * 3.8 + (s > 0 ? 0 : 2.2)), bx = s * 2.86 + shift + tug * 0.07, z = o.z, step = frozen || hit ? 0 : 1, high = s * rock * 2.86 + lift;
      const lean = mix(tug * 0.13, beat * 0.2, drill) + ring * s * Math.sin(since * 14) * 0.3;
      turn(QB, -0.06, 0, lean); T.set(bx, 1.3 + high + Math.abs(tug) * 0.04, z + 0.34); coral.body.put(T, QB, 0.74 * plump);
      // head over the ladder: at the other one while they quarrel, at him when they see him
      const talk = Math.sin(tau * 2.4 + s) > 0 ? 1 : 0, mine = s * 0.62 * (1 - saw);
      turn(QH, -0.05 - 0.12 * saw, mine + Math.sin(tau * 14) * 0.2 * talk * step, lean * 1.3 + (talk ? 0 : s * 0.12 * step));
      T.set(bx - lean * 0.5, 2.3 + high + saw * 0.1 + talk * step * Math.abs(Math.sin(tau * 9)) * 0.05, z + 0.18);
      T.y += (plump - 1) * 0.5; face(coral.head, T, QH, 0.94 * plump, s * 0.075 * (1 - saw), 0, saw, hit ? since + 0.01 : 0);
      for (let k = -1; k <= 1; k += 2) {
        A.set(bx + k * 0.33, 1.52 + high, z + 0.24); P.set(bx + k * 0.5, 2.0 + high + k * rock * 0.5, z - 0.08); O.copy(P); leg(A, P, 0.36, k, -0.2, 0.3, 0.085, CORAL);
        turn(W, -0.5, k * 0.2, 0); paw.color(paw.put(O, W, 0.95), ASIS);
        // stilts, lifted in turn as they shuffle
        const u = step * mix(Math.max(0, Math.sin(tau * 9.5 + (k > 0 ? 0 : Math.PI) + s)), Math.max(0, beat * k), drill), foot = 0.03 + u * mix(0.17, 0.5, drill), fx = bx + k * 0.3 + (hit ? k * ring * 0.15 : 0);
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
      const m = minds.of(o, f), dz = o.z - f.hero.z, lost = o.state === 'passed';
      if (m.alarm > 0 || dz < (o.kind === 'ball' ? 17 : 9.5)) m.alarm += f.g;
      // dodged: from now on it is a ghost of its own
      if (lost) {
        if (!m.gone) {
          m.gone = true;
          if (o.kind === 'ladder') leave(true, 0, dz, f.hero.x > 0.3 ? -1 : 1, m.seed, 0);
          else for (let n = 0; n < o.places.length; n++) { const x = o.places.length < 2 ? o.x : -o.places[n] * 1.7; leave(false, x, dz, Math.sign(x - f.hero.x) || (x < 0 ? -1 : 1), m.seed, n); }
        }
        return;
      }
      if (o.kind === 'ladder') { carry(o, f, m); return; }
      if (o.places.length < 2) { roller(o, f, m, o.x, o.z, NaN, 0); return; }
      const a = -o.places[0] * 1.7, b = -o.places[1] * 1.7;
      // the far one first, the other well behind while they are far
      roller(o, f, m, b, o.z + mix(0.5, 1.7, smooth(dz, 6, 15)), a, 1); roller(o, f, m, a, o.z, b, 0);
    },
    after(f) {
      f0speed = Math.max(6, f.speed);
      for (const g of ghosts) if (g.on) { g.age += f.g; if (g.age > GONE || relOf(g) < -5) g.on = false; else if (g.ladder) pile(g, f); else sprawl(g, f); }
      minds.sweep(f);
    },
    reset() { minds.clear(); for (const g of ghosts) g.on = false; },
  };
};
export default make;
