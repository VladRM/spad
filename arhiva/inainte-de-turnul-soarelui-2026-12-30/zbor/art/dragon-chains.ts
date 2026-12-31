/**
 * The net: four chains of real links from his claws round the sun. Each goes down before the ball, straight through its point of the rules at the angle of the rules (that piece is what the player reads, so it stays straight on the screen whatever the ball does), round the rim and up again behind it.
 *   whole    the way is laid anew for every picture, links stand on it at even steps, every second one turned by a quarter
 *   hot      the links round the point glow cyan-white; a mark over them (one quad): halo, a thin line along the chain, and a spark that runs across it, again and again: so it wants to be cut. All of it narrows as the time runs out
 *   cracked  one link beside the clasp has sprung open: it hangs askew and glows orange, the chain has a gap there, its lower end swings, sparks fall      cut   from then on its links are little weights on strings: what hangs on his claw swings in the wind, the rest falls away
 * Everything is reckoned from a middle that flies along with the hero, so speed of flight is no matter.
 */
import { Group, type BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, ease, light, u } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import { CHAINS } from '../types.ts';
import { rise, side } from '../view/part.ts';

const LINKS = 23, FINE = 44, /** links that stay in his claw after a cut */ KEPT = 5, /** half the thickness of a link: so far they lie off the ball */ SKIN = 0.24;
const FROM = 1.25, GONE = 1.9;
function link() { const g = new TorusGeometry(0.27, 0.105, 5, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sign(Math.round(p.getX(i) * 50)) * 0.17); g.computeVertexNormals(); return g; }
/** A diamond in a frame, its face towards -z. */
function clasp() { const frame = new TorusGeometry(0.52, 0.15, 4, 4), gem = new OctahedronGeometry(0.3), f = frame.toNonIndexed(); gem.scale(1, 1, 0.8); for (const g of [f, gem]) { g.deleteAttribute('uv'); g.computeVertexNormals(); } return mergeGeometries([f, gem])!; }
/** Metal that can glow: attribute `glow` = cyan light, embers. */
function metal(colour: string, rough: number, name: string) {
  const m = new MeshStandardMaterial({ color: srgb(colour), metalness: 0.55, roughness: rough, fog: false }); m.name = name;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 glow; varying vec2 vGlow; varying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vOwn = position + float(gl_InstanceID) * 1.7;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGlow; varying vec3 vOwn;').replace('#include <opaque_fragment>', `{ vec3 e = normalize(vViewPosition); float rim = pow(1. - saturate(dot(normal, e)), 2.5); outgoingLight += vec3(1., .42, .08) * .55 * rim;
        float seam = smoothstep(.16, .05, abs(fract(dot(vOwn, vec3(1.9, 2.7, 2.3))) - .5)); outgoingLight = mix(outgoingLight, vec3(2.2, .42, .02), min(1., vGlow.y) * seam); outgoingLight = mix(outgoingLight, vec3(1.35, .20, .01), .95 * smoothstep(1., 1.8, vGlow.y));
        outgoingLight = mix(outgoingLight, mix(vec3(.10, 1.15, 1.9), vec3(1.9, 2.6, 2.7), smoothstep(.25, .95, vGlow.x * (.55 + .6 * saturate(dot(normal, e))))), smoothstep(0., .35, vGlow.x)); }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => `zbor-${name}`; return m;
}

const MARK_V = 'uniform vec3 at, along; uniform float size; varying vec2 p; void main() { vec4 m = viewMatrix * vec4(at, 1.); vec2 d = normalize((viewMatrix * vec4(along, 0.)).xy); p = position.xy * size; m.xy += (d * p.x + vec2(-d.y, d.x) * p.y) * 1.4; m.xyz *= 1. - 3.4 / max(4., -m.z); gl_Position = projectionMatrix * m; }';
const MARK_F = `uniform float hot, time, size, there; varying vec2 p; void main() { vec4 o = vec4(0.); float r = length(p), edge = smoothstep(size, size * .55, r), beat = .5 + .5 * sin(time * 9.), len = .7 + 2.4 * hot, l = length(vec2(max(0., abs(p.x) - len * .55), p.y));
  // night under the light: over the golden ball the cyan would drown
  over(o, NIGHT, there * .55 * smoothstep(1.15, .2, l)); add(o, BLUE, there * edge * (.95 + .4 * beat) * exp(-l * 1.35)); add(o, ICE, there * edge * (1.5 + .5 * beat) * exp(-l * 2.4));
  float ring = abs(r - (.7 + 2.3 * fract(time * 1.15))), fade = 1. - fract(time * 1.15); over(o, ICE, there * .75 * fade * smoothstep(.10, .03, ring));
  float taper = smoothstep(len * 1.35, len * .5, abs(p.x)); over(o, ICE, there * taper * smoothstep(.20, .09, abs(p.y))); over(o, vec3(1.), there * taper * smoothstep(.10, .04, abs(p.y)));
  // the cut that is wanted: across
  float k = fract(time * 1.15 + .35) * 1.5, y = mix(size * .62, -size * .62, k), tail = (p.y - y) / 2.6, in1 = step(0., tail) * step(tail, 1.) * step(k, 1.2), w = .15 * (1. - tail); over(o, vec3(1.), there * in1 * (1. - tail) * smoothstep(w + .03, w * .4, abs(p.x))); add(o, ICE, there * in1 * (1. - tail) * .8 * exp(-abs(p.x) * 6.));
  gl_FragColor = o; }`;

