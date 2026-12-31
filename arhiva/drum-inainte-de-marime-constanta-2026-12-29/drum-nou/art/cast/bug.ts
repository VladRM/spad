/**
 * 'bug': the small flying thieves, one swing each: ladybird and bumble fly (skin 0), moth and cricket (skin 1); which one of the two comes from the id, so that neighbours in a streak are never alike.
 * They come straight at him, face first. At first each has eyes only for the stolen light in its hands; then it notices the hero, and grins; close to the blade it sees what is coming ("oh no").
 * Struck: pressed flat along the cut, then one of four ways out, always on its own side and up past the roofs (off a wall, like a top, a pinwheel, or like a balloon that lost its air), dizzy, empty-handed; the light goes to its lamp by itself (view). Not struck: past the camera, laughing, light and all.
 * Look and light: art/thief-kin.ts. Far away they are drawn larger, higher and further apart; true size and place from TRUE units on.
 */
import { Euler, Quaternion } from 'three';
import { CONTACT, FLAT, hold, kinOf, mood, PRESS, sweep, type Who } from '../thief-kin.ts';
import { clamp, DUST, hash, mix, rnd, smooth, V, type P3 } from '../things-ink.ts';
import { LANDS, LANE } from '../../types.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

/** units; how many times larger at first sight; how much higher the far ones hang, so that a streak is a stair and not one heap; from SEEN units on he looks at the hero */
const TRUE = 7, WHOLE = 22, LARGE = 1.95, SPREAD = 0.7, STAIR = 1.1, SIZE = 0.98, UP = 0.2, GONE = 0.62, SEEN = 17, WALL = 3.7, /** so far out he may go where a lamp stands */ INSIDE = 2.4, /** and while the big thief hangs over that side */ ASIDE = 4.8, OUT = 0.58, FEW = ['ladybird', 'bumble', 'moth', 'cricket'] as const;
const whoOf = (o: Thing): (typeof FEW)[number] => FEW[(o.skin ? 2 : 0) + ((o.id >> 1) & 1)];
/** Each one's own way to fly: wing beats, bob (how fast, how far), sway, how far he leans. */
const FLIGHT = { ladybird: { beat: 52, bob: 5.2, far: 0.08, roll: 0.10, lean: -0.10 }, bumble: { beat: 61, bob: 8.3, far: 0.055, roll: 0.17, lean: -0.05 }, moth: { beat: 12, bob: 12, far: 0.075, roll: 0.07, lean: -0.16 }, cricket: { beat: 38, bob: 3.7, far: 0.15, roll: 0.09, lean: -0.20 } } as const;
/** ox, oy, fit: how he makes room for the ones before him (room()); born: seconds since he burst out of the big thief, below 0 = still inside, 9 = he came by himself. */
interface Mind { gone: boolean; alarm: number; p: P3; size: number; ox: number; oy: number; fit: number; /** 0..1: somebody is close in front of him */ dark: number; fresh: boolean; born: number; /** seconds since he was first drawn */ came: number; /** by the big thief */ thrown: boolean; /** as he was drawn last, for whoever goes on from there */ q: Quaternion; sx: number; sy: number; tall: number; glee: number; side: number }
/** One who is seen: his place and half his size as the camera sees them. */
interface Seen { o: Thing | null; m: Mind | null; dist: number; x: number; y: number; w: number; h: number; top: number }
const topOf = (w: string) => (w === 'moth' ? 1.4 : w === 'cricket' ? 1.45 : 1.1);
const wideOf = (w: string) => (w === 'moth' ? 1.0 : w === 'ladybird' ? 0.82 : 0.66), BIRTH = 0.21, /** seconds in which one who comes by himself darts in from the roofs */ ENTER = 0.22;
/** Struck or missed, he lives on by himself. */
interface Flyer { on: boolean; cut: boolean; s: number; from: P3; rel: number; way: number; /** how far aside he may go: less where a lamp stands; nobody free at his side: straight up */ wall: number; stop: number; up: boolean; q: Quaternion; sx: number; sy: number; tall: number; glee: number; alarm: number; dir: P3; exit: number; hit: boolean; size: number; who: (typeof FEW)[number]; seed: number }
const P = V(), A = V(), B = V(), C = V(), EYE = V(), Q = new Quaternion(), QT = new Quaternion(), ZZ = V(0, 0, 1), YY = V(0, 1, 0), E = new Euler(0, 0, 0, 'YXZ'), MOOD = mood();

