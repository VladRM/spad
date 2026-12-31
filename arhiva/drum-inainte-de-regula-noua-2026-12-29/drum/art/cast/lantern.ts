/**
 * The 'lantern': a dead street lamp hanging from a cable across the street: pewter cage, smoky glass, a cold wick with one faint ember of the same light as the sword. The nearer the blade, the livelier
 * the ember; the lamp leans towards it. The sword touches it: nothing breaks, flies off or flashes: the light comes in at the touch, cage and glass turn warm gold, and the same lantern swings up out of
 * the way, whole and burning, and lets him pass below. Not struck, it stays dark and swings aside.
 */
import { Color, Quaternion } from 'three';
import { makeBody, Orb } from '../things-solid.ts';
import { clamp, mix, PALE, rnd, smooth, VIOLET, WARM, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** Seen first from far away: so much larger (four together a little less), its neighbours moved apart and up by as much; true size and place from TRUE units on (0.8 s before the touch), WHOLE = where it is first seen. */
const FAR = 1.8, FOUR = 1.2, TRUE = 5.8, WHOLE = 23, SPREAD = 1.12, UPWARD = 0.6, SMOKE = tone('#2B2A63'), WICK = tone('#8D8AA6'), EMBER = tone('#5FE6FF'), FLAME = tone('#FFA53A'), PEWTER: Tone = [0.10, 0.12, 0.26], GOLDEN: Tone = [1.25, 1.12, 0.92];
const CARRY = 11, R = 0.48, END = 4.7, HIGH = 5.45, SAG = 0.4, SHORT = 0.95, CORD = tone('#24183A'), BRASS = tone('#8A5A3A'), SEGS = 14;
const cableY = (x: number) => HIGH - SAG * (1 - (x / END) ** 2);
const P = V(), H = V(), A = V(), B = V(), D = V(), Q = new Quaternion(), QY = new Quaternion(), UP = V(0, 1, 0), LINE = new Float32Array(3 * (SEGS + 1)), TWO = new Float32Array(6);
const SKIN: [number, number, number] = [1, 1, 1];
interface Own { cut: number; degrees: number; missed: number; out: number; at: P3; spark: number }
interface Hung { group: number; x: number; y: number; z: number; from: number }

const make: MakeActor = async (kit) => {
  const cage = kit.shape(await kit.load('drum/cast-street'), 'cage', 20);
  // the cage has its own coat: dead metal has a thin cool edge instead of the peach one of the creatures; the third number of light() = how much it burns
  const own = makeBody(), base = own.material.onBeforeCompile;
  own.material.onBeforeCompile = (sh, gl) => { base.call(own.material, sh, gl); sh.fragmentShader = sh.fragmentShader.replace('vec3(1., .60, .44) * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 1.7) * .45);', 'vec3(1., .60, .44) * vFx.z * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 1.7) * .45);\ntotalEmissiveRadiance += vec3(.30, .62, .95) * (1. - vFx.z) * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.8) * .5 + diffuseColor.rgb * vFx.z * .55;'); };
  own.material.customProgramCacheKey = () => 'drum-lantern'; cage.mesh.material = own.material;
  const memory = new Memory<Own>(() => ({ cut: -1, degrees: 0, missed: -1, out: 1, at: V(), spark: 0 }), (m, o, f) => { m.cut = o.state === 'cut' && o.since > 0.6 ? f.t - o.since : -1; m.degrees = o.degrees; m.missed = -1; m.spark = 0; m.at.set(o.x, o.y, o.z); });
  const hung: Hung[] = Array.from({ length: 24 }, () => ({ group: 0, x: 0, y: 0, z: 0, from: 0 })), row: Hung[] = []; let n = 0;
  const arcs = Array.from({ length: 4 }, () => ({ a: V(), b: V(), t: -9 })); let arc = 0; const last = { group: -1, at: V() };
  const strike = (o: Thing, m: Own, f: Frame, degrees: number, nth: number) => {
    if (m.cut >= 0) return; m.cut = f.t; m.degrees = degrees;
    if (nth > 1 && last.group === o.group) { const c = arcs[arc = (arc + 1) % arcs.length]; c.a.copy(last.at); c.b.copy(m.at); c.t = f.t; }
    last.group = o.group; last.at.copy(m.at);
  };
  const cord = (a: P3, b: P3, width: number, color = CORD) => { TWO[0] = a.x; TWO[1] = a.y; TWO[2] = a.z; TWO[3] = b.x; TWO[4] = b.y; TWO[5] = b.z; kit.under.line(TWO, 2, width, width, color, 1, 0, 0, 1); };

  const draw = (o: Thing, f: Frame) => {
    const m = memory.of(o, f), id = o.id * 1.7;
    if (o.state === 'cut' && m.cut < 0 && o.since > 0.45) strike(o, m, f, o.degrees, 1);          // in case the word of it was lost
    if ((o.state === 'passed' || o.state === 'hit') && m.cut < 0 && m.missed < 0) { m.missed = f.t; m.out = o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : o.id % 2 ? 1 : -1; kit.bits.burst(m.at, 5, [PALE, VIOLET], 2, 0.5, f.speed * 0.5, 0.05, 0.4); }
    let many = 0; for (const x of f.v.things) if (x.group === o.group) many++;
    const dead = m.cut < 0 && m.missed < 0, away = clamp((o.z - f.hero.z - TRUE) / (WHOLE - TRUE)), grown = 1 + (many > 3 ? FOUR : FAR) * away, x = o.x * (1 + SPREAD * away), lift = (grown - 1) * UPWARD;
    H.set(x, cableY(x), o.z); const long = H.y - o.y - lift; let len = long, side = 0.035 * Math.sin(f.t * 1.7 + id), fore = 0.05 * Math.sin(f.t * 1.3 + id * 2), wide = 1, tall = 1;
    // `wish`: how near the blade is; the lamp leans towards it and trembles
    const wish = dead ? smooth(1 - (o.z - f.hero.z - 2.5) / 9) : 0; wide = tall = grown;
    if (dead) { side += 0.1 * away * Math.sin(f.t * 2.1 + id) + wish * (clamp((f.hero.x - o.x) * 0.06, -0.1, 0.1) + 0.022 * Math.sin(f.t * 19 + id)); fore -= wish * (0.11 + 0.02 * Math.sin(f.t * 23 + id * 2)); }
    const lit = m.cut >= 0, t = lit ? f.t - m.cut : 0, up = lit ? smooth(t / 0.4) : 0;
    // lit, it goes on before him for a while, whole and upright, and rises on its cord until he can pass below: the burning lantern is what he looks at, from the touch until it is behind him
    if (lit) {
      const on = Math.max(0, t); H.z += CARRY * (1 - Math.exp(-on * f.speed / CARRY));
      len = mix(long, Math.min(long, SHORT + 0.1 * Math.sin(id)), smooth(on / 0.42));
      const way = -Math.cos(m.degrees * Math.PI / 180), soft = Math.exp(-on * 1.5); side = way * 0.26 * Math.sin(on * 5) * soft + 0.04 * Math.sin(f.t * 1.8 + id); fore = 0.3 * Math.sin(on * 4.2) * soft + 0.04 * Math.sin(f.t * 1.3 + id);
    } else if (m.missed >= 0) { const u = f.t - m.missed; /* and up, dark: never through the lens */ len = mix(long, Math.min(long, SHORT), smooth(u / 0.42)); wide = tall = grown * mix(1, 0.5, smooth((u - 0.08) / 0.3)); side = m.out * smooth(u / 0.16) * (0.6 + 0.22 * Math.cos(u * 4.5) * Math.exp(-u * 1.5)); }
    P.set(H.x + len * Math.sin(side), H.y - len * Math.cos(side) * Math.cos(fore), H.z + len * Math.cos(side) * Math.sin(fore)); m.at.copy(P);
    // the cage hangs along its cord
    D.copy(H).sub(P).normalize(); Q.setFromUnitVectors(UP, D).multiply(QY.setFromAxisAngle(UP, id + (lit ? 0.5 * Math.sin(t * 3) * Math.exp(-t) : 0.3 * Math.sin(f.t * 0.7 + id))));
    const i = cage.put(P, Q, wide, tall), fill = lit ? smooth(t / 0.3) : 0;
    cage.light(i, 0, 0, fill, 0); SKIN[0] = mix(PEWTER[0], GOLDEN[0], fill); SKIN[1] = mix(PEWTER[1], GOLDEN[1], fill); SKIN[2] = mix(PEWTER[2], GOLDEN[2], fill); cage.color(i, SKIN, 1);
    cord(H, A.copy(P).addScaledVector(D, 0.8 * tall), 0.034 * wide);
    // the cord that is wound up sits on the cable
    if (long - len > 0.2) { const w = clamp((long - len) / 2.6) * 0.22; cord(A.set(H.x - w, H.y, H.z), B.set(H.x + w, H.y, H.z), 0.05 + w * 0.3); }
    // dead: smoke in the glass, a cold wick on its foot, dusk behind it as long as it is far
    if (!lit) {
      if (away > 0) kit.hush(P, R * wide * 1.2, R * tall * 1.25, clamp(away * 3), 0.42);
      kit.under.spot(0, P, R * wide * 1.45, SMOKE, 0.85, 0, 0, 1); cord(A.copy(P).addScaledVector(D, -0.4 * tall), B.copy(P).addScaledVector(D, -0.1 * tall), 0.1 * wide, WICK);
    }
    else kit.under.spot(0, P, R * wide * 1.5, WARM, 0.95 * fill, 0, 0, 1);
    kit.orbs.put(Orb.globe, P, R * (wide + tall) / 2, 0, 0, id);
    if (lit) {
      // the light comes in as a spark on the side of the sword and fills the glass; then it shines on the street
      const way = -Math.cos(m.degrees * Math.PI / 180), calm = 1 + 0.03 * Math.sin(f.clock * 5 + id), /* close to the lens the halo steps back: glass and cage stay to be seen */ far = smooth((P.z - f.camera.position.z - 2.5) / 6); A.set(P.x + way * R * 0.6 * (1 - fill), P.y - 0.02, P.z);
      kit.over.spot(0, A, mix(0.16, mix(0.68, 0.74, far), fill) * calm, WARM, mix(0.85, 1, far), 0.2); kit.over.spot(0, A, mix(0.1, 0.24, fill), WHITE, mix(0.6, 0.9, far), 0.3);
      /* the violet glass turns amber */ kit.over.spot(0, P, 0.8 * wide, FLAME, 0.75 * fill, 0, 0, 0.5);
      /* once it is up its glare is gone from what comes behind it; the glass burns on */ const glare = 1 - 0.75 * up; kit.over.spot(0, P, mix(0.95, 1.35, far) * fill * calm, WARM, 0.32 * glare, 0, 0, 0, 0, 0.8); kit.over.spot(0, P, 2.6 * fill, WARM, 0.14 * far * glare, 0, 0, 0, 0, 0.8);
      kit.under.floor(0, P.x, P.z, 4.2, 4.2, WARM, 0.36 * fill, 0, 0, 0, 0.06);
    } else {
      // one ember of his sword's light on the wick: breathes in its sleep, flickers and grows as the blade comes near
      const breath = 0.5 + 0.5 * Math.sin(f.clock * 1.9 + id), flick = 0.5 + 0.3 * Math.sin(f.clock * 27 + id * 5) + 0.2 * Math.sin(f.clock * 43 + id * 3), glow = m.missed >= 0 ? 0.15 : mix(0.6 + 0.3 * breath, 0.7 + 0.35 * flick, wish);
      A.copy(P).addScaledVector(D, (0.02 + 0.05 * wish * flick) * tall); A.z -= 0.1 * wide; kit.over.spot(0, A, (0.17 + 0.05 * breath + 0.11 * wish * flick) * wide, EMBER, glow, 0.2 + 0.4 * wish); kit.over.spot(0, A, (0.5 + 0.2 * wish) * wide, EMBER, 0.26 * glow);
    }
    kit.shade(P.x, P.z, 0.55, 0.55, Math.max(0, P.y - 0.5), lit ? 0.25 : 0.55);
    if (n < hung.length) { const h = hung[n++]; h.group = o.group; h.x = x; h.y = H.y; h.z = H.z; h.from = o.z; }
  };
  /** One cable for each group, from house to house, through the knots its lanterns hang from. */
  const after = (f: Frame) => {
    own.uniforms.uTime.value = f.clock % 600;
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
    for (const c of arcs) { const age = f.t - c.t; if (age < 0 || age > 0.2) continue; kit.over.bolt(c.a, c.b, 9, 0.14, 0.07 * (1 - age * 3), Math.floor(f.clock * 30) + c.a.x * 7, WHITE, WARM, 1 - age * 3, clamp(age / 0.05), 1); }
    memory.sweep(f);
  };
  return {
    kinds: ['lantern'], draw, after,
    onEvent(e, o, f) { if (e.type === 'cut' && o) strike(o, memory.of(o, f), f, e.degrees, e.nth); },
    reset() { memory.clear(); n = 0; last.group = -1; for (const c of arcs) c.t = -9; },
  };
};
export default make;
