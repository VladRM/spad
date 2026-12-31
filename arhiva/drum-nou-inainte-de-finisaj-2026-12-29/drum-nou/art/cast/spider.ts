/**
 * 'spider': a big spider in the middle of its net over the road, face and stolen light to him. The net is thin and dark, only what it sits in; the one to strike is the spider.
 * Struck: it tumbles off along the cut, dizzy, without the light, and the net parts and whips to the sides (things-net.ts). Missed: he tears through the net, the spider swings aside with the light and laughs.
 */
import { Euler, Quaternion } from 'three';
import { CORAL, HOTRED, kinOf, LAMP, WINE, type Mood } from '../thief-kin.ts';
import { MID, Net } from '../things-net.ts';
import { clamp, mix, PALE, rnd, smooth, V, WHITE, type P3, type Tone } from '../things-ink.ts';
import type { Many } from '../things-solid.ts';
import type { Frame, MakeActor, Thing } from './kit.ts';

/** How large the head is, and how much larger at first sight; true size from TRUE units on. */
const SIZE = 1.35, LARGE = 1.75, TRUE = 7, WHOLE = 22, GONE = 0.7, SPARKS: readonly Tone[] = [WHITE, PALE, CORAL];
interface Web { net: Net; id: number; p: P3; size: number; alarm: number; /** seconds since it was struck or missed, -1 = it sits there */ s: number; cut: boolean; from: P3; rel: number; way: number; vy: number }
const P = V(), L = V(), A = V(), B = V(), C = V(), EYE = V(), Q = new Quaternion(), QT = new Quaternion(), QK = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), MOOD: Mood = { alarm: 0, laugh: 0, dizzy: -1 }, ROPE: Tone = [0.6, 0.55, 0.8];

