/**
 * 'pup': the baby dragons, one swing each: crimson and round (skin 0), violet and slim, all ears (skin 1).
 * They come straight at him, face first, wings beating. At first each has eyes only for its piece of the stolen sun; then it notices the hero, and grins; close to the blade it sees what is coming ("oh no").
 * Struck: pressed flat along the cut, then head over heels, like a top or like a cartwheel over the balustrade and down into the clouds, dizzy, empty-handed, a thread of smoke behind him; the light goes to its lamp by itself (view). With the burning sword: a puff of golden fire, too. Not struck: past the camera, laughing, light and all.
 * They climb up from behind the balustrade (or tumble out from behind the great dragon). Far away they fly higher and further apart, true place from TRUE units on; their size is always the same. After src/drum-nou/art/cast/bug.ts.
 */
import { Euler, Quaternion } from 'three';
import { clamp, DUST, GOLD, hash, HOT, Ink, mix, rnd, smooth, V, type P3, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { LANDS, LANE } from '../../types.ts';
import { CONTACT, FLAT, hold, kinOf, mood, PRESS, sweep } from '../things-kin.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

/** units; how much higher the far ones hang, so that a streak is a stair and not one heap; from SEEN units on he looks at the hero */
const TRUE = 7, WHOLE = 22, SPREAD = 0.6, STAIR = 1.1, SIZE = 1.12, UP = 0.26, SEEN = 17, /** seconds a struck one is seen, a missed one */ GONE = 0.95, OUT = 0.58, FEW = ['pup0', 'pup1'] as const;
const whoOf = (o: Thing): (typeof FEW)[number] => FEW[o.skin ? 1 : 0];
/** Each one's own way to fly: wing beats (radians a second), bob (how far), roll, how far he leans. */
const FLIGHT = { pup0: { beat: 17, far: 0.10, roll: 0.10, lean: -0.08 }, pup1: { beat: 13, far: 0.12, roll: 0.13, lean: -0.14 } } as const;
/** ox, oy: how he makes room for the ones before him (room()); born: seconds since he tumbled out from behind the great dragon, 9 = he came by himself. */
interface Mind { gone: boolean; alarm: number; p: P3; ox: number; oy: number; /** 0..1: somebody is close in front of him */ dark: number; fresh: boolean; born: number; /** seconds since he was first drawn */ came: number; /** by the great dragon */ thrown: boolean; /** as he was drawn last, for whoever goes on from there */ q: Quaternion; sx: number; sy: number; tall: number; glee: number; side: number }
/** One who is seen: his place and half his size as the camera sees them. */
interface Seen { o: Thing | null; m: Mind | null; dist: number; x: number; y: number; w: number; h: number; top: number }
const WIDE = 0.98, TOP = 1.0, BIRTH = 0.3, /** seconds in which one who comes by himself climbs over the balustrade; where he begins */ ENTER = 0.5, RAIL = 4.5, BELOW = -1.3;
/** Struck or missed, he lives on by himself. */
interface Flyer { on: boolean; cut: boolean; s: number; from: P3; rel: number; way: number; q: Quaternion; sx: number; sy: number; tall: number; glee: number; alarm: number; dir: P3; exit: number; hit: boolean; smoke: number; burnt: boolean; who: (typeof FEW)[number]; seed: number }
const SMOKE: Tone = [0.42, 0.34, 0.44], SPARKS: readonly Tone[] = [HOT, GOLD];
const P = V(), A = V(), B = V(), C = V(), EYE = V(), Q = new Quaternion(), QT = new Quaternion(), ZZ = V(0, 0, 1), YY = V(0, 1, 0), XX = V(1, 0, 0), E = new Euler(0, 0, 0, 'YXZ'), MOOD = mood();

const boss = (f: Frame) => { for (const x of f.v.things) if (x.kind === 'dragon') return x; return null; };
/** Thrown by the great dragon the rules lead them slowly from him into their lanes; two of them would be one heap so long: they are seen in their lanes at once. */
const laneOf = (o: Thing, m: Mind) => (m.thrown && o.k < LANDS ? mix(-o.places[0] * LANE, o.x, smooth(o.k, LANDS * 0.6, LANDS)) : o.x);
const awayOf = (dist: number) => clamp((dist - TRUE) / (WHOLE - TRUE));

const make: MakeActor = async (kit) => {
  const kin = await kinOf(kit), minds = new Memory<Mind>(() => ({ gone: false, alarm: 0, p: V(), ox: 0, oy: 0, dark: 0, fresh: true, born: 9, came: 0, thrown: false, q: new Quaternion(), sx: 0, sy: 0, tall: 1, glee: 0, side: 1 }), (m, o, f) => {
    m.gone = false; m.alarm = 0; m.p.set(o.x, o.y, o.z); m.ox = m.oy = 0; m.dark = 0; m.fresh = true; m.born = 9; m.came = 0; m.thrown = false; m.glee = 0; m.side = 1;
    const T = boss(f); if (T && o.k < 0.1 && Math.abs(o.z - T.z) < 3.5) { let before = 0; for (const x of f.v.things) if (x.kind === 'pup' && x.group === o.group && x.id < o.id) before++; m.thrown = true; m.born = -0.05 * before; }
  });
  const seen: Seen[] = Array.from({ length: 14 }, () => ({ o: null, m: null, dist: 0, x: 0, y: 0, w: 0, h: 0, top: 0 })); let count = 0, roomAt = -1;
  const flyers: Flyer[] = Array.from({ length: 12 }, () => ({ on: false, cut: false, s: 0, from: V(), rel: 0, way: 1, q: new Quaternion(), sx: 0, sy: 0, tall: 1, glee: 0, alarm: 0, dir: V(), exit: 0, hit: false, smoke: 0, burnt: false, who: 'pup0', seed: 0 }));

  /** Once a picture: a streak must never look like one clump. The nearest stays where he is; whoever is behind him moves up or a little aside until there is air between them on the screen. Only the picture: in reach of the sword everybody is in his true place. */
  const room = (f: Frame) => {
    roomAt = f.clock; count = 0; const e = f.camera.position; for (const o of f.v.things) { if (o.kind !== 'pup' || (o.state !== 'coming' && o.state !== 'near') || count >= seen.length) continue; const m = minds.of(o, f); if (m.gone || m.born < 0) continue; let i = count++; const s = seen[i]; for (; i > 0 && seen[i - 1].dist > o.z - f.hero.z; i--) seen[i] = seen[i - 1]; seen[i] = s; s.o = o; s.m = m; s.dist = o.z - f.hero.z; }
    for (let i = 0; i < count; i++) {
      const s = seen[i], o = s.o!, m = s.m!, away = awayOf(s.dist), d = Math.max(3, o.z - e.z), at = laneOf(o, m), x0 = at * (1 + SPREAD * away), y0 = o.y + UP + STAIR * away, near = smooth(s.dist, 4.6, 8), most = near * (2.0 + 2.4 * away), side = near * (0.55 + 0.45 * away), far = near * (0.9 + 0.9 * away); let ox = 0, oy = 0, dark = 0; s.w = WIDE * SIZE / d; s.h = 1.05 * SIZE / d; s.top = TOP * SIZE / d;
      for (let turn = 0; turn < 2; turn++) for (let j = 0; j < i; j++) { const n = seen[j], dx = (x0 + ox - e.x) / d - n.x, dy = (y0 + oy - e.y) / d - n.y, gx = (s.w + n.w) * (Math.abs(at - laneOf(n.o!, n.m!)) > 0.6 ? 1.05 : 1.3) - Math.abs(dx), gy = (s.h + n.top) * 1.12 - dy; if (gx <= 0 || gy <= 0) continue; const way = Math.abs(dx) > 0.012 ? Math.sign(dx) : o.id % 2 ? 1 : -1; if (gx * d <= side && gx < gy * 1.4) ox = clamp(ox + way * gx * d, -far, far); else { const lack = oy + gy * d - most; oy = Math.min(most, oy + gy * d); /* no room above: towards the middle of the road */ ox = lack > 0.2 ? clamp(ox - Math.sign(o.x || -way) * gx * d, -far, far) : clamp(ox + way * gx * d * 0.75, -side, side); } }
      for (let j = 0; j < i; j++) { const n = seen[j], dx = Math.abs((x0 + ox - e.x) / d - n.x), dy = (y0 + oy - e.y) / d - n.y; dark = Math.max(dark, smooth((s.w + n.w) * 2.0 - dx, 0, s.w) * smooth((s.h + n.top) * 1.8 - dy, 0, s.h)); }
      const q = m.fresh ? 1 : 1 - Math.exp(-f.g * 7); m.fresh = false; m.ox += (ox - m.ox) * q; m.oy += (oy - m.oy) * q; m.dark += (dark * near - m.dark) * q; s.x = (x0 + m.ox - e.x) / d; s.y = (y0 + m.oy - e.y) / d;
    }
  };
  /** All of him, after kin.begin(). `kick`: how wildly arms, legs and wings go; `lit` 1 = he has the light. */
  const body = (f: Frame, who: (typeof FEW)[number], seed: number, kick: number, lit: number, far: number, sx: number, grown = 1) => {
    const t = f.t, w = Math.sin(t * mix(FLIGHT[who].beat, 34, kick) + seed); kin.trunk(); kin.face(f, MOOD, EYE);
    // down fast, up folded a little: he rows through the air
    kin.wings(0.30 + mix(0.48, 0.62, kick) * w, 0.16 + 0.16 * Math.cos(t * FLIGHT[who].beat + seed)); kin.legs(t, kick, sx);
    if (lit) { kin.hug(kick * t * 40, far); kin.light(far, f.clock, grown); } else for (const s of [-1, 1]) { const g = Math.sin(t * 27 + s * 1.3 + seed), h = Math.cos(t * 23 + s); kin.reach(s, 0.74, -0.22 + 0.30 * g, -0.16 + 0.2 * h, 0.5 + 0.7 * g); }
  };
  /** How much air there is on the screen between the others and the way out to `way`. */
  const air = (o: Thing, p: P3, way: number, f: Frame) => { const e = f.camera.position, d = Math.max(3, p.z - e.z); let least = 9; for (let i = 0; i < count; i++) { const n = seen[i]; if (n.o === o) continue; for (let t = 0.06; t < 0.42; t += 0.06) { const x = p.x + way * 10 * t, y = p.y + 5 * t - 9 * t * t; least = Math.min(least, Math.hypot(((x - e.x) / d - n.x) / (n.w + 0.8 / d), ((y - e.y) / d - n.y) / (n.h + 0.9 / d))); } } return least; };
  const leave = (o: Thing, m: Mind, f: Frame) => {
    m.gone = true; const r = flyers.find((x) => !x.on) ?? flyers[0]; r.on = true; r.cut = o.state === 'cut'; r.s = r.cut ? -CONTACT - f.dt : 0; r.q.copy(m.q); r.sx = m.sx; r.sy = m.sy; r.tall = m.tall; r.glee = m.glee; r.alarm = m.alarm * (1 - m.glee / 0.75); r.hit = false; r.smoke = 0; r.burnt = f.v.hero.fire > 0; r.from.copy(m.p); r.rel = m.p.z - f.hero.z; r.who = whoOf(o); r.seed = o.id * 1.7; r.exit = (o.id * 2 + (o.skin ?? 0)) % 3;
    // out on his own side; from the middle to where there is more air
    const a = o.degrees * Math.PI / 180, x = -Math.cos(a), side = Math.abs(o.x) > 0.6 ? Math.sign(o.x) : Math.abs(x) > 0.3 ? Math.sign(x) : o.id % 2 ? 1 : -1; r.dir.set(x, Math.sin(a), 0); r.way = r.cut ? side : o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : side; if (r.cut && Math.abs(o.x) <= 0.6 && air(o, m.p, -r.way, f) > air(o, m.p, r.way, f) + 0.2) r.way = -r.way;
  };
  /** What flies off him at the blow: sparks, a few of his plates, dust; with the burning sword a breath of golden fire. */
  const burst = (r: Flyer, f: Frame) => {
    if (f.g <= 0 && f.dt <= 0) return; const on = f.speed * 0.6; kit.bits.burst(P, 9, SPARKS, 5, 1.5, on, 0.05, 0.4); kit.chips.burst(P, 4, r.who === 'pup0' ? [0.73, 0.05, 0.10] : [0.20, 0.09, 0.74], 4.2, 3, on, 0.12, 0.7, 0); for (let i = 0; i < 3; i++) kit.bits.puff(P, r.way * rnd(1, 4) + rnd(-1, 1), rnd(-0.5, 1.5), on + rnd(-1, 1), DUST, rnd(0.2, 0.34), rnd(0.25, 0.4));
    if (r.burnt) { kit.bits.burst(P, 16, [HOT, GOLD, FLAME], 6, 3, on, 0.09, 0.55, -2, 3); for (let i = 0; i < 7; i++) kit.bits.puff(A.copy(P).add(B.set(rnd(-0.5, 0.5), rnd(-0.6, 0.5), rnd(-0.2, 0.2))), rnd(-2, 2), rnd(1, 3.5), on, i % 2 ? GOLD : FLAME, rnd(0.35, 0.6), rnd(0.3, 0.5)); }
  };
  const fly = (r: Flyer, f: Frame) => {
    /* until he is off the blade real time counts: the rules hold their breath at the blow */ r.s += !r.cut || r.s < FLAT ? f.dt : f.g; const s = r.s, way = r.way, z0 = f.hero.z + r.rel; if (s >= GONE) { r.on = false; return; } MOOD.alarm = 0; MOOD.laugh = 0; MOOD.wow = 0; MOOD.seen = 1; EYE.copy(f.camera.position);
    if (r.cut) {
      const t = Math.max(0, s - FLAT), x0 = r.from.x, y0 = r.from.y, k = SIZE, z = z0 + 2.4 * t, dir = C.copy(r.dir); let press = 1, sx = -way * 0.9, sy = -0.9; P.set(x0, y0, z); Q.identity();
      if (s < -0.002) { MOOD.dizzy = -1; MOOD.alarm = 1; kin.begin(r.who, P, Q.setFromEuler(E.set(0.16, 0, 0)), k, k * 1.06, 1, r.seed); body(f, r.who, r.seed, 1, 1, 0, 0); kit.shade(P.x, P.z, 0.75 * k, 0.6 * k, Math.max(0, P.y - 1), 0.6); return; }
      MOOD.dizzy = s; if (!r.hit) { r.hit = true; burst(r, f); }
      if (s < FLAT) { press = mix(0.88, PRESS, smooth(s, 0, 0.025)); Q.setFromAxisAngle(ZZ, -way * s * 4); P.x += way * s * 3; }
      else {
        press = 1 - 0.24 * Math.exp(-t * 12) * Math.cos(t * 44);
        // over the balustrade on his side and down into the clouds: the same arc for all, each turns in his own way
        const go = Math.max(2.6, 5.6 - way * x0); P.set(x0 + way * go * (1 - Math.exp(-t * 3.2)) * 1.12, y0 + 6.4 * t - 12.5 * t * t, z);
        if (r.exit === 0) Q.setFromAxisAngle(ZZ, -way * t * 15); // a cartwheel
        else if (r.exit === 1) { Q.setFromAxisAngle(ZZ, -way * (0.25 + 0.25 * Math.sin(t * 17))).multiply(QT.setFromAxisAngle(YY, way * (t * 24 - 6 * t * t))); dir.copy(YY); sx = Math.cos(t * 24) * 1.2; } // like a top
        else Q.setFromAxisAngle(ZZ, -way * t * 5).multiply(QT.setFromAxisAngle(XX, t * 13)); // head over heels
        if (f.g > 0 && (r.smoke += f.g) > 0.035 && t > 0.05) { r.smoke = 0; kit.bits.puff(A.copy(P), rnd(-0.3, 0.3), rnd(0.2, 0.8), 0, r.burnt && Math.random() < 0.5 ? FLAME : SMOKE, rnd(0.2, 0.3), rnd(0.4, 0.6)); }
      }
      kin.begin(r.who, P, Q, k, k, 0, r.seed, sx, sy); kin.press(dir, press); kin.flash = s < FLAT ? 0.30 * (1 - s / FLAT) : 0; body(f, r.who, r.seed, 1, 0, 0, sx); if (Math.abs(P.x) > 3.3) return;
    } else {
      // on past him and the lens, at the side, shaking with laughter
      const w = smooth(s, 0, 0.19), ha = Math.abs(Math.sin(s * 19)), e = clamp(s / OUT); if (e >= 1) { r.on = false; return; } sweep(P, A.set(r.from.x, r.from.y + 0.6 * w, z0), f, way, e, SIZE * 1.45, 3.6); P.y += 0.12 * ha; /* on from exactly how he was drawn last */ const b = smooth(s, 0, 0.14); Q.setFromEuler(E.set(0.16 * ha, way * 0.7 * w, way * 0.28 * Math.sin(s * 14))); Q.copy(QT.copy(r.q).slerp(Q, b)); MOOD.laugh = mix(r.glee, 1, b); MOOD.alarm = r.alarm * (1 - b); MOOD.dizzy = -1; EYE.lerpVectors(B.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, P.z - 3.5)), f.camera.position, b); const sx = mix(r.sx, -way * 0.8 * w, b), sy = mix(r.sy, 0.8, b);
      kin.begin(r.who, P, Q, SIZE, SIZE * mix(r.tall, 1 + 0.07 * ha, b), 1, r.seed, sx, sy); body(f, r.who, r.seed, mix(r.alarm, 0.3, b), 1, 0, sx);
    }
    kit.shade(P.x, P.z, 0.75 * SIZE, 0.6 * SIZE, Math.max(0, P.y - 1), 0.6);
  };
  return {
    kinds: ['pup'],
    draw(o, f) {
      if (roomAt !== f.clock) room(f); const m = minds.of(o, f); if (m.gone) return; if (o.state !== 'coming' && o.state !== 'near') { leave(o, m, f); return; }
      if (m.born < 9) { m.born += f.dt; if (m.born < 0) return; if (m.born > BIRTH + 0.15) m.born = 9; }
      const who = whoOf(o), fl = FLIGHT[who], dist = o.z - f.hero.z, away = awayOf(dist), seed = o.id * 1.7, near = o.state === 'near' ? 1 : 0, size = SIZE; m.alarm += (near - m.alarm) * (1 - Math.exp(-f.g * 16));
      const ph = f.t * fl.beat + seed, pw = f.t * 2.6 + seed, bob = -Math.cos(ph) * fl.far * 0.6 * size + 0.05 * Math.sin(f.t * 3.3 + seed), weave = Math.sin(pw) * 0.16 * smooth(away, 0, 0.3); P.set(laneOf(o, m) * (1 + SPREAD * away) + weave + m.ox, o.y + UP + STAIR * away + bob + m.oy, f.hero.z + hold(dist, 2, 1.3) + m.alarm * 0.12);
      // past the touch, while the rules still wait for a late blade: at the hero's side, where both are seen; and he begins to understand that he got away
      const by = smooth(dist, 1.2, -0.8); if (dist > 1) m.side = Math.sign(o.x - f.hero.x) || (o.id % 2 ? 1 : -1); if (Math.abs(o.x - f.hero.x) < 0.4 && dist > 1) m.side = o.id % 2 ? 1 : -1; if (by > 0) { P.x = mix(P.x, f.hero.x + m.side * Math.max(1.5, m.side * (P.x - f.hero.x)), by); P.y += 0.35 * by; }
      // the blade was not there in time: on the side of the resting sword he keeps clear of it, further out and higher
      if (m.side < 0) { const off = smooth(dist, 0.6, -1); P.x -= 0.85 * off; P.y += 1.0 * off; } m.glee = 0.75 * smooth(dist, -0.4, -2);
      // one of those the great dragon loses: he tumbles out from behind him, never between the hero and the blow
      const T = m.born < 9 ? boss(f) : null, out = T ? smooth(m.born, 0, BIRTH) : 1; if (T) { P.z = Math.max(P.z, f.hero.z + 5); P.lerpVectors(A.set(T.x, T.y + 0.6, Math.max(T.z, f.hero.z + 4) + 1.6), P, 1 - (1 - clamp(m.born / BIRTH)) ** 2.5); }
      // one who comes by himself is not simply there: he climbs up from the clouds behind the balustrade of his side and darts over it into his place
      if (m.thrown) m.came = 9; else m.came += f.dt; const into = clamp(m.came / ENTER); if (into < 1) { const from = Math.sign(o.x) || (o.id % 2 ? 1 : -1), u = smooth(into, 0.25, 1), h = 1 - (1 - into) ** 3; P.x = mix(from * RAIL, P.x, u); P.y = mix(BELOW, P.y, h) + 0.7 * Math.sin(Math.PI * into); } m.p.copy(P);
      // forward, his face to the hero; near the blade he leans back from it
      const yaw = Math.atan2(P.x - f.hero.x, Math.max(2, dist)) * 0.7, sx = -0.7 * Math.cos(pw) + 0.5 * hash(o.id, 5), sy = -0.5 * Math.sin(ph) - 0.5 * m.alarm, roll = fl.roll * Math.sin(f.t * 4.1 + seed) - 0.10 * Math.cos(pw) + 0.05 * hash(o.id, 2) + 0.07 * m.alarm * Math.sin(f.t * 43); Q.setFromEuler(E.set(mix(fl.lean, 0.16, m.alarm), yaw, roll)); EYE.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, P.z - 3.5));
      const late = dist - SEEN - 2 * hash(o.id, 7); MOOD.alarm = m.alarm * (1 - m.glee / 0.75); MOOD.laugh = m.glee; MOOD.dizzy = -1; MOOD.seen = 1 - smooth(late, 0, 1.6); MOOD.wow = smooth(late, 0.8, 0) * smooth(late, -4, -2) * (1 - m.alarm);
      const tall = size * (1 - 0.025 * Math.sin(ph) + 0.08 * m.alarm + 0.07 * MOOD.wow); kin.hush(f, P, size * 1.1, size * 1.1, smooth(away, 0.1, 0.6) * into * out, 0.32); if (into < 1) Q.premultiply(QT.setFromAxisAngle(ZZ, 0.45 * (1 - into) * (Math.sign(o.x) || 1))); if (out < 1) Q.premultiply(QT.setFromAxisAngle(ZZ, (1 - out) * 6.283 * (o.id % 2 ? 1 : -1))); m.q.copy(Q); m.sx = sx; m.sy = sy; m.tall = tall / size; kin.begin(who, P, Q, size, tall, 1, seed, sx, sy); kin.flash = -m.dark; body(f, who, seed, m.alarm, 1, away, sx); if (Math.abs(P.x) < 3.4 && P.y > 0.8) kit.shade(P.x, P.z, 0.75 * size, 0.6 * size, Math.max(0, P.y - 1), 0.6 * into);
    },
    after(f) { for (const r of flyers) if (r.on) fly(r, f); minds.sweep(f); },
    reset() { minds.clear(); for (const r of flyers) r.on = false; },
  };
};
const FLAME: Tone = [1, 0.22, 0.03];
void Ink;
export default make;
