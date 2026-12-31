/**
 * What stands in his way, built to the measure of the rules (Block of ../types.ts): what is drawn is what hurts, only roofs, foundations and small trimmings go beyond it, where nobody flies.
 *   tower    a tower of the city, or a low house whose roof he may skim; golden bands, lit windows, a thread of light down both front edges, so that its outline reads from afar
 *   arch     a wall with one gate: golden frame, sun above it, cloth beside it        bridge  a beam across, pillars outside the tube
 *   falling  one that the dragon knocks over: upright ones heave in from the side about their foot, flat ones come down like a felled tree
 *   rubble   pieces of the city that fall with him: broad roofs, floors, pillars, loose stones; `broken` they fly apart
 * Every wall is one mesh, made when it comes in sight (a few hundred corners, well under a millisecond) and freed behind him.
 */
import { Group, Matrix4, Mesh, Quaternion, Vector3, type ShaderMaterial, Vector4 } from 'three';
import { clamp01, ease } from '../../comun/load.ts';
import { Herd } from '../../drum-nou/art/town-paint.ts';
import { stone } from '../../pod/art/town-paint.ts';
import type { TownUniforms } from '../../pod/art/town-look.ts';
import type { Block, FlightEvent, FlightView } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';
import { BRONZE, C, dice, GOLD, LIGHT, Mason, SLAB, STONE } from './mason.ts';

