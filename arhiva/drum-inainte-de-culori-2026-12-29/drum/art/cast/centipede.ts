/**
 * The robot centipede (blender/cast_centipede.py): comes out of the gutter, trots across and lies over the whole road with a stolen lamp on every back: low and wide = jump.
 * Every segment sits at its own distance along one path (round out of the kerb, then straight across), so the body follows the head by itself. `twist`: two half ones meet head-on, see stars, argue.
 * Far off it rears its head like a cobra and runs in humps; near it is flat. Once he has jumped, the actor keeps its own `ghost`: it rolls itself into a dizzy wheel of legs and lamps and is gone over the kerb.
 */
import { Matrix4, Quaternion } from 'three';
import { SPAN } from '../../types.ts';
import { clamp, mix, Ink, HOT, GOLD, DUST, PALE, VIOLET } from '../things-ink.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';

/** radius of the turn out of the gutter and its length; distance between segments */
const R = 0.7, ARC = R * Math.PI / 2, GAP = 0.47, GAP2 = 0.45;
const Y = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1), P = V(), H = V(), L = V(), O = V(), Q = new Quaternion(), QA = new Quaternion(), QB = new Quaternion(), AT = { x: 0, z: 0, yaw: 0 };
const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Where the path of the one that comes from side `s` is after `d`; below 0 it is still down in the gutter. */
function path(s: number, x0: number, z: number, d: number) {
  if (d < ARC) { const a = Math.max(0, d) / R; AT.x = s * (x0 - R * (1 - Math.cos(a))); AT.z = z + R - R * Math.sin(a) - Math.min(0, d); AT.yaw = Math.atan2(-s * Math.sin(a), -Math.cos(a)); }
  else { AT.x = s * (x0 - R - (d - ARC)); AT.z = z; AT.yaw = -s * Math.PI / 2; }
}
const M = new Matrix4(), R0 = V(), T0 = V(), C = V();
/** What he has jumped over, on its own for GONE seconds. s: the side it came from; kerb: where it ends. */
interface Ghost { on: boolean; age: number; rel0: number; s: number; kerb: number; twin: boolean }
const GONE = 0.88, KERB = 3.45, WHEEL = 0.6;
/** Darkens what the glass is painted with, so that the captive light in it stays violet. */
const GLASS = [0.46, 0.27, 1] as const;
/** Far off its back is a pure teal and the lamps are darker, or the row would melt into one pale band. */
const BACK: [number, number, number] = [1, 1, 1], FAR = [0.3, 1.0, 0.8] as const, /** before the pink dawn: dark and full, a pale one would melt into it */ DAWN = [0.03, 0.34, 0.36] as const, SHOE = [0.25, 0.3, 0.42] as const, TINT: [number, number, number] = [1, 1, 1], DIM: [number, number, number] = [0, 0, 0];
const toward = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-centipede');
  const seg = kit.shape(model, 'seg', 30, true), leg = kit.shape(model, 'leg', 60), lamp = kit.shape(model, 'lamp', 30), head = kit.shape(model, 'head', 4), feeler = kit.shape(model, 'feeler', 8);
  const mem = new Memory(() => ({ arrived: -1, out: 0, left: false }), (m) => { m.arrived = -1; m.out = 0; m.left = false; });
  const ghosts: Ghost[] = [0, 1].map(() => ({ on: false, age: 0, rel0: 0, s: 1, kerb: 1, twin: false })); let speed = 8.5;
  /** Out of the lanes, then it stays behind; over in GONE seconds. */
  const relOf = (g: Ghost) => mix(g.rel0, 3.4, smooth((g.age - 0.06) / 0.3)) - Math.max(0, g.age - 0.42) * speed * 0.8;

  /** Light round a lamp: drawn a little nearer to the eye, or the glass itself would hide it. */
  const glow = (p: typeof L, size: number, tone: typeof VIOLET, power: number) => kit.over.spot(Ink.glow, p, size, tone, power, 0, 0, 0, 0, 0.45);

  /** It looks up after him, then rolls itself up: every back on a wheel that faces him, legs kicking out, the dizzy head in the hub. */
  function ball(g: Ghost, f: Frame) {
    const a = g.age, u = smooth((a - 0.03) / 0.3), z = f.hero.z + relOf(g), /** it rolls away over the kerb */ away = g.kerb * 5 * clamp((a - 0.38) / 0.45) ** 1.4, size = mix(1, 0.66, u);
    const spin = -g.kerb * 9 * a - away / WHEEL, land = Math.max(0, a - 0.33), thud = Math.exp(-land * 6) * Math.abs(Math.sin(land * 15)), rock = Math.sin(a * 6) * 0.12 * Math.exp(-a);
    C.set(g.kerb * KERB * smooth(a / 0.3) + away, 1.02 + thud * 0.22, z);
    const halves = g.twin ? 2 : 1, n = g.twin ? 6 : 12, gap = g.twin ? GAP2 : GAP, end = g.twin ? 0.34 : -2.95, x0 = g.twin ? 3.5 : 3.3, total = ARC + (x0 - R - end);
    for (let h = 0; h < halves; h++) {
      const s = g.twin ? (h ? -1 : 1) : g.s;
      for (let i = 0; i <= n; i++) {
        path(s, x0, 0, total - i * gap);
        if (!i) {
          // the head: up after him, then in the middle of it all, rolling
          const turnIn = smooth((a - 0.1) / 0.22), lx = AT.x * (1 - u), big = mix(1.3, 1.02, u) * (g.twin ? mix(1, 0.86, u) : 1), hx = g.twin ? (h ? -1 : 1) * 0.3 : 0;
          P.set(mix(lx, C.x + hx + Math.sin(a * 7 + h * 3) * 0.07, u), mix(Math.sin(clamp(a / 0.22) * Math.PI) * 0.35, C.y - 0.45 + Math.sin(a * 9 + h) * 0.05, u), mix(z, z - 0.45, u));
          Q.setFromAxisAngle(Y, toward(toward(AT.yaw, 0, clamp(a * 7)), Math.PI + (g.twin ? (h ? -0.45 : 0.45) : 0), turnIn)).multiply(QB.setFromAxisAngle(Z, Math.sin(a * 8 + h * 2) * 0.42 * u)).multiply(QB.setFromAxisAngle(X, -0.25));
          head.put(P, Q, big);
          for (const side of [1, -1]) { H.set(side * 0.13, 0.6, 0.08).multiplyScalar(big).applyQuaternion(Q).add(P); QA.copy(Q).multiply(QB.setFromAxisAngle(Z, -side * (0.9 + 0.3 * Math.sin(a * 13 + side)))); feeler.put(H, QA, big); }
          if (u > 0.8) for (let k = 0; k < 3; k++) { const q = a * 8 + k * 2.1 + h; H.set(P.x + Math.cos(q) * 0.44, P.y + 0.82 * big + Math.sin(q * 2) * 0.04, P.z - 0.2 + Math.sin(q) * 0.25); kit.over.spot(Ink.glint, H, 0.2, k % 2 ? HOT : GOLD, 0.95); }
          continue;
        }
        // its place on the wheel
        const th = (h * n + i - 0.5) / (halves * n) * Math.PI * 2 + spin + rock;
        R0.set(Math.cos(th), Math.sin(th), 0); T0.set(-Math.sin(th), Math.cos(th), 0); Q.setFromRotationMatrix(M.makeBasis(Z, R0, T0));
        QA.setFromAxisAngle(Y, AT.yaw).slerp(Q, u); P.set(mix(AT.x, C.x + R0.x * WHEEL, u), mix(0, C.y + R0.y * WHEEL, u) + Math.sin(u * Math.PI) * 0.3, z + (h ? 0.06 : 0) * u); Q.copy(QA);
        const j = seg.put(P, Q, size * 1.14, size * 1.02); if (i % 2) seg.color(j, [0.88, 0.8, 1.05]);
        for (const side of [1, -1]) { const kick = Math.sin(a * 22 - i * 1.3 + (side > 0 ? 0 : Math.PI)); H.set(side * 0.21, 0.23, 0).applyQuaternion(Q).multiplyScalar(size).add(P); QA.copy(Q).multiply(QB.setFromAxisAngle(Y, (side > 0 ? 0 : Math.PI) + kick * 0.5)).multiply(QB.setFromAxisAngle(Z, 0.3 + 0.4 * kick * u)); leg.put(H, QA, size * 1.25); }
        H.set(0, 0.44, 0).applyQuaternion(Q).multiplyScalar(size).add(P); const l = lamp.put(H, Q, size * 1.15, size * 1.05); lamp.color(l, GLASS); lamp.light(l, 1, 0.22 * Math.max(0, Math.sin(a * 9 - i)) ** 2);
        if (H.y > -0.1) { L.set(0, 0.2 * size, 0).applyQuaternion(Q).add(H); glow(L, 0.32 * size, VIOLET, 0.65); }
      }
    }
    kit.shade(C.x, z, 0.75, 0.45, thud * 0.3, 0.6);
  }

  /** One centipede: head and `n` segments, coming from side `s`. */
  function one(o: Thing, f: Frame, m: { arrived: number }, s: number, n: number, x0: number, end: number, gap: number, twin: boolean) {
    const total = ARC + (x0 - R - end), u = clamp(o.k / SPAN), gone = false, since = m.arrived < 0 ? -1 : f.t - m.arrived, hit = o.state === 'hit' ? o.since : -1;
    // drawn larger while it is far: a thin line would not tell what it is; its true size long before he has to jump
    // From 8 ahead on it is its true, low self; further off it rears its head, humps along and shows off big lamps
    const dz = o.z - f.hero.z, grow = 1 + 0.6 * clamp((dz - 8) / 10), far = hit < 0 ? smooth((dz - 8) / 3) : 0, dawn = hit < 0 && f.v.part === 2 ? smooth((dz - 5.5) / 3) : 0;
    const d = 0.45 + (total - 0.45) * (1 - (1 - u) ** 1.35);
    const still = since < 0 ? 0 : clamp(since / 0.4), spring = hit < 0 ? 0 : Math.exp(-2.6 * hit), squeeze = 1 - 0.34 * spring * Math.sin(hit * 17);
    // it has seen him: a start, then the lamps are pulled down
    const seen = twin ? smooth((since - 1.15) / 0.2) : smooth((since - 0.15) / 0.2), startle = since < 0 || gone ? 0 : Math.sin(clamp((since - (twin ? 1.15 : 0.15)) / 0.3) * Math.PI), duck = smooth((since - (twin ? 1.4 : 0.45)) / 0.35);
    const bump = twin && since >= 0 ? Math.exp(-5 * since) : 0, argue = twin && since > 0.45 && !gone ? 1 - seen : 0;
    if (hit < 0 && far > 0) { path(s, x0, o.z, d); const tail = s * Math.min(x0, s * AT.x + n * gap); P.set((AT.x + tail) / 2, 0.9 * grow, o.z + 0.4); kit.hush(P, Math.abs(tail - AT.x) / 2 + 0.9 * grow, 1.3 * grow, far * u); }
    for (let i = 0; i <= n; i++) {
      const at = d - i * gap; if (at < -0.55) continue; const size = smooth((at + 0.55) / 0.6) * grow; path(s, x0, o.z, at);
      const ph = f.t * (gone ? 24 : 15) - i * 1.15 + s, wave = still * 0.17 * Math.sin(i * 0.85 - f.t * 3.6) * (i ? 1 : 0.4);
      P.set(AT.x * (hit < 0 ? 1 : squeeze) + s * bump * 0.22 * Math.sin(since * 26) , Math.abs(Math.sin(ph * 0.5)) * 0.025 + spring * Math.abs(Math.sin(hit * 13 - i * 0.7)) * 0.34 - (1 - size / grow) * 0.25, AT.z + wave);
      // humps that run down the body, and the neck that carries the head up
      P.y += far * grow * (i ? 0.62 * (0.5 + 0.5 * Math.sin(i * 0.95 - f.t * 7)) + (i < 4 ? [0.55, 0.36, 0.14][i - 1] : 0) : 0.92 + 0.1 * Math.sin(f.t * 7));
      // the wave bends each back along itself
      const yaw = AT.yaw + still * -s * 0.42 * Math.cos(i * 0.85 - f.t * 3.6) * (i ? 1 : 0);
      for (const side of [1, -1]) {
        const step = Math.sin(ph + (side > 0 ? 0 : Math.PI)), up = Math.max(0, Math.cos(ph + (side > 0 ? 0 : Math.PI)));
        QA.setFromAxisAngle(Y, yaw + (side > 0 ? 0 : Math.PI)); H.set(0.21, 0.23, 0).applyQuaternion(QA).multiplyScalar(size).add(P);
        QA.multiply(QB.setFromAxisAngle(Y, -side * step * 0.5)).multiply(QB.setFromAxisAngle(Z, up * 0.5));
        if (i) { const l = leg.put(H, QA, size * 1.08); if (dawn > 0) { for (let c = 0; c < 3; c++) TINT[c] = mix(1, SHOE[c], dawn); leg.color(l, TINT); } }
      }
      if (i % 2 === 0) kit.shade(P.x, P.z, 0.26 * size, 0.26 * size, 0, 0.55);
      if (i) {
        Q.setFromAxisAngle(Y, yaw); const j = seg.put(P, Q, size * (i === n ? 0.95 : mix(1.14, 1.42, far)), size * (i === n ? 0.9 : mix(1.02, 1.5, far))); const odd = i % 2; BACK[0] = mix(odd ? 0.88 : 1, FAR[0], far); BACK[1] = mix(odd ? 0.8 : 1, FAR[1], far); BACK[2] = mix(odd ? 1.05 : 1, FAR[2], far); for (let c = 0; c < 3; c++) BACK[c] = mix(BACK[c], DAWN[c], dawn); seg.color(j, BACK);
        // before the dawn only every third shows its lamp while it is far, and that one larger
        const lone = i % 3 === 1, keep = dawn > 0 && !lone ? 1 - dawn : 1, more = lone ? 1 + 0.45 * dawn : 1; if (keep < 0.05) continue;
        // a lamp on every back, swaying; pulled down low once it has been seen
        QB.setFromAxisAngle(Z, Math.sin(ph * 0.5 + i) * 0.09 + duck * (i % 2 ? 0.2 : -0.2) * far + spring * Math.sin(hit * 19 + i) * 0.5); Q.multiply(QB); H.set(0, mix(0.38, 0.64, far) - duck * 0.03, 0).multiplyScalar(size).add(P); H.y += startle * 0.03;
        // wide and squat when he has to jump it, tall when far; a light runs along the string
        const wide = keep * more * size * mix(1.3, 1.65, far), tall = keep * more * size * mix(0.62, 1.55, far) * (1 - duck * 0.12), run = Math.max(0, Math.sin(i * 0.9 - f.t * 8));
        const l = lamp.put(H, Q, wide, tall); for (let c = 0; c < 3; c++) DIM[c] = GLASS[c] * mix(1, 0.6, far); lamp.color(l, DIM); lamp.light(l, mix(1, 0.6, far), 0.22 * run * run * (1 - far));
        L.set(0, 0.17 * tall, 0).add(H); glow(L, mix(0.28, 0.34, far) * size * keep * more, VIOLET, 0.45 + 0.2 * run); if (far > 0) glow(L, 0.13 * size * keep * more, PALE, far * (0.3 + 0.6 * run));
      } else {
        // the head walks where it goes, but half looks at us; arriving it starts, and after a jump it looks back over its shoulder
        let look = toward(yaw, Math.PI, mix(twin ? 0.55 : 0.4, 1, far)); look = toward(look, Math.PI, seen);
        /* two big heads must not run into one */ if (twin) P.x += s * (0.35 + 0.3 * dawn) * far; const nod = argue * Math.max(0, Math.sin(f.t * 11 + (s > 0 ? 0 : Math.PI))); P.x -= s * nod * 0.12; P.y += startle * 0.13;
        Q.setFromAxisAngle(Y, look).multiply(QB.setFromAxisAngle(X, nod * 0.28 - startle * 0.2)).multiply(QB.setFromAxisAngle(Z, bump * Math.sin(since * 30) * 0.3));
        const big = mix(1.08, f.v.part === 2 ? (twin ? 2.3 : 2.5) : 1.95, far) + startle * 0.06; head.put(P, Q, big * size * (1 + bump * 0.18), big * size * (1 - bump * 0.3));
        for (const side of [1, -1]) {
          const fist = false, wag = mix(0.75, 0, far) + Math.sin(f.t * (argue ? 17 : 6) + side * 2) * (0.14 + argue * 0.45) - startle * 0.5;
          H.set(side * 0.13, 0.6, 0.08).multiplyScalar(big * size).applyQuaternion(Q).add(P); QA.copy(Q).multiply(QB.setFromAxisAngle(Z, -side * (0.3 + (fist ? 0.5 : 0)))).multiply(QB.setFromAxisAngle(X, wag));
          feeler.put(H, QA, size * (fist ? 1.45 : 1));
        }
        // dizzy: little stars round the head
        if (twin && since >= 0 && since < 1.15) for (let k = 0; k < 4; k++) { const a = f.t * 6 + k * Math.PI / 2; H.set(P.x + Math.cos(a) * 0.36, 0.95 + Math.sin(a * 2) * 0.05, P.z + Math.sin(a) * 0.3); kit.over.spot(Ink.glint, H, 0.23 * (1 - smooth((since - 0.85) / 0.3)), k % 2 ? HOT : GOLD, 0.95); }
      }
    }
  }

  return {
    kinds: ['centipede'],
    draw(o, f) {
      const m = mem.of(o, f), s = o.id % 2 ? 1 : -1;
      if (m.arrived < 0 && o.k >= SPAN * 0.94) m.arrived = f.t;
      // jumped: from now on it is a ghost of its own (the rules drop the thing soon after)
      if (o.state === 'passed') {
        if (!m.left) { m.left = true; const g = ghosts[0].on ? ghosts[1] : ghosts[0]; g.on = true; g.age = 0; g.rel0 = Math.min(0, o.z - f.hero.z); g.s = s; g.twin = !!o.twist; g.kerb = f.hero.x > 0.3 ? -1 : f.hero.x < -0.3 ? 1 : -s; }
        return;
      }
      // dust where it pushes out of the gutter
      if (m.out < 0.3 && o.k < 0.4) { m.out += f.g; if (Math.random() < f.g * 22) for (const side of o.twist ? [1, -1] : [s]) { O.set(side * 3.1, 0.15, o.z + 0.5); kit.bits.puff(O, -side * Math.random(), 0.6, Math.random() - 0.5, DUST, 0.26, 0.6); } }
      if (o.twist) { one(o, f, m, 1, 6, 3.5, 0.34, GAP2, true); one(o, f, m, -1, 6, 3.5, 0.34, GAP2, true); }
      else one(o, f, m, s, 12, 3.3, -2.95, GAP, false);
    },
    after(f) {
      speed = Math.max(6, f.speed);
      for (const g of ghosts) if (g.on) { g.age += f.g; if (g.age > GONE || relOf(g) < -5) g.on = false; else ball(g, f); }
      mem.sweep(f);
    },
    reset() { mem.clear(); for (const g of ghosts) g.on = false; },
  };
};
export default make;
