/**
 * The mirrors of act 1: golden sun shields on jointed arms that ride on the golden rings of the tower. The glass is seen exactly where the rules have the dish (plate.ts); it leans to where it throws the light, and a row of small marks runs from its rim that way.
 *   looks away       dull bronze, pale marks           points at a dish or the dragon   clean gold, light blue marks           light on it   the glass blazes light blue
 *   `first`          shines and breathes by itself: aim here
 * They unfold out of the wall and fold back into it (their last places are kept), so nobody sees them come from nowhere. Five draw calls.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Color, type Material } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import type { Air } from '../view/part.ts';
import type { EclipseView } from '../types.ts';
import type { Lights } from './light.ts';
import { EYE_Z, FAR, onTower, RAD, seen } from './plate.ts';
import { INK, K, solid } from './tower-paint.ts';

type P3 = readonly [number, number, number];
/** Small pieces with the paint of the tower. Lathes turn round z. */
class Piece {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly tint: number[] = []; private readonly quad: number[] = []; private readonly aux: number[] = []; private readonly idx: number[] = [];
  face(p: readonly P3[], n: readonly P3[] | P3, c: Color, k: number, w = 9, t = 9, own = false, ao = 1) { const f = this.pos.length / 3; p.forEach((q, i) => { const m = (Array.isArray(n[0]) ? (n as readonly P3[])[i] : n) as P3, l = Math.hypot(...m) || 1; this.pos.push(...q); this.nor.push(m[0] / l, m[1] / l, m[2] / l); this.tint.push(c.r, c.g, c.b, k * 10 / 255); this.quad.push(...(own ? [q[0], q[1]] : p.length === 4 && w < 9 ? [[0, 0], [w, 0], [w, t], [0, t]][i] : [4.5, 4.5]), w, t); this.aux.push(ao, 0, 0, 0); }); for (let i = 2; i < p.length; i++) this.idx.push(f, f + i - 1, f + i); }
  lathe(line: readonly (readonly [number, number])[], n: number, c: Color, k: number, own = false) { for (let j = 0; j + 1 < line.length; j++) { const [r0, z0] = line[j], [r1, z1] = line[j + 1]; for (let i = 0; i < n; i++) { const q0 = i / n * 2 * Math.PI, q1 = (i + 1) / n * 2 * Math.PI, at = (q: number, r: number, z: number): P3 => [Math.cos(q) * r, Math.sin(q) * r, z], nn = (q: number): P3 => [Math.cos(q) * (z0 - z1), Math.sin(q) * (z0 - z1), r1 - r0]; this.face([at(q0, r0, z0), at(q0, r1, z1), at(q1, r1, z1), at(q1, r0, z0)], own ? [nn(q0), nn(q0), nn(q1), nn(q1)] : nn((q0 + q1) / 2), c, k, 9, 9, own); } } }
  box(x: number, y0: number, y1: number, z: number, x1: number, z1: number, c: Color, k: number) { const v = (a: number, b: number, d: number): P3 => [a * (b ? x1 : x), b ? y1 : y0, d * (b ? z1 : z)], h = y1 - y0; for (const s of [-1, 1]) { this.face([v(-1, 0, s), v(1, 0, s), v(1, 1, s), v(-1, 1, s)], [0, 0, s], c, k, x * 2, h); this.face([v(s, 0, -1), v(s, 0, 1), v(s, 1, 1), v(s, 1, -1)], [s, 0, 0], c, k, z * 2, h); this.face([v(-1, s > 0 ? 1 : 0, -1), v(1, s > 0 ? 1 : 0, -1), v(1, s > 0 ? 1 : 0, 1), v(-1, s > 0 ? 1 : 0, 1)], [0, s, 0], c, k); } }
  done() { const g = new BufferGeometry(), u8 = (a: number[]) => new BufferAttribute(Uint8Array.from(a, (x) => Math.round(clamp(x) * 255)), 4, true); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', u8(this.tint)); g.setAttribute('quad', new BufferAttribute(new Float32Array(this.quad), 4)); g.setAttribute('aux', u8(this.aux)); g.setIndex(this.idx); return g; }
}
/** The shield, radius 1, its glass looks along z; the hub behind it at z = -0.42. */
function shield() {
  const p = new Piece(), n = 28, bowl = (r: number) => -0.20 * (1 - r * r); p.lathe([[0.001, bowl(0)], [0.3, bowl(0.3)], [0.6, bowl(0.6)], [0.86, bowl(0.86)]], n, INK.white, K.GLASS, true); p.lathe([[0.86, bowl(0.86)], [0.86, 0.05], [0.90, 0.09]], n, INK.rich, K.GOLD); p.lathe([[0.90, 0.09], [1.0, 0.09]], n, INK.gold, K.GOLD); p.lathe([[1.0, 0.09], [1.05, 0.03], [1.05, -0.08], [0.96, -0.12]], n, INK.gold, K.GOLD); p.lathe([[0.96, -0.12], [0.62, -0.27], [0.26, -0.36], [0.20, -0.46], [0.001, -0.46]], n, INK.bronze, K.GOLD);
  // twelve teeth like rays, so that it is a sun even as a shadow
  for (let i = 0; i < 12; i++) { const q = i / 12 * 2 * Math.PI, w = 0.115, at = (a: number, r: number, z: number): P3 => [Math.cos(a) * r, Math.sin(a) * r, z], l = at(q - w, 1.03, 0), e = at(q + w, 1.03, 0), t = at(q, i % 2 ? 1.17 : 1.26, -0.02), m = at(q, 1.04, 0.10), b = at(q, 1.04, -0.10), c = Math.cos(q), s = Math.sin(q); p.face([l, t, m], [s, -c, 1.2], INK.gold, K.GOLD); p.face([e, t, m], [-s, c, 1.2], INK.rich, K.GOLD); p.face([l, t, b], [s, -c, -1.2], INK.bronze, K.GOLD); p.face([e, t, b], [-s, c, -1.2], INK.bronze, K.GOLD); } return p.done();
}
/** An arm from 0 to 1 along y, and a joint round z. */
const bar = () => { const p = new Piece(); p.box(0.19, 0, 1, 0.15, 0.13, 0.11, INK.gold, K.GOLD); p.box(0.23, 0.10, 0.16, 0.19, 0.22, 0.18, INK.bronze, K.GOLD); p.box(0.19, 0.84, 0.90, 0.16, 0.18, 0.15, INK.bronze, K.GOLD); return p.done(); };
const knob = () => { const p = new Piece(); for (const s of [1]) p.lathe([[0.34, -0.26 * s], [0.40, -0.2], [0.40, 0.2], [0.34, 0.26]], 12, INK.gold, K.GOLD); p.lathe([[0.001, 0.27], [0.17, 0.33]], 12, INK.rich, K.GOLD); p.lathe([[0.17, 0.33], [0.22, 0.26], [0.34, 0.26]], 12, INK.bronze, K.GOLD); return p.done(); };

const GLASS = `if (k == 6.) { /* thin golden glass in sectors; the light runs along them */
    vec2 q = vQ.xy; float r = length(q), a_ = atan(q.y, q.x) / 6.2831853, sec = abs(fract(a_ * 16.) - .5), px2 = fwidth(r) + .002, lines = max(1. - smoothstep(.012, .012 + px2, (.5 - sec) * r * .39), max(1. - smoothstep(.010, .010 + px2, abs(r - .56)), 1. - smoothstep(.010, .010 + px2, abs(r - .28)))), tone = h2(vec2(floor(a_ * 16. + 16.), floor(r * 3.57)));
    float right = 1. - vWho.z, own = vWho.y * (.72 + .28 * sin(uT * 4.4)); vec3 l = airOn(n), g = mix(vec3(.30, .17, .15), vec3(.86, .43, .10), right); c = g * (l * 1.15 + .06 * still()) * (.62 + .5 * tone) * (.75 + .5 * smoothstep(.9, .0, length(q - vec2(-.25, .35)))); c += mix(vec3(.10, .07, .08), vec3(.95, .55, .16), right) * exp(-r * r * 7.) * (.22 + .5 * right) * (still() * .8 + .2); c = mix(c, c * .35, lines);
    c += vec3(1., .52, .11) * own * (.10 + .75 * exp(-r * r * 4.5) + .55 * lines + .16 * tone); float run = .75 + .25 * sin(r * 18. - uT * 16.); vec3 hot = mix(vec3(.10, .62, 1.), vec3(.72, .98, 1.), clamp(exp(-r * r * 6.) * 1.1 + lines * .8, 0., 1.)); c = mix(c, hot * (.46 + .75 * exp(-r * r * 7.) + .34 * lines * run), vWho.x * (.82 + .18 * run)); c += poolOn(vW, n) * .22 * (1. - vWho.x); c *= mix(1., .62, smoothstep(.76, .87, r));
  } else if (k == 2.) { c = mix(c, c * vec3(.62, .56, .72), vWho.z * .75); c += a * (vec3(1., .66, .24) * vWho.y * (.20 + .14 * sin(uT * 4.4)) + vec3(.22, .70, 1.) * vWho.x * .55); }`;

interface Dish { id: number; a: number; /** height on the picture: the rings they ride on belong to the top, which stays in the picture when it climbs */ y: number; r: number; size: number; front: boolean; /** 0 in the wall .. 1 out */ open: number; degrees: number; glow: number; first: number; dull: number; turning: number; there: boolean }
const N = 4, Z1 = new Vector3(0, 0, 1), Y1 = new Vector3(0, 1, 0);
export class Mirrors {
  readonly root = new Group(); private readonly dishes: Dish[] = Array.from({ length: N }, (_, id) => ({ id, a: 0, y: 0, r: 11, size: 1.5, front: id < 2, open: 0, degrees: 90, glow: 0, first: 0, dull: 0, turning: 0, there: false })); private readonly out = Array.from({ length: N }, (_, id) => ({ at: new Vector3(), id }));
  private readonly shields: InstancedMesh; private readonly bars: InstancedMesh; private readonly knobs: InstancedMesh; private readonly signs: InstancedMesh; private readonly who: InstancedBufferAttribute; private readonly barWho: InstancedBufferAttribute; private readonly knobWho: InstancedBufferAttribute; private readonly sign: InstancedBufferAttribute; private forced = false;
  private readonly at = new Vector3(); private readonly n = new Vector3(); private readonly hub = new Vector3(); private readonly elbow = new Vector3(); private readonly base = new Vector3(); private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly s = new Vector3(); private readonly d = new Vector3(); private readonly p2 = { x: 0, y: 0 };
  constructor(l: Lights) {
    const paint = solid(l, { head: 'attribute vec4 who;', varyings: 'varying vec4 vWho;', move: 'vWho = who;', paint: GLASS }), make = (g: BufferGeometry, m: Material, n: number, name = 'who') => { const w = new InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(name, w); const o = new InstancedMesh(g, m, n); o.frustumCulled = o.castShadow = o.receiveShadow = false; this.root.add(o); return [o, w] as const; };
    [this.shields, this.who] = make(shield(), paint, N); [this.bars, this.barWho] = make(bar(), paint, N * 2); [this.knobs, this.knobWho] = make(knob(), paint, N * 3);
    // halo, and the marks that run to where it points
    [this.signs, this.sign] = make(new PlaneGeometry(2, 2) as BufferGeometry, new ShaderMaterial({ uniforms: l.u, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute vec4 who; varying vec2 vP; varying vec4 vWho; void main() { vP = position.xy * 3.4; vWho = who; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uT; varying vec2 vP; varying vec4 vWho; void main() { float r = length(vP), rim = max(0., r - 1.), fade = smoothstep(3.4, 2.4, r); float pulse = .72 + .28 * sin(uT * 4.4); vec3 c = vec3(1., .56, .14) * vWho.y * pulse * (exp(-rim * 2.6) * .55 + .10 * exp(-rim * .8)); float w = fract(uT * .55); c += vec3(1., .72, .28) * vWho.y * exp(-pow((r - 1.05 - w * 1.1) * 9., 2.)) * (1. - w) * .6; c += vec3(.16, .62, 1.) * vWho.x * (exp(-rim * 2.6) * .42);
        float s = 0., i = floor((vP.x - 1.30) / .40), x = fract((vP.x - 1.30) / .40) * .40 - .20, y = abs(vP.y), px = fwidth(vP.x); if (i >= 0. && i < 4.) { float d = abs(x + y * .75 - .02) - .055, size = .20 - .022 * i; s = smoothstep(px, -px, d) * smoothstep(size + px, size - px, y) * (.35 + .65 * pow(.5 + .5 * sin(uT * 5. - i * 1.25), 2.)); } vec3 blue = vec3(.24, .80, 1.), pale = vec3(.42, .26, .20); c += mix(blue, pale, vWho.z) * s * mix(1., .42, vWho.z) * smoothstep(.6, 1., vWho.w); c += vec3(.10, .30, .42) * (1. - vWho.z) * exp(-y * y * 60.) * smoothstep(1.1, 1.3, vP.x) * smoothstep(3.1, 1.6, vP.x) * .55 * vWho.w;
        gl_FragColor = vec4(c * fade * vWho.w, 1.);
        #include <colorspace_fragment>
      }` }), N); this.signs.renderOrder = 4; this.root.visible = false;
  }
  private link(i: number, a: Vector3, b: Vector3, wide: number, w: Dish) { const d = this.d.subVectors(b, a), l = Math.max(0.01, d.length()); this.q.setFromUnitVectors(Y1, d.divideScalar(l)); this.bars.setMatrixAt(i, this.m.compose(a, this.q, this.s.set(wide, l, wide))); this.barWho.setXYZW(i, w.glow * 0.4, w.first * 0.6, w.dull, 1); }
  private joint(i: number, p: Vector3, size: number, w: Dish) { this.q.identity(); this.knobs.setMatrixAt(i, this.m.compose(p, this.q, this.s.setScalar(size))); this.knobWho.setXYZW(i, w.glow * 0.4, w.first * 0.6, w.dull, 1); }
  update(v: EclipseView, a: Air, dt: number) {
    let any = this.forced; a.dishes.length = 0; for (const d of this.dishes) d.there = false;
    for (const m of v.mirrors) { const d = this.dishes[m.id % N], none = m.to.kind === 'none'; d.there = true; d.a = m.a; d.y = m.y; d.r = m.r; d.size = m.size; d.front = m.front; d.degrees = m.degrees; d.glow = m.glow; d.turning = m.turning; const e = dt || 0.016; d.first = damp(d.first, m.first && m.glow < 0.5 ? 1 : 0, 7, e); d.dull = damp(d.dull, none && !m.first ? 1 : 0, 8, e); }
    const show = v.scene?.what === 'mirrors' ? v.scene.k : 1; let n = 0;
    for (const d of this.dishes) {
      if (d.there) d.open = v.scene?.what === 'mirrors' ? Math.max(d.open, show) : damp(d.open, 1, 6, dt); else { d.open = Math.max(0, d.open - dt / 0.9); d.glow = damp(d.glow, 0, 8, dt); d.first = damp(d.first, 0, 8, dt); } if (d.open <= 0 && !this.forced) continue; any = true;
      // first out of the wall, then the shield turns open
      const k = ease(d.open * 1.35 - 0.08 * d.id), turn = ease(d.open * 2 - 1), q = (d.a - v.orbit) * RAD, y = d.y, front = Math.cos(q) > 0, r = lerp(5.6, d.r, k), x = Math.sin(q) * r; onTower(this.at, x, lerp(d.front ? -1.4 : 3.6, y, k), Math.max(r, Math.abs(x) + 1e-3), front);
      const away = (EYE_Z - this.at.z) / FAR, size = d.size * 1.14 * away * lerp(0.35, 1, turn), swing = Math.sin(d.turning * 9) * d.turning * 5, g = (lerp(90, d.degrees, turn) + swing) * RAD, side = lerp(0.3, 0.72, turn); this.n.set(Math.cos(g) * side, Math.sin(g) * side, 0.70).normalize();
      this.q.setFromUnitVectors(Z1, this.n); this.shields.setMatrixAt(n, this.m.compose(this.at, this.q, this.s.setScalar(size))); this.who.setXYZW(n, d.glow, d.first, d.dull, 1);
      // the arm: from the ring of the tower straight out, then up to the hub
      this.hub.copy(this.at).addScaledVector(this.n, -0.44 * size); const low = d.front ? -1.75 : 3.45, bx = Math.sin(q) * (d.front ? 6.9 : 5.6); onTower(this.base, bx, low, d.front ? 6.9 : 5.6, front); this.elbow.copy(this.base).lerp(this.hub, 0.86); this.elbow.y = this.base.y + (d.front ? -0.35 : 0.3) + (1 - k) * 0.6; this.elbow.z -= 1.1 * away * k; this.hub.z -= 0.25 * size; this.link(n * 2, this.base, this.elbow, 1.25 * away, d); this.link(n * 2 + 1, this.elbow, this.hub, away, d); this.joint(n * 3, this.base, 1.3 * away, d); this.joint(n * 3 + 1, this.elbow, 1.0 * away, d); this.joint(n * 3 + 2, this.hub, 0.72 * away, d);
      seen(this.p2, this.at); this.q.setFromAxisAngle(Z1, g); this.d.copy(this.at).z += size * 0.9; { const f = (EYE_Z - this.d.z) / FAR; this.d.x = this.p2.x * f; this.d.y = -2.4 + (this.p2.y + 2.4) * f; this.signs.setMatrixAt(n, this.m.compose(this.d, this.q, this.s.setScalar(d.size * 1.14 * f * 3.4))); } this.sign.setXYZW(n, d.glow, d.first, d.dull, turn * (1 - 0.6 * v.gloom)); n++;
      if (d.there) { const o = this.out[d.id]; o.at.copy(this.at); a.dishes.push(o); }
    }
    this.root.visible = any && n > 0; if (!n) return; this.shields.count = this.signs.count = n; this.bars.count = n * 2; this.knobs.count = n * 3; for (const o of [this.shields, this.signs, this.bars, this.knobs]) o.instanceMatrix.needsUpdate = true; this.who.needsUpdate = this.barWho.needsUpdate = this.knobWho.needsUpdate = this.sign.needsUpdate = true;
  }
  reset() { for (const d of this.dishes) { d.open = d.glow = d.first = d.dull = 0; } }
  warm(on: boolean) { this.forced = on; }
}
