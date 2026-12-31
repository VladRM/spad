/**
 * The sleeping city: towers, halls and bridges on arches that stand out of the clouds on three rings round the sun tower. One mesh, one draw call; every wall paints its own windows, each window has its own chance: `uLit` wakes them one by one, in the morning all are awake.
 * Every corner knows its town: how much it sinks with the height, how far away it is (haze), its number.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';
import { EYE, EYE_Z, FAR } from './plate.ts';
import { SLIDE } from './sky.ts';
import { LIGHTS, NOISE, type Lights } from './light.ts';
import { AROUND } from './tower-paint.ts';

type P3 = readonly [number, number, number];
/** WALL paints windows, TRIM is the pale golden edge of things, ROOF copper and slate, BARE stone without windows. */ const Q = { WALL: 0, TRIM: 1, ROOF: 2, BARE: 3 } as const;
const dice = (seed: number) => { let s = seed * 7919 + 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
class Towns {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly quad: number[] = []; private readonly kind: number[] = []; private readonly seat: number[] = []; private readonly idx: number[] = [];
  /** the town of now: angle, distance, height, scale, lag, number */ private a = 0; private r = 0; private y = 0; private s = 1; private lag = 0; private no = 0;
  at(a: number, r: number, y: number, s: number, lag: number, no: number) { this.a = a * Math.PI / 180; this.r = r; this.y = y; this.s = s; this.lag = lag; this.no = no; }
  face(p: readonly P3[], n: P3, k: number, w = 0, t = 0, seed = 0) {
    const f = this.pos.length / 3, c = Math.cos(this.a), s = Math.sin(this.a), l = Math.hypot(...n) || 1; p.forEach((q, i) => { const x = -q[0] * this.s, z = q[2] * this.s - this.r; /* front to the axis */ this.pos.push(-x * c - z * s, q[1] * this.s + this.y, x * s - z * c); this.nor.push((n[0] * c - n[2] * s) / l, n[1] / l, (-n[0] * s - n[2] * c) / l); const u = p.length === 4 ? [[0, 0], [w, 0], [w, t], [0, t]][i] : [0, 0]; this.quad.push(u[0], u[1], w, t); this.kind.push(k, q[1], seed); this.seat.push(this.lag, this.r, this.no); }); for (let i = 2; i < p.length; i++) this.idx.push(f, f + i - 1, f + i);
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: number, seed = 0) { const t = y1 - y0; this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], k, x1 - x0, t, seed); this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], k, z1 - z0, t, seed + 0.3); this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], k, z1 - z0, t, seed + 0.6); this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], k === Q.WALL ? Q.BARE : k); }
  /** Part of a round thing on 8 corners, only what looks to the front; radius r0 at y0, r1 at y1. */
  drum(x: number, z: number, y0: number, y1: number, r0: number, r1: number, k: number, seed = 0) { const n = 8; for (let i = 0; i < n; i++) { const q0 = (i - 0.5) / n * 2 * Math.PI, q1 = (i + 0.5) / n * 2 * Math.PI, m = (q0 + q1) / 2; if (Math.cos(m) < -0.1) continue; const p = (q: number, r: number, y: number): P3 => [x + Math.sin(q) * r, y, z + Math.cos(q) * r], nn: P3 = [Math.sin(m), (r0 - r1) / Math.max(0.05, y1 - y0), Math.cos(m)]; if (r1 < 0.02) this.face([p(q0, r0, y0), p(q1, r0, y0), p(m, 0, y1)], nn, k); else this.face([p(q0, r0, y0), p(q1, r0, y0), p(q1, r1, y1), p(q0, r1, y1)], nn, k, r0 * 0.78, y1 - y0, seed + i * 0.17); } }
  tower(x: number, z: number, r: number, foot: number, y: number, roof: 'dome' | 'spire' | 'crown', seed: number) {
    this.drum(x, z, foot, y, r * 1.06, r, Q.WALL, seed); this.drum(x, z, y, y + 0.35, r, r * 1.22, Q.TRIM); this.drum(x, z, y + 0.35, y + 0.8, r * 1.22, r * 1.22, Q.TRIM); let t = y + 0.8;
    if (roof === 'spire') { this.drum(x, z, t, t + r * 3.1, r * 1.05, 0, Q.ROOF); t += r * 2.9; } else { if (roof === 'crown') { this.drum(x, z, t, t + r * 1.1, r * 0.72, r * 0.68, Q.WALL, seed + 0.4); t += r * 1.1; this.drum(x, z, t, t + 0.3, r * 0.86, r * 0.86, Q.TRIM); t += 0.3; r *= 0.7; } let was = r * 1.02; for (const [h, e] of [[0.42, 0.90], [0.76, 0.62], [0.96, 0.22]]) { this.drum(x, z, t + (was === r * 1.02 ? 0 : 0), t + r * 0.36, was, r * e, Q.ROOF); t += r * 0.36; was = r * e; void h; } }
    this.drum(x, z, t - 0.1, t + r * 1.1 + 0.6, 0.14 + r * 0.05, 0, Q.TRIM);
  }
  hall(x0: number, x1: number, z0: number, z1: number, foot: number, y: number, seed: number) { this.box(x0, x1, foot, y, z0, z1, Q.WALL, seed); this.box(x0 - 0.25, x1 + 0.25, y, y + 0.45, z0, z1 + 0.25, Q.TRIM); const n = Math.max(2, Math.round((x1 - x0) / 1.7)); for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) / n * (x1 - x0); this.box(x - 0.42, x + 0.42, y + 0.45, y + 1.05, z1 - 0.3, z1 + 0.2, Q.BARE); } }
  /** A bridge on true arches: one sees the sky through them. */
  bridge(x0: number, x1: number, deck: number, foot: number, n: number, z0: number, z1: number) {
    const s = (x1 - x0) / n, r = s * 0.385, top = deck - 0.55, spring = top - r - 2.2, N = 8; for (let i = 0; i < n; i++) { const m = x0 + (i + 0.5) * s, l = m - s / 2, e = m + s / 2; for (const [a, b] of [[l, m - r], [m + r, e]]) { this.face([[a, foot, z1], [b, foot, z1], [b, top, z1], [a, top, z1]], [0, 0, 1], Q.BARE, 9, 9); } this.face([[m - r, foot, z0], [m - r, foot, z1], [m - r, spring, z1], [m - r, spring, z0]], [1, 0, 0], Q.BARE, 9, 9); this.face([[m + r, foot, z1], [m + r, foot, z0], [m + r, spring, z0], [m + r, spring, z1]], [-1, 0, 0], Q.BARE, 9, 9);
      for (let j = 0; j < N; j++) { const q0 = Math.PI * (1 - j / N), q1 = Math.PI * (1 - (j + 1) / N), p = (q: number, z: number): P3 => [m + Math.cos(q) * r, spring + Math.sin(q) * r, z], a = p(q0, z1), b = p(q1, z1); this.face([a, b, [b[0], top, z1], [a[0], top, z1]], [0, 0, 1], Q.BARE, 9, 9); this.face([p(q0, z0), p(q1, z0), b, a], [-Math.cos((q0 + q1) / 2), -Math.sin((q0 + q1) / 2), 0], Q.BARE, 9, 9); }
      this.box(l - 0.3, l + 0.3, deck, deck + 0.7, z1 - 0.5, z1 + 0.1, Q.BARE); }
    this.box(x0, x1, top, deck, z0, z1 + 0.3, Q.TRIM);
  }
  done() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('quad', new BufferAttribute(new Float32Array(this.quad), 4)); g.setAttribute('kind', new BufferAttribute(new Float32Array(this.kind), 3)); g.setAttribute('seat', new BufferAttribute(new Float32Array(this.seat), 3)); g.setIndex(this.idx); return g; }
}
/** y of the frame that is seen at height `p` of the plate on a ring of radius r behind the tower. */
const seenAt = (p: number, r: number) => EYE + (p - EYE) * (EYE_Z + r) / FAR;
function build() {
  const w = new Towns(), r = dice(41); let no = 0; const roofs = ['dome', 'spire', 'crown'] as const, roof = () => roofs[Math.floor(r() * 3)];
  /** One town: a bridge from edge to edge, on it halls and towers; deck at 0. */
  const town = (wide: number) => {
    const h = wide / 2, foot = -18, n = Math.round(wide / 7.4), core = (r() - 0.5) * wide * 0.4, b = 4.5 + r() * 2.5; w.bridge(-h, h, 0, foot, n, -2.2, 2.2); w.box(core - b * 0.7, core + b * 0.7, foot, 0, -3.4, 2.9, Q.BARE); w.hall(core - b, core + b, -4, 3.0, 0, 3.4 + r() * 1.5, r()); w.hall(core - b * 0.55, core + b * 0.5, -5, 1, 0, 7 + r() * 2, r()); w.tower(core + (r() - 0.5) * b * 0.8, -2, 2.0 + r() * 0.6, 3, 11 + r() * 3.5, r() < 0.6 ? 'spire' : 'crown', r());
    for (const s of [-1, 1]) { if (r() < 0.88) w.tower(core + s * (b + 0.6), 1.6, 1.35 + r() * 0.5, foot, 4.5 + r() * 3.5, roof(), r()); if (r() < 0.75) w.tower(s * (h - 1), 0.4, 1.3 + r() * 0.5, foot, 2.5 + r() * 3, roof(), r()); } const x = core > 0 ? -h * 0.55 : h * 0.55; w.hall(x - 2.4, x + 2.4, -3, 1.8, 0, 2.7, r());
  };
  /** Only a long bridge with a watch tower at its end: arches with the sky in them. */
  const span = (wide: number) => { const h = wide / 2, n = Math.round(wide / 6.4), s = r() < 0.5 ? -1 : 1; w.bridge(-h, h, 1.5, -18, n, -1.6, 1.6); w.tower(s * h, 0, 1.7 + r() * 0.5, -18, 5 + r() * 2.5, roof(), r()); if (r() < 0.6) w.tower(-s * h * (0.2 + 0.7 * r()), 0, 1.3, 1.5, 4.5 + r() * 2, roof(), r()); };
  const ring = (n: number, far: number, plate: number, vary: number, scale: number, wide: number, lag: number, t: number) => { for (let i = 0; i < n; i++) { const d = far * (0.93 + 0.14 * r()); w.at(t + (i + 0.35 * (r() - 0.5)) / n * 360, d, seenAt(plate + vary * (r() - 0.5), d), scale * (0.85 + 0.3 * r()), lag, no++); town(wide * (0.8 + 0.4 * r())); if (i % 2 && far > 90) continue; w.at(t + (i + 0.5) / n * 360, d * 0.96, seenAt(plate + 0.5 + 0.5 * vary * (r() - 0.5), d), scale, lag, no++); span(wide * (0.85 + 0.5 * r())); } };
  ring(11, 172, -1.9, 0.9, 1.45, 40, 0.42, 10); ring(10, 108, -3.2, 0.9, 1.0, 36, 0.36, 28); ring(8, 66, -4.7, 0.8, 0.6, 32, 0.28, 14); return w.done();
}
export class City {
  readonly root = new Group();
  constructor(l: Lights) {
    const o = new Mesh(build(), new ShaderMaterial({ uniforms: l.u, side: DoubleSide, toneMapped: false,
      vertexShader: `attribute vec4 quad; attribute vec3 kind, seat; uniform float uHeight; uniform vec2 uShift; varying vec4 vQ; varying vec3 vK, vN, vW; varying vec2 vS; void main() { vQ = quad; vK = kind; vS = seat.yz; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); w.y -= uHeight * seat.x; ${SLIDE} vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${LIGHTS} ${NOISE} ${AROUND} varying vec4 vQ; varying vec3 vK, vN, vW; varying vec2 vS;
        void main() {
          vec3 e = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, e) > 0.) n = -n; float k = floor(vK.x + .5), far = smoothstep(50., 210., vS.x); vec3 a = k == 1. ? vec3(.30, .185, .15) : k == 2. ? vec3(.10, .085, .20) : vec3(.125, .092, .185);
          vec3 l = airOn(n), c = a * l * 1.05 + a * edgeOn(n, e) * 2.4; float fade = 0.;
          c += a * uSunC * uDay * 1.3 * max(0., dot(n, vec3(-.3, .3, .9))) * uDawn; if (k == 1.) c += (uSunC * .055 + .008) * still();
          if (k == 0.) { vec2 cell = vec2(vQ.z / max(1., floor(vQ.z / 1.75 + .3)), 2.7), id = floor(vQ.xy / cell), f = vQ.xy - (id + .5) * cell; float ch = h2(id + vec2(vK.z * 91.7, vS.y * 7.3)), px = max(fwidth(vQ.x), fwidth(vQ.y)), full = step(.5, vQ.w - (id.y + 1.) * cell.y + 1.1), x = .40, y = abs(f.y) < .55 || f.y < 0. ? 1. : 0.; float d = f.y < .35 ? max(abs(f.x) - x, -f.y - .75) : length(vec2(f.x, f.y - .35)) - x, win = (1. - smoothstep(-px * .5, px * .8, d)) * step(.18, ch) * full, on = smoothstep(ch - .04, ch + .02, .20 + uLit * .92 + uDawn * uDay) * (1. - smoothstep(.02 + .45 * ch, .25 + .45 * ch, uGloom));
            vec3 glass = mix(vec3(.03, .02, .07) * still(), mix(vec3(1., .46, .05), vec3(1., .72, .20), smoothstep(.4, -.7, f.y)) * 1.05, on); c = mix(c, glass, win); fade = win * on; c += vec3(1., .42, .08) * .30 * on * full * step(.18, ch) * exp(-max(d, 0.) * 2.6) * (1. - win); }
          vec3 mist = mix(uCloudD, uLow, .30 + .25 * far); c = mix(c, mist, (.16 + .42 * far) * (1. - .65 * fade)); c = mix(c, uCloudD * .85 + uCloudL * .05, smoothstep(-5., -15., vK.y) * .95); c += c * uFlash;
          gl_FragColor = vec4(soft(c), 1.);
          #include <colorspace_fragment>
        }` })); o.frustumCulled = false; this.root.add(o);
  }
  update(orbit: number, _height: number) { this.root.rotation.y = -orbit * Math.PI / 180; }
}
