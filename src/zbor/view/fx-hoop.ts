/**
 * Rings of light and the crown of water (chapter 2).
 *   Hoops   a ring opens round a place and rushes back past the eye: a hair-sharp white edge, and behind it, towards us, a skirt of torn rays. What lies ahead of the ring stays free: only what is outside of it is covered. For a clean way through a hole, for the freed sun. One draw call for all.
 *   Crown   the lake struck by the light: a flower of tall curved sheets of water stands up round him towards the eye, its lid of foam and gold hides for a moment that the shaft turns from down to up; then it opens outwards from the middle and falls away behind him. One draw call, two flowers one in the other.
 */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Color, type IUniform, type Vector3 } from 'three';
import { clamp, light, u } from '../../comun/fx/glsl.ts';

/** Angle 0..1 and height 0..1 (rows spaced by `at`). */
function sheet(seg: number, rows: readonly number[]) { const p: number[] = [], idx: number[] = [], w = seg + 1; rows.forEach((h, j) => { for (let i = 0; i <= seg; i++) { p.push(i / seg, h, 0); if (i && j) { const a = j * w + i; idx.push(a - 1, a, a - w - 1, a, a - w, a - w - 1); } } }); const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); return g; }

export class Hoops {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private i = 0; private until = -1; private dirty = false;
  constructor(private readonly time: IUniform<number>, private readonly n = 8) {
    const g = sheet(112, [-0.05, 0, 0.12, 0.45, 1]); g.instanceCount = n; this.at = ['at', 'how', 'way', 'tint'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    // at: place, born. how: radius first, last, seconds, skirt. way: units before him first, last, speed of him, seed. tint.w: strength
    this.mesh = new Mesh(g, light({ time }, `
      attribute vec4 at, how, way, tint; uniform float time; varying float a1, y, k, s, seen; varying vec4 c;
      void main() { float t = time - at.w; k = t / how.z; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } a1 = position.x; y = position.y; s = way.w; c = tint; float a = a1 * TAU, e = 1. - pow(1. - k, 1.7), r = mix(how.x, how.y, e), Y = max(0., y);
        vec3 p = at.xyz; p.z += way.z * t + mix(way.x, way.y, k * k * (1.6 - .6 * k)) - Y * how.w * (.35 + .65 * e); r *= 1. + .20 * Y + min(0., y); p.xy += vec2(cos(a), sin(a)) * r; vec4 m = viewMatrix * vec4(p, 1.); seen = smoothstep(.4, 1.8, -m.z); if (m.z > -.3) m.z = -.3; gl_Position = projectionMatrix * m; }`, `
      varying float a1, y, k, s, seen; varying vec4 c;
      void main() { vec4 o = vec4(0.); float f = 1. - k, aa = fwidth(y), n = floor(a1 * 90.), ray = n2(vec2(a1 * 90., s * 37.)), long1 = .25 + .75 * hash(mod(n, 90.) + s * 91.), Y = max(y, 0.), skirt = smoothstep(long1, 0., Y) * smoothstep(.30, .62, ray);
        over(o, vec3(.05, .22, .70), .32 * f * smoothstep(.5, 0., Y)); over(o, c.rgb, .95 * f * skirt); over(o, c.rgb, .55 * f * smoothstep(.16, .0, Y)); over(o, vec3(1.), .8 * f * skirt * smoothstep(.62, .85, ray) * smoothstep(.7, .1, Y)); over(o, vec3(1.), min(1., f * 1.8) * smoothstep(.030 + aa, .012, abs(y))); gl_FragColor = o * c.a * seen * min(1., f * 3.); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.clear();
  }
  /** r0 -> r1 in `life` seconds, from z0 to z1 before him (who flies at `along`). */
  open(p: Vector3, r0: number, r1: number, z0: number, z1: number, life: number, along: number, c: Color, k = 1, skirt = 3, wait = 0) { const i = this.i = (this.i + 1) % this.n, [at, how, way, tint] = this.at, t = this.time.value + wait; at.setXYZW(i, p.x, p.y, p.z + along * wait, t); how.setXYZW(i, r0, r1, life, skirt); way.setXYZW(i, z0, z1, along, Math.random()); tint.setXYZW(i, c.r, c.g, c.b, k); this.until = Math.max(this.until, t + life); this.dirty = true; }
  flush() { this.mesh.visible = this.time.value < this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
  clear() { for (let i = 0; i < this.n; i++) this.at[0].setXYZW(i, 0, 0, 0, -99); this.dirty = true; this.until = -1; this.mesh.visible = false; }
}

const LIFE = 1.55;
export class Crown {
  readonly mesh: Mesh; private readonly un; private x = 0; private y = 0; private age = 99;
  constructor(time: IUniform<number>) {
    const g = sheet(132, [-1, -0.5, 0, 0.08, 0.2, 0.35, 0.5, 0.64, 0.77, 0.89, 1]); g.setAttribute('layer', new InstancedBufferAttribute(new Float32Array([1, 0]), 1)); g.instanceCount = 2; this.un = { time, at: u([0, 0, 0]), age: u(0), r: u(1), high: u(1), fade: u(1), lid: u(1) };
    this.mesh = new Mesh(g, light(this.un, `
      attribute float layer; uniform vec3 at; uniform float age, r, high; varying float a1, h, l, big, seen;
      float lobe(float a) { float n = layer > .5 ? 11. : 8., x = a * n + layer * .37, i = floor(x), b = fract(x); return (.55 + .45 * hash(mod(i, n) + layer * 7.)) * pow(sin(3.1416 * b), .85) * (.86 + .14 * abs(sin(a * 131. + layer * 2.))); }
      void main() { a1 = position.x; h = position.y; l = layer; float a = a1 * TAU + .25 * layer; big = .22 + .78 * lobe(a1); float H = max(0., h), R = r * (1. + .28 * layer), tall = high * big * (1. + .25 * layer);
        /* the sheet stands up towards the eye, curls outwards at its lip; below 0 it is the lid of foam over the middle */ float out1 = R + (1.1 + .5 * R) * H * H * big + .5 * H; if (h < 0.) out1 = R * (1. + h);
        vec3 p = at + vec3(cos(a) * out1, sin(a) * out1, -tall * H * (1. - .28 * H * H)); p.xy += normalize(vec2(cos(a), sin(a)) + 1e-4) * .16 * sin(a1 * 90. + age * 9.) * H; vec4 m = viewMatrix * vec4(p, 1.); seen = smoothstep(.5, 2.6, -m.z); if (m.z > -.3) m.z = -.3; gl_Position = projectionMatrix * m; }`, `
      uniform float time, age, fade, lid; varying float a1, h, l, big, seen;
      void main() { vec4 o = vec4(0.); float an = a1 * (l > .5 ? 11. : 8.);
        if (h < 0.) { float d = 1. + h, n = n2(vec2(a1 * 40., d * 3. - age * 6.)), n1 = n2(vec2(a1 * 13. + 3., d * 5. - age * 9.)); if (l > .5) discard; over(o, mix(vec3(.36, .78, 1.), vec3(.86, .98, 1.), n), lid); over(o, vec3(1., .90, .55), lid * smoothstep(.75, .05, d + .35 * n1)); over(o, vec3(1., .99, .92), lid * smoothstep(.45, .0, d + .25 * n)); over(o, vec3(1., .86, .45), .8 * lid * smoothstep(.80, .97, d) * (.5 + .5 * n)); gl_FragColor = o * seen * smoothstep(1., .90, d + .06 * n); return; }
        // threads of water that run up the sheet, blue in its depth, white at the lip, gold where the light of the sun comes through
        float run = n2(vec2(an * 7., h * 2.2 - age * 3.5 + l * 9.)), thin = n2(vec2(an * 23., h * 4. - age * 6.)), lip = smoothstep(.86, 1., h), hole = smoothstep(.62, .95, thin * .55 + h * .55) * (1. - lip) + smoothstep(.0, 1., age - .55) * smoothstep(.35, .7, run);
        vec3 c = mix(vec3(.10, .42, .92), vec3(.42, .86, 1.), run); c = mix(c, vec3(.80, .97, 1.), smoothstep(.62, .85, thin)); c = mix(c, vec3(1., .84, .42), (1. - smoothstep(.0, .5, h)) * (.35 + .5 * smoothstep(.45, .8, run)) * (1. - .4 * l));
        over(o, c, .86 - .25 * l); over(o, vec3(1.), .95 * lip); over(o, vec3(1.), .7 * smoothstep(.72, .8, run) * smoothstep(.1, .4, h)); gl_FragColor = o * clamp(1. - hole, 0., 1.) * fade * seen; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  rise(x: number, y: number) { this.x = x; this.y = y; this.age = 0; }
  /** x, y, z of him: it is carried up with him for a breath, then stays behind. */
  update(x: number, y: number, z: number, dt: number) {
    if (this.age > LIFE) { this.mesh.visible = false; return; } this.age += dt; const t = this.age, n = this.un, up = 1 - (1 - clamp(t / 0.32)) ** 3, open = clamp((t - 0.5) / 0.75), back = clamp((t - 0.72) / 0.8), e = open * open * (3 - 2 * open); this.x += (x - this.x) * (1 - Math.exp(-dt * 8)); this.y += (y - this.y) * (1 - Math.exp(-dt * 8));
    n.at.value[0] = this.x; n.at.value[1] = this.y; n.at.value[2] = z + 8.5 - 15 * back * back; n.age.value = t; n.r.value = 1.4 + 2.6 * up + 12 * e; n.high.value = 0.5 + 12.5 * up; n.lid.value = clamp(t * 9) * (1 - clamp((t - 0.5) / 0.32)); n.fade.value = clamp(t * 12) * (1 - clamp((t - 1.05) / 0.5)); this.mesh.visible = true;
  }
  clear() { this.age = 99; this.mesh.visible = false; }
}
