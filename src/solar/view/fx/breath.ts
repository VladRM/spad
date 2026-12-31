/**
 * The great fire: from his mouth, pinched and white, down to the hero's chest and on along the floor to the end of the lane. Two amber ribbons turn about each other in a torn vermilion sleeve; everything in it runs along the axis.
 * What stands in its way bends it, as water is bent by a stone: before the shield the stone is a ball, and the fire breaks into two great wings that curl past the hero, with a quiet pocket behind it; without a shield it is just the hero. (Made after src/duel/fx/jet.ts.)
 * Draught = what is sucked into his mouth before: light, embers and dust from the whole floor.
 */
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector2, Vector3, type IUniform } from 'three';
import { clamp, damp } from '../../../comun/fx/glsl.ts';
import { JET } from '../../frame.ts';
import { HEAT, over, Volume } from './fire.ts';

/** Of the fire inside the jet, units a second; radius of the pocket behind the shield; how long its wings are. */
export const FLOW = 21, POCKET = 1.3, WING = 5.2;
const v = <T,>(value: T): IUniform<T> => ({ value });
const quads = (n: number, seeds = 4) => { const q = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(), s = new Float32Array(n * seeds); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('seed', new InstancedBufferAttribute(s, seeds)); g.instanceCount = n; return g; };
/** Where the axis is, and how wide the fire is there (at the hero: what the rules say). */
const WAY = `
  uniform vec3 mouth, stone; uniform vec2 dir; uniform float len, past, drop, time, front, tail, held, size, bare;
  float axis(float x) { float y = mouth.y - drop * x, over1 = max(x - len + .5, 0.), e = y - .20 - .95 * exp(-over1 * 3.4); float low = .30 + .5 * (e + sqrt(e * e + .05)); return mix(mix(y, max(low - .25 * smoothstep(0., .8, over1), .24), smoothstep(-.9, .2, x - len)), y, held); }
  float wide(float x) { float k = clamp(x / len, 0., 1.25); return .19 + ${(JET - 0.16).toFixed(2)} * pow(k, .75); }`;