/** How far below the tube the towers go on, into the clouds (picture). */
const DEEP = -16;
/** A tower from y0 to y1 round x = z = 0. */
export function tower(m: Mason, hx: number, hz: number, y0: number, y1: number, seed: number, tall: boolean) {
  const r = dice(seed), t = 0.14, pil = Math.min(0.5, hx * 0.22), tone = seed % 0.31 < 0.1 ? C.dusk : C.stone; m.box(-hx + t, hx - t, y0, y1, -hz + t, hz - t, tone, STONE);
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a > 0 ? hx - pil : -hx, a > 0 ? hx : -hx + pil, y0, y1 - 0.4, b > 0 ? hz - pil : -hz, b > 0 ? hz : -hz + pil, C.pale, SLAB);
  for (const a of [-1, 1]) m.quad([a * (hx - pil / 2) + 0.05, y0, -hz - 0.03], [a * (hx - pil / 2) - 0.05, y0, -hz - 0.03], [a * (hx - pil / 2) - 0.05, y1 - 0.5, -hz - 0.03], [a * (hx - pil / 2) + 0.05, y1 - 0.5, -hz - 0.03], C.amber, LIGHT);
  const step = 5.2, first = y1 - (tall ? 3.2 : 1.05); for (let y = first; y > y0 + 1; y -= step) { m.box(-hx - 0.06, hx + 0.06, y, y + 0.34, -hz - 0.06, hz + 0.06, C.trim, BRONZE, 0, true); m.box(-hx - 0.02, hx + 0.02, y - 0.55, y, -hz - 0.02, hz + 0.02, C.pale, SLAB, 0, true); }
  const w = Math.min(1.05, hx * 0.5), n = Math.max(1, Math.floor((hx * 2 - 1.4) / 1.9)), nz = Math.max(1, Math.floor((hz * 2 - 1.4) / 2.6));
  for (let y = first - 2.9; y > -9; y -= step) { for (let i = 0; i < n; i++) if (r() < 0.8) m.window(((i + 0.5) / n - 0.5) * (hx * 2 - 1.2), y + 0.2, -hz + t, w, 2.1, 0); if (y > -5) for (const s of [-1, 1] as const) for (let i = 0; i < nz; i++) if (r() < 0.6) m.window(s * (hx - t), y + 0.2, ((i + 0.5) / nz - 0.5) * (hz * 2 - 1.2), w, 2.1, s); }
  if (!tall) { m.box(-hx, hx, y1 - 0.42, y1, -hz, hz, C.pale, SLAB); m.box(-hx, hx, y1 - 0.1, y1 + 0.06, -hz, -hz + 0.16, C.gold, BRONZE); m.vines(-hx * 0.9, -hx * 0.1, y1, -hz, r); if (hx > 3) m.sun(0, y1 - 2.5, -hz + t, 0.8); return; }
  m.box(-hx - 0.25, hx + 0.25, y1 - 0.5, y1 + 0.1, -hz - 0.25, hz + 0.25, C.pale, SLAB, 0, true); m.box(-hx - 0.12, hx + 0.12, y1 + 0.1, y1 + 0.4, -hz - 0.12, hz + 0.12, C.gold, BRONZE);
  const R = Math.min(hx, hz, 2.4), k = r(); if (k < 0.55) { m.turned(0, 0, [[R * 0.94, y1 + 0.3], [R * 0.94, y1 + 1.5], [R * 1.05, y1 + 1.6], [R * 1.05, y1 + 1.85], [R * 0.98, y1 + 2.6], [R * 0.74, y1 + 3.5], [R * 0.36, y1 + 4.1], [0.1, y1 + 4.4], [0.13, y1 + 5], [0, y1 + 7]], 10, (i, s) => i < 1 ? (s % 2 ? [C.amber, LIGHT] : [C.stone, SLAB]) : i < 3 ? [C.trim, BRONZE] : i < 7 ? [s % 5 ? C.dome : C.gold, s % 5 ? SLAB : BRONZE] : [C.gold, BRONZE]); }
  else m.turned(0, 0, [[R * 0.9, y1 + 0.3], [R * 0.86, y1 + 2.0], [R * 1.08, y1 + 2.2], [R * 1.08, y1 + 2.5], [0.12, y1 + 6.4], [0, y1 + 8.2]], 6, (i, s) => i === 0 ? [C.stone, SLAB] : i < 3 ? [C.gold, BRONZE] : i === 3 ? [s % 3 ? C.dome : C.dusk, SLAB] : [C.gold, BRONZE]);
  if (hx > 2.6) for (const a of [-1, 1]) m.turned(a * (hx - 0.5), -hz + 0.5, [[0.42, y1 + 0.3], [0.42, y1 + 1.2], [0.05, y1 + 2.8]], 6, (i) => i ? [C.gold, BRONZE] : [C.stone, SLAB]);
}
/** A wall over the whole tube; hx, hy = half the opening round 0. */
function arch(m: Mason, b: Block) {
  const { hx, hy, hz } = b, X0 = -15 - b.x, X1 = 15 - b.x, y0 = DEEP - LIFT - b.y, y1 = hy + 3.4, r = dice(b.seed), cut = Math.min(1.1, hy * 0.3);
  for (const [a, c] of [[X0, -hx], [hx, X1]] as const) { m.box(a, c, y0, y1, -hz, hz, C.stone, STONE); for (let y = y1 - 0.6; y > -14; y -= 5) m.box(a - 0.05, c + 0.05, y, y + 0.32, -hz - 0.08, hz + 0.08, C.trim, BRONZE, 0, true); const w = c - a, n = Math.floor(w / 2.6); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) if (r() < 0.75) m.window(a + (i + 0.5) / n * w, 1.6 - k * 5, -hz, 1, 2.2, 0); }
  m.box(-hx, hx, hy, y1, -hz, hz, C.stone, STONE, 0, true); m.box(-hx, hx, y0, -hy, -hz, hz, C.dusk, STONE); m.box(X0, X1, y1, y1 + 0.5, -hz - 0.25, hz + 0.25, C.pale, SLAB, 0, true); m.box(X0, X1, y1 + 0.5, y1 + 0.72, -hz - 0.1, hz + 0.1, C.gold, BRONZE);
  // the frame: golden blocks round the opening, a thread of light on its inner edge
  const f = 0.85, ring: [number, number][] = [[-hx, -hy], [-hx, hy - cut], [-hx + cut, hy], [hx - cut, hy], [hx, hy - cut], [hx, -hy]], out: [number, number][] = [[-hx - f, -hy], [-hx - f, hy - cut * 0.6], [-hx + cut * 0.6, hy + f], [hx - cut * 0.6, hy + f], [hx + f, hy - cut * 0.6], [hx + f, -hy]];
  for (let i = 0; i < 5; i++) { const n = Math.max(1, Math.round(Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]) / 1.5)); for (let k = 0; k < n; k++) { const p = (q: [number, number][], u: number): [number, number] => [q[i][0] + (q[i + 1][0] - q[i][0]) * u, q[i][1] + (q[i + 1][1] - q[i][1]) * u], u0 = (k + 0.02) / n, u1 = (k + 0.98) / n, a = p(ring, u0), c = p(ring, u1), d = p(out, u1), e = p(out, u0), z = -hz - 0.3; m.quad([e[0], e[1], z], [d[0], d[1], z], [c[0], c[1], z], [a[0], a[1], z], C.gold, GOLD); m.quad([a[0], a[1], z], [c[0], c[1], z], [c[0], c[1], -hz + 0.1], [a[0], a[1], -hz + 0.1], C.amber, LIGHT); m.quad([d[0], d[1], z], [e[0], e[1], z], [e[0], e[1], -hz], [d[0], d[1], -hz], C.trim, BRONZE); } }
  m.quad([-hx, hy - cut, -hz + 0.1], [-hx + cut, hy, -hz + 0.1], [-hx + cut, hy, hz], [-hx, hy - cut, hz], C.pale, SLAB); m.quad([hx - cut, hy, -hz + 0.1], [hx, hy - cut, -hz + 0.1], [hx, hy - cut, hz], [hx - cut, hy, hz], C.pale, SLAB);
  m.box(-1.7, 1.7, hy + 0.5, y1 + 1.6, -hz - 0.36, hz * 0.4, C.pale, SLAB, 0.1); m.sun(0, hy + 2.5, -hz - 0.4, 1.0); m.quad([1.7, y1 + 1.6, -hz - 0.3], [-1.7, y1 + 1.6, -hz - 0.3], [0, y1 + 2.7, -hz - 0.1], [0, y1 + 2.7, -hz - 0.1], C.gold, BRONZE);
  for (const s of [-1, 1]) { const x = s * (hx + 2); if (x > X0 + 1 && x < X1 - 1) m.banner(x, hy + 1.4, -hz - 0.12, 1.5, 4.4); m.vines(s > 0 ? hx + 0.6 : X0, s > 0 ? X1 : -hx - 0.6, y1, -hz - 0.25, r); }
}
function bridge(m: Mason, b: Block) {
  const { hx, hy, hz } = b, r = dice(b.seed); m.box(-hx - 3, hx + 3, -hy + 0.25, hy - 0.4, -hz + 0.15, hz - 0.15, C.stone, STONE, 0, true); m.box(-hx - 3, hx + 3, hy - 0.4, hy, -hz - 0.05, hz + 0.05, C.pale, SLAB, 0, true); m.box(-hx - 3, hx + 3, -hy, -hy + 0.25, -hz, hz, C.gold, BRONZE, 0, true); m.quad([hx + 3, -hy + 0.28, -hz - 0.02], [-hx - 3, -hy + 0.28, -hz - 0.02], [-hx - 3, -hy + 0.4, -hz - 0.02], [hx + 3, -hy + 0.4, -hz - 0.02], C.amber, LIGHT); m.box(-hx - 3, hx + 3, hy, hy + 0.12, -hz, -hz + 0.2, C.gold, BRONZE);
  for (let x = -hx + 1.5; x < hx; x += 2.6) { m.window(x, 0.05, -hz + 0.12, 0.95, 1.35, 0); m.box(x + 1.05, x + 1.55, -hy + 0.2, hy - 0.3, -hz - 0.02, -hz + 0.3, C.pale, SLAB); } m.sun(0, 0, -hz + 0.05, 0.55, 10); m.vines(-hx, hx, hy, -hz, r);
  for (const s of [-1, 1]) { const x = s * (hx + 0.6); m.box(x - 1.8, x + 1.8, DEEP - LIFT - b.y, hy + 4.4, -hz - 0.6, hz + 0.6, C.stone, STONE); m.box(x - 2, x + 2, hy + 4.4, hy + 4.9, -hz - 0.8, hz + 0.8, C.gold, BRONZE, 0, true); m.turned(x, 0, [[1.9, hy + 4.9], [1.5, hy + 6.4], [0.1, hy + 7.4], [0, hy + 9.5]], 8, (i, q) => i < 2 ? [q % 4 ? C.dome : C.gold, q % 4 ? SLAB : BRONZE] : [C.gold, BRONZE]); }
}
/** A tower that lies across the tube, its crown at +x. */
function log(m: Mason, b: Block) {
  const { hx, hy, hz } = b; m.box(-hx, hx, -hy, hy, -hz, hz, C.stone, STONE, 0, true); for (let x = -hx + 1; x < hx - 1; x += 4.4) { m.box(x, x + 0.4, -hy - 0.07, hy + 0.07, -hz - 0.07, hz + 0.07, C.trim, BRONZE, 0, true); if (x + 3 < hx) for (const y of [-0.62, 0.62]) { m.window(x + 2.4, y * hy * 0.8, -hz, 1.5, 0.9, 0); } }
  for (const y of [-1, 1]) m.quad([hx, y * (hy - 0.12) - 0.05, -hz - 0.03], [-hx, y * (hy - 0.12) - 0.05, -hz - 0.03], [-hx, y * (hy - 0.12) + 0.05, -hz - 0.03], [hx, y * (hy - 0.12) + 0.05, -hz - 0.03], C.ember, LIGHT);
}
interface Wall { id: number; mesh: Mesh; b: Block; age: number; seen: number; shook: boolean }
const CHUNKS = 90;

