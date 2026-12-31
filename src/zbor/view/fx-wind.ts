/**
 * Air that rushes past: thin white streaks at the edges of the picture, away from the point where the way vanishes, never in its middle. After src/pod/view/fx/rush.ts (which is tied to a road); here they go round the eye itself, and lie over the walls (between two of them there would be no room for any).
 * `gust`: a wall went by close: for a moment the streaks on its side are long and bright.
 */
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector2, Vector3 } from 'three';
import { damp, light, u } from '../../comun/fx/glsl.ts';

export class Wind {
  readonly mesh: Mesh; private readonly un = { run: u(0), k: u(0), eye: u(new Vector3()), side: u(new Vector2(1, 0)), gust: u(0) }; private k = 0; private g = 0;
  constructor(n = 64) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), s = new Float32Array(n * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (let i = 0; i < s.length; i++) { const x = Math.sin(i * 91.345 + 47.853) * 47453.5453; s[i] = x - Math.floor(x); } g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.mesh = new Mesh(g, light(this.un, `
      attribute vec4 seed; uniform float run, k, gust; uniform vec3 eye; uniform vec2 side; varying vec2 q; varying float f;
      void main() {
        q = uv; float span = 22., z = mod(seed.x * span - run * (.25 + .5 * seed.y), span), a = seed.z * TAU, r = 2.7 + 3.6 * seed.w, by = gust * smoothstep(.35, .8, dot(side, vec2(cos(a), sin(a)))); vec3 p = vec3(eye.x + cos(a) * r * 1.35, eye.y + sin(a) * r * .85, eye.z + z + (uv.x - .5) * (1.8 + 3.6 * k + 6. * by)); vec4 m = viewMatrix * vec4(p, 1.);
        vec2 d = (viewMatrix * vec4(0., 0., 1., 0.)).xy + m.xy / max(1., -m.z) + 1e-4; d = normalize(d); m.xy += vec2(-d.y, d.x) * position.y * (.045 + .05 * seed.w + .035 * k + .09 * by); f = min(1., (step(seed.y * .9, .25 + k) * k + by)) * smoothstep(21., 13., z) * smoothstep(1.4, 4., -m.z); gl_Position = projectionMatrix * m; vec2 e = gl_Position.xy / max(.1, gl_Position.w); f *= smoothstep(.52, .88, length(e * vec2(.95, .9))); }`,
      'varying vec2 q; varying float f; void main() { vec4 o = vec4(0.); float w = pow(sin(3.1416 * pow(q.x, 1.4)), .8), y = abs(q.y * 2. - 1.); over(o, vec3(.30, .30, .62), .30 * f * (1. - smoothstep(w * .5, w + .001, y))); over(o, vec3(.96, .98, 1.), .95 * f * (1. - smoothstep(w * .25, w * .7 + .001, y))); gl_FragColor = o; }', { depth: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  gust(x: number, y: number) { this.g = 1; this.un.side.value.set(x, y).normalize(); }
  /** run: units flown; want 0..1. */
  update(eye: Vector3, run: number, want: number, dt: number) { const n = this.un; this.k = damp(this.k, want, want > this.k ? 6 : 3, dt); this.g = damp(this.g, 0, 2.6, dt); n.eye.value.copy(eye); n.run.value = run; n.k.value = this.k; n.gust.value = Math.min(1, this.g * 1.3); this.mesh.visible = this.k > 0.02 || this.g > 0.03; }
  clear() { this.k = this.g = 0; this.mesh.visible = false; }
}
