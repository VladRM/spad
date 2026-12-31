/**
 * What the child must read from three metres away: the golden attack line, the golden plate to cut, and what the sword does to them.
 * Everything is drawn from the BattleView, so any moment can be shown on its own; events only add sparks, stars and pieces.
 * All light is drawn with premultiplied alpha: a dark soft edge under it keeps gold and white readable on a bright sky, where pure
 * additive light would vanish. No full-screen pass except the vignette, which exists only while it is seen.
 */
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, GreaterDepth, Group, InstancedBufferAttribute, InstancedBufferGeometry, LessEqualDepth, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type Camera, type DepthModes, type IUniform,
} from 'three';
import { DIR_DEG, mod } from '../core/battle.ts';
import type { AttackId, BattleEvent, BattleView, BeatView, CutDir, EnemyId, EnemyRig, HeroRig } from '../types.ts';
import { BLADE, COLORS, DUEL_CENTRE, DUEL_Z } from '../../comun/frame.ts';

const RAD = Math.PI / 180, CY = DUEL_CENTRE[1];
const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const back = (k: number) => { k = clamp(k) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };      // ends with a small overshoot

// ───────────────────────── pure parts
/** What the camera sees of the duel plane, a little inside the edges and below the row of plates on top. World units. */
export interface Bounds { x: number; y0: number; y1: number }
export const BOUNDS: Bounds = { x: 4.9, y0: 0.12, y1: 4.72 };
/** Share of the windup after which the two bright fronts stand at the ends of the line; from there they run evenly and meet at the impact. */
export const START = 0.34;
export const frontAt = (k: number) => clamp((k - START) / (1 - START));
/** How far the line reaches from the centre of the duel, backwards (negative) and forwards along `deg`. */
export function lineEnds(deg: number, b: Bounds = BOUNDS, max = 3.7): [number, number] {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); let lo = -max, hi = max;
  if (Math.abs(c) > 1e-6) { const r = b.x / Math.abs(c); lo = Math.max(lo, -r); hi = Math.min(hi, r); }
  if (Math.abs(s) > 1e-6) { const up = (b.y1 - CY) / s, down = (b.y0 - CY) / s; lo = Math.max(lo, Math.min(up, down)); hi = Math.min(hi, Math.max(up, down)); }
  return [lo, hi];
}
/** Where the blade crosses the attack line, measured along the line from its centre; null when it does not come near it. */
export function crossing(hilt: { x: number; y: number }, tip: { x: number; y: number }, deg: number): number | null {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), hx = hilt.x, hy = hilt.y - CY, dx = tip.x - hx, dy = tip.y - CY - hy;
  const across = -dx * s + dy * c, from = -hx * s + hy * c;
  if (Math.abs(across) < 0.2 * Math.hypot(dx, dy)) return null;
  const t = clamp(-from / across, 0.05, 0.97);
  if (Math.abs(from + across * t) > 0.7) return null;
  return clamp((hx + dx * t) * c + (hy + dy * t) * s, -1.7, 1.7);
}
/** Which way the tip of the ghost points: up; for a level guard away from the hand that holds the sword, unless the sword already lies nearly flat the other way. */
export function ghostAngle(guard: number, sword: number | null, left = false) {
  const g = mod(guard, 180); if (g >= 1 && g <= 179) return g;
  const own = left ? 0 : 180; return sword !== null && Math.cos((sword - own) * RAD) < -Math.cos(35 * RAD) ? 180 - own : own;
}
/** How far the line of a hold will turn. The beat shown does not tell, so it is looked up in the level by its line and windup; 0 when that is not certain. */
export function sweepOf(v: BattleView): number {
  const b = v.beat; if (b?.kind !== 'hold' || b.k >= 1) return 0;
  const windup = (b.impactAt - v.now) / (1 - b.k), all = (v.level.phases[v.phase]?.beats ?? []).flatMap((x) => x.kind === 'hold' && x.attack === b.attack && mod(x.line - b.line, 180) < 1e-6 && Math.abs(x.windup - windup) < 5 ? [x.sweep] : []);
  return all.length && all.every((x) => x === all[0]) ? all[0] : 0;
}
/** Radius of the plate, the plane it stands in, seconds it needs to fly there from the armour. */
export const PLATE = { r: 0.8, z: -1.75, fly: 0.26 };
/** Where an open plate stands, by the side of the armour it came from: x on the left, x on the right, y. Within reach of the blade, clear of the dizzy
 *  eyes (below them, or beside and above where the face is low) and with its arrow out of the lower right corner of the picture. */
export const SPOT: Record<EnemyId, [number, number, number]> = { dummy: [-0.9, 0.45, 2.42], crab: [-0.9, 0.45, 2.65], beetle: [-1.5, 1.45, 3.3], scorpion: [-1.5, 1.45, 3.3], dragon: [-0.9, 0.45, 2.8] };

/** Middle of the open plate: on the side of its armour, but an arrow that would end in the lower right corner starts on the left. */
export function plateAt(id: EnemyId, armour: number, dir: CutDir): [number, number] {
  const [l, r, y] = SPOT[id]; return [armour < 0 || dir === 'down-right' || dir === 'down' && r > 1 ? l : r, y];
}

// ───────────────────────── shaders. Colours are written in the colours of the screen (no conversion).
const GLSL = `
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float vn(float x) { float i = floor(x); return mix(hash(i), hash(i + 1.), fract(x)); }                      // corners: for lightning
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57.;
    return mix(mix(hash(a), hash(a + 1.), f.x), mix(hash(a + 57.), hash(a + 58.), f.x), f.y); }
  void over(inout vec4 d, vec3 c, float a) { a = clamp(a, 0., 1.); d = vec4(c * a + d.rgb * (1. - a), a + d.a * (1. - a)); }
  void add(inout vec4 d, vec3 c, float a) { d.rgb += c * a; d.a = max(d.a, a * .35); }
  const vec3 GOLD = vec3(1., .753, .173), DEEP = vec3(1., .47, .07), CREAM = vec3(1., .95, .74), SHADE = vec3(.27, .10, .02), ICE = vec3(.561, .957, 1.);
`;
const FLAT = 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
type U = Record<string, IUniform>;
const light = (uniforms: U, fragment: string, vertex = FLAT, depthFunc: DepthModes = LessEqualDepth) => new ShaderMaterial({
  uniforms, vertexShader: vertex, fragmentShader: GLSL + fragment, transparent: true, depthWrite: false, depthFunc, side: DoubleSide, toneMapped: false,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
});
const u = <T,>(value: T): IUniform<T> => ({ value });
const KIND: Record<AttackId, number> = { beam: 0, claw: 1, horn: 2, bolt: 3, fire: 4, wing: 5 };

