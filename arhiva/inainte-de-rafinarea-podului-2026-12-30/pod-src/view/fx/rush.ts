/** Air that rushes past the runner: thin streaks round the picture, never in its middle; and with `ember` the embers of the burning sky, which drift past in the same places. */
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry } from 'three';
import { light, u, type U } from '../../../comun/fx/glsl.ts';

const V = `
  attribute vec4 seed; uniform float run, k, ember; uniform vec3 mid; varying vec2 q; varying float f;
  void main() { q = uv; float span = 32., z = mod(seed.x * span - run * (1.15 + .5 * seed.y), span) - 3., a = (seed.z * 1.25 - .125) * 3.1416, r = 3.0 + 3.4 * seed.w; z = mix(z, mod(seed.x * span - run * (.92 + .16 * seed.y), span) - 3., ember); vec3 p = vec3(mid.x + cos(a) * r, .55 + sin(a) * r * .75, mid.z + z + (uv.x - .5) * (1.2 + 2.4 * k)); if (ember > .5) { p.z += (.5 - uv.x) * (1.2 + 2.4 * k); p.xy += .35 * vec2(sin(run * .5 + seed.x * 40.), cos(run * .37 + seed.y * 40.)); } vec4 m = viewMatrix * vec4(p, 1.);
    vec2 d = normalize((viewMatrix * vec4(0., 0., 1., 0.)).xy + m.xy / max(1., -m.z) + 1e-4); m.xy += mix(vec2(-d.y, d.x) * position.y * .018, (d * position.x * 1.9 + vec2(-d.y, d.x) * position.y) * (.05 + .07 * seed.w), ember); f = smoothstep(29., 18., z) * smoothstep(1.2, 4., -m.z); gl_Position = projectionMatrix * m; vec2 e = gl_Position.xy / max(.1, gl_Position.w); f *= smoothstep(.55, .95, length(e * vec2(.95, .9))); }`;
const F = 'varying vec2 q; varying float f; uniform float k, ember; void main() { vec4 o = vec4(0.); if (ember > .5) { float r = length(q * 2. - 1.), a = min(1., k * 3.) * f; over(o, vec3(.55, .13, .03), .5 * a * smoothstep(1., .5, r)); over(o, vec3(1., .62, .16), a * smoothstep(.72, .45, r)); over(o, vec3(1., .95, .75), a * smoothstep(.36, .12, r)); gl_FragColor = o; return; } over(o, vec3(1., .97, .93), k * f * smoothstep(0., .5, q.x) * smoothstep(1., .85, q.x) * smoothstep(1., .3, abs(q.y * 2. - 1.))); gl_FragColor = o; }';
export class Rush {
  readonly mesh: Mesh; private readonly u: U = { run: u(0), k: u(0), mid: u(null), ember: u(0) }; private k = 0;
  constructor(mid: object, n = 36, ember = false) { this.u.ember.value = ember ? 1 : 0; this.u.mid.value = mid; const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), s = new Float32Array(n * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (let i = 0; i < s.length; i++) { const x = Math.sin(i * 91.345 + 47.853) * 47453.5453; s[i] = x - Math.floor(x); } g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.instanceCount = n; this.mesh = new Mesh(g, light(this.u, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; }
  update(run: number, want: number, dt: number) { this.k += (want - this.k) * (1 - Math.exp(-dt * 4)); this.u.run.value = run; this.u.k.value = this.k * 0.55; this.mesh.visible = this.k > 0.03; }
  clear() { this.k = 0; this.mesh.visible = false; }
}