const FIELD = `${WAY}
  float pull(vec3 p) { return 1.2 * smoothstep(2.8, .8, distance(p, mouth)); }
  /** One of the two wings: round the ball, then off along the tangent, out and up, its end rolls over. */
  void arm(vec3 e, float al, float sd, out float f, out float h) {
    float S = size, C = S + .30, B = 1.36, right = sd < 0. ? -1. : 1.; sd = abs(sd); float ang = atan(sd, -al), s, off; vec2 T = vec2(sin(B), -cos(B)), N = vec2(-cos(B), sin(B)), rel = vec2(al, sd) - N * C; float t = dot(rel, T);
    if (ang < B && t < .2) { s = ang * C; off = length(vec2(al, sd)) - C; } else { t = max(t, 0.); s = B * C + t; off = dot(rel, N) - .13 * t * t + .012 * t * t * t; }
    float end = ${WING.toFixed(1)} + .35 * sin(time * 9. + right * 2.), k = clamp(s / end, 0., 1.2), body = smoothstep(0., .6, s) * sqrt(max(0., 1. - k * k * k)) * smoothstep(tail - .2, tail + 1.6, len - 1. + s) * smoothstep(0., 1., front - len + 1. - s); if (body < .02) { f = -.2; h = 0.; return; }
    float y = e.y - (.30 - .70 * smoothstep(.2, 2., s) + 1.9 * pow(max(s - 1.8, 0.) / 3.4, 1.7) + .16 * sin(s * 2.4 - time * 13. + right)); vec2 w = vec2(.38 + .22 * k, .66 + .22 * k) * body, o = vec2(off - .02, y) / w; float r = length(o), least = min(w.x, w.y); if (r > 1.95) { f = -max(.24, (r - 1.6) * least); h = 0.; return; }
    // it rolls about its own way as it goes
    float turn = s * 1.1 - time * 8., cs = cos(turn), sn = sin(turn) * right; vec2 z = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs) * least;
    float run = s - time * ${(FLOW * 0.75).toFixed(1)}; vec2 n = texture(lumps, vec3(off * .5 + right * .21, y * .42, (run + r * .75) * .13)).rg; float m = texture(lumps, vec3(z * .75 + right * .3, (run + r * .7) * .20)).g;
    f = (.46 + 2.3 * (n.r - .28) * smoothstep(0., 1., s) + 1.6 * (m - .5) * smoothstep(.2, 1.4, s) - r + .35) * least; float mid = smoothstep(1.05, .1, r);
    h = clamp(.02 + .60 * mid + 1.5 * (n.g - .5) + 1.1 * (m - .5) + .5 * smoothstep(2.6, .1, s) - .06 * k, 0., mix(.97, .82, smoothstep(.6, 2.4, s))); }
  /** What pours down before the shield and runs out over the floor. */
  void pour(vec3 p, vec3 e, float al, float sd, out float f, out float h) {
    vec2 c = vec2(al + size * .92, sd); float rd = length(c * vec2(1., .72)), most = 1.9 * smoothstep(-.9, .9, front - len) * smoothstep(len + 2., len, tail); h = 0.; if (rd > most + .3 || p.y > 1.1) { f = -max(.18, max(rd - most, p.y - .9)); return; }
    vec2 o = c / max(rd, .25); float run = rd - time * 6.5, k = rd / most; float n = texture(lumps, vec3(o * .34, run * .19 + p.y * .28)).r, m = texture(lumps, vec3(c.y * .34, p.y * .42 - time * .9, c.x * .34 - run * .1)).g;
    float high = (.10 + 1.25 * max(n - .30, 0.) + .42 * (m - .4)) * smoothstep(1.02, .5, k) * smoothstep(-.1, .35, k); f = min((high - p.y) * .6 - .2 * smoothstep(.14, .02, high), length(e) - size); if (length(e) < size) f = -.2; h = clamp(.66 - .42 * k + .75 * (m - .5) + .30 * (1. - p.y / max(high, .05)) - .1, 0., .8); }
  void field(vec3 p, out float f, out float h) {
    vec3 A = vec3(dir.x, 0., dir.y), e = p - stone; float a = dot(e, A), S = size, sd = e.x * dir.y - e.z * dir.x; h = 0.; vec3 q = p - mouth; float open = 1. - held, gap = 9., close1 = 0.;
    if (held >= .5) gap = length(e) - S;
    else if (bare < .5) { vec3 s = e - a * A, s1 = s * vec3(1., .5, 1.); float rs = length(s1), rr = a < 0. ? sqrt(a * a + rs * rs) : rs, c = S / max(rr, .001), c3 = c * c * c; if (c3 >= 1.) { f = -max(.2, S - rr); return; }          // nothing but the hero in the way: round him as water round a stone
      q = stone + A * (a < 0. ? a * (1. + .5 * c3) : a) + s * mix(1., sqrt(1. - c3), .8) - mouth; close1 = smoothstep(4. * S, 1.5 * S, length(e * vec3(1., .5, 1.))); }
    float x = dot(q.xz, dir), y = q.y + mouth.y - axis(x), l = q.x * dir.y - q.z * dir.x, w = wide(x); f = -1.; bool main1 = x > -.2 && (held < .5 || a < 0. && gap > 0.);
    if (x < -.2) f = min(x, -.05);
    if (main1) {
      float after = clamp((x - len) / past, 0., 1.), flat1 = smoothstep(-.4, .9, x - len) * open; w *= (1. - after * after * .6) * (1. + held * .30 * exp(-gap * 3.5));
      vec2 o = vec2(l / (1. + .45 * flat1), y * (1. + .9 * flat1)); float r = length(o);
      // the running front is a blunt, rolling head; the end of the fire a tail that thins out
      float ahead = front - x, back = x - tail; w *= sqrt(clamp(ahead / .9, 0., 1.)) * (1. + .45 * smoothstep(1.9, .6, ahead) * smoothstep(0., .5, ahead)) * smoothstep(-.05, 1.7, back);
      if (r > w * 1.75 + .30) f = w * 1.45 + .1 - r;
      else {
        float run = x - time * ${FLOW.toFixed(1)}, turn = x * .95 - time * 8., cs = cos(turn), sn = sin(turn); vec2 z = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
        vec2 n = texture(lumps, vec3(o * .36, (run + r * 1.3) * .115)).rg; float m = texture(lumps, vec3(z * .50, (run + r * .8) * .16 + .37)).g;
        float edge = w * (.62 + 1.15 * (n.r - .18) * smoothstep(.0, .5, x)) + .42 * w * (m - .5) + flat1 * w * (1.0 * (n.g - .5) + 1.1 * (texture(lumps, vec3(o * .55, run * .20)).r - .5)); f = edge - r - .2 * smoothstep(.22, .02, w); float k = clamp(r / max(w, .02), 0., 2.);
        // ribbons on opposite sides of the axis, turning
        float rib = min(length(z - vec2(w * .50, 0.)), length(z + vec2(w * .50, 0.))) / max(w * .36, .02), band = smoothstep(1.1, .45, rib + .7 * (m - .5));
        float white = mix(.14, .36, smoothstep(0., .6, x / len)) * (1. + .7 * held * exp(-gap * 2.6)), reach = held > .5 ? 1. : smoothstep(1.35, .5, x / len + .6 * (n.g - .5)), core = smoothstep(1.25, .55, r / white + 1.3 * (m - .5) * smoothstep(0., 1.5, x)) * reach;
        core = max(core, .85 * smoothstep(.9, .1, ahead) * smoothstep(1., .3, k));      // the front itself is hot
        float root = smoothstep(3.4, .3, x); h = clamp(-.04 + .26 * smoothstep(1., .2, k) + .66 * band + .6 * (n.g - .5) + .62 * root + .10 * held + .12 * flat1 - .22 * after, 0., mix(.80, .97, smoothstep(.55, 1., root) * smoothstep(1., .5, k))); h = max(h, core); f = min(f, gap); }
    }
    if (f < 0.) f *= 1. - .55 * close1;
    if (held >= .5) { if (gap < 0. && a < .2) { f = -max(.2, -gap); return; } if (f > .2 || p.y > 3.3) return; float f2, h2; arm(e, a, sd, f2, h2); if (f2 > f) { f = f2; h = h2; } else if (f2 > 0.) h = max(h, h2); if (f > .2) return; pour(p, e, a, sd, f2, h2); if (f2 > f) { f = f2; h = h2; } }
  }`;