/** Behind the sprung link: deep red, so that it stands out from the golden ball, then hot orange with short rays. */
const CRACK_V = 'uniform vec3 at; varying vec2 p; void main() { vec4 m = viewMatrix * vec4(at, 1.); p = position.xy; m.xy += p * 2.1; m.xyz *= 1. - .25 / max(4., -m.z); gl_Position = projectionMatrix * m; }';
const CRACK_F = `uniform float there, time; varying vec2 p; void main() { vec4 o = vec4(0.); float r = length(p), a = atan(p.y, p.x), beat = .75 + .25 * sin(time * 11.), ray = pow(.5 + .5 * sin(a * 5. + sin(time * 3.) * .6), 10.); if (r > 1.) discard; over(o, vec3(.30, .02, .03), there * .72 * smoothstep(.95, .25, r)); add(o, vec3(1., .30, .03), there * beat * smoothstep(1., .6, r) * (1.1 * exp(-r * 4.2) + .9 * ray * exp(-r * 2.6))); gl_FragColor = o; }`;
const K = new Vector3(), P = new Vector3(), T = new Vector3(), A = new Vector3(), B = new Vector3(), X = new Vector3(), Y = new Vector3(), M = new Matrix4(), UP = new Vector3(0.18, 0.95, 0.25).normalize(), ZERO = new Matrix4().makeScale(0, 0, 0);
/** What one chain remembers. */
class Strand {
  readonly at = new Float32Array(LINKS * 3); readonly was = new Float32Array(LINKS * 3); /** seconds since it was cut, -1 whole, 99 long gone */ cut = -1; /** link at the point of the rules */ mid = 9; hot = 0; ember = 0; /** free of his claw as well */ off = false; pitch = 0.6; readonly claw = new Vector3(); readonly spot = new Vector3(); readonly along = new Vector3(1, 0, 0);
}
export class Net {
  readonly root = new Group(); private readonly strands = Array.from({ length: CHAINS }, () => new Strand()); private readonly links: InstancedMesh; private readonly clasps: InstancedMesh; private readonly glow: InstancedBufferAttribute; private readonly glowC: InstancedBufferAttribute; private readonly pts = Array.from({ length: 8 }, () => new Vector3()); private readonly line = new Float32Array((FINE + 1) * 4);
  private readonly m = { at: u(new Vector3()), along: u(new Vector3(1, 0, 0)), size: u(4.6), hot: u(1), time: u(0), there: u(0) }; private readonly mark = new Mesh(new PlaneGeometry(2, 2), light(this.m, MARK_V, MARK_F, { depth: false })); private rest = 0; private readonly c = { at: u(new Vector3()), there: u(0), time: this.m.time }; private readonly crack = new Mesh(new PlaneGeometry(2, 2), light(this.c, CRACK_V, CRACK_F));
  constructor() {
    const mesh = (g: BufferGeometry, m: MeshStandardMaterial, n: number) => { const a = new InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('glow', a); const i = new InstancedMesh(g, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) i.setMatrixAt(k, ZERO); this.root.add(i); return [i, a] as const; };
    [this.links, this.glow] = mesh(link(), metal('#8A5530', 0.36, 'zbor-chain'), CHAINS * LINKS); [this.clasps, this.glowC] = mesh(clasp(), metal('#E9A12C', 0.28, 'zbor-clasp'), CHAINS); this.mark.frustumCulled = false; this.mark.renderOrder = 7; this.mark.visible = false; this.root.add(this.mark); this.crack.frustumCulled = false; this.crack.renderOrder = 5; this.crack.visible = false; this.root.add(this.crack);
  }
  reset() { for (const s of this.strands) { s.cut = -1; s.hot = s.ember = 0; s.off = false; } this.m.there.value = this.c.there.value = 0; this.rest = 0; }
  /** Place of the clasp, in the picture. */
  spot(id: number, o: Vector3, z: number) { return o.copy(this.strands[id].spot).setZ(this.strands[id].spot.z + z); }
  /** All that is left lets go of him. */
  drop() { for (const s of this.strands) { if (s.cut < 0) this.snap(s); s.off = true; s.cut = Math.min(s.cut, 0.3); } }
  private snap(s: Strand) { s.cut = 0; const cx = s.spot.x, cy = s.spot.y, cz = s.spot.z; for (let i = 0; i < LINKS; i++) { const j = i * 3, near = Math.exp(-Math.abs(i - s.mid) * 0.5), up = i < s.mid ? 1 : -1, h = 1 / 60; const kx = (s.along.x * up * 9 + Math.sign(cx || 1) * 5 * Math.sin(i * 2.1)) * near + (s.at[j] - cx) * 0.5, ky = (s.along.y * up * 9 + 4) * near + (s.at[j + 1] - cy) * 0.3, kz = -7 * near + (s.at[j + 2] - cz) * 0.3; s.was[j] = s.at[j] - kx * h; s.was[j + 1] = s.at[j + 1] - ky * h; s.was[j + 2] = s.at[j + 2] - kz * h; } }
  /** hp 0: it breaks in this very picture. */
  hit(id: number, hp: number) { const s = this.strands[id]; if (hp) s.ember = 1; else if (s.cut < 0) this.snap(s); }

