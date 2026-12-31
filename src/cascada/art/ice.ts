/** Frozen light: all ramps, roofs and slides in one draw call (an ice shelf with a bright way on it, icicles and drops below), and the jets. Instances are written anew for each picture from the lines of the rules. */
import { AdditiveBlending, BufferAttribute, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Texture } from 'three';
import { clamp, random } from '../../comun/util.ts';
import { LINE } from '../tuning.ts';
import type { CascadeView } from '../types.ts';
import type { Air } from '../view/part.ts';

const LONG = 10, MOST = 16, JETS = 4;
/** The shelf lies along x from 0 to LONG with its walking side at y = 0; the shader cuts it to its length. `root`: middle of an icicle, or -1. `edge`: 0 walking side .. 1 below. */
function shelf() {
  const pos: number[] = [], nor: number[] = [], root: number[] = [], rnd = random(4), N = 60;
  const tri = (a: number[], b: number[], c: number[], r: number) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c]) { pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); root.push(r); } };
  // outline across: back at the water, front edge a little raised, broken underside
  const ring = (i: number) => { const x = i / N * LONG, a = 0.05 * Math.sin(i * 2.4) + 0.05 * rnd(), b = 0.09 * rnd(); return [[x, 0.05, -1.15], [x, 0, 0.28 + a], [x, -0.1, 0.5 + a], [x, -0.3 - b, 0.36 + a], [x, -0.46 - b * 2, -0.2], [x, -0.75, -1.15]]; };
  let last = ring(0); for (let i = 1; i <= N; i++) { const now = ring(i); for (let k = 0; k < 5; k++) { tri(last[k], last[k + 1], now[k + 1], -1); tri(last[k], now[k + 1], now[k], -1); } last = now; }
  for (let x = 0.18; x < LONG; x += 0.13 + 0.2 * rnd()) { const l = 0.16 + 0.75 * rnd() ** 2.2, r = 0.035 + 0.05 * rnd() + l * 0.05, z = 0.42 - 0.65 * rnd(), y = -0.24; const p = [0, 1, 2, 3].map((k) => [x + r * Math.cos(k * 1.571 + 0.4), y, z + r * Math.sin(k * 1.571 + 0.4)]), tip = [x + 0.02, y - l, z]; for (let k = 0; k < 4; k++) tri(p[(k + 1) % 4], p[k], tip, x); }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('root', new BufferAttribute(new Float32Array(root), 1)); return g;
}
export class Ice {
  readonly root = new Group(); private readonly g = shelf(); private readonly place = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); private readonly life = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); private readonly mesh: Mesh; private readonly jet: Mesh; private readonly jg = new InstancedBufferGeometry(); private readonly jetAt = new InstancedBufferAttribute(new Float32Array(JETS * 4), 4); private readonly u;
  constructor(tex: Texture) {
    const u = this.u = { t: { value: 0 }, tex: { value: tex }, high: { value: 0 } }; this.place.setUsage(DynamicDrawUsage); this.life.setUsage(DynamicDrawUsage); this.g.setAttribute('place', this.place); this.g.setAttribute('life', this.life);
    // place: x, y, angle, length. life: grown 0..1, heat, there 0..1, drawn ahead
    this.mesh = new Mesh(this.g, new ShaderMaterial({ uniforms: u, transparent: true, side: DoubleSide, vertexShader: `attribute float root; attribute vec4 place, life; varying vec3 q, n, e; varying vec4 l; varying float len, ici;
      void main() { len = place.w * life.x; vec3 p = position; ici = step(0., root); float off = ici > .5 && root > len - .06 ? 1. : 0.; p.x = min(p.x, len); float s = sin(place.z), c = cos(place.z); if (ici > .5) { float g = c < 0. ? -1. : 1.; vec2 d = p.xy - vec2(root, -.24); d *= min(1., life.x * 1.2) * life.z * (1. - off); p.xy = vec2(root, -.24 * g) + vec2(d.x * c + d.y * s, -d.x * s + d.y * c); }
        else { float tip = smoothstep(.0, .22, p.x) * smoothstep(.0, .22, len - p.x + .06); p.y *= mix(.35, 1., tip) * sign(c); } q = p; l = life; n = normal; vec4 w = vec4(place.x + p.x * c - p.y * s, place.y + p.x * s + p.y * c - (1. - life.z) * .5, p.z, 1.); vec4 m = viewMatrix * w; e = -m.xyz; n = normalize((viewMatrix * vec4(n.x * c - n.y * s, n.x * s + n.y * c, n.z, 0.)).xyz); gl_Position = projectionMatrix * m; if (life.z <= 0. || off > .5) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform sampler2D tex; uniform float t, high; varying vec3 q, n, e; varying vec4 l; varying float len, ici;
      void main() { vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.), E = normalize(e); float fr = pow(1. - abs(dot(N, E)), 2.), up = smoothstep(.12, -.02, abs(q.y + .02)) * (1. - ici); float s = texture2D(tex, vec2(q.z * .35 + .1, q.x * .05 - t * .35)).r, k = .5 + .22 * sin(q.x * 2.3 + q.y * 5. + q.z * 3.) + .16 * sin(q.x * 5.1 - q.y * 9. + q.z * 4.) + .12 * sin(q.x * 11. + q.y * 7.), heat = l.y, facet = .5 + .5 * dot(N, normalize(vec3(-.4, .8, .5)));
        vec3 c = mix(vec3(.01, .30, .42), vec3(.05, .66, .80), facet) * (.55 + .7 * k); c = mix(c, vec3(.24, .90, 1.), fr * .7); c = mix(c, vec3(.62, .97, 1.) * (.8 + .5 * s), up * (.55 + .45 * s)); float rim = smoothstep(.09, .02, abs(q.y + .045)) * smoothstep(.2, .34, q.z) * (1. - ici); c = mix(c, vec3(.92, 1., 1.), rim * .9);
        float front = smoothstep(.7, 0., len - q.x) * step(l.x, .99); c += vec3(.35, .95, 1.1) * heat * (.35 + .75 * s + .6 * up) + vec3(.6, 1., 1.) * front; c += vec3(.25, .5, .55) * smoothstep(.72, .95, k) * .6; c += vec3(.10, .75, .95) * smoothstep(-.42, -.02, q.y) * (1. - ici) * .55; c *= mix(1., .62, smoothstep(-.2, -.6, q.y) * (1. - ici)); c *= mix(1., 1.12, high);
        float a = mix(.86, .97, max(up, heat)) * l.z; if (l.w > .5) { c = mix(c, vec3(.5, .97, 1.), .4); a *= .42 + .2 * sin(t * 14. - q.x * 4.); } gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.root.add(this.mesh);
    const cyl = new CylinderGeometry(1, 1, 1, 14, 12, true); this.jg.index = cyl.index; for (const k of ['position', 'uv']) this.jg.setAttribute(k, cyl.attributes[k]); this.jetAt.setUsage(DynamicDrawUsage); this.jg.setAttribute('place', this.jetAt); // x, y, height, light
    this.jet = new Mesh(this.jg, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: 'attribute vec4 place; uniform float t; varying vec2 q; varying float a; void main() { q = uv; a = place.w; float r = mix(.62, .3, uv.y) + .06 * sin(uv.y * 14. - t * 22. + uv.x * 12.); r += .22 * smoothstep(.12, 0., uv.y); gl_Position = projectionMatrix * viewMatrix * vec4(place.x + position.x * r, place.y - .3 + uv.y * (place.z + .3), position.z * r - .15, 1.); if (a <= 0.) gl_Position = vec4(2.); }',
      fragmentShader: 'uniform sampler2D tex; uniform float t; varying vec2 q; varying float a; void main() { float s = texture2D(tex, vec2(q.x * .35 + q.y * .1, q.y * .16 - t * .9), 1.5).r, k = texture2D(tex, vec2(q.x * .4, q.y * .4 - t * 1.1), 1.).b; float o = (.16 + .42 * smoothstep(.2, .9, s) + .55 * smoothstep(.25, .8, k)) * smoothstep(1., .7, q.y) * a; gl_FragColor = vec4(mix(vec3(.05, .55, .72), vec3(.8, 1., 1.), s) * o, 1.);\n#include <colorspace_fragment>\n}' })); this.jet.frustumCulled = false; this.jet.renderOrder = 4; this.root.add(this.jet);
  }
  update(v: CascadeView, a: Air) {
    const { place, life, jetAt } = this; this.u.t.value = a.t % 600; this.u.high.value = a.high; let n = 0, j = 0;
    for (const l of v.lines) {
      const s = l.since, there = l.state === 'ice' ? 1 : l.state === 'melt' ? clamp(1 - s / LINE.melt) : clamp(1 - s / 0.12); if (l.kind === 'jet') { if (j < JETS) jetAt.setXYZW(j++, l.x0, l.y0, (l.y1 - l.y0) * clamp(s / 0.2), there * (l.state === 'ice' ? clamp(1.25 - s / 0.9) : 0.3)); continue; } if (n >= MOST) break;
      const dx = l.x1 - l.x0, dy = l.y1 - l.y0, crab = l.whose === 'crab', len = Math.hypot(dx, dy) + (l.wall ? 0.35 : 0.1); place.setXYZW(n, l.x0 - dx / Math.max(1e-3, len) * 0.12, l.y0 - dy / Math.max(1e-3, len) * 0.12, Math.atan2(dy, dx), len); life.setXYZW(n++, l.state === 'ice' ? clamp(s / (crab ? 0.22 : 0.13)) ** 0.7 : 1, l.state === 'ice' ? Math.exp(-s * 2.2) : 0, there, l.next ? 1 : 0);
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; place.needsUpdate = life.needsUpdate = true; this.jg.instanceCount = j; this.jet.visible = j > 0; jetAt.needsUpdate = true;
  }
}