const boss = (f: Frame) => { for (const x of f.v.things) if (x.kind === 'thief') return x; return null; };
/** Thrown by the big thief the rules lead them slowly from him into their lanes; two of them would be one heap so long: they are seen in their lanes at once. */
const laneOf = (o: Thing, m: Mind) => (m.thrown && o.k < LANDS ? mix(-o.places[0] * LANE, o.x, smooth(o.k, LANDS * 0.6, LANDS)) : o.x);
const awayOf = (dist: number) => clamp((dist - TRUE) / (WHOLE - TRUE));

const make: MakeActor = async (kit) => {
  const kin = await kinOf(kit), minds = new Memory<Mind>(() => ({ gone: false, alarm: 0, p: V(), size: 1, ox: 0, oy: 0, fit: 1, dark: 0, fresh: true, born: 9, came: 0, thrown: false, q: new Quaternion(), sx: 0, sy: 0, tall: 1, glee: 0, side: 1 }), (m, o, f) => {
    m.gone = false; m.alarm = 0; m.size = SIZE; m.p.set(o.x, o.y, o.z); m.ox = m.oy = 0; m.fit = 1; m.dark = 0; m.fresh = true; m.born = 9; m.came = 0; m.thrown = false;
    const T = boss(f); if (T && o.k < 0.1 && Math.abs(o.z - T.z) < 2.5) { let before = 0; for (const x of f.v.things) if (x.kind === 'bug' && x.group === o.group && x.id < o.id) before++; m.thrown = true; m.born = (T.mood === 'hurt' ? -CONTACT : 0) - 0.03 * before; }
  });
  const seen: Seen[] = Array.from({ length: 12 }, () => ({ o: null, m: null, dist: 0, x: 0, y: 0, w: 0, h: 0, top: 0 })); let count = 0, roomAt = -1;
  const flyers: Flyer[] = Array.from({ length: 10 }, () => ({ on: false, cut: false, s: 0, from: V(), rel: 0, way: 1, wall: WALL, stop: Infinity, up: false, q: new Quaternion(), sx: 0, sy: 0, tall: 1, glee: 0, alarm: 0, dir: V(), exit: 0, hit: false, size: 1, who: 'moth', seed: 0 }));

  /** Once a picture: a group must never look like one clump. The nearest stays where he is; whoever is behind him moves up or a little aside until there is air between them on the screen, and if that is not enough he is drawn smaller. Only the picture: in reach of the sword everybody is in his true place. */
  const room = (f: Frame) => {
    roomAt = f.clock; count = 0; let web = 0; for (const o of f.v.things) if (o.kind === 'spider' && (o.state === 'coming' || o.state === 'near')) web = o.z; const e = f.camera.position; for (const o of f.v.things) { if (o.kind !== 'bug' || (o.state !== 'coming' && o.state !== 'near') || count >= seen.length) continue; const m = minds.of(o, f); if (m.gone || m.born < 0) continue; let i = count++; const s = seen[i]; for (; i > 0 && seen[i - 1].dist > o.z - f.hero.z; i--) seen[i] = seen[i - 1]; seen[i] = s; s.o = o; s.m = m; s.dist = o.z - f.hero.z; }
    for (let i = 0; i < count; i++) {
      const s = seen[i], o = s.o!, m = s.m!, away = awayOf(s.dist), d = Math.max(3, o.z - e.z), at = laneOf(o, m), x0 = at * (1 + SPREAD * away), y0 = o.y + UP + STAIR * away, size = SIZE * mix(1, LARGE, away), near = smooth(s.dist, 4.6, 8), most = near * (2.0 + 1.9 * away), side = near * (0.55 + 0.45 * away), far = near * (0.9 + 0.9 * away); let ox = 0, oy = 0, fit = 1, dark = 0; s.w = wideOf(whoOf(o)) * size / d; s.h = 0.95 * size / d; s.top = topOf(whoOf(o)) * size / d;
      for (let turn = 0; turn < 2; turn++) for (let j = 0; j < i; j++) { const n = seen[j], dx = (x0 + ox - e.x) / d - n.x, dy = (y0 + oy - e.y) / d - n.y, gx = (s.w + n.w) * (Math.abs(at - laneOf(n.o!, n.m!)) > 0.6 ? 1.18 : 1.4) - Math.abs(dx), gy = (s.h + n.top) * 1.16 - dy; if (gx <= 0 || gy <= 0) continue; const way = Math.abs(dx) > 0.012 ? Math.sign(dx) : o.id % 2 ? 1 : -1; if (gx * d <= side && gx < gy * 1.4) ox = clamp(ox + way * gx * d, -far, far); else { const lack = oy + gy * d - most; oy = Math.min(most, oy + gy * d); /* no room above: towards the middle of the road */ ox = lack > 0.2 ? clamp(ox + (web ? 0.3 : -1) * Math.sign(o.x || -way) * gx * d, -far, far) : clamp(ox + way * gx * d * 0.75, -side, side); } }
      /* the wide one in its net behind them stays free */ if (web > o.z && Math.abs(o.x) > 0.4) ox = Math.sign(o.x) * Math.max(Math.sign(o.x) * ox, 0.9 * near * away);
      for (let j = 0; j < i; j++) { const n = seen[j], dx = Math.abs((x0 + ox - e.x) / d - n.x), dy = (y0 + oy - e.y) / d - n.y; fit = Math.min(fit, Math.max(0.66, (dx / 1.1 - n.w) / s.w, (dy - n.top) / s.h)); dark = Math.max(dark, smooth((s.w + n.w) * 2.2 - dx, 0, s.w) * smooth((s.h + n.top) * 1.9 - dy, 0, s.h)); }
      const q = m.fresh ? 1 : 1 - Math.exp(-f.g * 7); m.fresh = false; m.ox += (ox - m.ox) * q; m.oy += (oy - m.oy) * q; m.fit += (mix(1, fit, near) - m.fit) * q; m.dark += (dark * near - m.dark) * q; s.x = (x0 + m.ox - e.x) / d; s.y = (y0 + m.oy - e.y) / d; s.w *= m.fit; s.h *= m.fit; s.top *= m.fit;
    }
  };
  /** All of him, after kin.begin(). `kick`: how wildly the legs go; `lit` 1 = he has the light. */
  const body = (f: Frame, who: (typeof FEW)[number], seed: number, kick: number, lit: number, far: number, sx: number, sy: number, grown = 1) => {
    const c = f.t, fl = FLIGHT[who], w = Math.sin(c * fl.beat + seed), w2 = Math.sin(c * fl.beat + seed - 0.9); kin.trunk(); kin.face(f, MOOD, EYE);
    for (const s of [-1, 1]) {
      if (who === 'ladybird') { const open = 0.17 + 0.05 * Math.sin(c * 5.2 + seed) + 0.16 * kick; kin.piece('shell', s, 0.04, 0.60, 0.12, -0.62 + 0.25 * kick, -0.3 * open, open, 1); kin.piece('wing', s, 0.34, 0.02, 0.30, 0, -0.30, -0.28 + 0.62 * w, 1.08); }
      else if (who === 'bumble') kin.piece('wing', s, 0.26, -0.02, 0.36, 0, -0.35, 0.42 + 0.50 * w, 0.92, 1.25);
      else if (who === 'moth') { const b = 0.28 - 0.46 * w; kin.piece('sail', s, 0.20, 0.0, 0.26, 0, -b, 0.10 * w2, 1.12); }
      else { kin.piece('wing', s, 0.10, -0.42, 0.26, 0, -0.55, 0.30 + 0.45 * w, 0.95, 0.8); }
      // legs: they trail behind and swing after him; afraid, they run in the air
      const run = kick * 0.16, n = who === 'cricket' ? 1 : 2;
      for (let i = 0; i < n; i++) { const g = Math.sin(c * mix(6, 31, kick) + seed + i * 1.9 + s), h = Math.cos(c * mix(6, 31, kick) + seed + i * 1.9 + s), wide = who === 'bumble' ? 1.35 : 1, low = i * 0.16; kin.at((0.17 * wide) * s, -0.62 - low, 0.12 + 0.08 * i, A); kin.at((0.34 * wide + 0.02 * g) * s + sx * 0.05, -0.76 - low + run * h, 0.10 + 0.12 * i, B); kin.at((0.29 * wide + 0.03 * g) * s + sx * 0.16, -0.97 - low * 0.8 + run * g + sy * 0.10, 0.26 + 0.12 * i, C); kin.limb(A, B, C, 0.72); }
      if (who === 'cricket') { const g = Math.sin(c * mix(3.7, 24, kick) + seed + s), fold = 0.10 * g * (1 + kick); kin.at(0.12 * s, -0.78, 0.26, A); kin.at((0.66 + 0.04 * g) * s + sx * 0.04, -0.22 + fold, 0.40, B); kin.at((0.62 - 0.06 * g) * s + sx * 0.18, -1.16 - fold * 1.5 + sy * 0.12, 0.50, C); kin.bone(A, B, 1.75); kin.bone(B, C, 0.95); }
      if (!lit) { const g = Math.sin(c * 27 + s * 1.3 + seed), h = Math.cos(c * 23 + s); kin.reach(s, 0.86, -0.12 + 0.30 * g, -0.10 + 0.2 * h, 0.5 + 0.7 * g); }
    }
    if (lit) { kin.hug(kick * c * 40, far); kin.light(far, f.clock, grown); }
  };
  /** How much air there is on the screen between the others and the way out to `way` (0 = straight up). */
  const air = (o: Thing, p: P3, way: number, wall: number, f: Frame) => { const e = f.camera.position, d = Math.max(3, p.z - e.z); let least = 9; for (let i = 0; i < count; i++) { const n = seen[i]; if (n.o === o) continue; for (let t = 0.04; t < 0.36; t += 0.05) { const x = way ? p.x + way * Math.min(14 * t, Math.max(0, wall - way * p.x)) : p.x, y = way ? p.y + 1.5 * t + 24 * t * t : p.y + 11 * t + 12 * t * t; least = Math.min(least, Math.hypot(((x - e.x) / d - n.x) / (n.w + 0.8 / d), ((y - e.y) / d - n.y) / (n.h + 0.9 / d))); } } const T = boss(f); if (T && (way ? T.x * way > -0.6 : Math.abs(T.x) < 1)) least = Math.min(least, 0.9); return least; };
  /** So far up the road he may go: he leaves the picture before the next lamp. Set by wallAt(). */ let stopAt = Infinity;
  const wallAt = (p: P3, way: number, f: Frame) => { const T = boss(f), over = T && T.x * way > -0.6; stopAt = Infinity; let wall: number = over ? ASIDE : WALL; for (const l of f.v.lamps) if (-l.side === way && l.z > p.z - 1.5 && l.z < p.z + f.speed * OUT + 2.5) { if (over && l.z > p.z + 1) stopAt = Math.min(stopAt, l.z - 1.1); else wall = INSIDE; } return wall; };
  const leave = (o: Thing, m: Mind, f: Frame) => {
    m.gone = true; const r = flyers.find((x) => !x.on) ?? flyers[0]; r.on = true; r.cut = o.state === 'cut'; r.s = r.cut ? -CONTACT - f.dt : 0; r.q.copy(m.q); r.sx = m.sx; r.sy = m.sy; r.tall = m.tall; r.glee = m.glee; r.alarm = m.alarm * (1 - m.glee / 0.75); r.hit = false; r.from.copy(m.p); r.rel = m.p.z - f.hero.z; r.size = m.size; r.who = whoOf(o); r.seed = o.id * 1.7; r.exit = (o.id * 3 + (o.skin ?? 0)) % 4;
    // out on his own side; from the middle away from whatever comes next
    const a = o.degrees * Math.PI / 180, x = -Math.cos(a); let left = 99, right = 99; for (const t of f.v.things) if (t !== o && t.kind !== 'thief' && t.z > o.z + 0.3 && t.z < o.z + 16 && (t.state === 'coming' || t.state === 'near')) { if (t.x > 0.4) right = Math.min(right, t.z - o.z); else if (t.x < -0.4) left = Math.min(left, t.z - o.z); }
    const side = Math.abs(o.x) > 0.6 ? Math.sign(o.x) : left !== right ? (left > right ? -1 : 1) : Math.abs(x) > 0.3 ? Math.sign(x) : o.id % 2 ? 1 : -1; r.dir.set(x, Math.sin(a), 0); r.way = r.cut ? side : o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : side;
    r.up = false; if (r.cut && Math.abs(o.x) <= 0.6) { const a = air(o, m.p, r.way, wallAt(m.p, r.way, f), f), b = air(o, m.p, -r.way, wallAt(m.p, -r.way, f), f), c = air(o, m.p, 0, 0, f); if (Math.max(b, c) > a + 0.1 && a < 1.3) { if (b >= c) r.way = -r.way; else r.up = true; } } r.wall = wallAt(m.p, r.way, f); r.stop = r.cut ? stopAt : Infinity; if (r.exit === 0 && (r.up || r.wall < WALL)) r.exit = 3;
  };
  const dust = (p: P3, n: number, x: number, y: number, f: Frame) => { if (f.g > 0) for (let i = 0; i < n; i++) kit.bits.puff(p, x * rnd(0.3, 1) + rnd(-1, 1), y * rnd(0.3, 1) + rnd(-0.6, 1), f.speed * 0.6 + rnd(-1, 1), DUST, rnd(0.2, 0.34), rnd(0.25, 0.4)); };
  const fly = (r: Flyer, f: Frame) => {
    /* until he is off the blade real time counts: the rules hold their breath at the blow */ r.s += !r.cut || r.s < FLAT ? f.dt : f.g; const s = r.s, u = clamp(s / GONE), way = r.way, z0 = f.hero.z + r.rel; if (s >= GONE) { r.on = false; return; } MOOD.alarm = 0; MOOD.laugh = 0; MOOD.wow = 0; MOOD.seen = 1; EYE.copy(f.camera.position);
    if (r.cut) {
      const t = Math.max(0, s - FLAT), x0 = r.from.x, y0 = r.from.y, k = r.size * (1 - 0.6 * smooth(u, 0.72, 1)), z = Math.min(z0 + 1.6 * t, Math.max(r.stop, r.from.z)), dir = C.copy(r.dir); let press = 1, sx = -way * 0.9, sy = -0.9; P.set(x0, y0, z); Q.identity();
      if (s < -0.002) { MOOD.dizzy = -1; MOOD.alarm = 1; kin.begin(r.who, f, P, Q.setFromEuler(E.set(0.16, 0, 0)), k, k * 1.08, 1, r.seed); body(f, r.who, r.seed, 1, 1, 0, 0, 0); kit.shade(P.x, P.z, 0.75 * r.size, 0.6 * r.size, Math.max(0, P.y - 1), 0.6); return; }
      MOOD.dizzy = s; if (!r.hit && f.g > 0) { r.hit = true; dust(A.copy(P), 3, way * 4, 1, f); }
      if (s < FLAT) { press = mix(0.88, PRESS, smooth(s, 0, 0.025)); Q.setFromAxisAngle(ZZ, -way * s * 4); P.x += way * s * 3; }
      else {
        press = 1 - 0.24 * Math.exp(-t * 12) * Math.cos(t * 44); const wall = r.up ? x0 + way * 0.5 : way * Math.max(r.wall, way * x0);
        if (r.exit === 0) { // against a wall, and up along it
          const T = 0.03 + Math.abs(wall - x0) / 21, stay = 0.07; if (t < T) { const e = t / T; P.set(mix(x0, wall, e), y0 + 1.3 * e, z); Q.setFromAxisAngle(ZZ, -way * e * 5.8); }
          else { const e = t - T, b = Math.max(0, e - stay); if (e < 0.03) dust(A.set(wall, y0 + 1.3, z), 2, -way * 2, 1, f); dir.set(1, 0, 0); P.set(wall - way * 0.9 * smooth(b, 0, 0.1), y0 + 1.3 + 9 * b + 14 * b * b, z); press = e < stay ? 0.78 : 1 - 0.2 * Math.exp(-b * 10) * Math.cos(b * 36); Q.setFromAxisAngle(ZZ, -way * (5.8 - b * 17)); sx = way; } }
        else if (r.exit === 1) { // like a top
          P.set(mix(x0, wall, smooth(t, -0.08, 0.16)) + 0.14 * Math.sin(t * 24), y0 + 1.5 * t + 24 * t * t, z); Q.setFromAxisAngle(ZZ, -way * (0.25 + 0.22 * Math.sin(t * 19))).multiply(QT.setFromAxisAngle(YY, way * (t * 31 - 9 * t * t))); dir.copy(YY); sx = Math.cos(t * 30) * 1.2; sy = -1.2; }
        else if (r.exit === 2) { // a pinwheel over the roofs
          P.set(x0 + way * Math.min(16 * t, 2 + 6 * t), y0 + 2 * t + 25 * t * t, z); Q.setFromEuler(E.set(0.15, way * 0.35, 0)).premultiply(QT.setFromAxisAngle(ZZ, -way * t * 17)); }
        else { // a balloon that has lost its air
          const e = smooth(t, -0.08, 0.16), w = Math.sin(t * 21); P.set(mix(x0, wall, e) + 0.42 * w * smooth(t, 0.1, 0.2), y0 + 2 * t + 22 * t * t, z); Q.setFromAxisAngle(ZZ, -way * 0.5 * e - 0.55 * w); press *= 1 + 0.10 * Math.sin(t * 60); dir.copy(YY); sx = -w; sy = -1.4; }
      }
      if (s >= FLAT) { if (r.up) { P.x = x0 + (P.x - x0) * 0.2; P.y = Math.max(P.y, y0 + 11 * t + 12 * t * t); } else if (r.wall < WALL) P.x = way * Math.min(way * P.x, Math.max(r.wall, way * x0)); }
      kin.begin(r.who, f, P, Q, k, k, 0, r.seed, sx, sy); kin.press(dir, press); kin.flash = s < FLAT ? 0.30 * (1 - s / FLAT) : 0; body(f, r.who, r.seed, 1, 0, 0, sx, sy); if (f.g > 0 && s > FLAT && s < 0.3 && Math.random() < f.g * 18) dust(P, 1, 0, 0, f);
    } else {
      // on past him and the lens, at the side, shaking with laughter
      const w = smooth(u, 0, 0.32), ha = Math.abs(Math.sin(s * 19)), e = clamp(s / OUT); if (e >= 1) { r.on = false; return; } sweep(P, A.set(r.from.x, r.from.y + 0.6 * w, z0), f, way, e, r.size * 1.45, 3.6); P.y += 0.12 * ha; /* on from exactly how he was drawn last */ const b = smooth(s, 0, 0.14); Q.setFromEuler(E.set(0.16 * ha, way * 0.7 * w, way * 0.28 * Math.sin(s * 14))); Q.copy(QT.copy(r.q).slerp(Q, b)); MOOD.laugh = mix(r.glee, 1, b); MOOD.alarm = r.alarm * (1 - b); MOOD.dizzy = -1; EYE.lerpVectors(B.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, P.z - 3.5)), f.camera.position, b); const sx = mix(r.sx, -way * 0.8 * w, b), sy = mix(r.sy, 0.8, b);
      kin.begin(r.who, f, P, Q, r.size, r.size * mix(r.tall, 1 + 0.07 * ha, b), 1, r.seed, sx, sy); body(f, r.who, r.seed, mix(r.alarm, 0.5, b), 1, 0, sx, sy);
    }
    kit.shade(P.x, P.z, 0.75 * r.size, 0.6 * r.size, Math.max(0, P.y - 1), 0.6);
  };
  return {
    kinds: ['bug'],
    draw(o, f) {
      if (roomAt !== f.clock) room(f); const m = minds.of(o, f); if (m.gone) return; if (o.state !== 'coming' && o.state !== 'near') { leave(o, m, f); return; }
      if (m.born < 9) { m.born += f.dt; if (m.born < 0) return; if (m.born > BIRTH + 0.15) m.born = 9; }
      const who = whoOf(o), fl = FLIGHT[who], dist = o.z - f.hero.z, away = awayOf(dist), seed = o.id * 1.7, near = o.state === 'near' ? 1 : 0, size = SIZE * mix(1, LARGE, away) * (who === 'cricket' ? 0.94 : 1) * m.fit; m.alarm += (near - m.alarm) * (1 - Math.exp(-f.g * 16)); m.size = size;
      const ph = f.t * fl.bob + seed, pw = f.t * 2.6 + seed, bob = (who === 'moth' ? -Math.cos(f.t * fl.beat + seed) : Math.sin(ph)) * fl.far * size, weave = Math.sin(pw) * 0.16 * smooth(away, 0, 0.3); P.set(laneOf(o, m) * (1 + SPREAD * away) + weave + m.ox, o.y + UP + STAIR * away + bob + m.oy, f.hero.z + hold(dist, 2, 1.25) + m.alarm * 0.12);
      // past the touch, while the rules still wait for a late blade: at the hero's side, where both are seen; and he begins to understand that he got away
      const by = smooth(dist, 1.2, -0.8); if (dist > 1) m.side = Math.sign(o.x - f.hero.x) || (o.id % 2 ? 1 : -1); if (Math.abs(o.x - f.hero.x) < 0.4 && dist > 1) m.side = o.id % 2 ? 1 : -1; if (by > 0) { P.x = mix(P.x, f.hero.x + m.side * Math.max(1.5, m.side * (P.x - f.hero.x)), by); P.y += 0.35 * by; }
      // the blade was not there in time: on the side of the resting sword he keeps clear of it, further out and higher
      if (m.side < 0) { const off = smooth(dist, 0.6, -1); P.x -= 0.85 * off; P.y += 1.0 * off; } m.glee = 0.75 * smooth(dist, -0.4, -2);
      // one of those the big thief loses: he tumbles out of him, grows, and only then has the light in his hands; never between the hero and the blow
      const T = m.born < 9 ? boss(f) : null, grow = T ? smooth(m.born, 0, BIRTH) : 1, grown = T ? smooth(m.born, BIRTH * 0.7, BIRTH + 0.12) : 1; if (T) { P.z = Math.max(P.z, f.hero.z + 5); P.lerpVectors(A.set(T.x, T.y, Math.max(T.z, f.hero.z + 4) + 0.6), P, 1 - (1 - clamp(m.born / BIRTH)) ** 2.5); P.x += (o.id % 2 ? 1 : -1) * 0.7 * Math.sin(Math.PI * grow); }
      // one who comes by himself is not simply there: small and fluttering he darts down from the roofs of his side into his place
      if (m.thrown) m.came = 9; else m.came += f.dt; const into = m.came < ENTER ? 1 - (1 - m.came / ENTER) ** 2 : 1; if (into < 1) { P.x += (Math.sign(o.x) || (o.id % 2 ? 1 : -1)) * 1.7 * (1 - into); P.y += 3.2 * (1 - into); } m.p.copy(P);
      // forward, his face to the hero; near the blade he leans back from it
      const yaw = Math.atan2(P.x - f.hero.x, Math.max(2, dist)) * 0.7, sx = -0.7 * Math.cos(pw) + 0.5 * hash(o.id, 5), sy = -0.6 * Math.cos(ph) - 0.5 * m.alarm, roll = fl.roll * Math.sin(f.t * 4.1 + seed) - 0.10 * Math.cos(pw) + 0.05 * hash(o.id, 2) + 0.07 * m.alarm * Math.sin(f.t * 43); Q.setFromEuler(E.set(mix(fl.lean, 0.16, m.alarm), yaw, roll)); EYE.set(f.hero.x, f.hero.y + 1.7, Math.min(f.hero.z, P.z - 3.5));
      const late = dist - SEEN - 2 * hash(o.id, 7); MOOD.alarm = m.alarm * (1 - m.glee / 0.75); MOOD.laugh = m.glee; MOOD.dizzy = -1; MOOD.seen = 1 - smooth(late, 0, 1.6); MOOD.wow = smooth(late, 0.8, 0) * smooth(late, -4, -2) * (1 - m.alarm);
      const tall = size * (1 + 0.03 * Math.sin(f.t * 11 + seed) + 0.08 * m.alarm + 0.07 * MOOD.wow); kin.hush(f, P, size * 1.1, size * 1.1, smooth(away, 0.1, 0.6) * into * grow, 0.55); const g = mix(0.12, 1, grow) * mix(0.3, 1, into); if (into < 1) Q.premultiply(QT.setFromAxisAngle(ZZ, 0.55 * (1 - into) * Math.sin(m.came * 46 + seed))); if (grow < 1) { Q.premultiply(QT.setFromAxisAngle(ZZ, (1 - grow) * 6.283 * (o.id % 2 ? 1 : -1))); MOOD.seen = 0.5; } m.q.copy(Q); m.sx = sx; m.sy = sy; m.tall = tall / size; kin.begin(who as Who, f, P, Q, size * g, tall * g, grown, seed, sx, sy); kin.flash = -m.dark; body(f, who, seed, grown > 0 ? m.alarm : 1, grown > 0 ? 1 : 0, away, sx, sy, grown); if (grow > 0.02) kit.shade(P.x, P.z, 0.75 * size * g, 0.6 * size * g, Math.max(0, P.y - 1), 0.6 * grow * into);
    },
    after(f) { for (const r of flyers) if (r.on) fly(r, f); minds.sweep(f); },
    reset() { minds.clear(); for (const r of flyers) r.on = false; },
  };
};
export default make;
