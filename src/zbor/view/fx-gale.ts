/**
 * The air in the tower (chapter 2): he falls thirty to fifty units in a second, and it must be felt all the time. Long white and pale blue streaks hang in the air of the shaft and shoot out of the point where the way vanishes, past the eye, only at the edges of the picture: never over him, nor over the sun.
 *   k      0..1 how many and how long     burst()   he shot through a hole: for half a second there are twice as many, longer, light blue     rise   0..1: on the way up a third of them is gold, and light diamonds fly by between them
 * They stand still and he flies past (they are where the stones are), so that the speed is always the true one. One draw call. Chapters 0 and 1 have fx-wind.ts.
 */
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { damp, light, u } from '../../comun/fx/glsl.ts';

const N = 230, SPAN = 60;
export class Gale {
  readonly mesh: Mesh; private readonly un = { eye: u(new Vector3()), k: u(0), go: u(0), up: u(0), time: u(0) }; private k = 0; private go = 0;
  constructor() {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), s = new Float32Array(N * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (let i = 0; i < s.length; i++) { const x = Math.sin(i * 78.233 + 12.9898) * 43758.5453; s[i] = x - Math.floor(x); } g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.instanceCount = N;
    // seed: place along the way, how many are needed before it is seen, angle, how far out
    this.mesh = new Mesh(g, light(this.un, `
      attribute vec4 seed; uniform float k, go, up, time; uniform vec3 eye; varying vec2 q; varying float f, gem; varying vec3 c;
      void main() {
        q = uv; float z = mod(seed.x * ${SPAN}. - eye.z, ${SPAN}.), /* in bundles, as wind is drawn */ a = (floor(seed.z * 26.) + .55 * fract(seed.z * 311.)) / 26. * TAU, r = 3.6 + 6.4 * seed.w, pick = fract(seed.x * 17.3 + seed.w * 5.1); gem = step(pick, .42) * step(.02, up);
        vec3 p = vec3(eye.x + cos(a) * r * 1.25, eye.y + sin(a) * r, eye.z + z); float far = smoothstep(${SPAN}., 34., z), on = smoothstep(seed.y - .06, seed.y + .06, .22 + .70 * k + .5 * go);
        vec3 gold = vec3(1., .80, .30), sky = mix(vec3(1.), ICE, step(.5, fract(seed.y * 9.7)) * .75); c = mix(sky, vec3(.62, .96, 1.), go * .7); c = mix(c, gold, step(.45, fract(seed.w * 7.7)) * up);
        if (gem > .5) { vec4 m = viewMatrix * vec4(p, 1.); float s = (.07 + .13 * fract(seed.z * 5.3)) * min(1., max(0., -m.z - 1.) / 3.), t = time * (1.5 + 2. * seed.y) + seed.z * 40.; vec2 d = vec2(cos(t * .4), sin(t * .4)); m.xy += (d * position.x * (.45 + .3 * sin(t)) + vec2(-d.y, d.x) * position.y) * 2.6 * s; gl_Position = projectionMatrix * m; f = up * far * smoothstep(1., 3., -m.z); vec2 e = gl_Position.xy / max(.1, gl_Position.w); f *= smoothstep(.25, .6, length(e)); return; }
        float len = 2.2 + 6.5 * k + 6. * go; p.z += (uv.x - .5) * len; vec4 m = viewMatrix * vec4(p, 1.); vec2 d = (viewMatrix * vec4(0., 0., 1., 0.)).xy + m.xy / max(1., -m.z) + 1e-4; d = normalize(d); if (m.z > -.5) m.xyz *= .5 / max(.05, -m.z);
        m.xy += vec2(-d.y, d.x) * position.y * (.07 + .15 * fract(seed.w * 3.7) * (.6 + .6 * k) + .05 * k + .05 * go); gl_Position = projectionMatrix * m; vec2 e = gl_Position.xy / max(.1, gl_Position.w);
        // the middle belongs to the way and the sun, the lower middle to him
        f = on * far * smoothstep(.45, .82, length(e * vec2(.92, 1.))) * (1. - smoothstep(.85, .55, abs(e.x)) * smoothstep(.05, -.35, e.y)) * (.62 + .38 * min(1., k + go)); }`, `
      varying vec2 q; varying float f, gem; varying vec3 c; void main() { vec4 o = vec4(0.); if (gem > .5) { vec2 a = abs(q - .5) * 2.; float d = a.x + a.y, w = fwidth(d); over(o, mix(c, vec3(1.), .55 * step(q.x, .5)), smoothstep(1., 1. - w * 1.5, d)); gl_FragColor = o * f; return; }
        float w = pow(sin(3.1416 * pow(q.x, 1.3)), .7), y = abs(q.y * 2. - 1.); over(o, mix(c, vec3(.45, .55, .95), .4), .34 * f * (1. - smoothstep(w * .4, w + .001, y))); over(o, c, .92 * f * (1. - smoothstep(w * .15, w * .6 + .001, y))); gl_FragColor = o; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  burst(k: number) { this.go = Math.max(this.go, k); }
  update(eye: Vector3, want: number, up: number, t: number, dt: number) { const n = this.un; this.k = damp(this.k, want, want > this.k ? 6 : 3, dt); this.go = damp(this.go, 0, 2.7, dt); n.eye.value.copy(eye); n.k.value = this.k; n.go.value = Math.min(1, this.go); n.up.value = up; n.time.value = t; this.mesh.visible = this.k > 0.02 || this.go > 0.03; }
  clear() { this.k = this.go = 0; this.mesh.visible = false; }
}
