/**
 * The web of stolen cable (things-net.ts) and its spider, a round little robot with a spool on its back (blender/cast_spider.py). At first sight it is still drawing the last ring over the top; when the web is done
 * it hangs before it on its own thread, sees him coming and its eyes grow. Cut: up the thread like a lift, legs folded. Not cut: the web tears on him, the spider swings back out of his way and shrugs. What is left hangs at the sides until the camera has passed.
 */
import { Euler, Quaternion } from 'three';
import { CAUGHT, MID, Net } from '../things-net.ts';
import { clamp, GOLD, hash, Ink, mix, PALE, rnd, smooth, V, VIOLET, WARM, WHITE, type P3, type Tone } from '../things-ink.ts';
import type { Frame, MakeActor, Thing } from './kit.ts';

const SIZE = 1.3, DONE = 0.35, A = V(), B = V(), C = V(), D = V(), K = V(), YY = V(0, 1, 0), E = new Euler(0, 0, 0, 'YXZ'), Q = new Quaternion(), QE = new Quaternion(), QL = new Quaternion(), CABLE: Tone = [0.72, 0.66, 0.95];
interface Web { net: Net; id: number; at: P3; /** how far it has gone up its thread */ up: number; k: number; near: number; scare: number; /** 1 while a moth or a ladder flies before it: its web steps back into the dark */ dim: number; seen: number; freed: boolean; /** where its lamps hung at the cut */ from: P3[] }