export class Blocks implements Part {
  readonly root = new Group(); private readonly walls = new Map<number, Wall>(); private readonly still: ShaderMaterial; private readonly loose: ShaderMaterial; private readonly roofs: Herd; private readonly posts: Herd; private readonly stones: Herd; private readonly bits: Herd; private n = 0; private readonly see = { value: new Vector3() }; /** 1 while the eye itself is about to go through a block: what is right before the lens is left out */ private readonly in = { value: 0 }; private readonly ball = { value: new Vector4(0, 0, 0, 1) }; private readonly shine = { value: 0 };
  private readonly chunk = Array.from({ length: CHUNKS }, () => ({ on: 0, p: new Vector3(), v: new Vector3(), axis: new Vector3(), spin: 0, size: 1, turn: 0, life: 1 })); private next = 0; private readonly burst = new Set<number>();
  private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly p = new Vector3(); private readonly s = new Vector3(); private readonly q2 = new Quaternion();
  constructor(s: TownUniforms) {
    this.root.name = 'blocks'; this.still = stone(s, { NEAR: 1 }, [58, 84]); this.loose = stone(s, { NEAR: 1 });
    // whatever would stand between the eye and him opens round him, in a rough hole with a glowing edge: he is never lost behind a wall, not even behind the one he has just flown into
    for (const m of [this.still, this.loose]) { m.uniforms.uSee = this.see; m.uniforms.uIn = this.in; m.uniforms.uSunBall = this.ball; m.uniforms.uSunOn = this.shine; m.fragmentShader = m.fragmentShader.replace('void main() {', `uniform vec3 uSee; uniform float uIn, uSunOn; uniform vec4 uSunBall; void main() { vec3 eye_ = uSee - cameraPosition, ray_ = normalize(vW - cameraPosition); float hole_ = 9.; if (vW.z < uSee.z + .4) { float g_ = h2(floor(vW.xy * 5.) + floor(vW.z * 5.)); hole_ = length(cross(eye_, ray_) * vec3(.62, 1., 1.)) + .5 * g_; if (hole_ < 2.1 || uIn > .5 && vW.z - cameraPosition.z < 3.2 + g_) discard; }`).replace('#include <colorspace_fragment>', 'if (uSunOn > .01 && vW.z < uSunBall.z) { /* the falling sun is the goal: it is seen through every stone, as embers are through ash */ float s_ = length(cross(uSunBall.xyz - cameraPosition, ray_)) / uSunBall.w; gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, vec3(.85, .26, .03), uSunOn * .8 * smoothstep(1.16, 1.06, s_)), mix(vec3(1., .72, .22), vec3(1., .95, .70), smoothstep(1., .5, s_)), uSunOn * .86 * smoothstep(1.02, .95, s_)) + vec3(1., .46, .10) * uSunOn * .55 * exp(-max(0., s_ - 1.) * 2.2) * step(1., s_); }\ngl_FragColor.rgb += vec3(.35, .75, 1.) * .8 * smoothstep(2.4, 2.1, hole_);\n#include <colorspace_fragment>'); }
    // pieces of the falling city, one of each, brought to the size the rules ask for (they differ by a tenth)
    const roof = new Mason(); { const h = [3.4, 1.5, 1.4], r = dice(0.37); roof.box(-h[0], h[0], -h[1] + 0.4, h[1] - 0.5, -h[2], h[2], C.stone, STONE, 0, true); roof.box(-h[0], h[0], h[1] - 0.5, h[1], -h[2], h[2], C.pale, SLAB, 0, true); roof.box(-h[0], h[0], -h[1], -h[1] + 0.4, -h[2], h[2], C.trim, BRONZE, 0.05, true); for (const x of [-2.1, 0, 2.1]) roof.window(x, 0, -h[2], 0.9, 1.5, 0); for (const y of [-1, 1]) roof.quad([h[0], y * 1.42 - 0.05, -h[2] - 0.03], [-h[0], y * 1.42 - 0.05, -h[2] - 0.03], [-h[0], y * 1.42 + 0.05, -h[2] - 0.03], [h[0], y * 1.42 + 0.05, -h[2] - 0.03], C.amber, LIGHT); roof.vines(-3, 0, h[1], -h[2], r); }
    const post = new Mason(); { const h = [2.15, 2.5, 1.5]; post.box(-h[0] + 0.2, h[0] - 0.2, -h[1] + 0.5, h[1] - 0.5, -h[2] + 0.1, h[2] - 0.1, C.stone, STONE, 0, true); for (const y of [-1, 1]) post.box(-h[0], h[0], y > 0 ? h[1] - 0.6 : -h[1], y > 0 ? h[1] : -h[1] + 0.6, -h[2], h[2], C.pale, SLAB, 0, true); post.box(-h[0] + 0.05, h[0] - 0.05, h[1] - 0.8, h[1] - 0.6, -h[2] + 0.02, h[2] - 0.02, C.gold, BRONZE, 0, true); post.window(0, -0.1, -h[2] + 0.1, 1.2, 2.4, 0); for (const x of [-1, 1]) post.quad([x * 1.9 + 0.05, -h[1], -h[2] - 0.03], [x * 1.9 - 0.05, -h[1], -h[2] - 0.03], [x * 1.9 - 0.05, h[1], -h[2] - 0.03], [x * 1.9 + 0.05, h[1], -h[2] - 0.03], C.amber, LIGHT); }
    const rock = new Mason(); { rock.box(-0.95, 0.95, -0.95, 0.8, -0.75, 0.75, C.stone, STONE, 0.16, true); rock.box(-1, 1, 0.7, 0.98, -0.8, 0.8, C.trim, BRONZE, 0.1, true); }
    const bit = new Mason(); bit.box(-1, 1, -0.8, 0.7, -0.9, 0.9, C.pale, STONE, 0.35, true);
    this.roofs = new Herd(roof.done(), this.loose, 14); this.posts = new Herd(post.done(), this.loose, 10); this.stones = new Herd(rock.done(), this.loose, 26); this.bits = new Herd(bit.done(), this.loose, CHUNKS); for (const h of [this.roofs, this.posts, this.stones, this.bits]) this.root.add(h.mesh);
  }
  /** For whoever writes into the shaders of the city. */
  get materials() { return [this.still, this.loose]; }
  private build(b: Block) {
    const m = new Mason(); if (b.kind === 'arch') arch(m, b); else if (b.kind === 'bridge') bridge(m, b); else if (b.kind === 'falling' && b.hy < 5) { log(m, b); } else { const top = b.hy; tower(m, b.hx, b.hz, DEEP - LIFT - b.y - (b.kind === 'falling' ? 14 : 0), top, b.seed, b.y + top > 8); }
    const mesh = new Mesh(m.done(b.seed), b.kind === 'falling' ? this.loose : this.still); mesh.position.set(b.x, b.y + LIFT, b.z); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.frustumCulled = false; this.root.add(mesh); return mesh;
  }
  /** Pieces fly from a place, away from him and aside. */
  private crumble(x: number, y: number, z: number, wide: number, high: number, n: number, speed: number, size: number) {
    for (let i = 0; i < n; i++) { const c = this.chunk[this.next = (this.next + 1) % CHUNKS], u = Math.random() * 2 - 1, w = Math.random() * 2 - 1; c.on = 1; c.life = 0.7 + 0.8 * Math.random(); c.p.set(x + u * wide, y + w * high, z + (Math.random() - 0.5) * 1.6); c.v.set(u * speed * (0.5 + Math.random()), w * speed * 0.8 + 2, speed * (0.6 + 1.4 * Math.random())); c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); c.spin = 3 + 9 * Math.random(); c.turn = Math.random() * 6; c.size = size * (0.35 + 0.8 * Math.random()); }
  }
  onEvent(e: FlightEvent, v: FlightView, a: Air) {
    if (e.type === 'bump') { const f = v.flyer; this.crumble(f.x, f.y + LIFT, f.z + 1.2, 1.2, 0.8, 9, 5, 0.22); a.shake(0.5); }
    else if (e.type === 'act' && e.act === 'topple') a.shake(0.8);
  }
  update(v: FlightView, a: Air, dt: number) {
    this.n++; this.see.value.copy(a.hero.chest); this.ball.value.set(a.sun.at.x, a.sun.at.y, a.sun.at.z, a.sun.r); this.shine.value = a.sun.on; { const e = a.camera.position; this.in.value = 0; for (const b of v.blocks) if (b.kind !== 'arch' && Math.abs(e.x - b.x) < b.hx + 0.3 && Math.abs(e.y - LIFT - b.y) < b.hy + 0.5 && b.z - b.hz - e.z < 3.4 && e.z < b.z + b.hz + 0.3) this.in.value = 1; } const t = a.t, z = v.flyer.z; this.roofs.begin(); this.posts.begin(); this.stones.begin(); this.bits.begin(); const M = this.m, fall = v.chapter === 2; let made = 0;
    for (const b of v.blocks) {
      if (b.kind === 'rubble') {
        if (b.broken !== undefined) { if (!this.burst.has(b.id)) { this.burst.add(b.id); this.crumble(b.x, b.y + LIFT, b.z, b.hx, b.hy, Math.round(6 + 3 * b.hx), 7, 0.5); } continue; }
        const big = b.hx > 2.8, post = !big && b.hy > 2, o = b.seed * 40, come = ease((92 - (b.z - z)) / 16); if (come <= 0) continue; const k = 0.35 + 0.65 * come, wob = big || post ? 0.05 : 1;
        if (wob === 1) this.q.setFromAxisAngle(this.s.set(Math.sin(o), Math.cos(o * 1.7), Math.sin(o * 2.3)).normalize(), t * (0.7 + b.seed) + o); else this.q.set(wob * Math.sin(t * 0.9 + o), wob * Math.sin(t * 0.7 + o * 2), 0.6 * wob * Math.sin(t * 0.8 + o * 3), 1).normalize();
        this.p.set(b.x, b.y + LIFT, b.z); if (big) this.roofs.add(M.compose(this.p, this.q, this.s.set(b.hx / 3.4 * k, b.hy / 1.5 * k, b.hz / 1.4 * k)), 0, b.seed); else if (post) this.posts.add(M.compose(this.p, this.q, this.s.set(b.hx / 2.15 * k, b.hy / 2.5 * k, b.hz / 1.5 * k)), 0, b.seed); else this.stones.add(M.compose(this.p, this.q, this.s.set(b.hx * k, b.hy * k, b.hz * k)), 0, b.seed); continue;
      }
      let w = this.walls.get(b.id); if (!w) { if (made++ > 1) continue; w = { id: b.id, mesh: this.build(b), b, age: 0, seen: 0, shook: false }; this.walls.set(b.id, w); } w.seen = this.n; w.age += dt; w.mesh.visible = !fall;
      if (b.kind === 'falling') {
        const g = w.mesh, s = b.x > 0 ? 1 : -1, y = b.y + LIFT, tip = b.tip; if (b.hy > 5) { const px = b.x + s * b.hx, py = -30, k = (1 - tip) * 0.62 + 0.03 * Math.sin(t * 40) * Math.exp(-w.age * 3); this.q.setFromAxisAngle(this.s.set(0, 0, 1), -s * k); M.compose(this.p.set(px, py, b.z), this.q, this.s.set(1, 1, 1)); g.matrix.makeTranslation(b.x - px, y - py, 0).premultiply(M); }
        else { const px = b.x + s * b.hx, k = (1 - tip) * 1.35; this.q.setFromAxisAngle(this.s.set(0, 0, 1), -s * k); M.compose(this.p.set(px, y, b.z), this.q, this.s.set(1, 1, 1)); g.matrix.makeTranslation(b.x - px, 0, 0).premultiply(M); }
        g.matrixWorldNeedsUpdate = true; if (!w.shook && tip > 0.97) { w.shook = true; this.crumble(b.hy > 5 ? b.x - s * b.hx : 0, y - 2, b.z - b.hz, b.hy > 5 ? 0.5 : 8, b.hy > 5 ? 7 : 1, 26, 4, 0.45); }
      }
    }
    for (const w of this.walls.values()) if (w.seen !== this.n) { w.mesh.removeFromParent(); w.mesh.geometry.dispose(); this.walls.delete(w.id); }
    if (this.burst.size > 200) this.burst.clear();
    for (const c of this.chunk) { if (c.on <= 0) continue; c.on -= dt / c.life; if (c.on <= 0) continue; c.p.addScaledVector(c.v, dt); c.v.y -= (fall ? 0 : 14) * dt; c.turn += c.spin * dt; this.bits.add(M.compose(c.p, this.q.setFromAxisAngle(c.axis, c.turn), this.s.setScalar(c.size * clamp01(c.on * 3))), 0, c.size); }
    for (const h of [this.roofs, this.posts, this.stones, this.bits]) h.end();
  }
  reset() { for (const w of this.walls.values()) { w.mesh.removeFromParent(); w.mesh.geometry.dispose(); } this.walls.clear(); this.burst.clear(); for (const c of this.chunk) c.on = 0; }
}
