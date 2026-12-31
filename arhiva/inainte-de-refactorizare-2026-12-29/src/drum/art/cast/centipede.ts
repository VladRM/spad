/**
 * The robot caterpillar (blender/cast_centipede.py): comes out of the gutter, trots across and lies over the whole road, a small stolen lantern on every second back: low and wide = jump.
 * Fat round segments that overlap sit at their own distance along one path (round out of the kerb, then straight across), so the body follows the head by itself. `twist`: two half ones meet head-on, see stars, argue.
 * Far off the whole animal is larger (its spacing too, so it never becomes a stack) and one slow soft wave runs through it; near it is flat, still and at its true height. Once he has jumped, the actor keeps
 * its own `ghost`: it rolls itself into a dizzy wheel and tumbles back over the kerb, small, before it could reach a house.
 */
import { Matrix4, Quaternion } from 'three';
import { SPAN } from '../../types.ts';
import { clamp, mix, Ink, HOT, GOLD, DUST, AMBER } from '../things-ink.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';

/** radius of the turn out of the gutter and its length; distance between segments */
const R = 0.7, ARC = R * Math.PI / 2, GAP = 0.47, GAP2 = 0.45, HIP = 0.235, BACK = 0.6, /** how low it makes itself close by */ TALL = 0.9, /** where the heads of two stop, from the middle */ MEET = 0.42;
const Y = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1), P = V(), H = V(), L = V(), O = V(), Q = new Quaternion(), QA = new Quaternion(), QB = new Quaternion(), AT = { x: 0, z: 0, yaw: 0 };
const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Where the path of the one that comes from side `s` is after `d`; below 0 it is still down in the gutter. */
function path(s: number, x0: number, z: number, d: number) {
  if (d < ARC) { const a = Math.max(0, d) / R; AT.x = s * (x0 - R * (1 - Math.cos(a))); AT.z = z + R - R * Math.sin(a) - Math.min(0, d); AT.yaw = Math.atan2(-s * Math.sin(a), -Math.cos(a)); }
  else { AT.x = s * (x0 - R - (d - ARC)); AT.z = z; AT.yaw = -s * Math.PI / 2; }
}
const M = new Matrix4(), R0 = V(), T0 = V(), C = V();
/** What he has jumped over, on its own for GONE seconds. s: the side it came from; kerb: where it ends. */
interface Ghost { on: boolean; age: number; rel0: number; s: number; kerb: number; twin: boolean; puffed: boolean }
const GONE = 0.88, KERB = 3.1, WHEEL = 0.62;
/** Two calm shades of its teal in turn; far off both are lighter than the dark street. The second one of a pair is greener, so that they are two animals. */
const SHADES = [[1, 1, 1], [0.8, 0.86, 0.92]] as const, FAR = [[1.25, 1.2, 1.16], [0.95, 1.0, 1.02]] as const, OTHER = [1.9, 1.0, 0.62] as const, TINT: [number, number, number] = [1, 1, 1];
const toward = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const paint = (i: number, far: number, other: boolean) => { for (let c = 0; c < 3; c++) TINT[c] = mix(SHADES[i % 2][c], FAR[i % 2][c], far) * (other ? OTHER[c] : 1); return TINT; };

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-centipede');
  const seg = kit.shape(model, 'seg', 30, true), tail = kit.shape(model, 'tail', 4), leg = kit.shape(model, 'leg', 60), lamp = kit.shape(model, 'lamp', 16), head = kit.shape(model, 'head', 4), feeler = kit.shape(model, 'feeler', 8);
  const mem = new Memory(() => ({ arrived: -1, out: 0, left: false }), (m) => { m.arrived = -1; m.out = 0; m.left = false; });
  const ghosts: Ghost[] = [0, 1].map(() => ({ on: false, age: 0, rel0: 0, s: 1, kerb: 1, twin: false, puffed: false })); let speed = 8.5;
  /** Out of the lanes, then it stays behind; over in GONE seconds. */
  const relOf = (g: Ghost) => mix(g.rel0, 3.4, smooth((g.age - 0.06) / 0.3)) - Math.max(0, g.age - 0.42) * speed * 0.6;

  /** The head and its two feelers: at P, turned by Q. `lean`: feelers to the sides, `wag`: forward. */
  function face(size: number, tall: number, other: boolean, far: number, lean: number, wag: number, beat: number) {
    const j = head.put(P, Q, size, tall); if (other || far > 0) head.color(j, paint(0, far * 0.6, other));
    for (const side of [1, -1]) {
      H.set(side * 0.15 * size, 0.76 * tall, 0.02 * size).applyQuaternion(Q).add(P); QA.copy(Q).multiply(QB.setFromAxisAngle(Z, -side * lean)).multiply(QB.setFromAxisAngle(X, wag + Math.sin(beat + side * 2) * 0.14));
      const l = feeler.put(H, QA, size * mix(0.85, 1.05, far)); feeler.light(l, 0, 0, 0.75);
    }
  }
  /** The lantern on a back at H, turned by Q: warm glass and a little light round it. */
  function lantern(size: number, run: number) {
    const l = lamp.put(H, Q, size * 1.08, size); lamp.light(l, 0, 0.1 + 0.2 * run, 1);
    L.set(0, 0.11 * size, 0).applyQuaternion(Q).add(H); kit.over.spot(Ink.glow, L, 0.27 * size, AMBER, 0.3 + 0.12 * run, 0, 0, 0, 0, 0.45);
  }

  /** It looks up after him, then rolls itself up: every back on a wheel that faces him, legs kicking out, the dizzy head in the hub. */
  function ball(g: Ghost, f: Frame) {
    const a = g.age, u = smooth((a - 0.03) / 0.3), z = f.hero.z + relOf(g), /** it tumbles back over the kerb and down */ out = clamp((a - 0.4) / 0.42), away = g.kerb * 1.25 * out, gone = 1 - smooth((a - 0.62) / 0.24);
    const spin = -g.kerb * 9 * a - away / WHEEL, land = Math.max(0, a - 0.33), thud = Math.exp(-land * 6) * Math.abs(Math.sin(land * 15)), size = mix(1, 0.6, u) * gone, wheel = WHEEL * gone;
    if (gone < 0.02) return;
    C.set(g.kerb * KERB * smooth(a / 0.3) + away, (0.98 + thud * 0.22) * mix(0.35, 1, gone) + Math.sin(out * Math.PI) * 0.2, z);
    if (!g.puffed && a > 0.66) { g.puffed = true; for (let k = 0; k < 4; k++) { O.set(C.x + (Math.random() - 0.5) * 0.5, 0.3, z); kit.bits.puff(O, (Math.random() - 0.5) * 1.4, 0.8, Math.random() - 0.5, DUST, 0.3, 0.45); } }
    const halves = g.twin ? 2 : 1, n = g.twin ? 6 : 12, gap = g.twin ? GAP2 : GAP, end = g.twin ? MEET : -2.95, x0 = g.twin ? 3.5 : 3.3, total = ARC + (x0 - R - end);
    for (let h = 0; h < halves; h++) {
      const s = g.twin ? (h ? -1 : 1) : g.s, other = h === 1;
      for (let i = 0; i <= n; i++) {
        path(s, x0, 0, total - i * gap);
        if (!i) {
          // the head: up after him, then in the middle of it all, rolling
          const turnIn = smooth((a - 0.1) / 0.22), lx = AT.x * (1 - u), big = mix(1, g.twin ? 0.78 : 0.95, u) * gone, hx = g.twin ? (h ? -1 : 1) * 0.3 : 0;
          P.set(mix(lx, C.x + hx * gone + Math.sin(a * 7 + h * 3) * 0.05, u), mix(Math.sin(clamp(a / 0.22) * Math.PI) * 0.35, C.y - 0.44 * big + Math.sin(a * 9 + h) * 0.05, u), mix(z, z - 0.42, u));
          Q.setFromAxisAngle(Y, toward(toward(AT.yaw, 0, clamp(a * 7)), Math.PI + (g.twin ? (h ? -0.3 : 0.3) : 0), turnIn)).multiply(QB.setFromAxisAngle(Z, Math.sin(a * 8 + h * 2) * 0.42 * u)).multiply(QB.setFromAxisAngle(X, -0.2 * u));
          face(big, big, other, 0, 0.55 + 0.25 * Math.sin(a * 13), 0.1, a * 15);
          if (u > 0.8) for (let k = 0; k < 3; k++) { const q = a * 8 + k * 2.1 + h; H.set(P.x + Math.cos(q) * 0.46, P.y + 0.95 * big + Math.sin(q * 2) * 0.04, P.z - 0.2 + Math.sin(q) * 0.25); kit.over.spot(Ink.glint, H, 0.2 * gone, k % 2 ? HOT : GOLD, 0.95); }
          continue;
        }
        // its place on the wheel
        const th = (h * n + i - 0.5) / (halves * n) * Math.PI * 2 + spin + Math.sin(a * 6) * 0.12 * Math.exp(-a);
        R0.set(Math.cos(th), Math.sin(th), 0); T0.set(-Math.sin(th), Math.cos(th), 0); Q.setFromRotationMatrix(M.makeBasis(Z, R0, T0));
        // standing on the ground its origin is under the belly: on the wheel the middle of the ball lies on the rim
        QA.setFromAxisAngle(Y, AT.yaw).slerp(Q, u); P.set(mix(AT.x, C.x + R0.x * (wheel - 0.2 * size), u), mix(0, C.y + R0.y * (wheel - 0.2 * size), u) + Math.sin(u * Math.PI) * 0.3, z + (h ? 0.06 : 0) * u); Q.copy(QA);
        const j = (i === n ? tail : seg).put(P, Q, size, size * mix(TALL, 1, u)); (i === n ? tail : seg).color(j, paint(i, 0, other));
        for (const side of [1, -1]) { const kick = Math.sin(a * 22 - i * 1.3 + (side > 0 ? 0 : Math.PI)); H.set(side * 0.17, HIP, 0).applyQuaternion(Q).multiplyScalar(size).add(P); QA.copy(Q).multiply(QB.setFromAxisAngle(Y, (side > 0 ? 0 : Math.PI) + kick * 0.5)).multiply(QB.setFromAxisAngle(Z, 0.3 + 0.4 * kick * u)); leg.put(H, QA, size); }
        if (i % 2 === 0 && i < n) { H.set(0, BACK, 0).applyQuaternion(Q).multiplyScalar(size).add(P); lantern(size, 0.5); }
      }
    }
    kit.shade(C.x, z, 0.75 * gone, 0.45 * gone, thud * 0.3, 0.6);
  }

  /** One of them: head and `n` segments, coming from side `s`. */
  function one(o: Thing, f: Frame, m: { arrived: number }, s: number, n: number, x0: number, end: number, gap: number, twin: boolean) {
    const total = ARC + (x0 - R - end), u = clamp(o.k / SPAN), since = m.arrived < 0 ? -1 : f.t - m.arrived, hit = o.state === 'hit' ? o.since : -1, other = twin && s < 0;
    // the whole animal is larger while it is far, spacing and all; from 7.5 ahead on it is its true, low, still self
    const dz = o.z - f.hero.z, far = hit < 0 ? smooth((dz - 7.5) / 4.5) : 0, grow = 1 + (twin ? 0.7 : 0.8) * far + 0.25 * (hit < 0 ? clamp((dz - 16) / 10) : 0), step = gap * mix(1, grow, 0.94);
    const big = mix(1, twin ? 1.3 : 1.45, far) * grow;
    const d = 0.45 + (total - 0.45) * (1 - (1 - u) ** 1.35), walk = 1 - smooth((u - 0.9) / 0.1);
    const spring = hit < 0 ? 0 : Math.exp(-2.6 * hit), squeeze = 1 - 0.34 * spring * Math.sin(hit * 17);
    // it has seen him: a start, then it ducks its feelers
    const seen = twin ? smooth((since - 1.15) / 0.2) : smooth((since - 0.15) / 0.2), startle = since < 0 ? 0 : Math.sin(clamp((since - (twin ? 1.15 : 0.15)) / 0.3) * Math.PI);
    const bump = twin && since >= 0 ? Math.exp(-5 * since) : 0, argue = twin && since > 0.45 ? 1 - seen : 0;
    // larger heads need more room between them
    const apart = twin ? s * 0.36 * (big - 1) : 0;
    if (far > 0) { path(s, x0, o.z, d); const last = s * Math.min(x0, s * AT.x + n * step); P.set((AT.x + last) / 2, 0.7 * grow, o.z + 0.4); kit.hush(P, Math.abs(last - AT.x) / 2 + 0.9 * grow, 1.2 * grow, far * mix(0.5, 1, u)); }
    for (let i = 0; i <= n; i++) {
      const at = d - i * step - (i ? 0.1 * (big - 1) : 0); if (at < -0.55) continue; const size = smooth((at + 0.55) / 0.6) * grow; path(s, x0, o.z, at);
      const ph = f.t * mix(3, 15, walk) - i * 0.9 + s, stride = mix(0.25, 1, walk);
      // one slow soft wave through the whole body while it is far; close by it only breathes
      const wave = Math.sin(i * 0.6 - f.t * 3.2);
      P.set(AT.x * (hit < 0 ? 1 : squeeze) + apart + s * bump * 0.55 * Math.max(0, Math.sin(Math.min(since, 0.6) * 9)), 0.2 * far * grow * (1 + wave) + Math.abs(Math.sin(ph)) * 0.02 * stride + spring * Math.abs(Math.sin(hit * 13 - i * 0.7)) * 0.34 - (1 - size / grow) * 0.25, AT.z);
      if (i % 2 === 0) kit.shade(P.x, P.z, 0.36 * size, 0.3 * size, 0, 0.6);
      if (i) {
        const yaw = AT.yaw, last = i === n, fat = size * (1 + 0.015 * Math.sin(f.t * 4 - i));
        for (const side of [1, -1]) {
          const q = ph + (side > 0 ? 0 : Math.PI), up = Math.max(0, Math.cos(q)) * stride;
          QA.setFromAxisAngle(Y, yaw + (side > 0 ? 0 : Math.PI)); H.set(0.17, HIP, 0).applyQuaternion(QA).multiplyScalar(size).add(P); H.y += up * 0.05 * size;
          // swings forward and back, lifted on the way; the boot of the left side points forward too
          QA.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(X, -Math.sin(q) * 0.6 * stride)); if (side < 0) QA.multiply(QB.setFromAxisAngle(Y, Math.PI)); QA.multiply(QB.setFromAxisAngle(Z, up * 0.35)); leg.put(H, QA, size);
        }
        Q.setFromAxisAngle(Y, yaw); const j = (last ? tail : seg).put(P, Q, fat, fat * mix(TALL, 1, far)); (last ? tail : seg).color(j, paint(i, far, other));
        if (i % 2 === 0 && !last) { Q.multiply(QB.setFromAxisAngle(Z, Math.sin(ph * 0.5 + i) * 0.07 * stride + spring * Math.sin(hit * 19 + i) * 0.5)); H.set(0, BACK * mix(TALL, 1, far) * size + startle * 0.03, 0).add(P); lantern(size * mix(0.8, 1.1, far), Math.max(0, Math.sin(i * 0.9 - f.t * 5))); }
      } else {
        // the head walks where it goes, but half looks at us; arriving it starts, and then it looks at him
        let look = toward(AT.yaw, Math.PI, mix(twin ? 0.55 : 0.5, 0.72, far)); look = toward(look, Math.PI, seen * 0.9);
        const nod = argue * Math.max(0, Math.sin(f.t * 11 + (s > 0 ? 0 : Math.PI))); P.x -= s * nod * 0.1; P.y += startle * 0.13 + 0.12 * far * grow;
        Q.setFromAxisAngle(Y, look).multiply(QB.setFromAxisAngle(X, nod * 0.28 - startle * 0.2 - mix(0.3, 0.1, far))).multiply(QB.setFromAxisAngle(Z, bump * Math.sin(since * 30) * 0.3));
        const k = big * size / grow; face(k * (1 + bump * 0.12), k * (1 - bump * 0.25) * mix(twin ? 0.88 : 0.95, 1, far), other, far, mix(0.5, 0.25, far) + argue * 0.2, mix(0.35, 0, far) - startle * 0.5, f.t * (argue ? 17 : 6));
        // dizzy: little stars round the head
        if (twin && since >= 0 && since < 1.15) for (let c = 0; c < 4; c++) { const a = f.t * 6 + c * Math.PI / 2; H.set(P.x + Math.cos(a) * 0.4 * k, P.y + (1 + Math.sin(a * 2) * 0.05) * k, P.z + Math.sin(a) * 0.3); kit.over.spot(Ink.glint, H, 0.23 * k * (1 - smooth((since - 0.85) / 0.3)), c % 2 ? HOT : GOLD, 0.95); }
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
        if (!m.left) { m.left = true; const g = ghosts[0].on ? ghosts[1] : ghosts[0]; g.on = true; g.age = 0; g.rel0 = Math.min(0, o.z - f.hero.z); g.s = s; g.twin = !!o.twist; g.puffed = false; g.kerb = f.hero.x > 0.3 ? -1 : f.hero.x < -0.3 ? 1 : -s; }
        return;
      }
      // dust where it pushes out of the gutter
      if (m.out < 0.3 && o.k < 0.4) { m.out += f.g; if (Math.random() < f.g * 22) for (const side of o.twist ? [1, -1] : [s]) { O.set(side * 3.1, 0.15, o.z + 0.5); kit.bits.puff(O, -side * Math.random(), 0.6, Math.random() - 0.5, DUST, 0.26, 0.6); } }
      if (o.twist) { one(o, f, m, 1, 6, 3.5, MEET, GAP2, true); one(o, f, m, -1, 6, 3.5, MEET, GAP2, true); }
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