export class Jet {
  readonly u = { mouth: v(new Vector3()), stone: v(new Vector3()), dir: v(new Vector2(0, 1)), len: v(6), past: v(3), drop: v(0.3), time: v(0), front: v(0), tail: v(-1), held: v(0), size: v(0.5), bare: v(1) };
  readonly volume = new Volume(this.u, { steps: 30, thick: 4.8, smoke: 1.5, rim: 0.14, near: 0.13, far: 0.7, leap: 1.3, order: 6, pull: true, field: FIELD });
  /** Embers that run along it, round whatever stands in it. The graphics card knows their way. */
  readonly embers = new Mesh(quads(130), over(this.u, `${WAY} attribute vec4 seed; varying vec2 q; varying float on, warm1;
    vec3 way(float x) {
      float a = seed.y * 6.2831853 + x * .5, k = clamp(x / len, 0., 1.6), r = wide(x) * (.55 + .75 * seed.z) + .28 * seed.w * k * k; vec3 p = vec3(mouth.x + dir.x * x, axis(x), mouth.z + dir.y * x) + r * cos(a) * vec3(dir.y, 0., -dir.x) + vec3(0., r * sin(a), 0.);
      if (bare < .5 || held > .5) { vec3 A = normalize(vec3(dir.x, -drop * held, dir.y)), e = p - stone; float al = dot(e, A); vec3 s = e - al * A; float R = size * (1.06 + .25 * seed.w) * (1. + .22 * max(al, 0.)); float need = al < 0. ? sqrt(max(0., R * R - al * al)) : R, rs = length(s); if (rs < need) p += s / max(rs, .001) * (need - rs); } p.y = max(p.y, .05 + .1 * seed.w); return p; }
    void main() {
      q = position.xy; float all = len + past, speed = ${FLOW.toFixed(1)} * (.8 + .5 * seed.w), x = fract(seed.x + time * speed / all) * all; vec3 p = way(x), b = way(x - .12);
      on = step(x, front) * smoothstep(tail - .8, tail, x) * smoothstep(.2, .9, x) * smoothstep(all, all - 1.5, x) * mix(1., .55 + .45 * seed.z, held); warm1 = seed.w; vec4 m = viewMatrix * vec4(p, 1.), l = viewMatrix * vec4(b, 1.); vec2 d = m.xy - l.xy; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.); on *= smoothstep(.012, .05, L); float w = mix(.018, .05, seed.z * seed.z);
      m.xy += d * q.x * (w + L * 1.1) + vec2(-d.y, d.x) * q.y * w; if (on < .02 || m.z > -1.6) { gl_Position = vec4(2., 2., 2., 1.); return; } gl_Position = projectionMatrix * m; }`,
    `${HEAT} varying vec2 q; varying float on, warm1; void main() { float a = smoothstep(1., .55, abs(q.y)) * smoothstep(1., .4, abs(q.x)); if (a * on < .01) discard; gl_FragColor = show(gold(.35 + .6 * smoothstep(.7, .1, abs(q.y)) * (.5 + .5 * warm1)), a * on); }`));
  private readonly mid = new Vector3(); private solid = 0;
  constructor() { this.embers.frustumCulled = false; this.embers.renderOrder = 8; this.embers.visible = false; }
  /** From the mouth along (dx, dz), `len` to the hero (or where it meets the floor), `past` on; front, tail: units from the mouth; inWay: the hero stands in it, `shield`: and holds. */
  set(from: Vector3, dx: number, dz: number, len: number, past: number, high: number, front: number, tail: number, hero: Vector3, inWay: boolean, shield: boolean, t: number, dt: number) {
    const n = this.u, d = n.dir.value.set(dx, dz); this.solid = damp(this.solid, shield ? 1 : 0, 30, dt); if (this.solid < 0.003) this.solid = 0; if (this.solid > 0.997) this.solid = 1; const k = this.solid;
    n.mouth.value.copy(from); n.len.value = len; n.past.value = past; n.drop.value = (from.y - high) / len; n.time.value = t; n.front.value = front; n.tail.value = tail; n.held.value = k; n.bare.value = inWay ? 0 : 1; n.size.value = 0.4 + (POCKET - 0.4) * k; n.stone.value.set(hero.x + dx * 0.25 * k, hero.y + 0.75 + 0.3 * k, hero.z + dz * 0.25 * k);
    const end = Math.min(front, len + (k > 0.5 ? WING : past)) + 0.3, begin = clamp(tail - 0.2, -0.3, end), L = end - begin, half = front < len - 1.6 ? 1.5 : k > 0.3 ? 4.6 : 2.5, top = Math.max(from.y * (1 - Math.max(0, begin) / (len * 1.6)) + 0.7, k > 0.3 ? 3 : 2.2); this.mid.set(from.x + dx * (begin + L / 2), top / 2, from.z + dz * (begin + L / 2)); this.volume.box(this.mid, dx, dz, L, top, half * 2);
    this.volume.mesh.visible = front > 0.02 && begin < end - 0.02; this.embers.visible = this.volume.mesh.visible && front > 1; void d;
  }
  off() { this.solid = 0; this.volume.mesh.visible = this.embers.visible = false; }
}

