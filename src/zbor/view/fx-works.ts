/**
 * The fireworks of the way up: every slash sends one ahead of him, up the shaft. Each is a shape one can name, large, in clear colours: a ball in two shells, a ring round a star, a five-pointed star, a golden willow whose arms hang long, a heart. They open fast, slow down, and hang; the way up is +z, so what falls comes towards him, and once he is out of the tower it sinks through the picture (`out`).
 * They are carried along with him for the most part, so that each can be enjoyed for more than a second. Every spark is a streak from where it is to where it was. One draw call for all.
 */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type IUniform, type Vector3 } from 'three';
import { light, u } from '../../comun/fx/glsl.ts';

const c = (hex: string) => { const x = new Color(); x.setStyle(hex); x.convertLinearToSRGB(); return x; };
const GOLD = c('#FFC633'), BLUE = c('#4FC8FF'), ROSE = c('#FF6FB5'), VIOLET = c('#B06BFF'), MINT = c('#7DFFD2'), CREAM = c('#FFF3C4');
const PAIRS: readonly (readonly [Color, Color])[] = [[GOLD, BLUE], [VIOLET, GOLD], [BLUE, CREAM], [GOLD, GOLD], [ROSE, CREAM], [MINT, VIOLET]];
const RAYS = 76, SHOWS = 7, N = RAYS * SHOWS;
export class Works {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private readonly out = u(0); private n = 0; private until = -1; private dirty = false;
  constructor(private readonly time: IUniform<number>) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = N; this.at = ['at', 'how', 'dir', 'tint'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    // at: place, born. how: seconds, speed up the way, how it falls, thickness. dir: where it goes, its number. tint.w: 0 spark, 1 the flash in the middle
    this.mesh = new Mesh(g, light({ time, out1: this.out }, `
      attribute vec4 at, how, dir, tint; uniform float time, out1; varying vec2 q; varying float k, a1, kind; varying vec3 c;
      vec3 where(float t) { t = max(0., t); return at.xyz + vec3(0., 0., how.y * t) + dir.xyz * (1. - exp(-3.6 * t)) * 1.03 + how.z * t * t * vec3(0., -out1, -(1. - out1)); }
      void main() { float t = time - at.w; k = t / how.x; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } q = position.xy; c = tint.rgb; kind = tint.w; vec4 A = viewMatrix * vec4(where(t), 1.); if (A.z > -1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        if (kind > .5) { A.xy += q * how.w * (.5 + .5 * sqrt(k)); a1 = 1.; gl_Position = projectionMatrix * A; return; }
        // the trail, as if the camera flew with it
        float back = .16 + .5 * k + .07 * how.z; vec4 B = viewMatrix * vec4(where(t - back) + vec3(0., 0., how.y * min(t, back)), 1.); vec2 d = A.xy / -A.z - B.xy / -B.z; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); float w = how.w * (1. - .55 * k) * smoothstep(1., 5., -A.z), tw = k > .6 ? .45 + .55 * step(.4, fract(time * 11. + dir.w * 7.3)) : 1.; a1 = tw * min(1., (1. - k) * 4.) * min(1., t * 20.);
        vec4 m = mix(B, A, q.x * .5 + .5); m.xy += d * q.x * w + vec2(-d.y, d.x) * q.y * w; gl_Position = projectionMatrix * m; }`, `
      varying vec2 q; varying float k, a1, kind; varying vec3 c;
      void main() { vec4 o = vec4(0.); if (kind > .5) { float r = length(q); if (r > 1.) discard; float f = 1. - k; add(o, c, .8 * f * f * exp(-r * 3.2) * smoothstep(1., .5, r)); over(o, vec3(1.), f * smoothstep(.22 * f + .03, .0, r)); gl_FragColor = o; return; }
        float x = q.x * .5 + .5, y = abs(q.y), w = mix(.15, 1., x * x) * smoothstep(1., .93, x); if (y > w) discard; float e = y / max(.02, w); over(o, c, smoothstep(1., .45, e) * smoothstep(0., .5, x)); over(o, vec3(1.), .9 * smoothstep(.55, .15, e) * smoothstep(.62, .92, x)); gl_FragColor = o * a1; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.clear();
  }
  private put(i: number, p: Vector3, t: number, life: number, along: number, fall: number, w: number, x: number, y: number, z: number, tint: Color, kind: number) { const [at, how, dir, col] = this.at; at.setXYZW(i, p.x, p.y, p.z, t); how.setXYZW(i, life, along, fall, w); dir.setXYZW(i, x, y, z, Math.random() * 10); col.setXYZW(i, tint.r, tint.g, tint.b, kind); }
  /** Opens at p in `wait` seconds; `along`: how fast it goes on up the way. */
  open(p: Vector3, along: number, size: number, wait: number) {
    const n = this.n++, kind = [0, 2, 1, 3, 4, 0][n % 6], [A, B] = PAIRS[n % 6], base = n % SHOWS * RAYS, t = this.time.value + wait, spin = Math.random() * 6.28, long = kind === 3 ? 2.1 : 1.75; this.put(base, p, t, 0.42, along, 0, size * 0.85, 0, 0, 0, A, 1);
    for (let i = 1; i < RAYS; i++) {
      const k = i / RAYS, w = i * 2.39996, h = 1 - 2 * ((i * 0.618034) % 1), s = Math.sqrt(1 - h * h), j = 0.94 + 0.12 * Math.random(); let x = Math.cos(w) * s, y = Math.sin(w) * s, z = h * 0.8, r = size * j, col = A, thick = 0.34, fall = 1.1;
      if (kind === 0) { if (i % 3 === 0) { r *= 0.48; col = B; } }
      else if (kind === 1) { if (i % 3) { const a = k * Math.PI * 2 * 3 + spin; x = Math.cos(a); y = Math.sin(a); z = 0.35 * Math.sin(a + spin); } else { r *= 0.42; col = B; } }
      else if (kind === 2) { const a = k * 5, e = Math.floor(a), f = a - e, p0 = f < 0.5 ? 1 : 0.42, p1 = f < 0.5 ? 0.42 : 1, a0 = (e + (f < 0.5 ? 0 : 0.5)) * 1.2566 + 1.5708, a1 = a0 + 0.6283, m = (f * 2) % 1; x = Math.cos(a0) * p0 * (1 - m) + Math.cos(a1) * p1 * m; y = Math.sin(a0) * p0 * (1 - m) + Math.sin(a1) * p1 * m; z = 0; r = size * 1.12; if (i % 4 === 0) { r *= 0.45; col = B; } }
      else if (kind === 3) { r *= 0.7 + 0.4 * Math.random(); fall = 3.2; thick = 0.24; }
      else { const a = k * Math.PI * 2 * 2, q = Math.sin(a); x = -q * q * q; y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; z = 0; r = size * 1.02; if (i > RAYS / 2) { r *= 0.62; col = B; } }
      this.put(base + i, p, t, long * (0.8 + 0.3 * Math.random()), along, fall, thick * (size / 7), x * r, y * r, z * r, col, 0);
    }
    this.until = Math.max(this.until, t + long * 1.1); this.dirty = true;
  }
  flush(out: number) { this.out.value = out; this.mesh.visible = this.time.value < this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
  clear() { for (let i = 0; i < N; i++) this.at[0].setXYZW(i, 0, 0, 0, -99); this.dirty = true; this.until = -1; this.n = 0; this.mesh.visible = false; }
}
