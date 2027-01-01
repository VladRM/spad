/**
 * Everything the water throws up, one draw call, moved by the graphics card (the sister of comun/fx/sparks.ts, for water only):
 *   DROP a round drop with a short tail, PUFF a ball of foam that tears into lace, FAN a sheet of water that stands up out of the surface and falls back, RING foam that widens on the water.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry } from 'three';
import { light, u } from '../../comun/fx/glsl.ts';

export const DROP = 0, PUFF = 1, FAN = 2, RING = 3; export type DropKind = 0 | 1 | 2 | 3;
const N = 1100, SIZES = [3, 3, 4, 3];
const V = `
  attribute vec3 born, speed, span; attribute vec4 look; uniform float time; varying vec2 q; varying vec4 c; varying float kind;
  void main() {
    float t = time - span.x, k = t / span.y; kind = look.y; q = position.xy; c = vec4(k, look.w, span.z, 1.); if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float drag = kind == 1. ? 2.4 : .7, e = exp(-drag * t), s = look.x; vec3 at = born + speed * (1. - e) / drag - vec3(0., .5 * look.z * t * t, 0.), v = speed * e - vec3(0., look.z * t, 0.);
    if (kind == 3.) { at = born + vec3(speed.x, 0., speed.z) * t; at.xz += q * s * (.35 + .9 * sqrt(k)); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); return; }
    if (kind == 2.) { at = born + vec3(speed.x, 0., speed.z) * t; float up = .5 + .5 * q.y, h = sin(3.1416 * pow(k, .55)); at.y += s * speed.y * h * up - .05; at.x += speed.x * .14 * up * up * h; vec4 m = viewMatrix * vec4(at, 1.); m.x += q.x * s * (.55 + .5 * k) * (.65 + .5 * up); gl_Position = projectionMatrix * m; return; }
    vec4 m = viewMatrix * vec4(at, 1.); s *= min(1., max(0., -m.z - .6) / 3.); vec2 d = vec2(1., 0.), z = vec2(s);   // small before the lens
    if (kind == 0.) { vec2 w = (viewMatrix * vec4(v, 0.)).xy; float l = length(w); if (l > 1e-3) d = w / l; z = vec2(s * (1.1 + min(l * .16, 1.5)), s) * (1. - .45 * k * k); if (at.y < born.y - .16) c.a = 0.; }
    else { float a = look.w * 6.283 + k * .5; d = vec2(cos(a), sin(a)); z *= .5 + .75 * sqrt(k); }
    m.xy += d * q.x * z.x + vec2(-d.y, d.x) * q.y * z.y; gl_Position = projectionMatrix * m;
    if (kind == 1.) { vec4 n = projectionMatrix * vec4(m.xy, min(m.z + 1.8 * s, -.3), 1.); gl_Position.z = n.z / n.w * gl_Position.w; } // the surface does not cut a ball of foam in half
  }`;
const F = `
  varying vec2 q; varying vec4 c; varying float kind;
  void main() {
    vec4 o = vec4(0.); float k = c.x, seed = c.y * 37.; if (c.a < .5) discard; const vec3 SEA = vec3(.16, .68, .78), PALE = vec3(.66, .93, .97), SNOW = vec3(.97, 1., 1.);
    if (kind == 0.) { // round in front, pointed behind
      float w = q.x > .35 ? sqrt(max(0., 1. - (q.x - .35) * (q.x - .35) / .4225)) : pow(max(0., (q.x + 1.) / 1.35), .8), a = abs(q.y) / max(w, .01), in_ = smoothstep(1., .72, a) * step(.02, w); vec3 body = mix(PALE, SNOW, smoothstep(.75, .2, a)); body = mix(body, mix(vec3(1., .66, .12), vec3(1., .95, .70), smoothstep(.7, .2, a)), c.z); over(o, mix(SEA, body, smoothstep(1., .55, a)), in_ * .96); o *= smoothstep(1., .82, k); }
    else if (kind == 1.) { // a lump of foam: many round edges, light above, holes as it goes
      float a = atan(q.y, q.x), r = length(q) * (1.16 + .10 * sin(a * 5. + seed) + .06 * sin(a * 9. - seed * 2.)), n = n2(q * 3.2 + seed) * .62 + n2(q * 7. + seed * 2.) * .38, in_ = smoothstep(1., .62, r + (n - .5) * .5) * smoothstep(k * 1.15 - .32, k * 1.15, n + .18); vec3 up = mix(PALE, SNOW, smoothstep(.25, .6, n + .25 * (1. - r))); over(o, up, in_ * .8 * min(1., k * 10.) * smoothstep(1., .55, k)); }
    else if (kind == 2.) { // tongues of water, white where they break
      float y = .5 + .5 * q.y, x = q.x, u = x * 2.1 + seed, g = hash(floor(u)), v = 2. * fract(u) - 1., u2 = x * 3.3 - seed, v2 = 2. * fract(u2) - 1., top = sqrt(max(0., 1. - x * x)) * max((.42 + .55 * g) * pow(max(0., 1. - v * v), .45), (.34 + .36 * hash(floor(u2) + 9.)) * pow(max(0., 1. - v2 * v2), .45)), d = top - y, n = n2(vec2(x * 6. + seed, y * 4. - k * 3.)); float in_ = smoothstep(.0, .09, d) * smoothstep(k * 1.3 - .55, k * 1.3 - .25, n); vec3 b = mix(SEA, PALE, .55 + .45 * smoothstep(.35, .75, n)); b = mix(b, SNOW, max(smoothstep(.34, .05, d + .22 * (n - .5)), smoothstep(.25, .0, y) * .7)); over(o, b, in_ * mix(.58, .88, smoothstep(.30, .05, d)) * smoothstep(1., .7, k) * smoothstep(0., .28, y) * smoothstep(1., .8, abs(x))); }
    else { float r = length(q), a = atan(q.y, q.x), n = n2(vec2(a * 4. + seed, r * 5.)), w = .16 * (1. - .5 * k); over(o, SNOW, .75 * (1. - k) * smoothstep(w, w * .3, abs(r - .8 + .08 * (n - .5))) * smoothstep(k - .35, k, n)); }
    if (o.a < .01) discard; gl_FragColor = o;
  }`;
export class Drops {
  readonly mesh: Mesh; readonly time = u(0); private readonly at: InstancedBufferAttribute[]; private i = 0; private dirty = false; private until = -1;
  constructor() {
    const g = new InstancedBufferGeometry(), p = new PlaneGeometry(2, 2); g.index = p.index; g.setAttribute('position', p.attributes.position); g.instanceCount = N;
    this.at = (['born', 'speed', 'look', 'span'] as const).map((name, i) => { const a = new InstancedBufferAttribute(new Float32Array(N * SIZES[i]), SIZES[i]); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.clear(); this.mesh = new Mesh(g, light({ time: this.time }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  clear() { for (let i = 0; i < N; i++) this.at[3].setXYZ(i, -99, 1, 0); this.dirty = true; this.until = -1; }
  /** FAN: `vy` is how many times higher than wide. `gold` 0..1: of the crab's light. */
  one(kind: DropKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, fall = 0, gold = 0) {
    const i = this.i = (this.i + 1) % N, [born, speed, look, span] = this.at, t = this.time.value; born.setXYZ(i, x, y, z); speed.setXYZ(i, vx, vy, vz); look.setXYZW(i, size, kind, fall, Math.random()); span.setXYZ(i, t, life, gold); this.dirty = true; if (t + life > this.until) this.until = t + life;
  }
  flush() { this.mesh.visible = this.time.value <= this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
}
