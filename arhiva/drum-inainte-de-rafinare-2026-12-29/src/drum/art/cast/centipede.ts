/**
 * The robot centipede (blender/cast_centipede.py): comes out of the gutter, trots across and lies over the whole road with a stolen lamp on every back: low and wide = jump.
 * Every segment sits at its own distance along one path (round out of the kerb, then straight across), so the body follows the head by itself. `twist`: two half ones meet head-on, see stars, argue.
 */
import { Quaternion } from 'three';
import { SPAN } from '../../types.ts';
import { clamp, mix, Ink, HOT, GOLD, DUST, VIOLET } from '../things-ink.ts';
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
const toward = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-centipede');
  const seg = kit.shape(model, 'seg', 30, true), leg = kit.shape(model, 'leg', 60), lamp = kit.shape(model, 'lamp', 30), head = kit.shape(model, 'head', 4), feeler = kit.shape(model, 'feeler', 8);
  const mem = new Memory(() => ({ arrived: -1, out: 0 }), (m) => { m.arrived = -1; m.out = 0; });

  /** One centipede: head and `n` segments, coming from side `s`. */
  function one(o: Thing, f: Frame, m: { arrived: number }, s: number, n: number, x0: number, end: number, gap: number, twin: boolean) {
    const total = ARC + (x0 - R - end), u = clamp(o.k / SPAN), gone = o.state === 'passed', since = m.arrived < 0 ? -1 : f.t - m.arrived, hit = o.state === 'hit' ? o.since : -1;
    let d = 0.45 + (total - 0.45) * (1 - (1 - u) ** 1.35); if (gone) d += o.since * 3.2;
    const still = since < 0 || gone ? 0 : clamp(since / 0.4), spring = hit < 0 ? 0 : Math.exp(-2.6 * hit), squeeze = 1 - 0.34 * spring * Math.sin(hit * 17);
    // it has seen him: a start, then the lamps are pulled down
    const seen = twin ? smooth((since - 1.15) / 0.2) : smooth((since - 0.15) / 0.2), startle = since < 0 || gone ? 0 : Math.sin(clamp((since - (twin ? 1.15 : 0.15)) / 0.3) * Math.PI), duck = smooth((since - (twin ? 1.4 : 0.45)) / 0.35);
    const bump = twin && since >= 0 ? Math.exp(-5 * since) : 0, argue = twin && since > 0.45 && !gone ? 1 - seen : 0;
    for (let i = 0; i <= n; i++) {
      const at = d - i * gap; if (at < -0.55) continue; const size = smooth((at + 0.55) / 0.6); path(s, x0, o.z, at);
      const ph = f.t * (gone ? 24 : 15) - i * 1.15 + s, wave = still * 0.17 * Math.sin(i * 0.85 - f.t * 3.6) * (i ? 1 : 0.4);
      P.set(AT.x * (hit < 0 ? 1 : squeeze) + s * bump * 0.22 * Math.sin(since * 26) , Math.abs(Math.sin(ph * 0.5)) * 0.025 + spring * Math.abs(Math.sin(hit * 13 - i * 0.7)) * 0.34 - (1 - size) * 0.25, AT.z + wave);
      // the wave bends each back along itself
      const yaw = AT.yaw + still * -s * 0.42 * Math.cos(i * 0.85 - f.t * 3.6) * (i ? 1 : 0);
      for (const side of [1, -1]) {
        const step = Math.sin(ph + (side > 0 ? 0 : Math.PI)), up = Math.max(0, Math.cos(ph + (side > 0 ? 0 : Math.PI)));
        QA.setFromAxisAngle(Y, yaw + (side > 0 ? 0 : Math.PI)); H.set(0.21, 0.23, 0).applyQuaternion(QA).multiplyScalar(size).add(P);
        QA.multiply(QB.setFromAxisAngle(Y, -side * step * 0.5)).multiply(QB.setFromAxisAngle(Z, up * 0.5));
        if (i) leg.put(H, QA, size * 1.08);
      }
      if (i % 2 === 0) kit.shade(P.x, P.z, 0.26 * size, 0.26 * size, 0, 0.55);
      if (i) {
        Q.setFromAxisAngle(Y, yaw); const j = seg.put(P, Q, size * (i === n ? 0.95 : 1.14), size * (i === n ? 0.9 : 1.02)); if (i % 2) seg.color(j, [0.88, 0.8, 1.05]);
        // a lamp on every back, swaying; pulled down low once it has been seen
        QB.setFromAxisAngle(Z, Math.sin(ph * 0.5 + i) * 0.09 + duck * (i % 2 ? 0.2 : -0.2) + spring * Math.sin(hit * 19 + i) * 0.5); Q.multiply(QB); H.set(0, 0.47 - duck * 0.07, 0).multiplyScalar(size).add(P); H.y += startle * 0.05;
        const l = lamp.put(H, Q, size, size * (1 - duck * 0.3)); lamp.light(l, 1, 0.06 + 0.05 * Math.sin(f.clock * 5 + i));
        L.set(0, 0.17 * (1 - duck * 0.3) * size, 0).add(H); kit.shine(L, 0.32 * size, VIOLET, 0.6);
      } else {
        // the head walks where it goes, but half looks at us; arriving it starts, and after a jump it looks back over its shoulder
        let look = toward(yaw, Math.PI, twin ? 0.55 : 0.4); look = toward(look, Math.PI, gone ? clamp(o.since * 5) : seen);
        const nod = argue * Math.max(0, Math.sin(f.t * 11 + (s > 0 ? 0 : Math.PI))); P.x -= s * nod * 0.12; P.y += startle * 0.13;
        Q.setFromAxisAngle(Y, look).multiply(QB.setFromAxisAngle(X, nod * 0.28 - startle * 0.2)).multiply(QB.setFromAxisAngle(Z, bump * Math.sin(since * 30) * 0.3));
        const big = 1.22 + startle * 0.08; head.put(P, Q, big * size * (1 + bump * 0.18), big * size * (1 - bump * 0.3));
        for (const side of [1, -1]) {
          const fist = gone && side === -s, wag = fist ? 0.9 + 0.55 * Math.sin(f.t * 22) : Math.sin(f.t * (argue ? 17 : 6) + side * 2) * (0.14 + argue * 0.45) - startle * 0.5;
          H.set(side * 0.13, 0.6, 0.08).multiplyScalar(big).applyQuaternion(Q).add(P); QA.copy(Q).multiply(QB.setFromAxisAngle(Z, -side * (0.3 + (fist ? 0.5 : 0)))).multiply(QB.setFromAxisAngle(X, wag));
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
      // dust where it pushes out of the gutter
      if (m.out < 0.3 && o.k < 0.4) { m.out += f.g; if (Math.random() < f.g * 22) for (const side of o.twist ? [1, -1] : [s]) { O.set(side * 3.1, 0.15, o.z + 0.5); kit.bits.puff(O, -side * Math.random(), 0.6, Math.random() - 0.5, DUST, 0.26, 0.6); } }
      if (o.twist) { one(o, f, m, 1, 6, 3.5, 0.34, GAP2, true); one(o, f, m, -1, 6, 3.5, 0.34, GAP2, true); }
      else one(o, f, m, s, 12, 3.3, -2.95, GAP, false);
    },
    after(f) { mem.sweep(f); },
    reset() { mem.clear(); },
  };
};
export default make;
