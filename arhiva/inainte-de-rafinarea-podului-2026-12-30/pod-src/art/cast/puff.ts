/**
 * 'puff': a fat baby dragon in the middle of the road, blown up like a balloon, cheeks full of fire; from both corners of his mouth he spits a curtain of flame from rail to rail. The one to strike is he: he sits in the clear gap in the middle, wide eyes, the stolen piece of the sun in his little arms.
 * Struck: the curtain goes out from the middle to the sides, and he whizzes away like a balloon that was let go, round and round, losing his air, up over the towers. Missed: the hero tears through the flames, he swings aside with the light and laughs.
 */
import { Euler, Quaternion } from 'three';
import { AMBER, clamp, DUST, GOLD, hash, HOT, Ink, mix, rnd, smooth, V, type P3, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { Curtain, HALF } from '../things-fire.ts';
import { CONTACT, FLAT, hold, kinOf, mood, PRESS } from '../things-kin.ts';
import type { Frame, MakeActor, Thing } from './kit.ts';

/** How large he is, always; from TRUE units on he hangs where the rules have him. */
const SIZE = 1.9, TRUE = 7, WHOLE = 22, GONE = 1.25, LAUGH = 0.7, SEEN = 18, /** seconds in which he rises into the middle; then in which the curtain falls */ ENTER = 0.5, SPIT = 0.4, SMOKE: Tone = [0.42, 0.34, 0.44];
interface One { on: boolean; id: number; p: P3; z: number; alarm: number; /** seconds since he was struck or missed, -1 = he hangs there */ s: number; cut: boolean; from: P3; rel: number; way: number; dir: P3; /** 0..1: small ones come before him, so he hangs higher */ lift: number; /** seconds until the blade is seen to cut (CONTACT), and its angle */ wait: number; degrees: number; q: Quaternion; tall: number; glee: number; came: number; trail: number; hole: number; burnt: boolean }
const P = V(), A = V(), B = V(), C = V(), EYE = V(), MOUTH = V(), Q = new Quaternion(), QT = new Quaternion(), ZZ = V(0, 0, 1), E = new Euler(0, 0, 0, 'YXZ'), MOOD = mood();

const make: MakeActor = async (kit) => {
  const kin = await kinOf(kit), curtains = [new Curtain(), new Curtain()]; for (const c of curtains) kit.root.add(c.volume.mesh); let hung = 0;
  const all: One[] = [0, 1, 2].map(() => ({ on: false, id: -1, p: V(), z: 0, alarm: 0, s: -1, cut: false, from: V(), rel: 0, way: 1, dir: V(), lift: 0, wait: 0, degrees: 0, q: new Quaternion(), tall: 1, glee: 0, came: 0, trail: 0, hole: 0, burnt: false }));
  const of = (o: Thing) => { for (const w of all) if (w.on && w.id === o.id) return w; let w = all[0]; for (const x of all) { if (!x.on) { w = x; break; } if (x.z < w.z) w = x; } w.on = true; w.id = o.id; w.s = -1; w.alarm = w.lift = w.wait = w.glee = w.came = w.trail = w.hole = 0; w.burnt = false; /* missed he goes to the left of the picture: the sword rests on the right */ w.way = 1; w.p.set(0, o.y, o.z - 0.5); return w; };
  const body = (f: Frame, kick: number, lit: number, far: number, seed: number) => { const t = f.t; kin.trunk(); kin.face(f, MOOD, EYE); /* far too small for him: they whirr */ kin.wings(0.25 + 0.55 * Math.sin(t * 46 + seed), 0.1); kin.legs(t, kick, 0); if (lit) { kin.hug(kick * t * 40, far); kin.light(far, f.clock); } else for (const s of [-1, 1]) kin.reach(s, 0.72, -0.24 + 0.2 * Math.sin(t * 25 + s), -0.22, 0.4 * Math.sin(t * 31 + s)); };
  const strike = (w: One, f: Frame) => {
    w.from.copy(w.p); w.rel = w.p.z - f.hero.z; w.s = 0; w.wait = 0; const a = w.degrees * Math.PI / 180, dx = -Math.cos(a); w.dir.set(dx, Math.sin(a), 0); w.way = Math.abs(dx) > 0.3 ? Math.sign(dx) : w.id % 2 ? 1 : -1;
    const on = f.speed * 0.6; kit.bits.burst(w.p, 18, [HOT, GOLD, AMBER], 6, 2, on, 0.06, 0.5); kit.chips.burst(w.p, 7, [0.73, 0.05, 0.10], 5, 3, on, 0.15, 0.8, 0, 0.6); if (w.burnt) for (let i = 0; i < 10; i++) kit.bits.puff(A.copy(w.p).add(B.set(rnd(-0.9, 0.9), rnd(-0.9, 0.9), 0)), rnd(-2, 2), rnd(1, 4), on, i % 2 ? GOLD : FLAME, rnd(0.4, 0.8), rnd(0.35, 0.55));
  };
  const draw = (w: One, f: Frame) => {
    if (w.wait > 0) { w.alarm = 1; w.wait -= f.dt; if (w.wait <= 0.002) strike(w, f); }
    const t = f.t, sits = w.s < 0, seed = hash(w.id, 3) * 3; w.came += f.dt; MOOD.laugh = 0; MOOD.dizzy = -1; MOOD.wow = 0; MOOD.seen = 1; MOOD.blow = 0; EYE.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, w.p.z - 4)); const dist = w.z - f.hero.z, away = clamp((dist - TRUE) / (WHOLE - TRUE)), spit = clamp((w.came - ENTER * 0.7) / SPIT);
    if (sits) {
      // the blade has not come: he slips aside and up before the hero, who tears through the flames; the rules may still wait for a late blade
      const by = smooth(dist, 1.5, -0.7), glee = w.glee = w.wait > 0 ? 0 : 0.75 * smooth(dist, -0.2, -1.6), into = clamp(w.came / ENTER), late = dist - SEEN; let small = 0; for (const x of f.v.things) if (x.kind === 'pup' && x.z < w.z && (x.state === 'coming' || x.state === 'near')) small = 1; w.lift += (small - w.lift) * (1 - Math.exp(-f.g * 4));
      const rise = 0.30 * smooth(dist, 7, 4); P.set(0.07 * Math.sin(t * 2.3), 1.50 + (0.45 + 1.3 * w.lift) * away + rise + 0.07 * Math.sin(t * 3.7), f.hero.z + hold(dist - 0.55 * SIZE, 2.2, 1.45)); if (by > 0) { P.x = mix(P.x, f.hero.x + w.way * 2.1, by); P.y += 1.3 * by; }
      // he comes up from behind the balustrade, heavily
      if (into < 1) { const u = smooth(into, 0.3, 1), h = 1 - (1 - into) ** 3; P.x = mix((w.id % 2 ? 1 : -1) * 5.2, P.x, u); P.y = mix(-1.8, P.y, h) + 0.6 * Math.sin(Math.PI * into); } w.p.copy(P);
      MOOD.alarm = w.alarm * (1 - glee / 0.75); MOOD.laugh = glee; MOOD.blow = spit > 0 && MOOD.alarm < 0.5 && glee < 0.3 ? 1 : 0; MOOD.seen = 1 - smooth(late, 0, 1.6); MOOD.wow = smooth(late, 0.8, 0) * smooth(late, -4, -2) * (1 - w.alarm);
      Q.setFromEuler(E.set(mix(-0.06, 0.08, w.alarm), (P.x - f.hero.x) / Math.max(3, dist) * 0.6, 0.07 * Math.sin(t * 2.9) + 0.06 * w.alarm * Math.sin(t * 41))); kin.hush(f, P, SIZE * 1.25, SIZE * 1.1, (0.7 + 0.3 * away) * into, 0.45);
      // full to bursting: he breathes a little, he trembles
      const breath = Math.sin(t * 4.2); kin.begin('puff', P, Q, SIZE * (1 + 0.016 * breath), SIZE * (w.tall = 1 - 0.022 * breath + 0.05 * w.alarm), 1, w.id); w.q.copy(Q); body(f, w.alarm, 1, away, seed); if (Math.abs(P.x) < 3) kit.shade(P.x, P.z, 1.1 * SIZE, 0.7 * SIZE, Math.max(0, P.y - 1), 0.6 * into);
      kin.at(0, -0.10, -0.42, MOUTH); if (spit > 0.3 && f.g > 0 && Math.random() < f.g * 26) { const e = Math.random() < 0.5 ? 1 : -1; kit.bits.one(A.set(MOUTH.x + e * rnd(0.6, 3), rnd(0.3, 2), MOUTH.z), e * rnd(2, 5), rnd(0, 2), 0, Math.random() < 0.5 ? GOLD : AMBER, 0.05, 0.5, -1.5); }
      w.hole += ((dist < 0.6 && w.wait <= 0 ? 1.5 : 0) - w.hole) * (1 - Math.exp(-f.dt * 16)); fire(w, f, HALF * spit * 1.05, 0, by); return;
    }
    w.s += w.cut && w.s < FLAT ? f.dt : f.g; const s = w.s; if (s >= (w.cut ? GONE : LAUGH)) { w.on = false; return; } EYE.copy(f.camera.position);
    if (w.cut) {
      // whizzing round and round, up over the towers, his air behind him; he gets thinner as it leaves him
      const e = Math.max(0, s - FLAT), press = s < FLAT ? mix(0.88, PRESS, smooth(s, 0, 0.025)) : 1 - 0.24 * Math.exp(-e * 10) * Math.cos(e * 40), a = e * 10.5, wide = 1.9 * smooth(e, 0, 0.3), k = SIZE * mix(1, 0.62, smooth(e, 0.05, 1)); P.set(w.from.x + w.way * (wide * Math.sin(a) + 1.6 * e), w.from.y + 0.5 * wide * (1 - Math.cos(a)) + 1.6 * e + 5.5 * e * e, f.hero.z + w.rel + 5 * e); MOOD.dizzy = s;
      Q.setFromEuler(E.set(0.15 * Math.sin(a), 0, 0)).premultiply(QT.setFromAxisAngle(ZZ, -w.way * (a + 0.6 * Math.sin(e * 30) * Math.exp(-e)))); kin.begin('puff', P, Q, k, k, 0, w.id); kin.press(C.copy(w.dir), press); if (s < FLAT) kin.flash = 0.30 * (1 - s / FLAT); body(f, 1, 0, 0, seed);
      if (f.g > 0 && s > FLAT && (w.trail += f.g) > 0.022) { w.trail = 0; kin.at(0, -0.15, -0.5, A); kit.bits.puff(A, rnd(-0.6, 0.6) - w.way * 2 * Math.cos(a), rnd(-1.5, 0) - 2 * Math.sin(a), 0, Math.random() < 0.3 ? FLAME : Math.random() < 0.5 ? DUST : SMOKE, rnd(0.26, 0.46), rnd(0.35, 0.6)); }
      kin.at(0, -0.10, -0.42, MOUTH); MOUTH.set(w.from.x, w.from.y - 0.2, f.hero.z + w.rel); fire(w, f, HALF, 0.05 + smooth(s, 0, 0.42) * 4.4, 0);
    } else {
      /* aside and up before him, so that the laugh is seen, then away over the bridge */ const u = clamp(s / LAUGH), k = smooth(u, 0, 0.35), up = smooth(u, 0.6, 1), ha = Math.abs(Math.sin(s * 19)); P.set(mix(w.from.x, f.hero.x + w.way * 2.2, k), w.from.y + 1.3 * k + 8.5 * up + 0.12 * ha, f.hero.z + w.rel + 4 * k); const b = smooth(s, 0, 0.14); MOOD.laugh = mix(w.glee, 1, b); MOOD.alarm = w.alarm * (1 - w.glee / 0.75) * (1 - b); EYE.lerpVectors(A.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, w.p.z - 4)), f.camera.position, b); Q.setFromEuler(E.set(0.12 * ha, w.way * 0.6 * k, w.way * 0.25 * Math.sin(s * 14))); Q.copy(QT.copy(w.q).slerp(Q, b));
      kin.begin('puff', P, Q, SIZE, SIZE * mix(w.tall, 1 + 0.07 * ha, b), 1, w.id); body(f, 0, 1, 0, seed); w.hole = mix(w.hole, 2, 1 - Math.exp(-f.dt * 12)); MOUTH.set(0, 1.4, w.z - 0.8); /* out before it reaches the lens */ fire(w, f, HALF, Math.max(smooth(s, 0, 0.22), smooth(MOUTH.z - f.hero.z, -0.4, -1.7)) * 4.4, 0);
    }
    if (Math.abs(P.x) < 3) kit.shade(P.x, P.z, 1.1 * SIZE, 0.7 * SIZE, Math.max(0, P.y - 1), 0.6);
  };
  /** The curtain hangs where the rules have it, whatever he does; its light lies on the road. `off`: he has slipped aside. */
  const fire = (w: One, f: Frame, reach: number, empty: number, off: number) => {
    if (hung >= curtains.length) return; const curtain = curtains[hung++]; if (off > 0) MOUTH.lerp(A.set(0, 1.4, w.z - 0.8), off); curtain.set(MOUTH, 0.17 * SIZE, reach, empty, f.hero, w.hole, f.t, hash(w.id, 9)); if (reach < 0.3 || empty > 3) return; const k = 1 - empty / 3.5, dim = 0.85 + 0.15 * Math.sin(f.t * 23);
    for (const s of [-1, 1]) { kit.under.floor(Ink.glow, s * 2.1, MOUTH.z - 0.9, 3.6, 5.5, AMBER, 0.55 * k * dim * clamp(reach / 2), 0.1, 0, 0, 0.06); kit.under.spot(Ink.glow, A.set(s * 2.3, 1.2, MOUTH.z + 0.5), 1.9, FLAME, 0.42 * k * dim * clamp(reach / 2)); }
  };
  return {
    kinds: ['puff'],
    draw(o, f) {
      const w = of(o); w.z = o.z; w.alarm += ((o.state === 'near' ? 1 : 0) - w.alarm) * (1 - Math.exp(-f.g * 16)); if (w.s >= 0 || w.wait > 0 || o.state === 'coming' || o.state === 'near') return;
      w.cut = o.state === 'cut'; if (w.cut) { w.wait = CONTACT + f.dt; w.degrees = o.degrees; w.burnt = f.v.hero.fire > 0; } else { w.from.copy(w.p); w.rel = w.p.z - f.hero.z; w.s = 0; }
    },
    after(f) { hung = 0; for (const w of all) if (w.on) { if (w.s < 0 && w.z < f.hero.z - 6) { w.on = false; continue; } draw(w, f); } while (hung < curtains.length) curtains[hung++].off(); },
    reset() { for (const w of all) w.on = false; for (const c of curtains) c.off(); },
  };
};
const FLAME: Tone = [1, 0.22, 0.03];
export default make;
