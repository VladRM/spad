/**
 * The shield of light: the front of the ball round which the fire has to go. Clear in the middle, so that the hero and the dragon are seen through it; its cells light up only near the fire, one ring runs over them at the first touch.
 * While he holds, the fire goes into it: cells fill with gold from the point of contact outwards, one after another, and thin threads of fire run in towards that point.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector3, type IUniform } from 'three';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { JET } from './jet.ts';
import { HEAT } from './march.ts';
import { over } from './parts.ts';

const v = <T,>(value: T): IUniform<T> => ({ value }), OPEN = 1.12;       // half the angle of the cap
export class Shield {
  readonly mesh: Mesh; private readonly u = { time: v(0), rise: v(0), hot: v(0), ring: v(9), heat: v(0), gone: v(0), touch: v(new Vector3()), hand: v(new Vector3()) }; private up = 0; private hot = 0; private ring = 9; private full = 0; private fade = 0;
  constructor() {
    const pos: number[] = [], idx: number[] = [], R = 18, S = 56; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const a = i / R * OPEN, b = j / S * Math.PI * 2; pos.push(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), -Math.cos(a)); }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
    this.mesh = new Mesh(g, over(this.u, `varying vec3 n, w; varying vec2 q; uniform float rise; void main() { n = position; float a = acos(clamp(-n.z, -1., 1.)); q = normalize(n.xy + 1e-6) * a; vec3 p = position; p.xy *= mix(.35, 1., rise); vec4 m = modelMatrix * vec4(p, 1.); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`, `${HEAT}
      uniform float time, rise, hot, ring, heat, gone; uniform vec3 touch, hand; varying vec3 n, w; varying vec2 q;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec4 hex(vec2 p) { const vec2 s = vec2(1., 1.7320508); vec4 c = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5, h = vec4(p - c.xy * s, p - (c.zw + .5) * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 9.73); }
      void main() {
        float r = length(q) / ${OPEN.toFixed(2)}, S = 6.2; vec4 c = hex(q * S); vec2 g = abs(c.xy); float in1 = .5 - max(dot(g, vec2(.5, .8660254)), g.x);          // 0 at the line between two cells
        vec2 mid = q - c.xy / S, at = normalize(touch.xy + 1e-5) * acos(clamp(-touch.z, -1., 1.)); float d = length(q - at), dc = length(mid - at), id = hash(c.zw);
        float line = smoothstep(.055, .015, in1), near = exp(-d * d * 3.2) * hot, wave = exp(-pow((d - ring * 3.6) * 7., 2.)) * smoothstep(.45, .05, ring), rim = smoothstep(.86, .97, r) * smoothstep(1., .985, r), veil = smoothstep(.45, 1., r);
        vec3 ice = lin(.45, .93, 1.), blue = lin(.10, .55, .95), col = vec3(0.); float a = 0.;
        #define PUT(C, K) { float kk = clamp(K, 0., 1.); col = mix(col, C, kk / max(1e-4, kk + a * (1. - kk))); a = kk + a * (1. - kk); }
        PUT(blue, .20 * veil + .05 * (1. - near)) ice = mix(ice, vec3(1.), .8 * near); PUT(ice, line * (.13 + .22 * veil + .75 * near + .9 * wave)) PUT(ice, .10 * near + .30 * wave)
        // cells filled with fire, the nearest first
        float want = heat * 1.45, fill = smoothstep(dc + .16 * id - .02, dc + .16 * id + .10, want) * step(.01, heat), body = smoothstep(.02, .10, in1), glow1 = .75 + .25 * sin(time * 9. + id * 40.);
        PUT(gold(.42 + .5 * exp(-dc * 1.4) * glow1), fill * body * mix(.78, .50, smoothstep(.2, .9, dc))) PUT(gold(.95), fill * smoothstep(.12, .03, in1) * step(.03, in1) * .8)
        // threads of fire that run in
        float an = atan(q.y - at.y, q.x - at.x) + d * 1.6, th = abs(fract(an * 9. / 6.2831853) - .5) * 2., run = fract(d * .9 + time * 2.6 + hash(vec2(floor(an * 9. / 6.2831853), 3.))); PUT(gold(.85), hot * smoothstep(.0, .25, heat) * smoothstep(.22 * d + .05, .0, 1. - th) * smoothstep(.0, .3, run) * smoothstep(1., .5, run) * smoothstep(1.1, .5, d) * .9)
        PUT(gold(1.), hot * smoothstep(.17 + .02 * sin(time * 50.), .08, d) * .9)
        PUT(mix(lin(.45, .93, 1.), vec3(1.), .35), rim * .95) PUT(lin(.30, .85, 1.), .45 * smoothstep(.72, .98, r) * (1. - rim))
        // caught: it all runs to the hand and off the shield
        float far = 2.5 * (1. - gone), dh = length(w - hand); PUT(gold(1.), step(.001, gone) * smoothstep(far - .5, far - .05, dh)) a *= mix(1., 1. - smoothstep(far - .05, far + .15, dh), step(.001, gone));
        gl_FragColor = show(col, a * smoothstep(0., .4, rise));
      }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  /** stone: middle of the ball; (dx, dz): where the fire goes; to: from the ball to the mouth, normalised. burning: fire is on it now. */
  update(on: boolean, stone: Vector3, dx: number, dz: number, to: Vector3, burning: boolean, heat: number, lit: boolean, hilt: Vector3, t: number, dt: number) {
    this.up = damp(this.up, on ? 1 : 0, on ? 22 : 14, dt); if (this.up < 0.01) this.up = 0; if (burning && this.hot < 0.02 && this.ring > 0.6) this.ring = 0; this.ring += dt; this.hot = damp(this.hot, burning ? 1 : 0, burning ? 40 : 9, dt); if (this.hot < 0.01) this.hot = 0; this.full = lit ? this.full : on ? Math.max(heat, damp(this.full, heat, 12, dt)) : damp(this.full, 0, 10, dt); this.fade = lit ? Math.min(1, this.fade + dt / 0.3) : 0;
    const u = this.u, m = this.mesh; m.visible = this.up > 0; if (!m.visible) { this.full = 0; return; } u.time.value = t; u.rise.value = this.up; u.hot.value = this.hot; u.ring.value = this.ring; u.heat.value = clamp(this.full); u.gone.value = this.fade; u.hand.value.copy(hilt);
    m.position.copy(stone); m.scale.setScalar(JET.pocket * 0.985); const yaw = Math.atan2(dx, dz); m.rotation.set(0, yaw, 0); const c = Math.cos(-yaw), s = Math.sin(-yaw); u.touch.value.set(to.x * c + to.z * s, to.y, -to.x * s + to.z * c).normalize();
  }
  reset() { this.up = this.hot = this.full = this.fade = 0; this.ring = 9; this.mesh.visible = false; }
}