const make: MakeActor = async (kit) => {
  const m = await kit.load('drum/cast-spider'), body = kit.shape(m, 'body', 3, true), eye = kit.shape(m, 'eye', 6), leg = kit.shape(m, 'leg', 48), pipe = kit.shape(m, 'cable', 900), knot = kit.shape(m, 'knot', 24), lamp = kit.shape(m, 'lamp', 20);
  const webs: Web[] = [0, 1, 2].map(() => ({ net: new Net(), id: -1, at: V(), up: 0, k: 0, near: 0, scare: 0, dim: 0, seen: 0, freed: false, from: CAUGHT.map(() => V()) }));
  const of = (o: Thing, f: Frame) => { for (const w of webs) if (w.net.live && w.id === o.id) return w; let w = webs[0]; for (const x of webs) if (!x.net.live || (w.net.live && x.net.z < w.net.z)) { w = x; if (!x.net.live) break; } w.net.begin(o.z, o.id % 50); w.id = o.id; w.up = w.near = w.scare = 0; w.k = o.k; w.freed = false; w.seen = f.clock; w.at.set(2.6, 2.6, o.z - 0.3); return w; };
  const bone = (a: P3, b: P3, thick: number) => { K.subVectors(b, a); const l = K.length() || 1e-3; leg.put(a, QL.setFromUnitVectors(YY, K.multiplyScalar(1 / l)), thick, l); };

  /** at: its middle. fold 0..1: legs drawn in; shrug 0..1; work: its needle is at `tip`. */
  const spider = (w: Web, f: Frame, fold: number, shrug: number, tip: P3 | null) => {
    const c = f.clock, panic = w.near * (1 - fold), p = w.at, s = SIZE; A.copy(p); A.x += Math.sin(c * 47) * 0.03 * panic; A.y += Math.sin(c * 2.1) * 0.04 * (1 - panic) + shrug * 0.10;
    // the thread it hangs on goes up out of the picture
    B.set(A.x, 9, A.z); K.subVectors(B, A); pipe.light(pipe.put(A, QL.setFromUnitVectors(YY, K.normalize()), Math.max(0.024, A.distanceTo(f.camera.position) * 0.0016), 9 - A.y), 0.35);
    // it looks at its needle, then at him
    const see = tip ? 0 : 1, yaw = Math.PI + (tip ? clamp((A.x - tip.x) * 1.2, -0.5, 0.5) : Math.atan2(A.x - f.hero.x, Math.max(1, A.z - f.hero.z)) * -0.6), roll = tip ? 0.16 * Math.sin(c * 9) : shrug * 0.28 + Math.sin(c * 1.6) * 0.06 + panic * Math.sin(c * 23) * 0.10; Q.setFromEuler(E.set(0.12 * see + fold * -0.2, yaw, roll)); const b = body.put(A, Q, s, s * (1 + 0.14 * fold)); body.light(b, 0.12);
    const big = 1 + 0.55 * smooth(w.scare) + 0.12 * panic * Math.sin(c * 31); for (const e of [-1, 1]) { B.set(0.165 * e, 0.12, 0.30).multiplyScalar(s).applyQuaternion(Q).add(A); C.copy(tip ?? D.copy(f.hero).setY(f.hero.y + 1.4)).sub(B); C.z = Math.min(C.z, tip ? C.z : -1.2); C.y = Math.max(C.y * 0.6, -0.55 * Math.hypot(C.x, C.z)); QE.setFromUnitVectors(K.set(0, 0, 1), C.normalize()); const i = eye.put(B, QE, s * big); eye.color(i, WHITE, 1.5); eye.light(i, 0, 0); }
    // eight legs with one knee; on the front right one sits the needle
    for (let i = 0; i < 8; i++) {
      const e = i < 4 ? -1 : 1, n = i % 4, q = (n - 1.5) / 1.5, wave = panic ? Math.sin(c * 34 + i * 2.1) * 0.16 * panic : Math.sin(c * 2.4 + i * 1.3) * 0.04, up = shrug * (n === 3 ? 0.55 : 0.1);
      B.set(e * 0.33, 0.05 - n * 0.02, q * 0.20).multiplyScalar(s).applyQuaternion(Q).add(A);
      C.set(e * mix(0.78 + 0.06 * n, 0.36, fold), mix(0.42 + 0.10 * q + wave + up, 0.62, fold), q * mix(0.45, 0.15, fold)).multiplyScalar(s).applyQuaternion(Q).add(A);
      K.set(e * mix(1.08 + 0.05 * n, 0.12, fold), mix(-0.12 + 0.34 * q + wave * 1.6 + up * 1.7, 0.98, fold), q * mix(0.62, 0.1, fold)).multiplyScalar(s).applyQuaternion(Q).add(A); D.copy(K); if (tip && i === 3) D.copy(tip);
      bone(B, C, s * 1.15); bone(C, D, s * 0.95);
    }
  };

  const draw = (w: Web, f: Frame) => {
    const n = w.net, c = f.clock, whole = n.state === 'whole', cut = n.state === 'cut', a = n.age, eye_ = f.camera.position, drawn = whole ? smooth(w.k / DONE) * 0.999 + 0.001 : 1; n.step(f.g, f.hero); n.draw(pipe, eye_, c, w.near, drawn, w.dim);
    for (let i = 0; i < 7; i++) { n.knotAt(i, A); if (whole) n.breathe(A, c, w.near); else if (i === 6) break; const s = i < 6 ? 0.115 : 0.075; Q.setFromEuler(E.set(0, Math.PI, i * 1.1)); knot.color(knot.put(A, Q, s), CABLE); }
    // what it has stolen: violet as long as it is caught, warm white as soon as the web is cut
    for (let i = 0; i < CAUGHT.length; i++) {
      n.lampAt(i, A); if (whole) n.breathe(A, c, w.near); const free = cut ? smooth(a / 0.3) : 0, swing = Math.sin(c * 2.2 + i * 2) * 0.12 + (whole ? w.near * Math.sin(c * 30 + i) * 0.15 : 0);
      // freed: they do not go with the rags but rise from where they hung into one row over the street, whole and burning, go on before him and let him pass below
      if (cut) { if (!w.freed) w.from[i].copy(A); const u = smooth(a / 0.8), x = (i - (CAUGHT.length - 1) / 2) * 0.95; A.set(mix(w.from[i].x, x, u), mix(w.from[i].y, 4.15 - 0.03 * x * x, u), n.z + 8 * (1 - Math.exp(-a * f.speed / 8))); }
      Q.setFromEuler(E.set(swing * 0.4, 0, swing)); const s = (1.05 + 0.15 * hash(i, 3)) * (1 + 0.45 * free), j = lamp.put(A, Q, s); lamp.light(j, cut ? 0.85 * (1 - free) : 0.85 + 0.15 * Math.sin(c * 6 + i * 2), 0.1 * free, 0, 0); if (cut) lamp.color(j, [mix(1, 1.6, free), mix(1, 1.35, free), mix(1, 0.62, free)]);
      B.set(Math.sin(swing) * 0.25 * s, -0.25 * s, 0).add(A); B.addScaledVector(C.subVectors(f.camera.position, B).normalize(), 0.3 * s); kit.shine(B, 0.34 + 0.16 * free, cut ? WARM : VIOLET, 0.5 - 0.15 * free); if (cut) kit.over.spot(0, B, 0.3 * s * free, WARM, 0.42, 0.1);
    }
    if (cut) { w.freed = true; // a string of lights again: the cord they hang from
      const u = smooth(a / 0.8), z = n.z + 8 * (1 - Math.exp(-a * f.speed / 8)); if (u > 0.5) { for (let i = 0; i <= 12; i++) { const x = (i - 6) * 0.8; CORD_[i * 3] = x; CORD_[i * 3 + 1] = 4.24 - 0.03 * x * x; CORD_[i * 3 + 2] = z; } kit.under.line(CORD_, 13, 0.05, 0.05, [0.02, 0.014, 0.04], smooth((u - 0.5) * 2), 0, 0, 1); } }
    // ── the spider
    if (whole) {
      const busy = w.k < DONE; w.scare = clamp(w.scare + (busy ? -4 : 3.5) * f.g); if (busy) { n.tip(drawn, C); n.breathe(C, c, 0); B.set(C.x * 0.86, Math.min(C.y - 0.1, 2.75), C.z - 0.42); } else B.set(0, MID.y + 1.12 + 0.05 * w.near, n.z - 0.42);
      w.at.lerp(B, w.seen === c ? 1 : 1 - Math.exp(-f.g * (busy ? 14 : 6))); const at = busy ? A.copy(C) : null; if (at) { const z = 0.6 + 0.4 * Math.sin(c * 61) * Math.sin(c * 23); D.copy(C); D.z -= 0.08; kit.shine(D, 0.48 * z + 0.02, WHITE, 1); kit.over.spot(Ink.glint, D, 1.1 * z, WHITE, 1, 0, 0, 0, 0, 0.8); if (Math.random() < f.g * 30) kit.bits.one(D, rnd(-1.5, 1.5), rnd(-0.5, 2), rnd(-1.5, 0), Math.random() < 0.3 ? GOLD : PALE, 0.045, 0.5); }
      TIP.copy(C); spider(w, f, 0, 0, at ? TIP : null);
    } else if (w.at.y < 8.5) {
      const go = cut ? a : a - 0.75, shrug = cut ? 0 : smooth(a, 0.15, 0.35) * (1 - smooth(a, 0.65, 0.8)); w.near = 0; if (!cut && go < 0) { const l = 1 - Math.exp(-f.g * 13); w.at.x += (0.7 - w.at.x) * l; w.at.y += (3.55 - w.at.y) * l; w.at.z += (n.z + 6 - w.at.z) * l; } if (go > 0) { w.up += (cut ? 70 : 34) * f.g; w.at.y += w.up * f.g; } w.scare = cut ? 1 : 0.2; spider(w, f, cut ? smooth(a, 0, 0.09) : smooth(go, 0, 0.12), shrug, null);
    }
  };
  const TIP = V(), CORD_ = new Float32Array(39);
  return {
    kinds: ['web'],
    draw(o, f) {
      const w = of(o, f); w.k = o.k; let hidden = 0; for (const x of f.v.things) if ((x.kind === 'moth' || x.kind === 'ladder') && x.state === 'coming' && x.z < o.z && x.z > f.hero.z - 1) hidden = 1; w.dim += (hidden - w.dim) * (1 - Math.exp(-f.g * 5)); w.near = o.state === 'near' ? Math.min(1, w.near + f.g * 8) : w.near; const x = clamp(f.hero.x, -1.7, 1.7);
      if (w.net.state === 'whole' && (o.state === 'cut' || o.state === 'hit')) { if (o.state === 'cut') w.net.cut(o.degrees, x, 1.3, kit.bits, f.speed); else w.net.tear(f.hero, kit.bits, f.speed); }
    },
    after(f) { const e = f.camera.position.z; for (const w of webs) if (w.net.live) { if (w.net.z < (f.v.at === 'run' ? e - 3 : f.hero.z - 12)) { w.net.live = false; continue; } draw(w, f); } },
    reset() { for (const w of webs) w.net.live = false; },
  };
};
export default make;
