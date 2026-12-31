/**
 * The 'lantern': a glass globe in a brass cage, a small violet light captive in it, hanging from a cable across the street. The sword strikes it like a bell: it does not break; it whirls up round the cable,
 * winds its cord and stays up there burning light blue-white, and a spark jumps on to the next one. Not struck, it stays dark and swings aside.
 */
import { Color, Quaternion } from 'three';
import { Orb } from '../things-solid.ts';
import { clamp, LIGHT, mix, PALE, rnd, SKY, smooth, VIOLET, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const CARRY = 6, R = 0.48, END = 4.7, HIGH = 5.45, SAG = 0.4, SHORT = 1.05, CORD = tone('#24183A'), BRASS = tone('#8A5A3A'), SEGS = 14;
const cableY = (x: number) => HIGH - SAG * (1 - (x / END) ** 2);
const P = V(), H = V(), A = V(), B = V(), D = V(), Q = new Quaternion(), QY = new Quaternion(), UP = V(0, 1, 0), LINE = new Float32Array(3 * (SEGS + 1)), TWO = new Float32Array(6);
interface Own { cut: number; degrees: number; missed: number; out: number; at: P3; spark: number }
interface Hung { group: number; x: number; y: number; z: number; from: number }

const make: MakeActor = async (kit) => {
  const cage = kit.shape(await kit.load('drum/cast-street'), 'cage', 20);
  const memory = new Memory<Own>(() => ({ cut: -1, degrees: 0, missed: -1, out: 1, at: V(), spark: 0 }), (m, o, f) => { m.cut = o.state === 'cut' && o.since > 0.6 ? f.t - o.since : -1; m.degrees = o.degrees; m.missed = -1; m.spark = 0; m.at.set(o.x, o.y, o.z); });
  const hung: Hung[] = Array.from({ length: 24 }, () => ({ group: 0, x: 0, y: 0, z: 0, from: 0 })), row: Hung[] = []; let n = 0;
  const arcs = Array.from({ length: 4 }, () => ({ a: V(), b: V(), t: -9 })); let arc = 0; const last = { group: -1, at: V() };
  const strike = (o: Thing, m: Own, f: Frame, degrees: number, nth: number) => {
    if (m.cut >= 0) return; m.cut = f.t; m.degrees = degrees;
    if (nth > 1 && last.group === o.group) { const c = arcs[arc = (arc + 1) % arcs.length]; c.a.copy(last.at); c.b.copy(m.at); c.t = f.t; }
    last.group = o.group; last.at.copy(m.at);
    const way = -Math.cos(degrees * Math.PI / 180); kit.bits.burst(m.at, 12, [WHITE, LIGHT], 4, 1, f.speed * 0.5, 0.07, 0.4); kit.bits.burst(A.set(m.at.x + way * R, m.at.y, m.at.z - R), 6, [WHITE], 2.5, 0.5, f.speed * 0.6, 0.1, 0.25);
  };
  const cord = (a: P3, b: P3, width: number) => { TWO[0] = a.x; TWO[1] = a.y; TWO[2] = a.z; TWO[3] = b.x; TWO[4] = b.y; TWO[5] = b.z; kit.under.line(TWO, 2, width, width, CORD, 1, 0, 0, 1); };

  const draw = (o: Thing, f: Frame) => {
    const m = memory.of(o, f), id = o.id * 1.7;
    if (o.state === 'cut' && m.cut < 0 && o.since > 0.45) strike(o, m, f, o.degrees, 1);          // in case the word of it was lost
    if ((o.state === 'passed' || o.state === 'hit') && m.cut < 0 && m.missed < 0) { m.missed = f.t; m.out = o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : o.id % 2 ? 1 : -1; kit.bits.burst(m.at, 5, [PALE, VIOLET], 2, 0.5, f.speed * 0.5, 0.05, 0.4); }
    H.set(o.x, cableY(o.x), o.z); const long = H.y - o.y; let len = long, side = 0.035 * Math.sin(f.t * 1.7 + id), fore = 0.05 * Math.sin(f.t * 1.3 + id * 2), wide = 1, tall = 1;
    const lit = m.cut >= 0, t = lit ? f.t - m.cut : 0, near = o.state === 'near' && !lit;
    // the whole span is knocked on ahead of him, bowing like a struck string: so the light stays before his eyes for a while
    if (lit) { H.z += CARRY * (1 - Math.exp(-Math.max(0, t - 0.06) * 2.4)); H.y = cableY(o.x) - 0.12 * smooth(t / 0.4); }
    if (lit) {
      // two or three pictures of the blow, then up and over the cable, forwards, away from him
      const u = Math.max(0, t - 0.06), way = -Math.cos(m.degrees * Math.PI / 180), loop = 1 - (1 - clamp(u / 0.85)) ** 2.2;
      if (t < 0.14) { const q = Math.sin(t / 0.14 * Math.PI); wide = 1 + 0.3 * q; tall = 1 - 0.28 * q; }
      len = mix(long, SHORT + 0.12 * Math.sin(id), smooth(u / 0.7)); fore = loop * Math.PI * 2 + (u > 0.85 ? 0.45 * Math.sin((u - 0.85) * 4.2) * Math.exp(-(u - 0.85) * 1.1) : 0) + (u > 0 ? 0.05 * Math.sin(f.t * 2 + id) : 0);
      side = way * 0.8 * Math.sin(Math.min(u * 4.5, Math.PI / 2)) * Math.exp(-u * 1.7) * Math.cos(u * 3) + 0.07 * Math.sin(f.t * 1.8 + id);
    } else if (m.missed >= 0) { const u = f.t - m.missed; side = m.out * smooth(u / 0.16) * (0.6 + 0.22 * Math.cos(u * 4.5) * Math.exp(-u * 1.5)); }
    P.set(H.x + len * Math.sin(side), H.y - len * Math.cos(side) * Math.cos(fore), H.z + len * Math.cos(side) * Math.sin(fore)); m.at.copy(P);
    // the cage hangs along its cord
    D.copy(H).sub(P).normalize(); Q.setFromUnitVectors(UP, D).multiply(QY.setFromAxisAngle(UP, id + (lit ? 9 * (1 - Math.exp(-t * 2)) : 0.3 * Math.sin(f.t * 0.7 + id))));
    const i = cage.put(P, Q, wide, tall), flash = lit && t < 0.09 ? 1 : 0;
    cage.light(i, lit ? 1.1 : near ? 0.45 : m.missed >= 0 ? 0.05 : 0.18, flash, 0, lit ? 1 : 0);
    cord(H, A.copy(P).addScaledVector(D, 0.8 * tall), 0.034);
    // the cord that is wound up sits on the cable
    if (long - len > 0.2) { const w = clamp((long - len) / 2.6) * 0.22; cord(A.set(H.x - w, H.y, H.z), B.set(H.x + w, H.y, H.z), 0.05 + w * 0.3); }
    const beat = 0.5 + 0.5 * Math.sin(f.clock * 3.1 + id);
    kit.orbs.put(Orb.globe, P, R * (wide + tall) / 2, lit ? 0 : near ? 0.62 : m.missed >= 0 ? 0.08 : 0.3 + 0.08 * beat, lit ? 1.75 - 0.15 * beat : near ? 0.7 : 0, id);
    if (lit) {
      // burning: a white heart behind the front bars, a soft light round it and on the street
      const up = smooth(t / 0.25); kit.over.spot(0, P, 0.36 * up, WHITE, 0.85, 0.9); kit.over.spot(0, P, (1.3 + 0.1 * beat) * up, LIGHT, 0.27, 0, 0, 0, 0, 0.8); kit.over.spot(0, P, 2.5 * up, SKY, 0.2, 0, 0, 0, 0, 0.8);
      if (flash) kit.over.spot(6, P, 2.2, WHITE, 1);
      kit.under.floor(0, P.x, P.z, 4.2, 4.2, LIGHT, 0.34 * up, 0, 0, 0, 0.06);
      if (t > 0.3 && Math.random() < f.dt * 3) kit.bits.one(A.set(P.x + rnd(-0.5, 0.5), P.y + rnd(-0.4, 0.5), P.z), rnd(-0.3, 0.3), rnd(-0.2, 0.4), 0, LIGHT, 0.04, 0.6, 1.5);
    } else {
      // the little captive: asleep low in the glass; awake it rises and leans towards him and his sword
      if (near) { D.set(f.hero.x - P.x, 1.6 - P.y, f.hero.z - P.z).normalize(); A.copy(P).addScaledVector(D, 0.24); const open = Math.sin(f.clock * 2.3 + id) > 0.96 ? 0.3 : 1; kit.over.spot(0, A, 0.3 * open, PALE, 1, 0.9); kit.over.spot(0, P, 0.95, VIOLET, 0.35); }
      else { A.set(P.x + 0.05 * Math.sin(f.clock * 1.3 + id), P.y - 0.14 + 0.03 * Math.sin(f.clock * 2 + id), P.z); kit.over.spot(0, A, m.missed >= 0 ? 0.14 : 0.22 + 0.03 * beat, VIOLET, m.missed >= 0 ? 0.5 : 0.9, 0.5); }
    }
    kit.shade(P.x, P.z, 0.55, 0.55, Math.max(0, P.y - 0.5), lit ? 0.25 : 0.55);
    if (n < hung.length) { const h = hung[n++]; h.group = o.group; h.x = o.x; h.y = H.y; h.z = H.z; h.from = o.z; }
  };
  /** One cable for each group, from house to house, through the knots its lanterns hang from. */
  const after = (f: Frame) => {
    for (let i = 0; i < n; i++) {
      const g = hung[i].group; let done = false; for (let j = 0; j < i; j++) if (hung[j].group === g) done = true; if (done) continue;
      row.length = 0; for (let j = i; j < n; j++) if (hung[j].group === g) { let a = row.length; while (a > 0 && row[a - 1].x > hung[j].x) a--; row.splice(a, 0, hung[j]); }
      for (let s = 0; s <= SEGS; s++) {
        const x = -END + 2 * END * s / SEGS; let r = 0; while (r < row.length && row[r].x < x) r++;
        const l = r ? row[r - 1] : null, h = r < row.length ? row[r] : null, x0 = l ? l.x : -END, x1 = h ? h.x : END, k = clamp((x - x0) / Math.max(0.01, x1 - x0));
        LINE[s * 3] = x; LINE[s * 3 + 1] = mix(l ? l.y : cableY(-END), h ? h.y : cableY(END), k); LINE[s * 3 + 2] = mix(l ? l.z : h!.from, h ? h.z : l!.from, k);
      }
      kit.under.line(LINE, SEGS + 1, 0.055, 0.055, CORD, 1, 0, 0, 1);
      for (const s of [0, SEGS]) kit.under.spot(0, A.set(LINE[s * 3], LINE[s * 3 + 1], LINE[s * 3 + 2]), 0.22, BRASS, 1, 0, 0, 1);
    }
    n = 0;
    for (const c of arcs) { const age = f.t - c.t; if (age < 0 || age > 0.2) continue; kit.over.bolt(c.a, c.b, 9, 0.14, 0.07 * (1 - age * 3), Math.floor(f.clock * 30) + c.a.x * 7, WHITE, LIGHT, 1 - age * 3, clamp(age / 0.05), 1); }
    memory.sweep(f);
  };
  return {
    kinds: ['lantern'], draw, after,
    onEvent(e, o, f) { if (e.type === 'cut' && o) strike(o, memory.of(o, f), f, e.degrees, e.nth); },
    reset() { memory.clear(); n = 0; last.group = -1; for (const c of arcs) c.t = -9; },
  };
};
export default make;