/** Streaks that leave the floor all over the arena, circle him once and vanish between his teeth. */
export class Draught {
  readonly u = { mouth: v(new Vector3()), foot: v(new Vector3()), time: v(0), pull: v(0), wide: v(11) };
  readonly mesh = new Mesh(quads(260), over(this.u, `attribute vec4 seed; uniform vec3 mouth, foot; uniform float time, pull, wide; varying vec2 q; varying float on, hot;
    vec3 way(float k) { float e = k * k * (.35 + .65 * k), a = seed.y * 6.2831853 + 1.9 * e, r = (2.5 + wide * sqrt(seed.z)); vec3 s = foot + vec3(sin(a) * r, .1 + 2.2 * seed.w * seed.w, cos(a) * r); vec3 p = mix(s, mouth, e); p.y += .9 * sin(3.14159 * e) * (seed.w - .3); return p; }
    void main() {
      q = position.xy; float k = fract(seed.x + time * (.75 + .5 * seed.w)); vec3 p = way(k), b = way(k - .035); on = pull * smoothstep(0., .25, k) * smoothstep(1., .96, k) * step(seed.z * .85, pull); hot = k; vec4 m = viewMatrix * vec4(p, 1.), l = viewMatrix * vec4(b, 1.); vec2 d = m.xy - l.xy; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.);
      float w = mix(.020, .055, seed.w * seed.w) * (1. + .4 * k); if (on < .02 || m.z > -2.5) { gl_Position = vec4(2., 2., 2., 1.); return; } m.xy += d * q.x * (w + L * .9) + vec2(-d.y, d.x) * q.y * w; gl_Position = projectionMatrix * m; }`,
    `${HEAT} varying vec2 q; varying float on, hot; void main() { float a = smoothstep(1., .4, abs(q.y)) * smoothstep(1., .2, abs(q.x)) * on; if (a < .01) discard; gl_FragColor = show(gold(.18 + .8 * hot * smoothstep(1., .1, abs(q.y))), a); }`));
  constructor() { this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; }
  /** pull 0..1: how strongly he breathes in. */
  set(mouth: Vector3, x: number, z: number, pull: number, t: number) { this.mesh.visible = pull > 0.02; const u = this.u; u.mouth.value.copy(mouth); u.foot.value.set(x, 0, z); u.pull.value = pull; u.time.value = t; }
}