/** x runs along the line from the centre of the duel, y across it. */
const LINE = `
  varying vec2 p; uniform float k, front, lo, hi, meet, hot, hotAt, time, gone, fade, pop, dim, ash; uniform int kind;
  void main() {
    vec2 q = p; float broken = 1.;
    if (gone > 0.) {                                            // pieces fall apart
      float c = floor(q.x / .34), r = hash(c + 3.), g = gone * gone;
      q.y += (r - .5) * 1.5 * g + sign(r - .5) * ash * gone; q.y += (q.x - (c + .5) * .34) * (hash(c + 9.) - .5) * 5. * g;
      broken = 1. - step(.5 - gone * .42, abs(fract(q.x / .34) - .5));
    }
    float side = q.x > meet ? hi - meet : meet - lo, ax = abs(q.x - meet), a = abs(q.y), reach = side * min(1., k / .07 + .02);
    float ends = smoothstep(0., .55, reach - ax), far = clamp(ax / side, 0., 1.);
    float d = side * (1. - front), on = front > 0. ? smoothstep(-.03, .05, ax - d) : 0.;
    float mid = hot * exp(-pow((q.x - hotAt) * 1.5, 2.));
    float w = (mix(.058, .084 + .034 * k, on) + .045 * mid) * (.25 + .75 * ends) * pop, aa = fwidth(q.y) * 1.1;
    vec4 o = vec4(0.);
    over(o, SHADE, mix(.5, .62, on) * smoothstep(w + mix(.12, .2, on), w * .8, a) * ends);
    over(o, DEEP, (.30 + .5 * on) * exp(-max(0., a - w) * mix(13., 7., on)) * ends * smoothstep(.85, .4, a));

    // the look of each attack, around the clean axis
    float s = on * ends * smoothstep(.85, .6, a), tide = ax + time * 2.2;
    if (kind == 0) {
      float b = pow(.5 + .5 * sin(tide * 5.), 6.); add(o, GOLD, s * b * exp(-a * 9.) * .9); over(o, GOLD, s * .55 * smoothstep(.02, 0., abs(a - w - .075) - .012));
    } else if (kind == 1) {
      for (int i = 0; i < 2; i++) {
        float c = (.31 + .02 * sin(time * 9.)) * (1. - .55 * far * far) + .06 * float(i), y = i == 0 ? q.y : -q.y, l = smoothstep(.95, .55, far + .1 * float(i));
        over(o, SHADE, s * .45 * smoothstep(.12, .03, abs(y - c)) * l); over(o, mix(GOLD, CREAM, .45), s * smoothstep(.058 * l + aa, .058 * l - aa, abs(y - c)) * step(.02, l));
      }
    } else if (kind == 2) {
      float c = fract((ax - a * 1.05) * 1.35 + time * 1.9), m = smoothstep(.0, .06, c) * smoothstep(.34, .26, c) * smoothstep(.46, .4, a) * step(w, a);
      over(o, mix(DEEP, GOLD, .75), s * m * .95);
    } else if (kind == 3) {
      float t = floor(time * 11.);
      for (int i = 0; i < 3; i++) {
        float f = float(i), y = ((vn(q.x * 2.6 + t * 7.3 + f * 31.) - .5) + .5 * (vn(q.x * 6.7 + t * 3.1 + f * 17.) - .5)) * (.52 + .3 * f), l = abs(q.y - y), z = i == 2 ? .6 * step(.45, vn(q.x * .9 + t * 1.7)) : 1.;
        over(o, DEEP, s * .5 * z * exp(-l * 16.)); over(o, CREAM, s * z * smoothstep(.026 + aa, .026 - aa, l));
      }
    } else if (kind == 4) {
      float n = n2(vec2(tide * 2.3, q.y * 3.4 + sign(q.y) * 7. - time * .6)) * .65 + n2(vec2(tide * 5.2, q.y * 6. + 40.)) * .35, h = .1 + .62 * n * n;
      over(o, vec3(.93, .30, .05), s * .9 * smoothstep(h + .07, h - .05, a)); over(o, vec3(1., .62, .12), s * smoothstep(h * .72 + .04, h * .72 - .06, a)); over(o, vec3(1., .85, .36), s * smoothstep(h * .45 + .03, h * .45 - .05, a));
    } else {
      for (int i = 0; i < 3; i++) {
        float f = float(i), c = (.17 + .13 * f) * (1. - .8 * far * far), l = abs(a - c), z = smoothstep(.15, .5, fract(ax * (.55 + .1 * f) + time * (1.5 - .2 * f) + f * .37 + step(0., q.y) * .4)) * smoothstep(1., .75, far + .08 * f);
        over(o, mix(GOLD, CREAM, .5), s * .85 * z * smoothstep(.038 - .006 * f + aa, .02 - .006 * f, l));
      }
    }
    float core = smoothstep(w + aa, w - aa, a);
    vec3 c = mix(mix(vec3(1., .90, .60), GOLD, on), CREAM, smoothstep(w * .75, w * .3, a) * mix(.5, .95, on));
    over(o, mix(c, vec3(1.), mid), core * max(ends, .15 * step(ax, reach)));
    add(o, vec3(1., .97, .9), mid * exp(-a * 5.) * .75 * smoothstep(.85, .5, a));

    // the two fronts: big round beads of light with a tail; they collide in the middle exactly at the impact
    if (front > 0.) {
      vec2 h = vec2(ax - d, q.y); float r = length(h), R = .15 + .06 * front, tail = h.x > 0. ? smoothstep(R * (1. - h.x / .8) + .02, R * (1. - h.x / .8) - .04, a) * step(h.x, .8) : 0.;
      over(o, SHADE, .75 * smoothstep(R + .12, R, r)); over(o, GOLD, max(smoothstep(R + aa, R - aa, r), tail)); over(o, vec3(1., .99, .92), max(smoothstep(R * .72 + .02, R * .72 - .03, r), tail * smoothstep(.09, .03, a)));
      add(o, GOLD, .6 * exp(-r * 4.) * smoothstep(.85, .5, a));
    }
    o.rgb = mix(o.rgb, vec3(.25, .22, .24) * o.a, ash * smoothstep(0., .15, gone));              // a line that was only a feint goes out at once
    gl_FragColor = o * broken * fade * dim;
  }`;
/** A ghost of the sword (mode 0) or the extra glow around the real one (mode 1). y runs along the blade from the guard. */
const SWORD = `
  varying vec2 p; uniform float time, power; uniform int mode;
  float box(vec2 q, vec2 b) { q = abs(q) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
  void main() {
    const float L = ${BLADE.toFixed(2)}; vec4 o = vec4(0.);
    float w = .125 * clamp((L - p.y) / .3, 0., 1.), blade = max(abs(p.x) - w, max(-p.y, p.y - L));
    if (mode == 0) {
      // only a dashed outline that breathes: a place to fill, never a second sword
      float d = min(blade, min(box(p - vec2(0., -.05), vec2(.26, .055)) - .02, box(p - vec2(0., -.3), vec2(.055, .2)) - .03)), dash = smoothstep(.36, .28, abs(fract(p.y * 2.6 - time * .7) - .5)), beat = .75 + .25 * sin(time * 5.);
      over(o, vec3(.05, .14, .26), .42 * smoothstep(.12, .02, abs(d))); over(o, vec3(.9, .97, 1.), .10 * smoothstep(.012, -.012, d));
      over(o, vec3(.97, 1., 1.), beat * max(dash, .16) * smoothstep(.046, .026, abs(d)));
    } else {
      float y = max(max(-p.y, p.y - L), 0.), d = length(vec2(max(abs(p.x) - w, 0.), y));
      over(o, ICE, .55 * exp(-d * 11.)); add(o, vec3(.75, .97, 1.), .6 * exp(-d * 6.) * smoothstep(.62, .3, d));
    }
    gl_FragColor = o * power;
  }`;
/** An arc of a circle of radius r, from the top, clockwise; `track`: the empty part stays visible. */
const RING = `
  varying vec2 p; uniform float r, w, arc, power, track; uniform vec3 tint;
  void main() {
    float d = abs(length(p) - r) - w, a = atan(p.x, p.y) / 6.2831853; a = a < 0. ? a + 1. : a; float aa = fwidth(p.x) * 1.2, on = arc >= .999 ? 1. : smoothstep(arc + .006, arc, a); vec4 o = vec4(0.);
    over(o, SHADE, mix(track * .75, .6, on) * smoothstep(.075, 0., d)); over(o, tint, on * smoothstep(aa, -aa, d)); over(o, vec3(1.), .6 * on * smoothstep(aa, -aa, d + w * .55));
    gl_FragColor = o * power;
  }`;
/** Curved arrow from the line to where it is going to turn. x lies along the end of the line; `way`: 1 = against the clock, -1 = with it. */
const TURN = `
  varying vec2 p; uniform float r, turn, way, power, time;
  void main() {
    float a = atan(p.y * way, p.x), s = (a - turn) * r + .44, n = length(p) - r, from = -turn * r + .52, l = max(s - from, 0.) / max(-from, .01), aa = fwidth(p.x) * 1.2;
    float body = max(abs(n) - mix(.04, .1, clamp(l, 0., 1.)), max(from - s, s)), head = max(abs(n) - .31 * (1. - s / .5), max(-s, s - .5)), d = from < 0. ? min(body, head) : head; vec4 o = vec4(0.);
    over(o, vec3(.2, .06, .03), .92 * smoothstep(.12, .05, d)); over(o, mix(vec3(1., .82, .3), vec3(1.), .85 * smoothstep(.35, 0., abs(fract(time * .9) * (.6 - from) + from - s))), smoothstep(aa, -aa, d));
    gl_FragColor = o * power;
  }`;
