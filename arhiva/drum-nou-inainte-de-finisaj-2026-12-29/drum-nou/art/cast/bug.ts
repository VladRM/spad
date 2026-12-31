/**
 * 'bug': the small flying thieves (skin 0 a round beetle, 1 a moth), one swing each. They come straight at him, face first, grinning, a stolen street light in their arms; close to the blade they see what is coming ("oh no").
 * Struck: squashed, then head over heels along the cut and away over the houses, dizzy, empty-handed; the light flies to its lamp by itself (view). Not struck: past the camera, laughing, light and all.
 * Look and light: art/thief-kin.ts. Far away they are drawn larger, higher and further apart; true size and place from TRUE units on.
 */
import { Euler, Quaternion } from 'three';
import { CORAL, HOTRED, kinOf, LAMP, WINE, type Mood } from '../thief-kin.ts';
import { clamp, hash, mix, PALE, rnd, smooth, V, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

/** units; how many times larger at first sight; how much higher the far ones hang, so that a streak is a stair and not one heap */
const TRUE = 7, WHOLE = 22, LARGE = 2.1, SPREAD = 0.45, STAIR = 1.1, SIZE = 0.98, UP = 0.2, GONE = 0.7, SPARKS: readonly Tone[] = [WHITE, PALE, CORAL];
interface Mind { gone: boolean; alarm: number; p: P3; size: number }
/** Struck or missed, he lives on by himself. */
interface Flyer { on: boolean; cut: boolean; s: number; from: P3; rel: number; vx: number; vy: number; way: number; size: number; skin: number; seed: number }
const P = V(), L = V(), A = V(), B = V(), C = V(), EYE = V(), Q = new Quaternion(), QT = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), MOOD: Mood = { alarm: 0, laugh: 0, dizzy: -1 };

