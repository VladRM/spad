/**
 * 'spider': a big spider in the middle of its net over the road, face and stolen light to him, its feet on the threads, which give way under it. The net is thin, with dew on it, only what it sits in; the one to strike is the spider.
 * Struck: the legs let go, it tumbles off along the cut, dizzy, without the light, and the net parts and whips to the sides (thief-net.ts). Missed: he tears through the net, the spider swings aside with the light and laughs.
 */
import { Euler, Quaternion } from 'three';
import { CONTACT, FLAT, hold, kinOf, mood, PRESS } from '../thief-kin.ts';
import { DEW, MID, Net } from '../thief-net.ts';
import { clamp, DUST, hash, mix, PALE, rnd, smooth, V, WHITE, type P3, type Tone } from '../things-ink.ts';
import type { Frame, MakeActor, Thing } from './kit.ts';

/** How large the head is, and how much larger at first sight; true size from TRUE units on. */
const SIZE = 1.35, LARGE = 1.75, TRUE = 7, WHOLE = 22, GONE = 0.7, SEEN = 18, /** seconds in which it lets itself down into the net */ ENTER = 0.24, DROPS: readonly Tone[] = [WHITE, PALE];
/** Legs of the right side: spoke of the net the foot stands on, how far out (heads), knee (space of the head). */
const LEGS = [[1, 1.42, 0.92, 0.66], [0, 1.36, 1.02, 0.34], [11, 1.34, 0.86, 0.02]] as const, LEFT = [5, 6, 7] as const;
interface Web { net: Net; id: number; p: P3; size: number; alarm: number; /** seconds since it was struck or missed, -1 = it sits there */ s: number; cut: boolean; from: P3; rel: number; way: number; dir: P3; /** 0..1: small thieves come before it, so it sits higher */ lift: number; /** seconds until the blade is seen to cut (CONTACT), and its angle */ wait: number; degrees: number; /** as it was drawn last */ q: Quaternion; tall: number; glee: number; /** seconds since it was first drawn */ came: number }
const P = V(), A = V(), B = V(), C = V(), F = V(), EYE = V(), Q = new Quaternion(), QT = new Quaternion(), QK = new Quaternion(), ZZ = V(0, 0, 1), E = new Euler(0, 0, 0, 'YXZ'), MOOD = mood();

