/**
 * The big robot moth (blender/cast_moth.py), a lamp thief: at first sight she sits on a small street lamp at the kerb, plucks it off its hook (Hook) and swings into the road with it, level at the height of his head, wings
 * spread like a bar over the whole road, free space below. The lamp hangs lit under her belly in her four legs. Far away she is drawn larger than she is. `twist`: three small ones in a V, the leader has the lamp.
 * Whoever ducks under them makes her drop it: it swings back to its own hook, a few steps ahead, and burns warm there; she flutters off over the roofs with empty legs, looking back at it (Leaver).
 */
import { Euler, Quaternion } from 'three';
import { plunder } from './plunder.ts';
import { clamp, DUST, hash, LIGHT, mix, PALE, rnd, smooth, V, WARM, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

interface Mind { side: number; /** `left` when first seen */ first: number; /** of the beat of the wings */ beat: number; bumped: boolean; /** it has become a Lover */ gone: boolean; hz: number; hook: Hook | null }
/** A post at the kerb with an arm over the road; `lamp`: 0 not there, 1 hangs there, 2 on its way back or home. */
interface Hook { live: boolean; x: number; z: number; side: number; lamp: 0 | 1 | 2; from: P3; s: number; size: number; shake: number }
/** On its way over the roofs: from, over, to; seconds since, seconds of the way; what it looks back at. */
interface Leaver { live: boolean; hook: Hook | null; from: P3; over: P3; to: P3; s: number; long: number; size: number; phase: number; side: number }
/** Level from so many seconds before the touch; how much farther it is than its place, units for each second; middle of the body over Thing.y. */
const LEVEL = 2.0, AHEAD = 2.2, LIFT = 0.42, /** size far away; true size from NEAR units on */ BIG = 1.8, NEAR = 6, /** the hook: how far beyond the meeting, its post and tip from the middle, its height */ HOOK_Z = 8, POST_X = 3.95, TIP_X = 3.05, HOOK_Y = 3.75, HELD = 1.15;
/** One alone; three in a V: x, behind, size, beat. */
const ONE = [[0, 0, 1, 0]] as const, THREE = [[0, 0, 0.62, 0], [2.0, 0.9, 0.52, 1.9], [-2.0, 0.9, 0.52, 3.7]] as const;
/** The painted side looks down, away from the sky: it gets some light of its own, warm against the dusk. */
const PALER: Tone = [1.08, 1, 0.86], /** far off the whole wing burns coral: cream would be lost before sky and stone */ FLAME: Tone = [1.5, 0.17, 0.24], /** before the pink dawn they are dark instead: crimson wings, plum fur, one bat of three */ CRIMSON: Tone = [0.27, 0.01, 0.075], PLUM: Tone = [0.13, 0.03, 0.15], DAWN_BIG = 2.7, WING: [number, number, number] = [0, 0, 0], FUR: [number, number, number] = [0, 0, 0];
const P = V(), A = V(), B = V(), C = V(), SWORD = V(), LOOK = V(), Z = V(0, 0, 1), E = new Euler(0, 0, 0, 'YXZ'), Q = new Quaternion(), QH = new Quaternion(), W = new Quaternion(), L = new Quaternion(), D = V(), G = V(), LEG: Tone = [0.42, 0.22, 0.10], POST: Tone = [0.04, 0.11, 0.14], BRONZE: Tone = [0.42, 0.21, 0.10], CORD: Tone = [0.9, 0.7, 0.4];

const make: MakeActor = async (kit) => {
  const m = await kit.load('drum/cast-moth'), body = kit.shape(m, 'body', 12), head = kit.shape(m, 'head', 12), eye = kit.shape(m, 'eye', 24), wing = kit.shape(m, 'wing', 24), loot = plunder(kit);
  const minds = new Memory<Mind>(() => ({ side: 1, first: 3, beat: 0, bumped: false, gone: false, hz: 0, hook: null }), (n, o, f) => { n.side = o.id * 7 % 3 === 1 ? 1 : -1; n.first = Math.max(o.left, LEVEL + 0.8); n.beat = (o.id * 1.7) % 6; n.bumped = n.gone = false; n.hook = plant(o, n.side, f); });
  const hooks: Hook[] = Array.from({ length: 4 }, () => ({ live: false, x: 0, z: 0, side: 1, lamp: 0, from: V(), s: 0, size: 1, shake: 0 }));
  /** Where a lamp of the town stands on that side, the hook steps back a little. */
  const plant = (o: Thing, side: number, f: Frame) => { const h = hooks.find((x) => !x.live) ?? hooks[0]; let z = o.z + HOOK_Z; for (let i = 0; i < 8; i++) { let free = true; for (const l of f.v.lamps) if (-l.side === side && Math.abs(l.z - z) < 1.8) free = false; if (free) break; z += 0.7; } h.live = true; h.x = side * TIP_X; h.z = z; h.side = side; h.lamp = 0; h.s = 0; h.shake = 1; return h; };
  const leavers: Leaver[] = Array.from({ length: 6 }, () => ({ live: false, hook: null, from: V(), over: V(), to: V(), s: 0, long: 1, size: 1, phase: 0, side: 1 }));
  /** Where it is `left` seconds before the touch; share of the way down in `u`: 1 on the hook .. 0 level in the road. */
  const path = (n: Mind, left: number, o: Thing, out: P3) => {
    const u = clamp((left - LEVEL) / (n.first - 0.3 - LEVEL)), w = smooth(u), l = Math.max(0, left), h = n.hook!;
    out.set(mix(o.x, h.x, w) - h.side * 0.9 * Math.sin(Math.PI * w) * (1 - w), mix(o.y + LIFT, HOOK_Y + 0.75, w) - 0.25 * Math.sin(Math.PI * w), mix(o.z + l * AHEAD, h.z, w)); return u;
  };

  /** One moth at P. `love` 0..1 how wide its eyes are, `reel` seconds it has been dizzy or -1; LOOK = what it looks at. */
  const pose = (f: Frame, pitch: number, yaw: number, roll: number, flap: number, twist: number, size: number, phase: number, love: number, reel: number, held = 0, free = 0) => {
    const c = f.clock, away = f.v.part === 2 ? smooth((P.z - f.hero.z - 2.4) / 2.6) : smooth((P.z - f.hero.z - 7) / 7); const dawn = f.v.part === 2 ? away : 0; for (let i = 0; i < 3; i++) { WING[i] = mix(PALER[i] * mix(2, 2.7, smooth((P.z - f.hero.z - 4) / 14)), f.v.part === 2 ? CRIMSON[i] : FLAME[i] * 2.7, away); FUR[i] = mix(1, PLUM[i], dawn); } Q.setFromEuler(E.set(pitch, Math.PI + yaw, roll)); const fur = body.put(P, Q, size); body.color(fur, FUR); body.light(fur, 0.85 * (1 - dawn), 0.02);
    // the head keeps to the light whatever the body does; only when it whirls it goes along
    A.set(0, 0.10, 0.50).multiplyScalar(size).applyQuaternion(Q).add(P); B.copy(LOOK).sub(A); const hy = Math.atan2(-B.x, -B.z), turn = clamp(hy, -1.3, 1.3), nod = clamp(Math.atan2(-B.y, Math.hypot(B.x, B.z)), -0.7, 0.7), whirl = Math.abs(yaw) > 1 ? yaw : 0;
    QH.setFromEuler(E.set(nod * 0.7 + 0.05 * Math.sin(c * 5), Math.PI + (whirl || turn * 0.7), roll * 0.4 + Math.sin(c * 2.6 + phase) * 0.12 + (reel >= 0 ? Math.sin(reel * 13) * 0.4 : 0))); head.put(A, QH, size * 1.12);
    for (const s of [-1, 1]) { B.set(0.185 * s, 0.075, 0.195).multiplyScalar(size * 1.12).applyQuaternion(QH).add(A); if (reel >= 0) C.set(Math.sin(reel * 15 * s) * 0.5, Math.cos(reel * 15) * 0.5, 1).applyQuaternion(QH); else C.copy(LOOK).sub(B); W.setFromUnitVectors(Z, C.normalize()); eye.light(eye.put(B, W, size * (1.12 + 0.22 * love)), 0.55 + 0.6 * love, 0.05, 0, 1); }
    for (const s of [1, -1]) { B.set(0.36 * s, 0.13, 0.04).multiplyScalar(size).applyQuaternion(Q).add(P); L.setFromEuler(E.set(s * twist, 0, s > 0 ? flap : Math.PI - flap)); const j = wing.put(B, W.copy(Q).multiply(L), size); wing.color(j, WING); wing.light(j, 0.10 * (1 - dawn), (0.02 + 0.05 * held) * (1 - dawn)); }
    // four thin legs: round the ring of the lamp, or dangling with nothing in them
    const lamp = size * HELD * mix(0.74, 1, smooth(P.z - f.hero.z, 1, 5)), sway = Math.sin(c * 4.3 + phase) * 0.10; D.set(-roll * 0.4 * size, -0.40 * size, 0).add(P); D.z -= 0.20 * size;
    for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, fore = i < 2 ? 1 : -1; A.set(0.17 * s, -0.10, 0.20 * fore).multiplyScalar(size).applyQuaternion(Q).add(P); if (held) { B.set(0.40 * s * size, -0.36 * size, 0.12 * fore * size).add(P); C.set(0.13 * s * lamp, -0.17 * lamp, 0).add(D); } else { const k = Math.sin(c * 17 + i * 1.9) * 0.12; B.set((0.32 + k) * s * size, -0.34 * size, 0.15 * fore * size).add(P); C.set((0.2 - k) * s * size, -0.68 * size, (0.15 * fore + k) * size).add(P); } loot.rod(A, B, 0.75 * size, LEG); loot.rod(B, C, 0.65 * size, LEG); }
    if (held) { L.setFromEuler(E.set(0.06, 0.5, sway + roll * 0.5)); loot.lamp(D, L, lamp, free, mix(0.35, 1, smooth(P.z - f.hero.z, 1, 5))); B.set(0, -0.45 * size, -0.5 * size).add(P); kit.over.spot(0, B, 1.15 * size, PALE, 0.16, 0); }
  };

  const one = (o: Thing, f: Frame, n: Mind, dx: number, dz: number, size: number, phase: number, held: number) => {
    const c = f.clock, left = o.left, hit = o.state === 'hit', past = Math.max(0, -left), u = path(n, left, o, P); path(n, left - 0.12, o, B); const bank = clamp((B.x - P.x) * 0.8, -0.4, 0.4) * smooth(u, 0, 0.3), open = smooth(u, 0.02, 0.45);
    // far away larger than it is, and so much higher that the road below stays free
    const far = P.z + dz - f.hero.z, dawn = f.v.part === 2 && !hit, grow = hit ? 1 : mix(1, dawn ? DAWN_BIG : BIG, smooth(dawn ? (far - 3.5) / 9 : (far - NEAR) / 16)), /** wing over wing while they are far */ close = dawn ? mix(1, 0.62, smooth((far - 3.5) / 9)) : 1; P.y += (grow - 1) * 0.75; size *= grow;
    // always spread flat with the painted side to him, a little more upright while it is far
    let pitch = -mix(0.36, 0.66, smooth((far - 3) / 10)), roll = bank, yaw = bank * 0.4, flap = mix(0.05, 0.10, open) + Math.sin(n.beat + phase) * mix(0.07, 0.26, open) + Math.sin(c * 21 + phase) * 0.018; P.y += Math.sin(n.beat + phase - 1.2) * 0.14 * open; P.x += Math.sin(c * 3.1 + phase) * 0.05;
    if (hit) {
      // bump: thrown up before his nose, reels, then off to the side over the roofs
      const s = o.since, r = smooth(s, 0, 0.18), go = smooth(s, 0.45, 1.3); P.x = o.x + n.side * (5.5 * go + Math.sin(s * 9) * 0.35 * r); P.y = o.y + LIFT + 0.95 * r + 4.2 * go + Math.sin(s * 14) * 0.12; P.z = n.hz + mix(0, f.hero.z + 2.6 - n.hz, r) + 3 * go; pitch = -0.5 - 0.35 * r; roll = Math.sin(s * 11) * 0.5 * (1 - go) - n.side * 0.5 * go; yaw = Math.sin(s * 7) * 0.6; flap = 0.15 + Math.sin(s * 34 + phase) * 0.5;
    } else if (past > 0) P.y += 2 * past;
    P.x += dx * (hit ? 0.8 : grow * close); P.z += dz; LOOK.copy(SWORD); pose(f, pitch, yaw, roll, flap, 0.12 * Math.cos(n.beat + phase) * open, size, phase, smooth(1 - (far - 3) / 20), hit && o.since < 1 ? o.since : -1, held);
    if (!hit && !dawn) kit.hush(P, 2.6 * size, 1.3 * size, smooth((far - 9) / 7));
    // the shadow runs with it and grows dark as it comes down
    const high = P.y - 1.4; kit.shade(P.x, P.z, 2.1 * size, 0.75 * size, high * 0.8, 0.8); kit.shade(P.x, P.z, 0.7 * size, 0.7 * size, high, 0.5);
    // it sheds dust like every moth, only this one glitters
    if (f.g > 0 && !hit && Math.random() < f.g * 16 * size) { B.set(P.x + rnd(-2.2, 2.2) * size, P.y - 0.1, P.z + 0.3); kit.bits.one(B, rnd(-0.3, 0.3), rnd(-0.4, 0.2), rnd(-0.5, 1), Math.random() < 0.5 ? PALE : WHITE, 0.035, 0.9, 1.2); }
    if (hit && f.g > 0 && o.since < 0.9 && Math.random() < f.g * 22) { B.set(P.x + rnd(-1.5, 1.5) * size, P.y, P.z); kit.bits.puff(B, rnd(-0.5, 0.5), rnd(-0.8, 0.2), rnd(0, 1.5), DUST, 0.32, 0.8); }
  };
  /** He was below: off over the roofs of the other side; P is where it was drawn last. */
  const leave = (f: Frame, nth: number, size: number, phase: number, side: number, hook: Hook | null) => {
    let w = leavers[0]; for (const x of leavers) if (!x.live) { w = x; break; }
    w.live = true; w.hook = hook; w.s = 0; w.size = size; w.phase = phase; w.side = side; w.long = 0.78 + 0.05 * nth; w.from.copy(P); w.over.set(mix(P.x, side * 2, 0.6), 4.4 + 0.4 * nth, f.hero.z + 9); w.to.set(side * (5.2 + 0.6 * nth), 8.2, f.hero.z + 21 + 2 * nth);
  };
  const flee = (w: Leaver, f: Frame) => {
    w.s += f.g; const t = clamp(w.s / w.long), e = t ** 0.9, size = mix(w.size, w.size * 0.75, smooth(e, 0, 0.5)); P.set(0, 0, 0).addScaledVector(w.from, (1 - e) * (1 - e)).addScaledVector(w.over, 2 * e * (1 - e)).addScaledVector(w.to, e * e);
    P.x += Math.sin(w.s * 9) * 0.22 * smooth(t, 0, 0.2); P.y += Math.sin(w.s * 15) * 0.12; if (w.hook) LOOK.set(w.hook.x, HOOK_Y - 0.6, w.hook.z - 3); else LOOK.copy(SWORD);
    pose(f, -0.5, 0.35 * Math.sin(w.s * 6), Math.sin(w.s * 9 + 1.5) * 0.35, 0.15 + Math.sin(w.s * 30 + w.phase) * 0.55, 0, size, w.phase, 1, -1);
    if (f.g > 0 && Math.random() < f.g * 24) { B.set(P.x + rnd(-1, 1) * size, P.y + rnd(-0.3, 0.3), P.z); kit.bits.one(B, rnd(-0.5, 0.5), rnd(0, 0.9), rnd(-0.5, 0.5), WHITE, 0.045, 0.8, 0.6); }
  };
  /** The post at the kerb, its empty hook still swinging, and the lamp that comes home to it. */
  const hang = (h: Hook, f: Frame) => {
    h.s += f.g; h.shake *= Math.exp(-f.g * 1.6); const px = h.side * POST_X; A.set(px, HOOK_Y + 0.55, h.z); B.set(px, 0, h.z); loot.rod(A, B, 1.7, POST); B.set(px, 0.5, h.z); C.set(px, 0, h.z); loot.rod(B, C, 3.2, POST);
    A.set(px + h.side * 0.12, HOOK_Y + 0.38, h.z); B.set(h.x - h.side * 0.06, HOOK_Y + 0.38, h.z); loot.rod(A, B, 1.3, BRONZE); C.set(px, HOOK_Y - 0.15, h.z); D.set(px - h.side * 0.5, HOOK_Y + 0.36, h.z); loot.rod(C, D, 0.9, BRONZE); kit.shade(px, h.z, 0.45, 0.45, 0, 0.6);
    let swing = Math.sin(f.t * 9) * 0.7 * h.shake; const fly = 0.42, t = h.lamp === 2 ? clamp(h.s / fly) : 0; if (h.lamp === 2) swing = t < 1 ? 0 : -h.side * 0.75 * Math.exp(-(h.s - fly) * 2.6) * Math.cos((h.s - fly) * 8);
    // its short cord from the arm
    A.set(h.x, HOOK_Y + 0.38, h.z); G.set(h.x + Math.sin(swing) * 0.38, HOOK_Y + 0.38 - Math.cos(swing) * 0.38, h.z); loot.rod(A, G, 0.45, CORD); if (h.lamp !== 2) return;
    const free = smooth(h.s, fly - 0.14, fly + 0.1), size = mix(h.size, 1.12, t); D.copy(h.from).lerp(G, t); D.y += Math.sin(Math.PI * t) * 0.5; Q.setFromEuler(E.set(Math.sin(Math.PI * t) * -0.5, 0.5, t < 1 ? h.side * Math.sin(Math.PI * t) * 0.8 : swing)); const close = smooth(D.distanceTo(f.camera.position), 1.5, 5); loot.lamp(D, Q, size, free, close);
    A.set(D.x, D.y - 0.6, D.z - 0.3); if (free > 0) kit.over.spot(0, A, 1.7 * free, WARM, 0.2 * close, 0);
    if (t >= 1 && h.shake >= 0) { h.shake = -1; kit.bits.burst(A, 16, [WHITE, WARM, LIGHT], 3, 1.2, 0, 0.06, 0.7); }
    if (free > 0 && f.g > 0 && Math.random() < f.g * 14) kit.bits.one(A, rnd(-0.5, 0.5), rnd(0, 0.9), rnd(-0.5, 0.5), Math.random() < 0.5 ? WARM : WHITE, 0.045, 0.8, 0.6);
  };
  return {
    kinds: ['moth'],
    draw(o, f) {
      const n = minds.of(o, f); if (n.gone) return; SWORD.set(f.hero.x - 0.75, f.hero.y + 1.75, f.hero.z + 0.55); n.beat += f.g * mix(7, 13, smooth(o.left, LEVEL, LEVEL + 0.8)); const off = o.state === 'passed' && o.left <= 0;
      if (o.state === 'hit' && !n.bumped) { n.bumped = true; n.hz = f.hero.z + 0.5; A.set(f.hero.x, 1.75, f.hero.z + 0.3); for (let i = 0; i < 16; i++) kit.bits.puff(B.set(A.x + rnd(-1.6, 1.6), A.y + rnd(-0.1, 0.4), A.z + rnd(0, 0.5)), rnd(-2, 2), rnd(-0.5, 1.6), f.speed * 0.7 + rnd(0, 2), DUST, rnd(0.25, 0.5), rnd(0.5, 1)); kit.bits.burst(A, 12, [WHITE, PALE, LIGHT], 4, 1.5, f.speed * 0.8, 0.06, 0.5); }
      let nth = 0; for (const [x, z, s, b] of o.twist ? THREE : ONE) { const phase = b + hash(o.id, b); one(o, f, n, x, z, s, phase, nth === 0 ? 1 : 0); if (off) { if (nth === 0 && n.hook) { const h = n.hook; h.lamp = 2; h.s = 0; h.shake = 0; h.size = s * HELD * 0.74; h.from.set(P.x, P.y - 0.4 * s, P.z - 0.2 * s); } leave(f, nth, s, phase, x > 0 ? 1 : x < 0 ? -1 : -n.side, n.hook); } nth++; } n.gone = off;
    },
    after(f) { for (const w of leavers) if (w.live) { if (w.s > w.long) w.live = false; else flee(w, f); } for (const h of hooks) if (h.live) { if (h.z < f.hero.z - 5) h.live = false; else hang(h, f); } minds.sweep(f); },
    reset() { minds.clear(); for (const w of leavers) w.live = false; for (const h of hooks) h.live = false; },
  };
};
export default make;