const make: MakeActor = async (kit) => {
  const kin = kinOf(kit), minds = new Memory<Mind>(() => ({ gone: false, alarm: 0, p: V(), size: 1 }), (m, o) => { m.gone = false; m.alarm = 0; m.size = SIZE; m.p.set(o.x, o.y, o.z); });
  const flyers: Flyer[] = Array.from({ length: 10 }, () => ({ on: false, cut: false, s: 0, from: V(), rel: 0, vx: 0, vy: 0, way: 1, size: 1, skin: 0, seed: 0 }));

  /** All of him at P, turned Q. `kick`: how wildly the legs go; `light` 1 = he has it. */
  const body = (f: Frame, skin: number, wide: number, tall: number, seed: number, kick: number, light: number, far: number) => {
    const who = skin ? 'moth' : 'beetle', c = f.t; kin.head(who, f, P, Q, wide, tall, EYE, MOOD, light);
    kin.wings(who, P, Q, wide, skin ? 0.12 + 0.34 * Math.sin(c * 17 + seed) : 0.35 + 0.6 * Math.sin(c * 47 + seed), skin ? 0.75 : 0.25);
    for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, w = Math.sin(c * mix(9, 26, kick) + seed + i * 1.7), low = i < 2 ? 0 : 0.16; kin.at(0.2 * s, -0.55 - low, 0.2, P, Q, wide, tall, A); kin.at((0.42 + 0.05 * w) * s, -0.72 - low, 0.2 - 0.12 * w, P, Q, wide, tall, B); kin.at((0.36 + 0.08 * w) * s, -0.98 - low * 0.6, 0.3 + 0.22 * w, P, Q, wide, tall, C); kin.limb(A, B, C, 0.9 * wide, WINE, HOTRED); }
    if (light) { kin.at(LAMP.x, LAMP.y, LAMP.z, P, Q, wide, tall, L); kin.hug(P, Q, wide, tall, L); kin.light(L, Q, wide, far, f.clock, seed); }
    else for (const s of [-1, 1]) { const w = Math.sin(c * 31 + s); kin.at(0.4 * s, -0.2, -0.1, P, Q, wide, tall, A); kin.at(0.68 * s, -0.05 + 0.2 * w, -0.2, P, Q, wide, tall, B); kin.at(0.85 * s, 0.25 + 0.3 * w, -0.25, P, Q, wide, tall, C); kin.limb(A, B, C, 1.1 * wide, HOTRED, CORAL); }
    kit.shade(P.x, P.z, 0.75 * wide, 0.6 * wide, Math.max(0, P.y - 1), 0.6);
  };
  const leave = (o: Thing, m: Mind, f: Frame) => {
    m.gone = true; const r = flyers.find((x) => !x.on) ?? flyers[0]; r.on = true; r.cut = o.state === 'cut'; r.s = 0; r.from.copy(m.p); r.rel = m.p.z - f.hero.z; r.size = m.size; r.skin = o.skin ?? 0; r.seed = o.id * 1.7;
    const a = o.degrees * Math.PI / 180, x = -Math.cos(a), side = Math.abs(x) > 0.3 ? Math.sign(x) : Math.abs(o.x - f.hero.x) > 0.4 ? Math.sign(o.x - f.hero.x) : o.id % 2 ? 1 : -1;
    r.way = r.cut ? side : o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : side; r.vx = r.way * (7 + 3 * Math.abs(x)); r.vy = 6 + 3.5 * Math.sin(a);
    if (r.cut) { kin.at(LAMP.x, LAMP.y, LAMP.z, m.p, Q.identity(), m.size, m.size, L); kit.bits.burst(L, 9, SPARKS, 4.5, 1.5, f.speed * 0.8, 0.07, 0.4); }
  };
  const fly = (r: Flyer, f: Frame) => {
    r.s += f.g; const s = r.s, u = clamp(s / GONE); if (s >= GONE) { r.on = false; return; }
    if (r.cut) {
      // pressed flat by the blow, then off like a ball: over the houses, on ahead of him so that it can be seen
      const t = Math.max(0, s - 0.06), flat = s < 0.06 ? 0.55 : 1 + 0.25 * Math.exp(-t * 9) * Math.cos(t * 40); P.set(r.from.x + r.vx * t, r.from.y + r.vy * t - 3 * t * t, f.hero.z + r.rel + 7 * t); A.set(r.from.x, r.from.y - 0.6 * r.size, f.hero.z + r.rel - 0.4); kin.flash(A, s);
      Q.setFromEuler(E.set(-t * 5, 0.2 * r.way * Math.sin(t * 12), 0)); QT.setFromAxisAngle(C.set(0, 0, 1), -r.way * t * 15); Q.premultiply(QT); MOOD.alarm = 0; MOOD.laugh = 0; MOOD.dizzy = s; EYE.copy(f.camera.position); const k = r.size * (1 - 0.55 * smooth(u, 0.55, 1)); body(f, r.skin, k / Math.sqrt(flat), k * flat, r.seed, 1, 0, 0);
      if (f.g > 0 && Math.random() < f.g * 40) kit.bits.puff(P, rnd(-0.5, 0.5), rnd(-0.5, 0.5), f.speed * 0.4, PALE, 0.22, 0.35);
    } else {
      // on past him and the lens, at the side, shaking with laughter
      const w = smooth(u, 0, 0.32), ha = Math.abs(Math.sin(s * 19)); P.set(mix(r.from.x, f.hero.x + r.way * 2.7, w), r.from.y + 0.9 * w + 0.12 * ha, f.hero.z + r.rel - 9 * s); Q.setFromEuler(E.set(0.12 * ha, r.way * 0.7 * w, r.way * 0.25 * Math.sin(s * 14))); MOOD.alarm = 0; MOOD.laugh = 1; MOOD.dizzy = -1; EYE.copy(f.camera.position);
      if (P.z < f.camera.position.z + 2.4) { r.on = false; return; } body(f, r.skin, r.size, r.size * (1 + 0.07 * ha), r.seed, 1, 1, 0);
    }
  };
  return {
    kinds: ['bug'],
    draw(o, f) {
      const m = minds.of(o, f); if (m.gone) return; if (o.state !== 'coming' && o.state !== 'near') { leave(o, m, f); return; }
      const dist = o.z - f.hero.z, away = clamp((dist - TRUE) / (WHOLE - TRUE)), seed = o.id * 1.7, near = o.state === 'near' ? 1 : 0, size = SIZE * mix(1, LARGE, away); m.alarm += (near - m.alarm) * (1 - Math.exp(-f.g * 16)); m.size = size;
      const bob = Math.sin(f.t * 5.5 + seed) * 0.07 * size, weave = Math.sin(f.t * 2.6 + seed) * 0.16 * smooth(away, 0, 0.3); P.set(o.x * (1 + SPREAD * away) + weave, o.y + UP + STAIR * away + bob, o.z + m.alarm * 0.12); m.p.copy(P);
      // forward, his face to the hero; near the blade he leans back from it
      const yaw = Math.atan2(P.x - f.hero.x, Math.max(2, dist)) * 0.7, roll = 0.1 * Math.sin(f.t * 4.1 + seed) + 0.05 * hash(o.id, 2) + 0.07 * m.alarm * Math.sin(f.t * 43); Q.setFromEuler(E.set(mix(-0.16, 0.16, m.alarm), yaw, roll)); EYE.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, P.z - 3.5));
      MOOD.alarm = m.alarm; MOOD.laugh = 0; MOOD.dizzy = -1; const tall = size * (1 + 0.03 * Math.sin(f.t * 11 + seed) + 0.08 * m.alarm); kit.hush(P, size * 1.1, size * 1.1, smooth(away, 0.1, 0.6), 0.55); body(f, o.skin ?? 0, size, tall, seed, 0.3 + 0.7 * m.alarm, 1, away);
    },
    after(f) { for (const r of flyers) if (r.on) fly(r, f); minds.sweep(f); },
    reset() { minds.clear(); for (const r of flyers) r.on = false; },
  };
};
export default make;
