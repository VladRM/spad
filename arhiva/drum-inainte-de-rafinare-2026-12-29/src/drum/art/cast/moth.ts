/**
 * The big robot moth (blender/cast_moth.py), in love with the light of the sword: flutters high over the lamps, sees it, comes down in a wide S and glides at him at the height of his head, wings spread like a bar over
 * the whole road, free space below. Its nose is a little up, so that he always sees the painted side of the wings. Afterwards up and away over the camera, its eyes still on the sword. `twist`: three small ones in a V.
 */
import { Euler, Quaternion } from 'three';
import { clamp, DUST, hash, LIGHT, mix, PALE, rnd, smooth, V, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

interface Mind { side: number; /** `left` when first seen */ first: number; /** of the beat of the wings */ beat: number; bumped: boolean; spin: number; hx: number; hz: number }
/** Level from so many seconds before the touch; how much farther it is than its place, units for each second; middle of the body over Thing.y. */
const LEVEL = 1.25, AHEAD = 2.2, LIFT = 0.42;
/** One alone; three in a V: x, behind, size, beat. */
const ONE = [[0, 0, 1, 0]] as const, THREE = [[0, 0, 0.62, 0], [2.0, 0.9, 0.52, 1.9], [-2.0, 0.9, 0.52, 3.7]] as const;
/** The painted side looks down, away from the sky: it gets some light of its own. */
const PALER: Tone = [1, 0.96, 1.06];
const P = V(), A = V(), B = V(), C = V(), SWORD = V(), Z = V(0, 0, 1), E = new Euler(0, 0, 0, 'YXZ'), Q = new Quaternion(), QH = new Quaternion(), W = new Quaternion(), L = new Quaternion();

const make: MakeActor = async (kit) => {
  const m = await kit.load('drum/cast-moth'), body = kit.shape(m, 'body', 6, true), head = kit.shape(m, 'head', 6), eye = kit.shape(m, 'eye', 12), wing = kit.shape(m, 'wing', 12);
  const minds = new Memory<Mind>(() => ({ side: 1, first: 3, beat: 0, bumped: false, spin: 0, hx: 0, hz: 0 }), (n, o) => { n.side = o.id * 7 % 3 === 1 ? 1 : -1; n.first = Math.max(o.left, LEVEL + 0.8); n.beat = (o.id * 1.7) % 6; n.bumped = false; n.spin = 0; });
  /** Where it is `left` seconds before the touch; share of the way down in `u`: 1 high .. 0 level. */
  const path = (n: Mind, left: number, o: Thing, out: P3) => { const u = clamp((left - LEVEL) / (n.first - 0.35 - LEVEL)), l = Math.max(0, left); out.set(o.x + n.side * 3.0 * u ** 0.8 * Math.cos(Math.PI * 1.9 * (1 - u)), o.y + LIFT + 3.1 * smooth(u), o.z + l * AHEAD); return u; };

  const one = (o: Thing, f: Frame, n: Mind, dx: number, dz: number, size: number, phase: number) => {
    const c = f.clock, left = o.left, hit = o.state === 'hit', past = Math.max(0, -left), u = path(n, left, o, P); path(n, left - 0.12, o, B); const bank = clamp((B.x - P.x) * 0.9, -0.75, 0.75) * smooth(u, 0, 0.3), open = smooth(u, 0.02, 0.45);
    // high: big slow beats, upright like a butterfly before a pane; level: spread flat, only the tips tremble
    let pitch = -mix(mix(0.36, 0.56, smooth(left, 0.3, 1.2)), 0.95, open), roll = bank, yaw = bank * 0.5, flap = mix(0.05, 0.12, open) + Math.sin(n.beat + phase) * mix(0.07, 0.62, open) + Math.sin(c * 21 + phase) * 0.018; P.y += Math.sin(n.beat + phase - 1.2) * 0.22 * open; P.x += Math.sin(c * 3.1 + phase) * 0.05;
    if (hit) {
      // bump: thrown up before his nose, reels, then off to the side over the roofs
      const s = o.since, r = smooth(s, 0, 0.18), go = smooth(s, 0.45, 1.3); P.x = o.x + n.side * (5.5 * go + Math.sin(s * 9) * 0.35 * r); P.y = o.y + LIFT + 0.95 * r + 4.2 * go + Math.sin(s * 14) * 0.12; P.z = n.hz + mix(0, f.hero.z + 2.6 - n.hz, r) + 3 * go; pitch = -0.5 - 0.35 * r; roll = Math.sin(s * 11) * 0.5 * (1 - go) - n.side * 0.5 * go; yaw = Math.sin(s * 7) * 0.6; flap = 0.15 + Math.sin(s * 34 + phase) * 0.5;
    } else if (past > 0) { const s = past; P.y += 2.6 * s + 5 * s * s; P.z -= 3 * s; pitch -= 0.5 * smooth(s, 0, 0.4); flap = mix(flap, 0.5 * Math.sin(s * 16), smooth(s, 0.3, 0.5)); }
    P.x += dx * (hit ? 0.8 : 1); P.z += dz; const far = P.z - f.hero.z;
    Q.setFromEuler(E.set(pitch, Math.PI + yaw, roll)); const i = body.put(P, Q, size); body.light(i, 0.85, 0.02);
    // the head keeps to the sword whatever the body does
    A.set(0, 0.10, 0.50).multiplyScalar(size).applyQuaternion(Q).add(P); B.copy(SWORD).sub(A); const dizzy = hit && o.since < 1 ? 1 : 0; const hy = clamp(Math.atan2(B.x, B.z) - Math.PI, -Math.PI * 2, 0), turn = clamp(hy < -Math.PI ? hy + Math.PI * 2 : hy, -1.3, 1.3), nod = clamp(Math.atan2(-B.y, Math.hypot(B.x, B.z)), -0.7, 0.7);
    QH.setFromEuler(E.set(nod * 0.7 + 0.05 * Math.sin(c * 5), Math.PI + turn * 0.7, roll * 0.4 + Math.sin(c * 2.6 + phase) * 0.12 + dizzy * Math.sin(o.since * 13) * 0.4)); head.put(A, QH, size * 1.12);
    // eyes full of its light, the nearer the more
    const love = smooth(1 - (far - 3) / 20); for (const s of [-1, 1]) { B.set(0.185 * s, 0.075, 0.195).multiplyScalar(size * 1.12).applyQuaternion(QH).add(A); if (dizzy) C.set(Math.sin(o.since * 15 * s) * 0.5, Math.cos(o.since * 15) * 0.5, -1); else C.copy(SWORD).sub(B); W.setFromUnitVectors(Z, C.normalize()); const j = eye.put(B, W, size * (1.12 + 0.22 * love)); eye.light(j, 0.55 + 0.6 * love, 0.05, 0, 1); }
    for (const s of [1, -1]) { B.set(0.36 * s, 0.13, 0.04).multiplyScalar(size).applyQuaternion(Q).add(P); L.setFromEuler(E.set(s * 0.12 * Math.cos(n.beat + phase) * open, 0, s > 0 ? flap : Math.PI - flap)); const j = wing.put(B, W.copy(Q).multiply(L), size); wing.color(j, PALER, 1.75); wing.light(j, 0.3, 0.05); }
    // the shadow runs with it and grows dark as it comes down
    const high = P.y - 1.4; kit.shade(P.x, P.z, 2.1 * size, 0.75 * size, high * 0.8, 0.8); kit.shade(P.x, P.z, 0.7 * size, 0.7 * size, high, 0.5);
    // it sheds dust like every moth, only this one glitters
    if (f.g > 0 && !hit && Math.random() < f.g * 16 * size) { B.set(P.x + rnd(-2.2, 2.2) * size, P.y - 0.1, P.z + 0.3); kit.bits.one(B, rnd(-0.3, 0.3), rnd(-0.4, 0.2), rnd(-0.5, 1), Math.random() < 0.5 ? PALE : WHITE, 0.035, 0.9, 1.2); }
    if (hit && f.g > 0 && o.since < 0.9 && Math.random() < f.g * 22) { B.set(P.x + rnd(-1.5, 1.5) * size, P.y, P.z); kit.bits.puff(B, rnd(-0.5, 0.5), rnd(-0.8, 0.2), rnd(0, 1.5), DUST, 0.32, 0.8); }
  };
  return {
    kinds: ['moth'],
    draw(o, f) {
      const n = minds.of(o, f); SWORD.set(f.hero.x - 0.75, f.hero.y + 1.75, f.hero.z + 0.55); n.beat += f.g * mix(7, 13, smooth(o.left, LEVEL, LEVEL + 0.8));
      if (o.state === 'hit' && !n.bumped) { n.bumped = true; n.hz = f.hero.z + 0.5; A.set(f.hero.x, 1.75, f.hero.z + 0.3); for (let i = 0; i < 16; i++) kit.bits.puff(B.set(A.x + rnd(-1.6, 1.6), A.y + rnd(-0.1, 0.4), A.z + rnd(0, 0.5)), rnd(-2, 2), rnd(-0.5, 1.6), f.speed * 0.7 + rnd(0, 2), DUST, rnd(0.25, 0.5), rnd(0.5, 1)); kit.bits.burst(A, 12, [WHITE, PALE, LIGHT], 4, 1.5, f.speed * 0.8, 0.06, 0.5); }
      for (const [x, z, s, b] of o.twist ? THREE : ONE) one(o, f, n, x, z, s * mix(1, 1.25, smooth(o.left, LEVEL, LEVEL + 1.2)), b + hash(o.id, b));
    },
    after(f) { minds.sweep(f); },
    reset() { minds.clear(); },
  };
};
export default make;
