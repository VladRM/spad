/**
 * The big robot moth (blender/cast_moth.py), in love with the light of the sword: sees it from above the street, comes down in a gentle S and glides at him at the height of his head, wings spread like a bar over the whole
 * road, free space below. Its nose is a little up, so that he always sees the painted side of the wings; far away it is drawn larger than it is. `twist`: three small ones in a V. Whoever ducks under it sees it miss the
 * light: it tumbles up and on ahead of him, dizzy, and falls in love with a street lamp instead (Lover); there it stays.
 */
import { Euler, Quaternion } from 'three';
import { ROAD } from '../../types.ts';
import { clamp, DUST, hash, LIGHT, mix, PALE, rnd, smooth, V, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

interface Mind { side: number; /** `left` when first seen */ first: number; /** of the beat of the wings */ beat: number; bumped: boolean; /** it has become a Lover */ gone: boolean; hz: number }
/** On its way to a lamp and there: from, over, to; seconds since, seconds of the way. */
interface Lover { live: boolean; from: P3; over: P3; to: P3; s: number; long: number; size: number; phase: number; side: number }
/** Level from so many seconds before the touch; how much farther it is than its place, units for each second; middle of the body over Thing.y. */
const LEVEL = 2.0, AHEAD = 2.2, LIFT = 0.42, /** size far away; true size from NEAR units on */ BIG = 1.8, NEAR = 6, /** size and place of one that hugs a lamp */ SMALL = 0.5, LAMP_X = ROAD / 2 + 0.24, LAMP_Y = 3.46;
/** One alone; three in a V: x, behind, size, beat. */
const ONE = [[0, 0, 1, 0]] as const, THREE = [[0, 0, 0.62, 0], [2.0, 0.9, 0.52, 1.9], [-2.0, 0.9, 0.52, 3.7]] as const;
/** The painted side looks down, away from the sky: it gets some light of its own, warm against the dusk. */
const PALER: Tone = [1.08, 1, 0.86], /** far off the whole wing burns coral: cream would be lost before sky and stone */ FLAME: Tone = [1.5, 0.17, 0.24], WING: [number, number, number] = [0, 0, 0];
const P = V(), A = V(), B = V(), C = V(), SWORD = V(), LOOK = V(), Z = V(0, 0, 1), E = new Euler(0, 0, 0, 'YXZ'), Q = new Quaternion(), QH = new Quaternion(), W = new Quaternion(), L = new Quaternion();

const make: MakeActor = async (kit) => {
  const m = await kit.load('drum/cast-moth'), body = kit.shape(m, 'body', 12), head = kit.shape(m, 'head', 12), eye = kit.shape(m, 'eye', 24), wing = kit.shape(m, 'wing', 24);
  const minds = new Memory<Mind>(() => ({ side: 1, first: 3, beat: 0, bumped: false, gone: false, hz: 0 }), (n, o) => { n.side = o.id * 7 % 3 === 1 ? 1 : -1; n.first = Math.max(o.left, LEVEL + 0.8); n.beat = (o.id * 1.7) % 6; n.bumped = n.gone = false; });
  const lovers: Lover[] = Array.from({ length: 6 }, () => ({ live: false, from: V(), over: V(), to: V(), s: 0, long: 1, size: 1, phase: 0, side: 1 }));
  /** Where it is `left` seconds before the touch; share of the way down in `u`: 1 high .. 0 level. */
  const path = (n: Mind, left: number, o: Thing, out: P3) => { const u = clamp((left - LEVEL) / (n.first - 0.2 - LEVEL)), l = Math.max(0, left); out.set(o.x + n.side * 1.7 * smooth(u) * Math.cos(Math.PI * 1.5 * (1 - u)), o.y + LIFT + 1.9 * smooth(u), o.z + l * AHEAD); return u; };

  /** One moth at P. `love` 0..1 how wide its eyes are, `reel` seconds it has been dizzy or -1; LOOK = what it looks at. */
  const pose = (f: Frame, pitch: number, yaw: number, roll: number, flap: number, twist: number, size: number, phase: number, love: number, reel: number) => {
    const c = f.clock, away = smooth((P.z - f.hero.z - 7) / 7); for (let i = 0; i < 3; i++) WING[i] = mix(PALER[i], FLAME[i], away); Q.setFromEuler(E.set(pitch, Math.PI + yaw, roll)); body.light(body.put(P, Q, size), 0.85, 0.02);
    // the head keeps to the light whatever the body does; only when it whirls it goes along
    A.set(0, 0.10, 0.50).multiplyScalar(size).applyQuaternion(Q).add(P); B.copy(LOOK).sub(A); const hy = Math.atan2(-B.x, -B.z), turn = clamp(hy, -1.3, 1.3), nod = clamp(Math.atan2(-B.y, Math.hypot(B.x, B.z)), -0.7, 0.7), whirl = Math.abs(yaw) > 1 ? yaw : 0;
    QH.setFromEuler(E.set(nod * 0.7 + 0.05 * Math.sin(c * 5), Math.PI + (whirl || turn * 0.7), roll * 0.4 + Math.sin(c * 2.6 + phase) * 0.12 + (reel >= 0 ? Math.sin(reel * 13) * 0.4 : 0))); head.put(A, QH, size * 1.12);
    for (const s of [-1, 1]) { B.set(0.185 * s, 0.075, 0.195).multiplyScalar(size * 1.12).applyQuaternion(QH).add(A); if (reel >= 0) C.set(Math.sin(reel * 15 * s) * 0.5, Math.cos(reel * 15) * 0.5, 1).applyQuaternion(QH); else C.copy(LOOK).sub(B); W.setFromUnitVectors(Z, C.normalize()); eye.light(eye.put(B, W, size * (1.12 + 0.22 * love)), 0.55 + 0.6 * love, 0.05, 0, 1); }
    for (const s of [1, -1]) { B.set(0.36 * s, 0.13, 0.04).multiplyScalar(size).applyQuaternion(Q).add(P); L.setFromEuler(E.set(s * twist, 0, s > 0 ? flap : Math.PI - flap)); const j = wing.put(B, W.copy(Q).multiply(L), size); wing.color(j, WING, mix(2, 2.7, smooth((P.z - f.hero.z - 4) / 14))); wing.light(j, 0.10, 0.02); }
  };

  const one = (o: Thing, f: Frame, n: Mind, dx: number, dz: number, size: number, phase: number) => {
    const c = f.clock, left = o.left, hit = o.state === 'hit', past = Math.max(0, -left), u = path(n, left, o, P); path(n, left - 0.12, o, B); const bank = clamp((B.x - P.x) * 0.8, -0.35, 0.35) * smooth(u, 0, 0.3), open = smooth(u, 0.02, 0.45);
    // far away larger than it is, and so much higher that the road below stays free
    const far = P.z + dz - f.hero.z, grow = hit ? 1 : mix(1, BIG, smooth((far - NEAR) / 16)); P.y += (grow - 1) * 0.75; size *= grow;
    // always spread flat with the painted side to him, a little more upright while it is far
    let pitch = -mix(0.36, 0.66, smooth((far - 3) / 10)), roll = bank, yaw = bank * 0.4, flap = mix(0.05, 0.10, open) + Math.sin(n.beat + phase) * mix(0.07, 0.26, open) + Math.sin(c * 21 + phase) * 0.018; P.y += Math.sin(n.beat + phase - 1.2) * 0.14 * open; P.x += Math.sin(c * 3.1 + phase) * 0.05;
    if (hit) {
      // bump: thrown up before his nose, reels, then off to the side over the roofs
      const s = o.since, r = smooth(s, 0, 0.18), go = smooth(s, 0.45, 1.3); P.x = o.x + n.side * (5.5 * go + Math.sin(s * 9) * 0.35 * r); P.y = o.y + LIFT + 0.95 * r + 4.2 * go + Math.sin(s * 14) * 0.12; P.z = n.hz + mix(0, f.hero.z + 2.6 - n.hz, r) + 3 * go; pitch = -0.5 - 0.35 * r; roll = Math.sin(s * 11) * 0.5 * (1 - go) - n.side * 0.5 * go; yaw = Math.sin(s * 7) * 0.6; flap = 0.15 + Math.sin(s * 34 + phase) * 0.5;
    } else if (past > 0) P.y += 2 * past;
    P.x += dx * (hit ? 0.8 : grow); P.z += dz; LOOK.copy(SWORD); pose(f, pitch, yaw, roll, flap, 0.12 * Math.cos(n.beat + phase) * open, size, phase, smooth(1 - (far - 3) / 20), hit && o.since < 1 ? o.since : -1);
    if (!hit) kit.hush(P, 2.6 * size, 1.3 * size, smooth((far - 9) / 7));
    // the shadow runs with it and grows dark as it comes down
    const high = P.y - 1.4; kit.shade(P.x, P.z, 2.1 * size, 0.75 * size, high * 0.8, 0.8); kit.shade(P.x, P.z, 0.7 * size, 0.7 * size, high, 0.5);
    // it sheds dust like every moth, only this one glitters
    if (f.g > 0 && !hit && Math.random() < f.g * 16 * size) { B.set(P.x + rnd(-2.2, 2.2) * size, P.y - 0.1, P.z + 0.3); kit.bits.one(B, rnd(-0.3, 0.3), rnd(-0.4, 0.2), rnd(-0.5, 1), Math.random() < 0.5 ? PALE : WHITE, 0.035, 0.9, 1.2); }
    if (hit && f.g > 0 && o.since < 0.9 && Math.random() < f.g * 22) { B.set(P.x + rnd(-1.5, 1.5) * size, P.y, P.z); kit.bits.puff(B, rnd(-0.5, 0.5), rnd(-0.8, 0.2), rnd(0, 1.5), DUST, 0.32, 0.8); }
  };
  /** It has missed the light: P is where it was drawn last; the nth of them takes the nth lamp ahead. */
  const leave = (f: Frame, nth: number, size: number, phase: number, side: number) => {
    let w = lovers[0]; for (const x of lovers) if (!x.live) { w = x; break; } let z = NaN, at = side, wall = Infinity;
    // never a lamp behind the next web, there nobody would see it; if there is none before it, any will do
    for (const x of f.v.things) if (x.kind === 'web' && x.z > f.hero.z + 1 && x.state !== 'cut') wall = Math.min(wall, x.z - 0.6);
    const h = f.hero.z, lamps = f.v.lamps; let skip = nth; if (wall < Infinity) for (let i = lamps.length - 1; i >= 0; i--) { const l = lamps[i]; if (l.z < wall && l.z > h + 6 && l.z < h + 20 && skip-- === 0) { z = l.z; at = -l.side; break; } }
    if (Number.isNaN(z)) { skip = nth; for (const l of lamps) if (l.z > h + 13 && l.z < h + 40 && skip-- === 0) { z = l.z; at = -l.side; break; } }
    w.live = true; w.s = 0; w.size = size; w.phase = phase; w.side = at; w.long = z - h < 13 ? mix(0.5, 0.8, (z - h - 6) / 7) : 0.8 + 0.2 * nth; w.from.copy(P); if (Number.isNaN(z)) w.to.set(at * 4.6, 4.6, f.hero.z + 16 + 5 * nth); else w.to.set(at * (LAMP_X - 0.05), LAMP_Y - 0.22, z - 0.62); w.over.set(mix(P.x, w.to.x, 0.55), 4.8, h + Math.min(4.5, (w.to.z - h) * 0.4));
  };
  const lover = (w: Lover, f: Frame) => {
    w.s += f.g; const t = clamp(w.s / w.long), e = t ** 1.25, c = f.clock, there = smooth(w.s, w.long, w.long + 0.25), size = mix(w.size, SMALL, smooth(e, 0, 0.8)); P.set(0, 0, 0).addScaledVector(w.from, (1 - e) * (1 - e)).addScaledVector(w.over, 2 * e * (1 - e)).addScaledVector(w.to, e * e);
    // one whirl on the way; then cheek to the glass, wings round the lamp, slowly opening and closing
    P.x += Math.sin(c * 11) * 0.12 * (1 - there) * t; P.y += Math.sin(c * 2.6) * 0.05 * there; LOOK.copy(w.to); LOOK.z -= mix(3, 0.9, there); LOOK.y += 0.4; LOOK.x += w.side * 0.6 * there;
    pose(f, mix(-0.55, -1.05, there), w.side * Math.PI * 2 * smooth(t) * (t < 1 ? 1 : 0), mix(Math.sin(w.s * 12) * 0.45, w.side * 0.28 + Math.sin(c * 2.6) * 0.10, there), mix(0.1 + Math.sin(w.s * 30 + w.phase) * 0.5, 0.42 + 0.22 * Math.sin(c * 3.4 + w.phase), there), 0, size, w.phase, 1, t < 1 ? w.s : -1);
    if (f.g > 0 && Math.random() < f.g * (t < 1 ? 40 : 14)) { B.set(P.x + rnd(-1, 1) * size, P.y + rnd(-0.3, 0.3), P.z); kit.bits.one(B, rnd(-0.5, 0.5), rnd(0, 0.9), rnd(-0.5, 0.5), Math.random() < 0.5 ? LIGHT : WHITE, 0.045, 0.8, 0.6); }
  };
  return {
    kinds: ['moth'],
    draw(o, f) {
      const n = minds.of(o, f); if (n.gone) return; SWORD.set(f.hero.x - 0.75, f.hero.y + 1.75, f.hero.z + 0.55); n.beat += f.g * mix(7, 13, smooth(o.left, LEVEL, LEVEL + 0.8)); const off = o.state === 'passed' && o.left <= 0;
      if (o.state === 'hit' && !n.bumped) { n.bumped = true; n.hz = f.hero.z + 0.5; A.set(f.hero.x, 1.75, f.hero.z + 0.3); for (let i = 0; i < 16; i++) kit.bits.puff(B.set(A.x + rnd(-1.6, 1.6), A.y + rnd(-0.1, 0.4), A.z + rnd(0, 0.5)), rnd(-2, 2), rnd(-0.5, 1.6), f.speed * 0.7 + rnd(0, 2), DUST, rnd(0.25, 0.5), rnd(0.5, 1)); kit.bits.burst(A, 12, [WHITE, PALE, LIGHT], 4, 1.5, f.speed * 0.8, 0.06, 0.5); }
      let nth = 0; for (const [x, z, s, b] of o.twist ? THREE : ONE) { const phase = b + hash(o.id, b); one(o, f, n, x, z, s, phase); if (off) leave(f, nth, s, phase, x > 0 ? 1 : x < 0 ? -1 : n.side); nth++; } n.gone = off;
    },
    after(f) { for (const w of lovers) if (w.live) { if (w.to.z < f.hero.z - 6 && w.s > w.long) w.live = false; else lover(w, f); } minds.sweep(f); },
    reset() { minds.clear(); for (const w of lovers) w.live = false; },
  };
};
export default make;