/** Star of an impact. life 0..1 opens and fades it; a steady one keeps life still. */
const STAR = `
  varying vec2 p; uniform float life, power, seed, rays; uniform vec3 tint;
  void main() {
    float r = length(p), a = atan(p.y, p.x) / 6.2831853 * rays, i = floor(a + .5), h = hash(mod(i, rays) + seed), open = 1. - pow(1. - life, 3.), f = 1. - life * life; vec4 o = vec4(0.);
    float len = (.35 + .65 * h) * (.35 + .65 * open), w = (.085 + .06 * hash(mod(i, rays) + seed + 5.)) * (1. - r / len) * f, s = abs(a - i) / rays * 6.2831853 * r;
    over(o, tint * .9, .55 * exp(-r * 6.) * f);
    if (r < len) { over(o, SHADE, .35 * smoothstep(w + .03, w, s) * f * smoothstep(.25, .5, r)); over(o, tint, smoothstep(w + .008, w - .004, s)); over(o, vec3(1., .98, .9), smoothstep(w * .55 + .006, w * .55 - .006, s)); }
    float c = .25 * f; over(o, vec3(1., .99, .94), smoothstep(c + .07, c - .02, r));
    gl_FragColor = o * power * smoothstep(1., .9, r);
  }`;
/** White line, arrow and running chevrons on the plate. x points in the direction of the cut; 'any' folds the plane into eight such arms. */
const GUIDE = `
  varying vec2 p; uniform float time, power; uniform int any;
  float seg(vec2 q, float x0, float x1, float h0, float h1) { float t = clamp((q.x - x0) / (x1 - x0), 0., 1.); return max(abs(q.y) - mix(h0, h1, t), max(x0 - q.x, q.x - x1)); }
  void main() {
    vec2 q = p; float x0 = -1.5, k = 1.;
    if (any == 1) { float r = length(p), a = atan(p.y, p.x), s = .78539816; a = mod(a + s * .5, s) - s * .5; q = r * vec2(cos(a), sin(a)); x0 = 0.; k = .56; }
    float line = seg(q, x0, 1.3, any == 1 ? .055 : .015, .085 * (any == 1 ? .8 : 1.)), head = seg(q, 1.18, 1.18 + .62 * k + (any == 1 ? .12 : 0.), .36 * k, 0.), d = min(line, head), aa = fwidth(p.x);
    vec4 o = vec4(0.);
    over(o, vec3(.36, .13, .0), .85 * smoothstep(.085, .02, d)); over(o, vec3(1.), smoothstep(aa, -aa, d));
    float len = any == 1 ? 1.2 : 3.1, run = fract(time * (any == 1 ? .9 : .85)) * len + x0 - .1, fades = smoothstep(0., .35, run - x0) * smoothstep(1.55, 1.2, run);
    if (any == 0) for (int i = 0; i < 3; i++) {                 // three chevrons, one behind the other
      float x = run - float(i) * .3, z = abs(q.x - x + abs(q.y) * .8) - .062, m = max(z, abs(q.y) - .40 + .07 * float(i)), v = smoothstep(x0, x0 + .3, x) * smoothstep(1.35, 1.1, x) * (1. - .28 * float(i));
      over(o, vec3(.36, .13, .0), v * .75 * smoothstep(.07, .0, m)); over(o, vec3(1.), v * smoothstep(aa, -aa, m));
    }
    add(o, vec3(1., .96, .8), fades * .8 * exp(-length(q - vec2(run, 0.)) * 5.));
    gl_FragColor = o * power;
  }`;