  /** ball: middle of the sun, z counted from `z0`; R its radius; claws in the picture: the one with the greater x first. */
  update(chains: readonly { id: number; x: number; y: number; z: number; degrees: number; hot: number; hp: number }[], shift: Vector3, ball: Vector3, R: number, left: Vector3, right: Vector3, z0: number, t: number, dt: number) {
    let hot = -1, any = false; this.rest = Math.min(0.05, this.rest + dt); const steps = Math.floor(this.rest * 60); this.rest -= steps / 60;
    for (const c of chains) {
      const s = this.strands[c.id]; if (c.hp === 0 && s.cut < 0) s.cut = 99; if (c.hp === 1) s.ember = 1; const claw = c.x > ball.x - shift.x ? left : right; s.claw.set(claw.x, claw.y, claw.z - z0); if (s.cut >= 0) s.cut += dt;
      if (s.cut < 0) { s.spot.set(c.x + shift.x, c.y + shift.y, c.z + shift.z - z0); s.along.set(side(c.degrees), rise(c.degrees), 0); if (s.along.y < 0) s.along.negate(); this.lay(s, ball, R + SKIN, z0); s.hot = c.hot > 0 ? Math.max(s.hot, 0.01) + (0.35 + 0.65 * c.hot - s.hot) * Math.min(1, dt * 12) : damp(s.hot, 0, 9, dt); if (s.hot > 0.02 && c.hot > 0) { hot = c.id; this.m.hot.value = c.hot; } }
      else { s.hot = damp(s.hot, 0, 3, dt); if (s.cut < 90) for (let n = Math.min(3, steps); n-- > 0;) this.swing(s, t); }
      any = this.place(s, c.id, z0, t) || any;
    }
    { let on = 0; for (const s of this.strands) if (s.cut < 0 && s.ember && s.hot < 0.05) { on = 1; const j = (s.mid + 1) * 3; this.c.at.value.set(s.at[j], s.at[j + 1], s.at[j + 2] + z0); } this.c.there.value = damp(this.c.there.value, on, 12, dt); this.crack.visible = on > 0 && this.c.there.value > 0.02; }
    const m = this.m; m.there.value = damp(m.there.value, hot >= 0 ? 1 : 0, hot >= 0 ? 12 : 16, dt); m.time.value = t % 600; if (hot >= 0) { const s = this.strands[hot]; m.at.value.copy(s.spot); m.at.value.z += z0; m.along.value.copy(s.along); } else m.at.value.z += 0; this.mark.visible = m.there.value > 0.02;
    this.links.visible = this.clasps.visible = any; if (any) { this.links.instanceMatrix.needsUpdate = this.clasps.instanceMatrix.needsUpdate = this.glow.needsUpdate = this.glowC.needsUpdate = true; }
  }
  /** The way round the ball, then links at even steps. */
  private lay(s: Strand, ball: Vector3, R: number, z0: number) {
    const q = this.pts, bz = ball.z - z0; K.set(s.claw.x - ball.x, s.claw.y - ball.y, s.claw.z - bz); P.set(s.spot.x - ball.x, s.spot.y - ball.y, s.spot.z - bz); T.copy(s.along);
    // so far down along its line until it reaches the rim
    const pt = P.x * T.x + P.y * T.y, off2 = P.x * P.x + P.y * P.y - pt * pt, rim = Math.sqrt(Math.max(0, R * R - off2)), down = clamp(pt + rim, 1.5, 4.2); q[0].copy(K); q[1].copy(P).addScaledVector(T, clamp(rim - pt, 0.85, 1.45)); q[2].copy(P); q[3].copy(P).addScaledVector(T, -down); const e = Math.max(0.1, Math.hypot(q[3].x, q[3].y)), ex = q[3].x / e, ey = q[3].y / e; q[3].z = -0.3; q[4].set(ex * R * 0.98 - T.x * 0.35, ey * R * 0.98 - T.y * 0.35, R * 0.45); q[5].set(ex * R * 0.25, ey * R * 0.25, R); q[6].set(K.x * 0.6, R * 0.95, R * 0.6); q[7].set(K.x, K.y, K.z + 0.25);
    const L = this.line; let len = 0; for (let i = 0; i <= FINE; i++) {
      const f = i / FINE * 7, k = Math.min(6, Math.floor(f)), w = f - k, a = q[Math.max(0, k - 1)], b = q[k], c = q[k + 1], d = q[Math.min(7, k + 2)], w2 = w * w, w3 = w2 * w, g0 = -0.5 * w3 + w2 - 0.5 * w, g1 = 1.5 * w3 - 2.5 * w2 + 1, g2 = -1.5 * w3 + 2 * w2 + 0.5 * w, g3 = 0.5 * w3 - 0.5 * w2;
      const x = a.x * g0 + b.x * g1 + c.x * g2 + d.x * g3, y = a.y * g0 + b.y * g1 + c.y * g2 + d.y * g3; let z = a.z * g0 + b.z * g1 + c.z * g2 + d.z * g3; const r2 = x * x + y * y; if (r2 < R * R) { const h = Math.sqrt(R * R - r2); z = f < 3.4 ? Math.min(z, -h) : Math.max(z, h); }      // only nearer or farther: on the screen it stays where it is
      const j = i * 4; L[j] = x; L[j + 1] = y; L[j + 2] = z; if (i) len += Math.hypot(x - L[j - 4], y - L[j - 3], z - L[j - 2]); L[j + 3] = len;
    }
    s.pitch = len / LINKS; let k = 0, best = 99; for (let i = 0; i < LINKS; i++) { const want = (i + 0.5) * s.pitch; while (k < FINE - 1 && L[k * 4 + 7] < want) k++; const a = k * 4, w = clamp((want - L[a + 3]) / Math.max(1e-4, L[a + 7] - L[a + 3])), j = i * 3; for (let n = 0; n < 3; n++) s.at[j + n] = L[a + n] + (L[a + 4 + n] - L[a + n]) * w; const d = Math.hypot(s.at[j] - P.x, s.at[j + 1] - P.y); if (i < LINKS * 0.6 && d < best) { best = d; s.mid = i; } s.at[j] += ball.x; s.at[j + 1] += ball.y; s.at[j + 2] += bz; }
    if (s.ember) { /* sprung: the two halves pull apart and the lower one swings */ const w = 1.0 * Math.sin(this.m.time.value * 5.5); for (let i = 0; i < LINKS; i++) { const n = i - s.mid - 1, near = Math.exp(-Math.abs(n) * 0.3), pull = n < 0 ? 0.6 * near : n > 0 ? -0.75 * near : 0, j = i * 3; s.at[j] += T.x * pull - T.y * w * (n >= 0 ? near : 0); s.at[j + 1] += T.y * pull + T.x * w * (n >= 0 ? near : 0); if (n >= 0) s.at[j + 2] -= 0.5 * near; } }
    s.spot.z = Math.min(s.spot.z, bz - (P.x * P.x + P.y * P.y < R * R ? Math.sqrt(R * R - P.x * P.x - P.y * P.y) : 0));
  }
  /** One sixtieth of a second for links that hang or fall. */
  private swing(s: Strand, t: number) {
    const a = s.at, b = s.was, h2 = 1 / 3600; for (let i = 0; i < LINKS * 3; i += 3) { const vx = (a[i] - b[i]) * 0.985, vy = (a[i + 1] - b[i + 1]) * 0.985, vz = (a[i + 2] - b[i + 2]) * 0.985; b[i] = a[i]; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; a[i] += vx + 5 * Math.sin(t * 5 + i) * h2; a[i + 1] += vy - 17 * h2; a[i + 2] += vz - 7 * h2; }
    const d = s.pitch; for (let n = 0; n < 5; n++) { if (!s.off) { a[0] = s.claw.x; a[1] = s.claw.y - 0.3; a[2] = s.claw.z; } for (let i = 1; i < LINKS; i++) { if (i === s.mid || i === KEPT) continue; const j = i * 3, k = j - 3, x = a[j] - a[k], y = a[j + 1] - a[k + 1], z = a[j + 2] - a[k + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-4, w = (l - d) / l * 0.5, own = k === 0 && !s.off ? 0 : 1, more = own ? 1 : 2; a[k] += x * w * own; a[k + 1] += y * w * own; a[k + 2] += z * w * own; a[j] -= x * w * more; a[j + 1] -= y * w * more; a[j + 2] -= z * w * more; } }
  }
  private place(s: Strand, id: number, z0: number, t: number) {
    let any = false; const a = s.at, free = s.cut < 0 ? 1 : 1 - ease((s.cut - FROM) / (GONE - FROM)), wide = 0.35 + 1.5 * s.hot;
    for (let i = 0; i < LINKS; i++) {
      const n = id * LINKS + i, j = i * 3, size = s.cut < 0 || (i < KEPT && !s.off && s.cut < 90) ? 1 : free; if (size < 0.02) { this.links.setMatrixAt(n, ZERO); continue; } any = true;
      const p = i === 0 || (s.cut >= 0 && (i === s.mid || i === KEPT)) ? j : j - 3, q = i === LINKS - 1 || (s.cut >= 0 && (i + 1 === s.mid || i + 1 === KEPT)) ? j : j + 3; X.set(a[q] - a[p], a[q + 1] - a[p + 1], a[q + 2] - a[p + 2]); if (X.lengthSq() < 1e-6) X.set(0, 1, 0); X.normalize(); A.crossVectors(X, UP).normalize(); B.crossVectors(X, A); if (i % 2) { Y.copy(A).add(B).normalize(); A.crossVectors(X, Y); } else { Y.copy(A).sub(B).normalize(); A.crossVectors(X, Y); }
      const open = s.cut < 0 && s.ember > 0 && i === s.mid + 1; if (open) { /* the broken one */ TURN.makeRotationAxis(A, 0.95 + 0.3 * Math.sin(t * 6.5 + 0.8)); X.transformDirection(TURN); Y.transformDirection(TURN); } M.makeBasis(X, Y, A).scale(K.set(size * (s.cut < 0 ? s.pitch / 0.6 : 1), size, size).multiplyScalar(open ? 1.9 : 1)).setPosition(a[j], a[j + 1], a[j + 2] + z0); this.links.setMatrixAt(n, M); const near = Math.abs(i - s.mid) * s.pitch; this.glow.setXY(n, s.hot > 0.01 ? s.hot ** 0.4 * clamp((wide - near) / 0.7 + 0.5) : 0, open ? 2 : s.ember * clamp(1.4 - near * 0.4) * (0.8 + 0.2 * Math.sin(t * 11)));
    }
    if (s.cut < 0 || free > 0.02) { const j = s.mid * 3, w = s.cut < 0 ? 0 : s.cut, a1 = Math.atan2(s.along.y, s.along.x) + (s.ember ? 0.3 + 0.07 * Math.sin(t * 13) : 0) + w * 7, size = 0.88 * (s.cut < 0 ? 1 : free); M.makeRotationZ(a1); if (w) M.multiply(TILT.makeRotationX(w * 9)); M.scale(K.setScalar(size)); if (s.cut < 0) M.setPosition(s.spot.x, s.spot.y, s.spot.z + z0 - 0.12); else M.setPosition(a[j], a[j + 1], a[j + 2] + z0); this.clasps.setMatrixAt(id, M); this.glowC.setXY(id, s.hot, s.ember); any = true; } else this.clasps.setMatrixAt(id, ZERO);
    return any;
  }
}
const TILT = new Matrix4(), TURN = new Matrix4();