const make: MakeActor = async (kit) => {
  const kin = kinOf(kit), m = await kit.load('drum/cast-spider'), pipe = kit.shape(m, 'cable', 900), knot = kit.shape(m, 'knot', 24);
  /** The net as Net draws it, only thinner and darker: it stays behind the spider. */
  const thread = { put: (p: P3, q: Quaternion, wide: number, long: number) => pipe.put(p, q, wide * 0.55, long), light: (i: number, a: number, b = 0, c = 0, d = 0) => pipe.light(i, a * 0.5, b, c, d), color: (i: number, c: Tone, k: number) => pipe.color(i, c, k * 0.7) } as unknown as Many;
  const webs: Web[] = [0, 1, 2].map(() => ({ net: new Net(), id: -1, p: V(), size: SIZE, alarm: 0, s: -1, cut: false, from: V(), rel: 0, way: 1, vy: 0 }));
  const of = (o: Thing) => { for (const w of webs) if (w.net.live && w.id === o.id) return w; let w = webs[0]; for (const x of webs) { if (!x.net.live) { w = x; break; } if (x.net.z < w.net.z) w = x; } w.net.begin(o.z, o.id % 50); w.id = o.id; w.s = -1; w.alarm = 0; w.p.set(0, MID.y, o.z - 0.5); return w; };
  /** At P, turned Q. `hold` 1 = the feet stand on the net, 0 = they thrash about. */
  const body = (f: Frame, wide: number, tall: number, hold: number, light: number, far: number, seed: number) => {
    const c = f.t; kin.head('spider', f, P, Q, wide, tall, EYE, MOOD, light);
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1, n = i % 3 - 1, w = Math.sin(c * mix(27, 6, hold) + i * 2.1), step = w * mix(0.3, 0.1, hold) + MOOD.alarm * 0.06 * Math.sin(c * 40 + i);
      kin.at(0.4 * s, 0.08 + 0.12 * n, 0.12, P, Q, wide, tall, A); kin.at((0.82 - 0.06 * Math.abs(n)) * s, 0.42 + 0.34 * n + step, 0.02, P, Q, wide, tall, B); kin.at((1.12 - 0.12 * Math.abs(n)) * s, -0.12 + 0.62 * n + step * 1.4, 0.2, P, Q, wide, tall, C); kin.limb(A, B, C, 1.35 * wide, HOTRED, WINE);
    }
    if (light) { kin.at(LAMP.x, LAMP.y, LAMP.z, P, Q, wide, tall, L); kin.hug(P, Q, wide, tall, L); kin.light(L, Q, wide * 0.95, far, f.clock, seed); }
    kit.shade(P.x, P.z, 1.2 * wide, 0.7 * wide, Math.max(0, P.y - 1), 0.6);
  };
  const draw = (w: Web, f: Frame) => {
    const n = w.net, whole = n.state === 'whole', c = f.clock; n.step(f.g, f.hero); n.draw(thread, f.camera.position, c, w.alarm * 0.6, 1, whole ? 0.8 : 0.3);
    for (let i = 0; i < 6; i++) { n.knotAt(i, A); if (whole) n.breathe(A, c, 0); knot.color(knot.put(A, QK, 0.09), ROPE); }
    MOOD.laugh = 0; MOOD.dizzy = -1; EYE.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, w.p.z - 4));
    if (w.s < 0) {
      const dist = n.z - f.hero.z, away = clamp((dist - TRUE) / (WHOLE - TRUE)), size = w.size = SIZE * mix(1, LARGE, away), t = f.t; P.set(0.05 * Math.sin(t * 2.3), MID.y + 0.18 + 0.75 * away + 0.06 * Math.sin(t * 3.7), n.z - 0.55 * size); w.p.copy(P); MOOD.alarm = w.alarm;
      Q.setFromEuler(E.set(mix(-0.1, 0.1, w.alarm), (P.x - f.hero.x) / Math.max(3, dist) * 0.6, 0.1 * Math.sin(t * 2.9) + 0.06 * w.alarm * Math.sin(t * 41))); kit.hush(P, size * 1.3, size * 1.1, smooth(away, 0.1, 0.6), 0.5); body(f, size, size * (1 + 0.03 * Math.sin(t * 8) + 0.06 * w.alarm), 1, 1, away, w.id);
      return;
    }
    w.s += f.g; const s = w.s, u = clamp(s / GONE); if (s >= GONE) return; MOOD.alarm = 0; EYE.copy(f.camera.position);
    if (w.cut) {
      const t = Math.max(0, s - 0.06), flat = s < 0.06 ? 0.55 : 1 + 0.25 * Math.exp(-t * 9) * Math.cos(t * 40), k = w.size * (1 - 0.5 * smooth(u, 0.5, 1)); A.set(w.from.x, w.from.y - 0.6 * w.size, f.hero.z + w.rel - 0.4); kin.flash(A, s); P.set(w.from.x + w.way * 9.5 * t, w.from.y + w.vy * t - 3 * t * t, f.hero.z + w.rel + 8 * t);
      Q.setFromEuler(E.set(-t * 3, 0, 0)).premultiply(QT.setFromAxisAngle(C.set(0, 0, 1), -w.way * t * 12)); MOOD.dizzy = s; body(f, k / Math.sqrt(flat), k * flat, 0, 0, 0, w.id); if (f.g > 0 && Math.random() < f.g * 40) kit.bits.puff(P, rnd(-0.5, 0.5), rnd(-0.5, 0.5), f.speed * 0.4, PALE, 0.28, 0.35);
    } else {
      /* aside and up before him, so that the laugh is seen, then away over the roofs */ const v = smooth(u, 0, 0.35), up = smooth(u, 0.6, 1), ha = Math.abs(Math.sin(s * 19)); P.set(mix(w.from.x, f.hero.x + w.way * 2.9, v), w.from.y + 1.3 * v + 5 * up + 0.12 * ha, f.hero.z + w.rel + 4 * v); MOOD.laugh = 1; Q.setFromEuler(E.set(0.12 * ha, w.way * 0.6 * v, w.way * 0.25 * Math.sin(s * 14))); body(f, w.size, w.size * (1 + 0.07 * ha), 0, 1, 0, w.id);
    }
  };
  return {
    kinds: ['spider'],
    draw(o, f) {
      const w = of(o); w.alarm += ((o.state === 'near' ? 1 : 0) - w.alarm) * (1 - Math.exp(-f.g * 16)); if (w.s >= 0 || o.state === 'coming' || o.state === 'near') return;
      w.s = 0; w.cut = o.state === 'cut'; w.from.copy(w.p); w.rel = w.p.z - f.hero.z; const x = clamp(f.hero.x, -1.7, 1.7);
      if (w.cut) { const a = o.degrees * Math.PI / 180, dx = -Math.cos(a); w.way = Math.abs(dx) > 0.3 ? Math.sign(dx) : o.id % 2 ? 1 : -1; w.vy = 6 + 3 * Math.sin(a); w.net.cut(o.degrees, x, 1.3, kit.bits, f.speed); kin.at(LAMP.x, LAMP.y, LAMP.z, w.p, Q.identity(), w.size, w.size, L); kit.bits.burst(L, 12, SPARKS, 5, 1.5, f.speed * 0.8, 0.07, 0.4); }
      else { w.way = o.id % 2 ? 1 : -1; w.net.tear(f.hero, kit.bits, f.speed); }
    },
    after(f) { for (const w of webs) if (w.net.live) { if (w.net.z < (f.v.at === 'run' ? f.camera.position.z - 3 : f.hero.z - 12)) { w.net.live = false; continue; } draw(w, f); } },
    reset() { for (const w of webs) w.net.live = false; },
  };
};
export default make;