/** The golden plate, painted light so that it is equally bright in every arena. `cut`: normal of the cut and which side stays; w = 0: whole. */
const PLATE_V = `
  varying vec3 at, n; varying float bolt; attribute float isBolt;
  void main() { at = position; bolt = isBolt; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const PLATE_F = `
  varying vec3 at, n; varying float bolt; uniform vec4 cut; uniform float time, heat, power;
  void main() {
    float side = dot(at.xy, cut.xy) * cut.w; if (cut.w != 0. && side < 0.) discard;
    vec3 m = normalize(n) * (gl_FrontFacing ? 1. : -1.); float k = dot(m, normalize(vec3(.35, .75, .62))) * .5 + .5, r = length(at.xy);
    vec3 c = mix(vec3(.50, .24, .03), vec3(1., .70, .12), smoothstep(.25, .86, k)); c = mix(c, vec3(1., .93, .62), smoothstep(.90, 1., k));
    c *= .93 + .14 * n2(at.xy * 5.); c *= 1. - .22 * smoothstep(.2, 1., -at.y * .6 + .3) ; c = mix(c, vec3(1., .86, .42), bolt * .5);
    float w6 = 1.04719755, a6 = atan(at.y, at.x), near = length(r * vec2(cos(a6 - w6 * floor(a6 / w6 + .5)), sin(a6 - w6 * floor(a6 / w6 + .5))) - vec2(.785, 0.)); c *= mix(mix(.5, 1., smoothstep(.115, .175, near)), 1., bolt);
    float sweep = at.x + at.y * .6 - (fract(time * .45) * 6. - 3.); c += vec3(.5, .42, .2) * smoothstep(.22, 0., abs(sweep)) * step(.5, m.z);
    if (!gl_FrontFacing) c = vec3(.62, .30, .05);
    if (cut.w != 0.) c = mix(c, vec3(1., .97, .82), heat * smoothstep(.16, .02, side));
    gl_FragColor = vec4(c * power, 1.);
  }`;
const TRAIL_V = 'attribute float across, power; varying float v, s; void main() { v = across; s = power; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const TRAIL_F = `
  varying float v, s;
  void main() { vec4 o = vec4(0.); float e = v * v * (3. - 2. * v); over(o, mix(vec3(.10, .62, 1.), vec3(.42, .92, 1.), s), .95 * sqrt(s) * e); add(o, vec3(.2, .6, .8), .5 * s * e); over(o, vec3(1.), s * smoothstep(.55, .98, v) * .9); gl_FragColor = o * smoothstep(1.01, .97, v); }`;
/** Wake of a cut, through the plate and up to the tip. v: across -1..1, s: along 0..1; `gone` eats it from its beginning. */
const WAKE_V = 'attribute vec2 at; varying vec2 q; void main() { q = at; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const WAKE_F = `
  varying vec2 q; uniform float gone;
  void main() { float e = 1. - abs(q.y), on = smoothstep(gone * 1.25 - .25, gone * 1.25, q.x) * (1. - gone * gone); vec4 o = vec4(0.);
    over(o, vec3(.10, .62, 1.), .85 * smoothstep(0., .45, e)); over(o, ICE, smoothstep(.2, .55, e)); over(o, vec3(1.), smoothstep(.45, .75, e)); gl_FragColor = o * on; }`;
/** Pool of flying things, moved by the graphics card alone: written once when born. shape: size, stretch, kind (0 streak, 1 puff, 2 flake), gravity. */
const SPARK_V = `
  attribute vec3 born, speed, tint; attribute vec2 span; attribute vec4 shape; uniform float time; varying vec2 q; varying vec4 c; varying float kind;
  void main() {
    float t = time - span.x, k = t / span.y; q = position.xy; kind = shape.z; c = vec4(tint, 0.);
    if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float drag = kind == 1. ? 3. : 2.4, e = exp(-drag * t); vec3 at = born + speed * (1. - e) / drag + vec3(0., -.5 * shape.w * t * t, 0.), v = speed * e - vec3(0., shape.w * t, 0.);
    if (kind == 2.) at.x += .16 * sin(t * 5. + born.x * 9.);
    vec4 m = viewMatrix * vec4(at, 1.); vec2 d = (viewMatrix * vec4(v, 0.)).xy; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.);
    vec2 s = vec2(shape.x);
    if (kind == 0.) { s = vec2(shape.x * .5 + l * shape.y, shape.x * (1. - k * .7)); }
    else if (kind == 1.) { s = vec2(shape.x * (.5 + 1.1 * sqrt(k))); d = vec2(1., 0.); }
    else { float a = t * 4. + born.y * 20.; d = vec2(cos(a), sin(a)); s *= vec2(1., .25 + .75 * abs(sin(t * 7. + born.x * 30.))); }
    c.a = kind == 1. ? (1. - k) * min(1., k * 8.) : min(1., (1. - k) * 2.5);
    m.xy += d * q.x * s.x + vec2(-d.y, d.x) * q.y * s.y; gl_Position = projectionMatrix * m;
  }`;
const SPARK_F = `
  varying vec2 q; varying vec4 c; varying float kind;
  void main() {
    vec4 o = vec4(0.); float r = length(q);
    if (kind == 0.) { float a = abs(q.y), x = smoothstep(1., .5, abs(q.x)); over(o, c.rgb, .9 * smoothstep(1., .25, a) * x); over(o, mix(c.rgb, vec3(1.), .8), smoothstep(.5, .2, a) * x); }
    else if (kind == 1.) over(o, c.rgb, .55 * smoothstep(1., .1, r));
    else { float d = max(abs(q.x), abs(q.y)); over(o, c.rgb, smoothstep(1., .86, d)); over(o, vec3(1.), .55 * smoothstep(.55, .3, d)); }
    gl_FragColor = o * c.a;
  }`;
const VIGNETTE_V = 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
const VIGNETTE_F = 'varying vec2 p; uniform float power; void main() { float r = length(p * vec2(.82, .9)); float a = smoothstep(.72, 1.35, r) * .6 * power; gl_FragColor = vec4(vec3(.93, .26, .16) * a, a); }';
const FLOOR_F = 'varying vec2 p; uniform float gold, ice; void main() { float r = length(p * vec2(1., 1.25)); float a = pow(max(0., 1. - r / 3.), 2.); gl_FragColor = vec4((GOLD * gold + ICE * ice) * a * .34, 0.); }';

// ───────────────────────── geometry of the plate
/** Hexagon of radius 1 with a bevel, a groove and six round bolts; corners left and right as in the drawings. */
function plateGeometry() {
  const P: number[] = [], B: number[] = [], tri = (b: number, ...v: number[][]) => { for (const q of v) { P.push(q[0], q[1], q[2]); B.push(b); } };
  const rings = [[1, -0.11], [1, 0.03], [0.9, 0.12], [0.7, 0.12], [0.67, 0.07], [0.63, 0.07], [0.6, 0.12], [0, 0.12]], on = (r: number, z: number, i: number) => [r * Math.cos(i * Math.PI / 3), r * Math.sin(i * Math.PI / 3), z];
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < rings.length - 1; j++) {
      const a = on(rings[j][0], rings[j][1], i), b = on(rings[j][0], rings[j][1], i + 1), c = on(rings[j + 1][0], rings[j + 1][1], i + 1), d = on(rings[j + 1][0], rings[j + 1][1], i);
      tri(0, a, b, c); if (rings[j + 1][0]) tri(0, a, c, d);
    }
    tri(0, on(1, -0.11, i + 1), on(1, -0.11, i), [0, 0, -0.11]);
    const [x, y] = on(0.785, 0, i), N = 10, dome = [[0.115, 0.12], [0.105, 0.19], [0.06, 0.235], [0, 0.24]];
    for (let j = 0; j < 3; j++) for (let s = 0; s < N; s++) {
      const at = (r: number[], q: number) => [x + r[0] * Math.cos(q / N * 2 * Math.PI), y + r[0] * Math.sin(q / N * 2 * Math.PI), r[1]];
      tri(1, at(dome[j], s), at(dome[j], s + 1), at(dome[j + 1], s + 1)); if (dome[j + 1][0]) tri(1, at(dome[j], s), at(dome[j + 1], s + 1), at(dome[j + 1], s));
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('isBolt', new BufferAttribute(new Float32Array(B), 1)); g.computeVertexNormals();
  return g;
}

// ───────────────────────── moving parts
/** One attack line; there are two, so that a feint can break the old one while the new one appears. */
class Line {
  readonly root = new Group(); readonly u: U;
  deg = 0; out: 'shatter' | 'burst' | 'fade' | null = null; age = 0;
  constructor(time: IUniform<number>) {
    const own: U = { k: u(0), front: u(0), lo: u(-3), hi: u(3), meet: u(0), hot: u(0), hotAt: u(0), gone: u(0), fade: u(0), pop: u(1), kind: u(0), ash: u(0) }; this.u = { ...own, time };
    const g = new PlaneGeometry(8, 1.72);
    // The part behind the hero shines through him a little: with an upright line half of it is there.
    const front = new Mesh(g, light({ ...this.u, dim: u(1) }, LINE)), through = new Mesh(g, light({ ...this.u, dim: u(0.42) }, LINE, FLAT, GreaterDepth));
    front.renderOrder = 3; through.renderOrder = 4; this.root.add(front, through); this.root.position.set(DUEL_CENTRE[0], CY, DUEL_Z - 0.07); this.root.visible = false;
  }
  set(deg: number, k: number, attack: AttackId, b: Bounds) {
    const [lo, hi] = lineEnds(deg, b), v = this.u; this.deg = deg; this.root.rotation.z = deg * RAD;
    v.lo.value = lo; v.hi.value = hi; v.k.value = k; v.front.value = frontAt(k); v.kind.value = KIND[attack]; v.gone.value = v.ash.value = 0; v.fade.value = 1; this.out = null; this.root.visible = true;
  }
  leave(how: 'shatter' | 'burst' | 'fade') { if (this.root.visible && !this.out) { this.out = how; this.age = 0; this.u.ash.value = +(how === 'shatter'); } }
  update(dt: number) {
    if (!this.out) return;
    this.age += dt; const x = this.age / (this.out === 'shatter' ? 0.17 : this.out === 'burst' ? 0.3 : 0.22), v = this.u;
    if (x >= 1) { this.root.visible = false; this.out = null; return; }
    v.fade.value = 1 - x * x; if (this.out !== 'fade') v.gone.value = x; if (this.out === 'fade') v.pop.value = 1 + x;
  }
}
const WAKE = { n: 26, life: 0.24, half: 1.5, w: 0.3 };
const POOL = 640, ROWS = 44, SUB = 4, TRAIL = 0.24;
class Sparks {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private i = 0; private dirty = false; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>) {
    this.time = time;
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = POOL;
    this.at = (['born', 'speed', 'tint', 'span', 'shape'] as const).map((n, i) => { const a = new InstancedBufferAttribute(new Float32Array(POOL * [3, 3, 3, 2, 4][i]), [3, 3, 3, 2, 4][i]); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.clear(); this.mesh = new Mesh(g, light({ time }, SPARK_F, SPARK_V)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  clear() { for (let i = 0; i < POOL; i++) this.at[3].setXY(i, -99, 1); this.dirty = true; }
  one(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, c: Color, size: number, stretch: number, kind: 0 | 1 | 2, fall: number) {
    const i = this.i = (this.i + 1) % POOL, [born, speed, tint, span, shape] = this.at;
    born.setXYZ(i, x, y, z); speed.setXYZ(i, vx, vy, vz); tint.setXYZ(i, c.r, c.g, c.b); span.setXY(i, this.time.value, life); shape.setXYZW(i, size, stretch, kind, fall); this.dirty = true;
  }
  /** n streaks from a point, all around, or in a fan of `spread` radians around `dir`. */
  burst(at: Vector3, n: number, speed: number, c: Color, o: { dir?: number; spread?: number; size?: number; life?: number; fall?: number } = {}) {
    const { dir = 0, spread = Math.PI, size = 0.04, life = 0.6, fall = 5 } = o;
    for (let i = 0; i < n; i++) { const a = dir + (Math.random() * 2 - 1) * spread, v = speed * (0.35 + 0.8 * Math.random()); this.one(at.x, at.y, at.z, Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.35) * v * 0.5, life * (0.5 + 0.7 * Math.random()), c, size * (0.7 + 0.6 * Math.random()), 0.035, 0, fall); }
  }
  puff(at: Vector3, n: number, speed: number, c: Color, size = 0.35, life = 0.7) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = speed * (0.4 + 0.6 * Math.random()); this.one(at.x + Math.cos(a) * 0.1, at.y + Math.sin(a) * 0.1, at.z, Math.cos(a) * v, Math.sin(a) * v + 0.2, 0, life * (0.7 + 0.5 * Math.random()), c, size * (0.7 + 0.6 * Math.random()), 0, 1, -0.4); }
  }
  flush() { if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
}
/** Ribbon behind the blade. Between two pictures the sword may turn 30 degrees, so each step is filled in along the turn. */
class Trail {
  readonly mesh: Mesh; private readonly pos = new BufferAttribute(new Float32Array(ROWS * 6), 3); private readonly pow = new BufferAttribute(new Float32Array(ROWS * 2), 1);
  private readonly row = Array.from({ length: ROWS }, () => ({ x: 0, y: 0, z: 0, a: 0, l: 0, t: -9, s: 0 })); private head = 0; private last: { x: number; y: number; z: number; a: number; l: number } | null = null; private s = 0;
  constructor() {
    const g = new BufferGeometry(), across = new Float32Array(ROWS * 2), idx: number[] = [];
    for (let i = 0; i < ROWS; i++) { across[i * 2 + 1] = 1; if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    this.pos.setUsage(DynamicDrawUsage); this.pow.setUsage(DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('power', this.pow); g.setAttribute('across', new BufferAttribute(across, 1)); g.setIndex(idx);
    this.mesh = new Mesh(g, light({}, TRAIL_F, TRAIL_V)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** Returns how fast the tip moves, world units per second. */
  update(h: Vector3, tip: Vector3, now: number, dt: number, strong: number) {
    const a = Math.atan2(tip.y - h.y, tip.x - h.x), l = Math.hypot(tip.y - h.y, tip.x - h.x), was = this.last; let v = 0;
    if (was && dt > 0) {
      let da = a - was.a; da -= Math.round(da / 6.2831853) * 6.2831853; v = (Math.abs(da) * l + Math.hypot(h.x - was.x, h.y - was.y)) / dt;
      this.s = Math.max(clamp((v - 5) / 14) * 0.9, strong * clamp(v / 8), this.s * Math.exp(-14 * dt));
      for (let i = 1; i <= SUB; i++) { const f = i / SUB, r = this.row[this.head = (this.head + 1) % ROWS]; r.x = was.x + (h.x - was.x) * f; r.y = was.y + (h.y - was.y) * f; r.z = h.z; r.a = was.a + da * f; r.l = l; r.t = now - dt * (1 - f); r.s = this.s; }
    }
    if (!was || dt > 0) this.last = { x: h.x, y: h.y, z: h.z, a, l };
    let any = false;
    for (let i = 0; i < ROWS; i++) {
      const r = this.row[(this.head - i + ROWS) % ROWS], k = clamp(1 - (now - r.t) / TRAIL), s = r.s * k * k, c = Math.cos(r.a), q = Math.sin(r.a); any ||= s > 0.02;
      this.pos.setXYZ(i * 2, r.x + c * r.l * 0.36, r.y + q * r.l * 0.36, r.z - 0.03); this.pos.setXYZ(i * 2 + 1, r.x + c * r.l, r.y + q * r.l, r.z - 0.03); this.pow.setX(i * 2, s); this.pow.setX(i * 2 + 1, s);
    }
    this.mesh.visible = any; if (any) { this.pos.needsUpdate = true; this.pow.needsUpdate = true; }
    return v;
  }
  clear() { for (const r of this.row) { r.t = -9; r.s = 0; } this.last = null; this.s = 0; }
}
/** The cut made visible: a band of light from before the plate, straight through it along the cut, and on to the tip of the real blade wherever that is. */
class Wake {
  readonly mesh: Mesh; private readonly gone = u(1); private readonly pos = new BufferAttribute(new Float32Array(WAKE.n * 6), 3); private readonly c = new Vector3(); private readonly d = new Vector3(); private readonly e = new Vector3(); private readonly o = new Vector3();
  constructor() {
    const g = new BufferGeometry(), at = new Float32Array(WAKE.n * 4), idx: number[] = [];
    for (let i = 0; i < WAKE.n; i++) { at.set([i / (WAKE.n - 1), -1, i / (WAKE.n - 1), 1], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    this.pos.setUsage(DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('at', new BufferAttribute(at, 2)); g.setIndex(idx);
    const m = light({ gone: this.gone }, WAKE_F, WAKE_V); m.depthTest = false; this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8.5; this.mesh.visible = false;
  }
  start(at: Vector3, r: number) { this.c.copy(at); this.d.set(Math.cos(r), Math.sin(r), 0); this.gone.value = 0; this.mesh.visible = true; }
  update(tip: Vector3, dt: number) {
    if (!this.mesh.visible) return; const { c, d, e, o } = this, k = this.gone.value += dt / WAKE.life; if (k >= 1) { this.mesh.visible = false; return; }
    const ahead = (tip.x - c.x) * d.x + (tip.y - c.y) * d.y, reach = ahead > 0.5; if (reach) e.copy(tip); else e.copy(c).addScaledVector(d, WAKE.half);
    let px = 0, py = 0;
    for (let i = 0; i < WAKE.n; i++) {
      const s = i / (WAKE.n - 1), f = (s - 0.4) / 0.6, bend = reach ? ahead * 0.6 : WAKE.half / 2;                    // 0..0.4 straight up to the plate, then a curve to the tip
      if (f <= 0) o.copy(c).addScaledVector(d, (s / 0.4 - 1) * WAKE.half); else o.copy(c).multiplyScalar(1 - f * f).addScaledVector(d, 2 * f * (1 - f) * bend).addScaledVector(e, f * f);
      const w = WAKE.w * (f <= 0 ? ease(s / 0.4) : 1 - 0.65 * f) * (1 - 0.4 * k), x = i ? o.x - px : d.x, y = i ? o.y - py : d.y, l = Math.hypot(x, y) || 1, nx = -y / l * w, ny = x / l * w; px = o.x; py = o.y;
      this.pos.setXYZ(i * 2, o.x - nx, o.y - ny, o.z); this.pos.setXYZ(i * 2 + 1, o.x + nx, o.y + ny, o.z);
    }
    this.pos.needsUpdate = true;
  }
}
interface Half { mesh: Mesh; u: U; v: Vector3; spin: Vector3 }
const quad = (size: number, m: ShaderMaterial, order: number) => { const q = new Mesh(new PlaneGeometry(size, size), m); q.renderOrder = order; q.visible = false; return q; };
const hex = (s: string) => { const n = parseInt(s.slice(1), 16); return new Color().setRGB((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 'srgb-linear'); };   // kept as written: our shaders do not convert
const GOLD = hex(COLORS.block), ICE = hex(COLORS.light), CREAM = hex('#FFF1BE'), ORANGE = hex('#FF9A2E'), DUST = hex('#F4E3D2'), ASH = hex('#5E5350');
const PARTY = [GOLD, ICE, CREAM, hex('#FF8F5A'), hex('#B7F7C8')];

export interface FxWorld { hero: HeroRig & { /** holds the sword in the left hand */ left?: boolean }; enemy: EnemyRig; camera: Camera }
export class Fx {
  readonly root = new Group();
  bounds: Bounds = BOUNDS;
  /** For the light of the sword: how golden it is, how strong the flash. */
  gold = 0; flash = 0;
  private readonly time = u(0);
  private readonly lines = [new Line(this.time), new Line(this.time)];
  private readonly sparks = new Sparks(this.time); private readonly trail = new Trail(); private readonly wake = new Wake();
  private readonly ghostU: U = { time: this.time, power: u(0), mode: u(0) }; private readonly glowU: U = { time: this.time, power: u(0), mode: u(1) };
  private readonly ghost: Mesh; private readonly glow: Mesh;
  private readonly close: Mesh; private readonly closeU: U; private readonly holdRing: Mesh; private readonly holdU: U;
  private readonly star: Mesh; private readonly starU: U; private readonly seam: Mesh; private readonly seamU: U;
  /** Muzzle, and the two lights that fly from it to the ends of the line. */
  private readonly beads: { mesh: Mesh; u: U }[];
  private readonly plate = new Group(); private readonly whole: Mesh; private readonly guide: Mesh; private readonly guideU: U; private readonly timer: Mesh; private readonly timerU: U; private readonly halves: Half[];
  private readonly bend: Mesh; private readonly bendU: U; private sweep = 0; private off = 0;
  private readonly vignette: Mesh; private readonly vignetteU: U; private readonly floor: Mesh; private readonly floorU: U;
  private cur = 0; private beatNo = -1; private turned = false; private starAge = 9; private hurt = 9; private slash = 0; private born = 0; private halfAge = 9; private wobble = 0; private shown = 0; private stepNo = -1;
  private party = 0; private drip = 0; private ga = 0; private gb = -1; private gDeg = 90; private cross = 0; private popAge = 9; private steady = false;
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly at = new Vector3(); private readonly spot = new Vector3(); private readonly muzzle = new Vector3();

  constructor() {
    const t = this.time, ring = (size: number, order: number, tint: Color): [Mesh, U] => { const v: U = { r: u(1), w: u(0.04), arc: u(1), power: u(1), track: u(0), tint: u(tint) }; return [quad(size, light(v, RING), order), v]; };
    const starry = (order: number, rays: number): [Mesh, U] => { const v: U = { life: u(0), power: u(1), seed: u(1), rays: u(rays), tint: u(GOLD) }; return [quad(2, light(v, STAR), order), v]; };
    const sword = new PlaneGeometry(1.5, BLADE + 1.7).translate(0, BLADE / 2, 0);
    this.ghost = new Mesh(sword, light(this.ghostU, SWORD)); this.ghost.renderOrder = 4; this.glow = new Mesh(sword, light(this.glowU, SWORD)); this.glow.renderOrder = 4; this.ghost.visible = this.glow.visible = false;
    [this.close, this.closeU] = ring(5, 4, CREAM); [this.holdRing, this.holdU] = ring(3, 4, ICE); [this.timer, this.timerU] = ring(3.4, 2, CREAM); this.holdU.track.value = this.timerU.track.value = 1;
    [this.star, this.starU] = starry(8, 13); [this.seam, this.seamU] = starry(8, 8);
    this.beads = [0, 1, 2].map(() => { const [mesh, v] = starry(5, 8); return { mesh, u: v }; });
    const g = plateGeometry(), part = (cut: number[]): [Mesh, U] => { const v: U = { cut: u(cut), time: t, heat: u(0), power: u(1) }; return [new Mesh(g, new ShaderMaterial({ uniforms: v, vertexShader: PLATE_V, fragmentShader: GLSL + PLATE_F, side: DoubleSide, toneMapped: false })), v]; };
    [this.whole] = part([0, 0, 0, 0]); this.guideU = { time: t, power: u(1), any: u(0) }; this.guide = new Mesh(new PlaneGeometry(4.4, 4.4), light(this.guideU, GUIDE)); this.guide.renderOrder = 2.5; this.guide.position.z = 0.24; this.timer.position.z = -0.12;
    this.plate.add(this.whole, this.guide, this.timer); this.timer.visible = true; this.plate.visible = false;
    this.halves = [1, -1].map((s) => { const [mesh, v] = part([0, 1, 0, s]); mesh.visible = false; return { mesh, u: v, v: new Vector3(), spin: new Vector3() }; });
    this.bendU = { time: t, r: u(1.75), turn: u(1), way: u(1), power: u(0) }; this.bend = quad(4.6, light(this.bendU, TURN), 4.5);
    this.vignetteU = { power: u(0) }; const m = light(this.vignetteU, VIGNETTE_F, VIGNETTE_V); m.depthTest = false; this.vignette = quad(2, m, 100); this.vignette.frustumCulled = false;
    this.floorU = { gold: u(0), ice: u(0.6) }; this.floor = new Mesh(new PlaneGeometry(6, 6), light(this.floorU, FLOOR_F)); this.floor.rotation.x = -Math.PI / 2; this.floor.position.set(0, 0.04, DUEL_Z); this.floor.renderOrder = 1;
    this.root.add(this.floor, ...this.lines.map((l) => l.root), this.ghost, this.glow, this.trail.mesh, this.close, this.holdRing, this.bend, this.star, this.seam, this.wake.mesh, ...this.beads.map((b) => b.mesh), this.plate, ...this.halves.map((h) => h.mesh), this.sparks.mesh, this.vignette);
  }

  reset() {
    this.time.value = 0; this.sparks.clear(); this.trail.clear(); this.beatNo = this.stepNo = -1; this.starAge = this.hurt = this.halfAge = this.popAge = 9; this.party = this.slash = this.shown = this.gold = this.flash = this.off = 0;
    for (const o of [...this.lines.map((l) => l.root), ...this.halves.map((h) => h.mesh), this.ghost, this.glow, this.star, this.seam, this.close, this.holdRing, this.bend, this.wake.mesh, this.plate, this.vignette, ...this.beads.map((b) => b.mesh)]) o.visible = false;
    for (const l of this.lines) l.out = null; this.seam.scale.setScalar(0);
  }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }); }

  /** After the rigs have been updated. dt in seconds; 0 keeps everything still. */
  update(v: BattleView, events: BattleEvent[], w: FxWorld, dt: number) {
    const now = this.time.value += dt, beat = v.beat, B = this.bounds;
    const speed = this.trail.update(w.hero.hilt, w.hero.tip, now, dt, this.slash); this.slash = Math.max(0, this.slash - dt * 2.6);
    const cut = events.find((e) => e.type === 'cut'); if (cut) this.split(cut.degrees);
    if (beat?.kind === 'block' || beat?.kind === 'hold') this.attack(v, beat, w, dt); else this.noAttack(events);
    this.cutPlate(v, beat?.kind === 'cut' ? beat : null, w, dt); this.wake.update(w.hero.tip, dt);

    for (const e of events) {
      if (e.type === 'blocked') {
        const c = crossing(w.hero.hilt, w.hero.tip, e.line) ?? 0; this.onLine(e.line, c, this.at); this.at.z = DUEL_Z + 0.12; this.boom(this.at, e.perfect ? 1.75 : 1.4);
        this.sparks.burst(this.at, e.perfect ? 70 : 46, 8, GOLD, { size: 0.045, life: 0.7 }); this.sparks.burst(this.at, 18, 5, ICE, { size: 0.04 }); this.sparks.puff(this.at, 4, 1.1, CREAM, 0.4);
      } else if (e.type === 'holdEnd') { this.boom(this.at, 1.6); this.sparks.burst(this.at, 60, 8, GOLD); this.sparks.burst(this.at, 24, 6, ICE); }
      else if (e.type === 'hit') { this.hurt = 0; this.at.set(0, 1.2, 0.1); this.sparks.puff(this.at, 9, 1.8, DUST, 0.5, 0.9); this.sparks.burst(this.at, 14, 4, ORANGE, { size: 0.035 }); }
      else if (e.type === 'missed' && e.why === 'direction') this.wobble = 1;
      else if (e.type === 'won') this.party = 3.4;
    }
    // stars, pieces, confetti, vignette
    this.starAge += dt; this.show(this.star, this.starU, this.starAge / 0.42, w.camera); this.show(this.seam, this.seamU, this.starAge / 0.34, w.camera, true);
    this.halfAge += dt;
    for (const h of this.halves) if (h.mesh.visible) {
      h.v.y -= 7.5 * dt; h.mesh.position.addScaledVector(h.v, dt); h.mesh.rotation.x += h.spin.x * dt; h.mesh.rotation.y += h.spin.y * dt; h.mesh.rotation.z += h.spin.z * dt;
      h.u.heat.value = clamp(1.2 - this.halfAge * 1.6); h.mesh.scale.setScalar(PLATE.r * (1 - ease((this.halfAge - 0.3) / 0.3))); h.u.power.value = 1 - 0.6 * ease((this.halfAge - 0.1) / 0.3); h.mesh.visible = this.halfAge < 0.6;       // gone before the next plate opens
    }
    if (this.party > 0) {
      this.party -= dt; this.drip += dt * 62;
      for (; this.drip > 1; this.drip--) { const s = Math.random() < 0.5 ? -1 : 1, x = s * B.x * (0.55 + 0.4 * Math.random()); this.sparks.one(x, 0.4, -1.4 - Math.random() * 1.8, -s * (1 + 4.5 * Math.random()), 9 + 5 * Math.random(), 0, 2.2 + Math.random(), PARTY[Math.random() * PARTY.length | 0], 0.06 + 0.05 * Math.random(), 0, 2, 1.3); }
    }
    this.hurt += dt; const red = ease(this.hurt / 0.14) * (1 - ease((this.hurt - 0.25) / 0.75)), warn = 0.5 * this.off; this.vignetteU.power.value = Math.max(red, warn); this.vignette.visible = this.vignetteU.power.value > 0.005;
    for (const l of this.lines) l.update(dt);
    const wave = clamp(speed / 20); this.floorU.gold.value = this.gold * (0.7 + 2 * this.flash); this.floorU.ice.value = 0.5 + 0.6 * wave + 0.4 * this.glowU.power.value * +this.glow.visible;
    this.flash = Math.max(0, 1 - this.starAge / 0.3); this.sparks.flush();
  }

  // ───────────────────────── the attack
  private onLine(deg: number, x: number, out: Vector3) { return out.set(DUEL_CENTRE[0] + Math.cos(deg * RAD) * x, CY + Math.sin(deg * RAD) * x, DUEL_Z); }
  private attack(v: BattleView, b: Extract<BeatView, { kind: 'block' | 'hold' }>, w: FxWorld, dt: number) {
    const H = w.hero.hilt, T = w.hero.tip, fresh = v.beatNo !== this.beatNo; let line = this.lines[this.cur];
    const feint = !fresh && b.turned && !this.turned && line.root.visible;
    if (fresh || feint) {
      if (feint) {                                              // the old line breaks, the new one jumps out
        line.leave('shatter'); const [lo, hi] = lineEnds(line.deg, this.bounds);
        for (let i = 0; i < 26; i++) { const x = lo + (hi - lo) * Math.random(), s = Math.random() < 0.5 ? 1 : -1, r = line.deg * RAD; this.onLine(line.deg, x, this.b); this.sparks.one(this.b.x, this.b.y, this.b.z, -Math.sin(r) * s * 6, Math.cos(r) * s * 6, 0, 0.28, ASH, 0.06, 0, 2, 4); }
      } else line.leave('fade');
      this.cur = 1 - this.cur; line = this.lines[this.cur]; line.u.hot.value = 0; line.u.meet.value = 0; this.popAge = feint ? 0 : 0.12;
      this.gDeg = ghostAngle(b.guard, v.sword && !v.sword.trouble ? v.sword.angle : null, w.hero.left); this.sweep = fresh ? sweepOf(v) : 0; this.ga = 0; this.gb = -BLADE / 2; this.beatNo = v.beatNo;
    }
    this.turned = b.turned; this.popAge += dt;
    line.set(b.line, b.k, b.attack, this.bounds);
    const L = line.u, near = crossing(H, T, b.line), holding = b.kind === 'hold' && v.enemy.mood === 'strike', lost = holding && !b.aligned, pop = 1 + 1.6 * Math.exp(-this.popAge * 9) * Math.cos(this.popAge * 16);
    this.cross = damp(this.cross, near ?? 0, 18, dt); L.hot.value = damp(L.hot.value, b.aligned ? holding ? 0.3 : 1 : 0, 16, dt); L.hotAt.value = this.cross; L.meet.value = damp(L.meet.value, b.aligned ? this.cross : 0, 10, dt); L.pop.value = pop * (lost ? 1.9 + 0.3 * Math.sin(this.time.value * 21) : holding ? 1.1 + 0.08 * Math.sin(this.time.value * 13) : 1); this.off = damp(this.off, +lost, 9, dt);
    this.onLine(b.line, this.cross, this.at); this.at.z = DUEL_Z + 0.1; this.gold = (0.25 + 0.6 * b.k) * 0.8;

    // the closing ring: touches the middle at the very moment of the impact
    const f = frontAt(b.k); this.close.visible = f > 0.25 && b.k < 1; this.onLine(b.line, L.meet.value, this.close.position); this.close.position.z = DUEL_Z - 0.08; this.closeU.r.value = 0.32 + 1.75 * (1 - f); this.closeU.w.value = 0.022 + 0.03 * f; this.closeU.power.value = ease((f - 0.25) / 0.3) * 0.9 * ease((1 - f) / 0.08);

    // light gathers at the muzzle; two sparks fly from there to the ends of the line, then run along it (drawn by the line itself)
    w.enemy.muzzle(b.attack, this.muzzle); const fly = clamp((b.k - 0.06) / (START - 0.06)), [m, ...two] = this.beads, wave = 1 + 0.07 * Math.sin(this.time.value * 15);
    this.bead(m, this.muzzle, (0.35 + 0.65 * b.k) * wave, b.k > 0.01 ? 0.9 : 0, w.camera);
    two.forEach((q, i) => {
      this.onLine(b.line, i ? L.hi.value : L.lo.value, this.b); const e = fly * fly * (2 - fly); this.a.copy(this.muzzle).lerp(this.b, e); this.a.y += 0.7 * Math.sin(Math.PI * e);
      this.bead(q, this.a, 0.42, fly > 0 && fly < 1 && !b.turned ? 1 : 0, w.camera);
      if (fly > 0 && fly < 1 && dt > 0) this.sparks.one(this.a.x, this.a.y, this.a.z, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 0, 0.35, i ? GOLD : CREAM, 0.07, 0, 1, 0);
    });

    // where the sword should be: slides along the line to the real one, so that both fall together when the angle is right
    const g = this.gDeg = b.guard + 180 * Math.round((this.gDeg - b.guard) / 180), lr = b.line * RAD, gx = Math.cos(g * RAD), gy = Math.sin(g * RAD), hx = H.x - DUEL_CENTRE[0], hy = H.y - CY, seen = v.sword && !v.sword.trouble, reach = 0.9 * Math.abs(Math.cos(lr)) + 0.42 * Math.abs(Math.sin(lr));
    this.ga = damp(this.ga, seen ? clamp(hx * Math.cos(lr) + hy * Math.sin(lr), -reach, reach) : 0, 6, dt); this.gb = damp(this.gb, seen ? clamp(hx * gx + hy * gy, -1.5, -0.6) : -BLADE / 2, 6, dt);
    const p = this.ghostU.power; p.value = damp(fresh ? 0 : p.value, holding ? +lost : b.ghost ? (b.aligned ? 0.3 : 1) : 0, 14, dt); this.ghost.visible = p.value > 0.01;
    this.ghost.position.set(DUEL_CENTRE[0] + Math.cos(lr) * this.ga + gx * this.gb, CY + Math.sin(lr) * this.ga + gy * this.gb, DUEL_Z - 0.05); this.ghost.rotation.z = (g - 90) * RAD;

    // the sword answers
    this.swordGlow(H, T, b.aligned ? holding ? 0.35 : 0.75 + 0.25 * b.k : 0, dt);
    this.holdRing.visible = holding; this.steady &&= holding;
    if (holding) {                                              // all of it behind the blade: its angle is what has to be watched
      this.holdRing.position.copy(this.at); this.holdRing.position.z = DUEL_Z - 0.05; this.holdU.r.value = 0.72; this.holdU.w.value = 0.034; this.holdU.arc.value = 1 - b.held; this.holdU.tint.value = lost ? GOLD : ICE; this.holdU.power.value = lost && Math.sin(this.time.value * 24) < 0 ? 0.25 : 1;
      this.steady ||= this.starAge > 0.2 || lost;
      if (this.steady) { this.star.position.copy(this.at); this.star.position.z = DUEL_Z - 0.05; this.star.renderOrder = 4; this.star.scale.setScalar(0.46 + 0.05 * Math.sin(this.time.value * 17)); this.starU.seed.value = 1 + Math.floor(this.time.value * 9) % 7; this.starAge = lost ? 9 : 0.13; this.starU.power.value = 0.85; }
      this.drip += lost ? 0 : dt * 70; for (; this.drip > 1; this.drip--) this.sparks.burst(this.at, 1, 6.5, Math.random() < 0.7 ? GOLD : ICE, { dir: (b.line + (Math.random() < 0.5 ? 0 : 180)) * RAD, spread: 0.9, size: 0.045, life: 0.55, fall: 7 });
    }
    // which way the line is going to turn: an arrow at the end of it that goes up, first the whole way, then what is left of it
    const rest = this.sweep * (1 - b.held), end = b.line + (Math.sin((b.line + rest / 2) * RAD) < 0 ? 180 : 0), on = ease((b.k - 0.3) / 0.2) * ease((Math.abs(rest) - 6) / 10); this.bend.visible = on > 0.01;
    this.bend.position.set(DUEL_CENTRE[0], CY, DUEL_Z - 0.04); this.bend.rotation.z = end * RAD; this.bendU.turn.value = Math.abs(rest) * RAD; this.bendU.way.value = Math.sign(rest); this.bendU.power.value = on;
  }
  private noAttack(events: BattleEvent[]) {
    for (const l of this.lines) l.leave(events.some((e) => e.type === 'hit') ? 'fade' : 'burst');
    this.close.visible = this.holdRing.visible = this.bend.visible = this.ghost.visible = this.glow.visible = false; this.off = 0; for (const b of this.beads) b.mesh.visible = false;
    this.gold *= 0.85; this.beatNo = -1; this.turned = false; this.ghostU.power.value = 0;
  }
  private bead(b: { mesh: Mesh; u: U }, at: Vector3, size: number, power: number, cam: Camera) {
    b.mesh.visible = power > 0; b.mesh.position.copy(at); b.mesh.quaternion.copy(cam.quaternion); b.mesh.scale.setScalar(size); b.u.life.value = 0.35; b.u.power.value = power;
  }
  private swordGlow(H: Vector3, T: Vector3, power: number, dt: number) {
    const p = this.glowU.power; p.value = damp(p.value, power, 14, dt); this.glow.visible = p.value > 0.01;
    this.glow.position.set(H.x, H.y, DUEL_Z - 0.045); this.glow.rotation.z = Math.atan2(T.y - H.y, T.x - H.x) - Math.PI / 2;
  }
  private boom(at: Vector3, size: number) { this.starAge = 0; this.star.renderOrder = 8; this.star.position.copy(at); this.star.scale.setScalar(size); this.starU.seed.value = Math.random() * 50; this.starU.power.value = 1; this.seam.scale.setScalar(0); }
  private show(m: Mesh, s: U, k: number, cam: Camera, turned = false) { m.visible = k < 1 && m.scale.x > 0; s.life.value = clamp(k); if (!turned) m.quaternion.copy(cam.quaternion); }

  // ───────────────────────── the plate
  private place(v: BattleView, dir: CutDir, w: FxWorld, out: Vector3) {
    w.enemy.plate(v.enemy.cut, out); const [x, y] = plateAt(v.level.id, out.x, dir), most = Math.max(0.5, this.bounds.x - 1.6);
    return out.set(clamp(x, -most, most), y, PLATE.z);
  }
  private cutPlate(v: BattleView, b: Extract<BeatView, { kind: 'cut' }> | null, w: FxWorld, dt: number) {
    const G = this.plate;
    if (!b) { this.shown = Math.max(0, this.shown - dt / 0.16); this.stepNo = -1; G.scale.setScalar(PLATE.r * ease(this.shown)); G.visible = this.shown > 0.01; this.guide.visible = false; return; }
    const id = v.beatNo * 100 + b.step; if (id !== this.stepNo) { this.stepNo = id; this.born = 0; this.wobble = 0; this.shown = 1; }
    this.born += dt; const e = clamp(this.born / PLATE.fly), k = back(e), t = this.time.value;
    this.place(v, b.dir, w, this.b); if (this.born <= dt || dt === 0) this.spot.copy(this.b); else this.spot.lerp(this.b, 1 - Math.exp(-5 * dt));     // calm even when the enemy sways
    w.enemy.plate(v.enemy.cut, this.a); G.position.copy(this.a).lerp(this.spot, ease(e)); this.wobble = Math.max(0, this.wobble - dt * 2.2);
    G.visible = true; G.scale.setScalar(PLATE.r * (0.4 + 0.6 * k)); G.rotation.set(0.05 * Math.sin(t * 1.7), 0.09 * Math.sin(t * 1.3), 0.16 * this.wobble * Math.sin(this.wobble * 26));
    this.guide.visible = true; this.guide.rotation.z = b.any ? 0 : DIR_DEG[b.dir] * RAD - G.rotation.z; this.guideU.any.value = b.any ? 1 : 0; this.guideU.power.value = ease((this.born - 0.1) / 0.15);
    this.timerU.r.value = 1.2; this.timerU.w.value = 0.05; this.timerU.arc.value = Math.max(0.001, b.left); this.timerU.power.value = this.guideU.power.value * (b.left < 0.3 ? 0.8 + 0.2 * Math.sin(t * 12) : 1);
    this.gold = damp(this.gold, 0.2, 5, dt);
  }
  private split(deg: number) {
    const G = this.plate, r = deg * RAD, c = Math.cos(r), s = Math.sin(r), P = this.shown > 0 ? G.position : this.spot;
    this.slash = 1; this.wake.start(P, r); this.halfAge = 0; this.shown = 0; G.visible = false; this.at.copy(P); this.at.z += 0.3;
    for (const h of this.halves) {
      const side = h.u.cut.value[3] as number, nx = -s * side, ny = c * side; h.u.cut.value = [-s, c, 0, side]; h.u.heat.value = 1; h.mesh.visible = true;
      h.mesh.position.copy(P); h.mesh.rotation.set(0, 0, 0); h.mesh.scale.setScalar(PLATE.r); h.u.power.value = 1; h.v.set(nx * 3.4 + c * 1.6 + Math.sign(P.x) * 1.2, ny * 3 + s * 1.6 + 2, 1.2); h.spin.set(ny * -4, nx * 4, side * 2.6);
    }
    for (let i = 0; i < 44; i++) { const x = (Math.random() * 2 - 1) * 1.1, v = 3 + 7 * Math.random(), a = r + (Math.random() - 0.5) * 0.9; this.sparks.one(P.x + c * x, P.y + s * x, P.z + 0.3, Math.cos(a) * v, Math.sin(a) * v, 1.5 * Math.random(), 0.35 + 0.4 * Math.random(), i % 3 ? GOLD : CREAM, 0.045, 0.035, 0, 5); }
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, v = 2 + 3 * Math.random(), x = (Math.random() * 2 - 1) * 0.9; this.sparks.one(P.x + c * x, P.y + s * x, P.z + 0.2, Math.cos(a) * v, Math.sin(a) * v + 1.5, 1, 0.8, GOLD, 0.09, 0, 2, 8); }
    this.boom(this.at, 1.25); this.seam.position.copy(this.at); this.seam.rotation.set(0, 0, r); this.seam.scale.set(2.6, 0.55, 1); this.seamU.seed.value = Math.random() * 40; this.seamU.power.value = 1;
  }
}
