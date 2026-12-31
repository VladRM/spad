/** The dome of light before him while the shield is up: a bowl of fine hexagons with a bright rim; where a splinter breaks on it, a ring runs over it. One draw call. */
import { Mesh, SphereGeometry, Vector3, Vector4 } from 'three';
import { clamp, damp, light, u } from '../../comun/fx/glsl.ts';

const HITS = 4;
export class Dome {
  readonly mesh: Mesh; private readonly un = { time: u(0), k: u(0), hits: u(Array.from({ length: HITS }, () => new Vector4(0, 0, -1, 9))) }; private k = 0; private i = 0;
  constructor() {
    const g = new SphereGeometry(1, 56, 8, 0, Math.PI * 2, 0, 1.12); g.rotateX(-Math.PI / 2 + 0.35);      // open towards him, looks into the picture and a little up
    this.mesh = new Mesh(g, light(this.un, `varying vec3 p, n; varying vec3 e; void main() { p = position; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`, `
      uniform float time, k; uniform vec4 hits[${HITS}]; varying vec3 p, n, e;
      float hex(vec2 q) { q = abs(q); return max(dot(q, vec2(.5, .8660254)), q.x); }
      void main() { vec4 o = vec4(0.); float c = cos(.35), s = sin(.35); vec3 a = vec3(p.x, p.y * c + p.z * s, -p.y * s + p.z * c); float th = acos(clamp(-a.z, -1., 1.)), f = pow(1. - abs(dot(normalize(n), normalize(e))), 1.6), rim = smoothstep(1.02, 1.12, th), aa = fwidth(th) * 1.4; vec2 q = a.xy / (1. - a.z) * 6.5, R = vec2(1., 1.7320508), h1 = mod(q, R) - R * .5, h2 = mod(q - R * .5, R) - R * .5, g = dot(h1, h1) < dot(h2, h2) ? h1 : h2; float line = smoothstep(.42, .49, hex(g)), id = hash(dot(q - g, vec2(3.1, 17.7))), run = smoothstep(.75, 1., sin(th * 6. - time * 7. + id * 1.5));
        float outer = smoothstep(.25, 1.05, th); add(o, BLUE, .04 + .22 * outer * outer); over(o, ICE, line * (.05 + .40 * outer * outer + .30 * run)); add(o, BLUE, .10 * step(.7, id) * (outer + run));
        for (int i = 0; i < ${HITS}; i++) { float t = hits[i].w; if (t >= 1.) continue; float d = acos(clamp(dot(p, hits[i].xyz), -1., 1.)), w = .10 * (1. - t); over(o, vec3(.9, 1., 1.), (1. - t) * smoothstep(w + aa, w * .3, abs(d - t * .9))); over(o, ICE, .8 * (1. - t) * line * smoothstep(.55, .1, d)); add(o, ICE, .8 * (1. - t) * (1. - t) * exp(-d * 6.)); }
        over(o, ICE, smoothstep(1.02 - aa, 1.05, th)); over(o, vec3(1.), smoothstep(1.075 - aa, 1.09, th)); gl_FragColor = o * k; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  /** A splinter breaks on it, at a place of the frame. */
  hit(from: Vector3) { const h = this.un.hits.value[this.i = (this.i + 1) % HITS], m = this.mesh.position, x = from.x - m.x, y = from.y - m.y, z = -Math.max(0.6, Math.abs(from.z - m.z)), l = Math.hypot(x, y, z) || 1; h.set(x / l, y / l, z / l, 0); }
  update(t: number, chest: Vector3, on: boolean, dt: number) { this.k = damp(this.k, on ? 1 : 0, on ? 26 : 12, dt); this.mesh.visible = this.k > 0.02; const n = this.un; n.time.value = t % 600; n.k.value = this.k; for (const h of n.hits.value) h.w = Math.min(9, h.w + dt / 0.32); this.mesh.position.set(chest.x, chest.y + 0.1, chest.z - 0.1); this.mesh.scale.setScalar(1.75 * clamp(0.7 + 0.3 * this.k)); }
  show() { this.k = 1; this.mesh.visible = true; }
  clear() { this.k = 0; this.mesh.visible = false; for (const h of this.un.hits.value) h.w = 9; }
}