const make: MakeActor = async (kit) => {
  const kin = await kinOf(kit), pipe = kin.many.cable, drop = kin.many.drop;
  const webs: Web[] = [0, 1, 2].map(() => ({ net: new Net(), id: -1, p: V(), size: SIZE, alarm: 0, s: -1, cut: false, from: V(), rel: 0, way: 1, dir: V(), lift: 0, wait: 0, degrees: 0, q: new Quaternion(), tall: 1, glee: 0, came: 0 }));
  const of = (o: Thing) => { for (const w of webs) if (w.net.live && w.id === o.id) return w; let w = webs[0]; for (const x of webs) { if (!x.net.live) { w = x; break; } if (x.net.z < w.net.z) w = x; } w.net.begin(o.z, o.id % 50); w.id = o.id; w.s = -1; w.alarm = 0; w.lift = 0; w.wait = 0; w.glee = 0; w.came = 0; /* missed it goes to the left of the picture: the sword rests on the right */ w.way = 1; w.p.set(0, MID.y, o.z - 0.5); return w; };
  /** After kin.begin(). `net`: the feet stand on it; null = they thrash about. */
  const body = (f: Frame, net: Net | null, near: number, lit: number, far: number, wide: number, free = net ? 0 : 1) => {
    const c = f.t; kin.trunk(); kin.face(f, MOOD, EYE);
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? 1 : -1, n = i % 3, [spoke, out, kx, ky] = LEGS[n], w = Math.sin(c * (net && !free ? 3.1 : 29) + i * 2.1), tremble = near * 0.03 * Math.sin(c * 40 + i); kin.at(0.40 * s, 0.10 - 0.12 * n, 0.16, A);
      if (net && free < 1) { net.grip(s > 0 ? spoke : LEFT[n], (out + 0.05 * w) * wide, f.clock, near, C); kin.at((kx + 0.02 * w) * s, ky + 0.03 * w + tremble, -0.12, B); if (free > 0) { kin.at((0.86 + 0.10 * w) * s, 0.44 - 0.36 * n + 0.34 * w, -0.05 + 0.2 * Math.cos(c * 23 + i), F); B.lerp(F, free); kin.at((1.12 - 0.35 * w) * s, 0.05 - 0.55 * n + 0.55 * Math.sin(c * 29 + i * 2.1 - 0.9), 0.1 + 0.3 * w, F); C.lerp(F, free); } }
      else { kin.at((0.86 + 0.10 * w) * s, 0.44 - 0.36 * n + 0.34 * w, -0.05 + 0.2 * Math.cos(c * 23 + i), B); kin.at((1.12 - 0.35 * w) * s, 0.05 - 0.55 * n + 0.55 * Math.sin(c * 29 + i * 2.1 - 0.9), 0.1 + 0.3 * w, C); }
      F.lerpVectors(B, C, 0.55); if (net && free < 1) F.z -= 0.10 * wide * (1 - free); else F.addScaledVector(ZZ, 0.12 * wide * w); kin.bone(A, B, 1.12); kin.bone(B, F, 1.0); kin.bone(F, C, 0.72);
    }
    if (lit) { kin.hug(near * c * 40, far); kin.light(far, f.clock); } else for (const s of [-1, 1]) kin.reach(s, 0.80, -0.35 + 0.3 * Math.sin(c * 25 + s), -0.2, 0.4 * Math.sin(c * 31 + s));
  };
  const dewOff = (w: Web, f: Frame) => { if (w.net.state === 'whole') for (let i = 0; i < DEW; i += 2) if (w.net.dew(i, f.clock, 0, A)) kit.bits.one(A, rnd(-2, 2), rnd(0.5, 3), f.speed * 0.6, DROPS[i % 4 ? 1 : 0], 0.035, 0.4); };
  const goes = (w: Web, f: Frame) => { w.from.copy(w.p); w.rel = w.p.z - f.hero.z; w.s = 0; };
  /** CONTACT: net and spider at the same moment. */
  const strike = (w: Web, f: Frame) => { dewOff(w, f); goes(w, f); w.wait = 0; const a = w.degrees * Math.PI / 180, dx = -Math.cos(a); w.dir.set(dx, Math.sin(a), 0); w.way = Math.abs(dx) > 0.3 ? Math.sign(dx) : w.id % 2 ? 1 : -1; w.net.cut(w.degrees, clamp(f.hero.x, -1.7, 1.7), 1.3, kit.bits, f.speed); };
  const draw = (w: Web, f: Frame) => {
    if (w.wait > 0) { w.alarm = 1; w.wait -= f.dt; if (w.wait <= 0.002) strike(w, f); }
    const n = w.net, c = f.clock, t = f.t, sits = w.s < 0; n.step(f.g, f.hero); MOOD.laugh = 0; MOOD.dizzy = -1; MOOD.wow = 0; MOOD.seen = 1; EYE.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, w.p.z - 4));
    const dist = n.z - f.hero.z, away = clamp((dist - TRUE) / (WHOLE - TRUE)), swing = Math.sin(t * 2.3); w.came += f.dt; const into = w.came < ENTER ? 1 - (1 - w.came / ENTER) ** 2 : 1, /* close to him it draws itself up, so that he does not cover its light */ rise = 0.42 * smooth(dist, 7, 4); n.grown = into; n.pull.set(0.06 * swing, 0.6 * rise - 0.16 - 0.05 * Math.sin(t * 3.7), 0.05);
    kin.begin('spider', f, P.set(0, 0, 0), Q.identity(), 1, 1, 0, w.id); n.draw(pipe, f.camera.position, c, w.alarm * 0.6);
    for (let i = 0; i < DEW; i++) if (n.dew(i, c, w.alarm * 0.6, A)) { const r = (0.040 + 0.016 * hash(i, 3)) * (1 + 0.03 * Math.max(0, dist)) * into; A.y -= r * 1.2; drop.put(A, QK, r); }
    if (sits) {
      // the blade has not come: it lets go, slips aside and up before him, and the net catches him; the rules may still wait for a late blade
      const free = Math.max(smooth(dist, 1.7, 0.3), 1 - smooth(into, 0.6, 1)), by = smooth(dist, 1.5, -0.7), glee = w.glee = w.wait > 0 ? 0 : 0.75 * smooth(dist, -0.2, -1.6); if (dist < 0.3 && n.state === 'whole' && w.wait <= 0) { dewOff(w, f); n.tear(f.hero, kit.bits, f.speed); }
      let small = 0; for (const x of f.v.things) if (x.kind === 'bug' && x.z < n.z && (x.state === 'coming' || x.state === 'near')) small = 1; w.lift += (small - w.lift) * (1 - Math.exp(-f.g * 4)); const size = w.size = SIZE * mix(1, LARGE, away), late = dist - SEEN; P.set(0.05 * swing, MID.y + 0.18 + (0.75 + 1.8 * w.lift) * away + rise + 0.06 * Math.sin(t * 3.7), f.hero.z + hold(dist - 0.55 * size, 2.2, 1.35)); if (by > 0) { P.x = mix(P.x, f.hero.x + w.way * 2.0, by); P.y += 1.2 * by; } if (into < 1) P.y += 4.2 * (1 - into); w.p.copy(P); MOOD.alarm = w.alarm * (1 - glee / 0.75); MOOD.laugh = glee; MOOD.seen = 1 - smooth(late, 0, 1.6); MOOD.wow = smooth(late, 0.8, 0) * smooth(late, -4, -2) * (1 - w.alarm);
      Q.setFromEuler(E.set(mix(-0.1, 0.1, w.alarm), (P.x - f.hero.x) / Math.max(3, dist) * 0.6, 0.08 * Math.sin(t * 2.9) + 0.06 * w.alarm * Math.sin(t * 41))); kin.hush(f, P, size * 1.3, size * 1.1, smooth(away, 0.1, 0.6) * into, 0.5); const g = size * mix(0.35, 1, into);
      if (into < 1) pipe.put(A.copy(P), QK, 0.06 * (1 - into) ** 0.35, 9);
      const breath = Math.sin(t * 4.2); kin.begin('spider', f, P, Q, g * (1 + 0.018 * breath), g * (w.tall = 1 - 0.025 * breath + 0.06 * w.alarm), 1, w.id); w.q.copy(Q); body(f, n, w.alarm, 1, away, g, free); kit.shade(P.x, P.z, 1.2 * g, 0.7 * g, Math.max(0, P.y - 1), 0.6 * into); return;
    }
    w.s += w.cut && w.s < FLAT ? f.dt : f.g; const s = w.s, u = clamp(s / GONE); if (s >= GONE) return; MOOD.alarm = 0; EYE.copy(f.camera.position);
    if (w.cut) {
      const e = Math.max(0, s - FLAT), press = s < FLAT ? mix(0.88, PRESS, smooth(s, 0, 0.025)) : 1 - 0.24 * Math.exp(-e * 10) * Math.cos(e * 40), k = w.size * (1 - 0.6 * smooth(u, 0.6, 1)); P.set(w.from.x + w.way * 9 * e, w.from.y + 5 * e + 13 * e * e, f.hero.z + w.rel + 2 * e); Q.setFromEuler(E.set(0.2, w.way * 0.3, 0)).premultiply(QT.setFromAxisAngle(ZZ, -w.way * e * 12)); MOOD.dizzy = s;
      kin.begin('spider', f, P, Q, k, k, 0, w.id); kin.press(C.copy(w.dir), press); if (s < FLAT) kin.flash = 0.30 * (1 - s / FLAT); body(f, null, 0, 0, 0, k); if (f.g > 0 && s > FLAT && s < 0.4 && Math.random() < f.g * 30) kit.bits.puff(P, rnd(-0.5, 0.5), rnd(-0.5, 0.5), f.speed * 0.4, DUST, 0.3, 0.35);
    } else {
      /* aside and up before him, so that the laugh is seen, then away over the roofs */ const v = smooth(u, 0, 0.35), up = smooth(u, 0.6, 1), ha = Math.abs(Math.sin(s * 19)); P.set(mix(w.from.x, f.hero.x + w.way * 2.1, v), w.from.y + 1.3 * v + 7.5 * up + 0.12 * ha, f.hero.z + w.rel + 4 * v); const b = smooth(s, 0, 0.14); MOOD.laugh = mix(w.glee, 1, b); MOOD.alarm = w.alarm * (1 - w.glee / 0.75) * (1 - b); EYE.lerpVectors(A.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, w.p.z - 4)), f.camera.position, b); Q.setFromEuler(E.set(0.12 * ha, w.way * 0.6 * v, w.way * 0.25 * Math.sin(s * 14))); Q.copy(QT.copy(w.q).slerp(Q, b));
      kin.begin('spider', f, P, Q, w.size, w.size * mix(w.tall, 1 + 0.07 * ha, b), 1, w.id); body(f, null, 0, 1, 0, w.size);
    }
    kit.shade(P.x, P.z, 1.2 * w.size, 0.7 * w.size, Math.max(0, P.y - 1), 0.6);
  };
  return {
    kinds: ['spider'],
    draw(o, f) {
      const w = of(o); w.alarm += ((o.state === 'near' ? 1 : 0) - w.alarm) * (1 - Math.exp(-f.g * 16)); if (w.s >= 0 || w.wait > 0 || o.state === 'coming' || o.state === 'near') return;
      w.cut = o.state === 'cut'; if (w.cut) { w.wait = CONTACT + f.dt; w.degrees = o.degrees; } else { if (w.net.state === 'whole') { dewOff(w, f); w.net.tear(f.hero, kit.bits, f.speed); } w.net.stay(); goes(w, f); }
    },
    after(f) { for (const w of webs) if (w.net.live) { if (!(w.s >= 0 && w.s < GONE) && w.net.z < (f.v.at === 'run' ? f.camera.position.z - 3 : f.hero.z - 12)) { w.net.live = false; continue; } draw(w, f); } },
    reset() { for (const w of webs) w.net.live = false; },
  };
};
export default make;
