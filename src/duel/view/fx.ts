/**
 * What things do when they meet: the clash of a parry, a plate that bursts into chunky pieces which fall and bounce, dust of heavy feet, the boulder with ONE hot crack, the loose little sun (a real ball in planes, with a face).
 * Everything is made once and used again; flying lights come from src/comun/fx (Marks, Sparks), so all of it is a handful of draw calls.
 */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type IUniform, type PerspectiveCamera } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, ease, HUE, lerp, rnd, TAU } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { srgb } from '../../comun/load.ts';
import { coalShape } from '../../dragon/art/coal.ts';
import { edgeMaterial, plateMetal, shell } from '../art/dragon-rig.ts';
import { PLACE, COAL_R, SUN_R } from '../tuning.ts';
import type { AttackView, DuelEvent, DuelView } from '../types.ts';
import type { Places, Spots } from './parts.ts';

const DUST = new Color(0.72, 0.6, 0.62), STONE = new Color(0.4, 0.34, 0.4), SOOT = new Color(0.16, 0.12, 0.15), M = new Matrix4(), Q = new Quaternion(), Q2 = new Quaternion(), P = new Vector3(), S = new Vector3(), E = new Euler(), UP = new Vector3(0, 1, 0);

/** Pieces of armour: wedges with a bright face, thrown, bouncing, lying for a moment, then sinking away. */
class Chunks {
  readonly mesh: InstancedMesh; private readonly n = 40; private readonly at: Vector3[]; private readonly v: Vector3[]; private readonly q: Quaternion[]; private readonly w: Vector3[]; private readonly size: Float32Array; private readonly age: Float32Array; private i = 0; private live = 0; private readonly axis = new Vector3();
  constructor() {
    const g = new BufferGeometry(), a = [[-0.5, -0.36, 0], [0.42, -0.5, 0], [0.6, 0.22, 0], [-0.05, 0.56, 0], [-0.58, 0.2, 0]], pos: number[] = [], col: number[] = [], c = new Color(), tri = (hex: string, ...t: number[][]) => { c.set(hex); for (const p of t) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); } };
    for (let i = 0; i < 5; i++) { const p = a[i], q = a[(i + 1) % 5], P1 = [p[0], p[1], 0.12], Q1 = [q[0], q[1], 0.12], P0 = [p[0] * 0.9, p[1] * 0.9, -0.14], Q0 = [q[0] * 0.9, q[1] * 0.9, -0.14]; tri(['#FFE08C', '#F3B740', '#DE9A30', '#E9A93A', '#FFD877'][i], P1, Q1, [0.05, 0.02, 0.26]); tri('#9A5F22', P0, Q1, P1); tri('#9A5F22', P0, Q0, Q1); tri('#8C2036', Q0, P0, [0, 0, -0.2]); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); this.mesh = new InstancedMesh(g, plateMetal(), this.n); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    const make = <T,>(f: () => T) => Array.from({ length: this.n }, f); this.at = make(() => new Vector3()); this.v = make(() => new Vector3()); this.w = make(() => new Vector3()); this.q = make(() => new Quaternion()); this.size = new Float32Array(this.n); this.age = new Float32Array(this.n).fill(99); this.clear();
  }
  clear() { this.age.fill(99); this.live = 0; this.mesh.visible = false; }
  burst(p: Vector3, n: number, size: number, speed: number, dx: number, dz: number) {
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, a = (k + rnd(0.8)) / n * TAU, up = rnd(0.25, 1); this.at[i].set(p.x + Math.cos(a) * 0.35, p.y + Math.sin(a) * 0.35, p.z); this.v[i].set(Math.cos(a) * speed * rnd(0.55, 1) + dx, (Math.sin(a) * 0.55 + up) * speed * 0.75 + 2, rnd(-0.1, 0.55) * speed + dz); this.w[i].set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(6, 15)); this.q[i].setFromEuler(E.set(rnd(TAU), rnd(TAU), 0)); this.size[i] = size * rnd(0.62, 1.15); this.age[i] = 0; } this.live = 3.2; this.mesh.visible = true;
  }
  /** Calls `knock` where a piece hits the floor. */
  update(dt: number, floor: number, wide: number, knock: (x: number, z: number, k: number) => void) {
    if (this.live <= 0) { this.mesh.visible = false; return; } this.live -= dt;
    for (let i = 0; i < this.n; i++) {
      const g = this.age[i] += dt, p = this.at[i], v = this.v[i], s = this.size[i]; if (g > 3) { this.mesh.setMatrixAt(i, NONE); continue; } const w = this.w[i], spin = w.length(), over = Math.abs(p.x) > wide || p.z < -10.5;
      v.y -= 20 * dt; p.addScaledVector(v, dt); if (spin > 0.05) this.q[i].premultiply(Q2.setFromAxisAngle(this.axis.copy(w).divideScalar(spin), spin * dt)).normalize(); const low = floor + s * 0.2; if (p.y < low && !over) { if (v.y < -2.2) knock(p.x, p.z, clamp(-v.y / 12)); p.y = low; const hard = v.y < -1.6; v.y = hard ? -v.y * 0.42 : 0; v.x *= 0.62; v.z *= 0.62; w.multiplyScalar(hard ? 0.6 : 0.05); if (!hard) this.q[i].slerp(FLAT, 1 - Math.exp(-14 * dt)); }
      const k = s * ease((3 - g) / 0.5); this.mesh.setMatrixAt(i, M.compose(p, this.q[i], S.setScalar(k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const NONE = new Matrix4().makeScale(0, 0, 0), FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

/** A torn-off block of the floor: dark planes, one crack of fire all the way round. */
function boulderMaterial(gone: IUniform<number>, heat: IUniform<number>) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, color: new Color('#C9A7B4') }); m.onBeforeCompile = (s) => {
    s.uniforms.gone = gone; s.uniforms.heat = heat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 own;').replace('#include <begin_vertex>', '#include <begin_vertex>\nown = position;');
    s.fragmentShader = `uniform float gone, heat; varying vec3 own;\n${s.fragmentShader}`.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float d = .02 + .98 * fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))); if (gone > d) discard; }
      gl_FragColor.rgb += vec3(.16, .10, .15) * pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.5);
      vec3 q = own * 2.1; float zig = abs(fract(q.x * .9 + .2) - .5) * .5 + abs(fract(q.z * 1.7) - .5) * .28, line = abs(own.y * 1. + own.x * .55 + zig * .8 - .3), w = .035 + .05 * abs(fract(q.z * .7 + q.x * .4) - .5);
      float core = smoothstep(w, w * .35, line), halo = exp(-max(0., line - w) * 9.); gl_FragColor.rgb += vec3(1., .30, .05) * halo * .55 * heat; gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(1., .55, .12), vec3(1., .95, .70), smoothstep(w * .7, 0., line)), core * heat);`);
  }; return m;
}
interface Lump { mesh: Mesh; gone: IUniform<number>; heat: IUniform<number>; id: number; turn: number; was: Vector3; soot: number; hop: number; last: number }

/** The loose sun: a ball in planes with a crown of tufts, two eyes that look at the hero, a cheeky mouth, a golden edge. */
export class LittleSun {
  readonly root = new Group(); private readonly body = new Group(); private readonly crown: Mesh; private readonly face = new Group(); private readonly rim: Mesh; private readonly edge = edgeMaterial(0.12); private readonly gap = edgeMaterial(0.03); private readonly dark: Mesh; private readonly lids: Mesh[] = []; private readonly mouth: Mesh; private spin = 0; private jolt = 0; private joltV = 0; private readonly skin = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  constructor(readonly size: number) {
    const paint = (g: BufferGeometry, f: (n: Vector3, r: number) => Color) => { const h = g.index ? g.toNonIndexed() : g, p = h.attributes.position, col = new Float32Array(p.count * 3), n = new Vector3(); for (let i = 0; i < p.count; i += 3) { n.set(0, 0, 0); for (let j = 0; j < 3; j++) n.add(P.fromBufferAttribute(p, i + j)); n.divideScalar(3); const c = f(n, Math.abs(Math.sin(i * 12.9)) % 1); for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3); } h.setAttribute('color', new BufferAttribute(col, 3)); h.deleteAttribute('uv'); h.deleteAttribute('normal'); return h; };
    const deep = srgb('#F28A16'), mid = srgb('#FFB72E'), high = srgb('#FFE27A'), c = new Color(), LIGHT = new Vector3(-0.35, 0.75, 0.55).normalize(); const ball = new Mesh(paint(new IcosahedronGeometry(1, 2), (n, r) => { const l = n.clone().normalize().dot(LIGHT) * 0.5 + 0.5 + (r - 0.5) * 0.14; return c.copy(deep).lerp(mid, clamp(l * 1.8)).lerp(high, clamp((l - 0.55) * 2.2)); }), this.skin);
    const tufts: BufferGeometry[] = []; for (let i = 0; i < 10; i++) { const g = new ConeGeometry(0.24, i % 2 ? 0.62 : 0.46, 4); g.rotateY(0.785); g.scale(1, 1, 0.7); g.translate(0, 1.16, 0); g.rotateZ(i / 10 * TAU); tufts.push(paint(g, (n, r) => c.copy(deep).lerp(high, clamp((n.length() - 0.95) * 1.1 + r * 0.25)))); } this.crown = new Mesh(mergeGeometries(tufts), this.skin); this.crown.position.z = -0.12;
    const ink = new MeshBasicMaterial({ color: srgb('#4A1420') }), white = new MeshBasicMaterial({ color: srgb('#FFFFFF') }), red = new MeshBasicMaterial({ color: srgb('#C8323A') });
    for (const s of [-1, 1]) { const eye = new Group(), ball1 = new Mesh(new SphereGeometry(0.27, 14, 10), white), pupil = new Mesh(new SphereGeometry(0.17, 12, 8), ink), glint = new Mesh(new SphereGeometry(0.055, 8, 6), white), brow = new Mesh(new CapsuleGeometry(0.055, 0.3, 3, 6), ink); ball1.scale.set(1, 1.15, 0.6); pupil.position.set(-s * 0.03, -0.02, 0.09); pupil.scale.z = 0.5; glint.position.set(0.06, 0.08, 0.19); brow.rotation.z = Math.PI / 2 + s * 0.36; brow.position.set(0, 0.35, 0.02); eye.add(ball1, pupil, glint, brow); eye.position.set(s * 0.33, 0.2, 0.86); eye.rotation.y = s * 0.3; this.lids.push(brow); this.face.add(eye); }
    this.mouth = new Mesh(new SphereGeometry(0.26, 12, 8), red); this.mouth.scale.set(1, 0.6, 0.3); this.mouth.position.set(0, -0.32, 0.9); const lip = new Mesh(new TorusGeometry(0.25, 0.04, 5, 14), ink); lip.scale.set(1, 0.6, 1); lip.position.set(0, -0.32, 0.93); this.face.add(this.mouth, lip);
    /* gold on gold is not seen: a dark line first, the golden edge round it, one clean ring */ const hull = new Group(); hull.add(new Mesh(new SphereGeometry(1.5, 28, 18))); const out = shell(hull); this.rim = new Mesh(out, this.edge); this.dark = new Mesh(out, this.gap); this.gap.uniforms.tint.value.copy(srgb('#5A1208')); this.body.add(ball, this.crown, this.face, this.rim, this.dark); this.root.add(this.body); this.root.visible = false;
  }
  kick(v: number) { this.joltV += v; }
  update(on: boolean, at: Vector3, eye: Vector3, gold: number, speed: number, power: number, t: number, dt: number) {
    this.root.visible = on; if (!on) return; for (let i = 0; i < 3; i++) { this.joltV += (-this.jolt * 420 - this.joltV * 14) * dt / 3; this.jolt += this.joltV * dt / 3; } const j = clamp(this.jolt, -0.35, 0.35); this.root.position.copy(at); this.body.lookAt(eye); this.body.rotateZ(0.14 * Math.sin(t * 5)); this.body.scale.set(this.size * (1 + j), this.size * (1 - j), this.size * (1 + j * 0.5));
    this.spin += dt * (1 + speed); this.crown.rotation.z = this.spin; this.crown.scale.setScalar(1 + 0.05 * Math.sin(t * 17)); this.mouth.scale.y = 0.5 + 0.22 * Math.sin(t * 9); this.edge.uniforms.on.value = gold; this.gap.uniforms.on.value = Math.min(1, gold); this.rim.visible = this.dark.visible = gold > 0.02; this.skin.color.setScalar(power);
  }
}

export class DuelFx {
  readonly root = new Group(); readonly marks: Marks; readonly sparks: Sparks; readonly sun = new LittleSun(SUN_R * 1.35); private readonly chunks = new Chunks(); private readonly lumps: Lump[]; private flash = 0; private readonly flashAt = new Vector3(); private readonly step: { R: number; L: number } = { R: 0, L: 0 }; private readonly was = new Vector3(); private readonly at = new Vector3();
  constructor(time: IUniform<number>) {
    this.marks = new Marks(time, 64); this.sparks = new Sparks(time, 560); this.lumps = [3, 8, 14].map((n) => { const gone = { value: 0 }, heat = { value: 1 }, mesh = new Mesh(coalShape(n), boulderMaterial(gone, heat)); mesh.castShadow = true; mesh.visible = false; return { mesh, gone, heat, id: -1, turn: 0, was: new Vector3(), soot: 0, hop: 0, last: 0 }; });
    this.root.add(this.marks.mesh, this.sparks.mesh, this.chunks.mesh, this.sun.root, ...this.lumps.map((l) => l.mesh));
  }
  reset() { this.marks.clear(); this.sparks.clear(); this.chunks.clear(); for (const l of this.lumps) { l.id = -1; l.mesh.visible = false; } this.sun.root.visible = false; this.flash = 0; }
  /** palm: where a boulder in his hand is (null = he holds none). dt: seconds of the game. */
  update(v: DuelView, s: Spots, palm: Vector3 | null, camera: PerspectiveCamera, t: number, dt: number, glow: Places['glow']) {
    for (const l of this.lumps) if (l.id >= 0 && !(v.dragon.attack?.id === l.id || has(v.loose, l.id))) { l.id = -1; l.mesh.visible = false; }
    const a = v.dragon.attack; if (a?.kind === 'coal') { if (palm) palm.add(P.subVectors(camera.position, palm).normalize().multiplyScalar(0.95)); this.roll(a, palm, t, dt, glow); } if (a?.kind === 'breath' && a.stage === 'warn' && dt > 0) this.draw(a.k, s.mouth, dt); for (const b of v.loose) if (b.kind === 'coal' && b.id !== a?.id) this.roll(b, null, t, dt, glow);
    let sun: AttackView | null = a?.kind === 'sun' ? a : null; for (const b of v.loose) if (b.kind === 'sun') sun = b; if (sun) { const w = sun.stage === 'warn' ? ease(sun.k * 1.6) : 1; this.at.set(sun.x, sun.y, sun.z); if (sun.stage === 'warn') { this.at.lerpVectors(s.mouth, this.at, ease((sun.k - 0.25) / 0.6)); } const mine = sun.answered === 'strike'; this.sun.update(w > 0.02, this.at, camera.position, mine || sun.stage === 'over' ? 0 : 1, mine ? 14 : 4, 1 + 0.12 * Math.sin(t * 11), t, dt); glow(this.at, 0.9, 3.2); if (dt > 0 && this.was.distanceToSquared(this.at) > 0.02) { this.was.copy(this.at); this.sparks.one(this.at.x + rnd(-0.2, 0.2), this.at.y + rnd(-0.2, 0.2), this.at.z, 0, 0.4, 0, 0.45, mine ? HUE.ice : HUE.gold, 0.12, 0, 3, 0); } } else this.sun.root.visible = false;
    const through = v.act === 0 && v.dragon.act === 'fall' && v.dragon.since > 0.3; if (through && !this.broken) this.rail(); this.broken = through;
    this.chunks.update(dt, 0, v.act === 1 ? 4.3 : 8.4, this.knock); this.flash = damp(this.flash, 0, 11, Math.max(dt, 0.004)); if (this.flash > 0.02) glow(this.flashAt, this.flash * 1.6, 5); this.marks.flush(); this.sparks.flush();
  }
  private readonly knock = (x: number, z: number, k: number) => { this.sparks.one(x, 0.15, z, rnd(-1, 1), 0.6, rnd(-1, 1), 0.5, DUST, 0.35 * k + 0.1, 0, 1, -0.2); if (k > 0.4) for (let i = 0; i < 3; i++) this.sparks.one(x, 0.1, z, rnd(-3, 3), rnd(1, 4), rnd(-2, 3), 0.35, HUE.gold, 0.035, 0.03, 0, 9); };
  private roll(d: AttackView, palm: Vector3 | null, t: number, dt: number, glow: Places['glow']) {
    let l: Lump | undefined; for (const x of this.lumps) if (x.id === d.id) l = x; if (!l) { for (const x of this.lumps) if (x.id < 0) { l = x; break; } if (!l) return; l.id = d.id; l.turn = d.id * 1.3; l.was.set(d.x, d.y, d.z); l.soot = 0; l.last = 0; }
    const p = l.mesh.position, over = d.stage === 'over', hurt = d.answered === 'none' && d.left < 0;
    if (d.stage === 'warn') { if (palm) { p.copy(palm); l.was.copy(p); l.mesh.visible = true; l.turn += dt * 0.4; } else l.mesh.visible = false; l.heat.value = 0.55 + 0.45 * ease(d.k); l.hop = 0; l.gone.value = 0; }
    else {                                                                      // from his hand down to the floor, in bounces that get lower, and into its true way long before it arrives
      const k = d.stage === 'come' ? d.k : 1, w = ease(k / 0.5), y = Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 1.2; P.set(d.x, d.y, d.z); p.lerpVectors(l.was, P, w); if (d.stage === 'come' && l.was.z > PLACE.coal.z) p.z = l.was.z * (1 - k); /* he lets go of it nearer than the rules think: never back through him, there on time all the same */ p.y = lerp(l.was.y * (1 - k * 2) ** 2 * (k < 0.5 ? 1 : 0), COAL_R, k < 0.2 ? k / 0.2 : 1); p.y = Math.max(COAL_R, k < 0.2 ? lerp(l.was.y, COAL_R, (k / 0.2) ** 2) : COAL_R + 1.1 * y * (k < 0.98 ? 1 : 0)); l.mesh.visible = !hurt; l.turn += dt * 11; l.gone.value = over ? clamp((d.since - 0.05) / 0.25) : 0; if (l.gone.value >= 1) l.mesh.visible = false; if (over) p.z = d.z;
      const down = p.y < COAL_R + 0.06; if (down && l.last > 0.12 && dt > 0) { this.sparks.dust(p.x, p.z, 7, 3, DUST, 0.45, 0.55, 0.6); this.sparks.burst(P.set(p.x, 0.15, p.z), 9, 6, HUE.gold, 0.045, 0.4, 0.5); } l.last = p.y - COAL_R; l.soot -= dt; if (dt > 0 && l.soot < 0 && l.mesh.visible) { l.soot = 0.035; this.sparks.one(p.x + rnd(-0.5, 0.5), 0.2, p.z - 0.5, rnd(-1.5, 1.5), rnd(1, 3), rnd(-3, 0), 0.4, HUE.deep, 0.05, 0.03, 0, 7); this.sparks.one(p.x + rnd(-0.7, 0.7), 0.3, p.z - 0.8, 0, 0.5, -1, 0.55, SOOT, 0.4, 0, 1, -0.3); }
    }
    l.mesh.rotation.set(l.turn, 0.3 * Math.sin(d.id), 0.15); if (l.mesh.visible) glow(p, 0.35, 2.2); void t;
  }
  /** A heavy foot, claw or body has come down. */
  thud(x: number, z: number, k: number) { this.sparks.dust(x, z, Math.round(6 + 10 * k), 2.5 + 4.5 * k, DUST, 0.45 + 0.5 * k, 0.6 + 0.4 * k, 0.5 + k); if (k > 0.6) { this.marks.add(MARK.crack, x, 0.03, z, HUE.deep, 0.9, { lie: LIE.floor, from: 0.6, to: 2.4 * k }); for (let i = 0; i < 10; i++) { const a = rnd(TAU); this.sparks.one(x, 0.2, z, Math.cos(a) * 5, rnd(3, 7), Math.sin(a) * 5, 0.7, STONE, 0.12, 0, 2, 14); } } }
  private due = 0;
  /** He draws in: embers from the floor and out of the air run to his mouth, more and more. Their way ends there (the sparks lose speed: 1.1 a second). */
  private draw(k: number, m: Vector3, dt: number) {
    if (k < 0.08 || k > 0.9) return; this.due += dt * (110 + 220 * k);
    while (this.due > 1) { this.due--; const floor = Math.random() < 0.55, a = rnd(TAU), r = rnd(2.2, 5.5), x = floor ? m.x + rnd(-6, 4) : m.x + Math.cos(a) * r, y = floor ? 0.1 : Math.max(0.3, m.y + Math.sin(a) * r * 0.8), z = floor ? m.z + rnd(1.5, 8) : m.z + rnd(0.5, 4), life = rnd(0.5, 0.75), streak = Math.random() < 0.6, g = streak ? 2.2 : 1.1, q = g / (1 - Math.exp(-g * life)); this.sparks.one(x, y, z, (m.x - x) * q, (m.y - y) * q, (m.z - z) * q, life, streak ? HUE.gold : HUE.deep, streak ? 0.12 : 0.34, streak ? 0.045 : 0, streak ? 0 : 3, 0); }
  }
  /** Two jets of smoke out of his nose. */
  snort(at: Vector3, aim: Vector3, k: number) { for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, v = rnd(1.6, 3.6) * k; this.sparks.one(at.x + 0.3 * s, at.y + 0.45, at.z + 0.25, aim.x * v + s * rnd(0.4, 1.1), aim.y * v * 0.6 + rnd(-0.2, 0.3), aim.z * v, rnd(0.7, 1.2), HUE.grey, rnd(0.36, 0.66) * k, 0, 1, -0.9, i * 0.012); } }
  /** The rail gives way where he goes through it: sparks and splinters outwards. */
  private rail() { for (let i = 0; i < 26; i++) { const x = 1 + rnd(-2.8, 2.8); this.sparks.one(x, rnd(0.4, 1.3), -10.8, rnd(-3, 3), rnd(2, 6), rnd(-6, 1), 0.7, i % 3 ? HUE.gold : STONE, i % 3 ? 0.06 : 0.13, i % 3 ? 0.03 : 0, 1, 12); } }
  private broken = false;
  onEvent(e: DuelEvent, v: DuelView, s: Spots) {
    const k = this.sparks, m = this.marks, face = LIE.face;
    switch (e.type) {
      case 'parry': { const big = e.perfect ? 1 : 0, p = P.lerpVectors(s.claw, s.tip, 0.5); p.y = clamp(p.y, 0.9, 2.4); p.z = Math.min(p.z, v.hero.z - 0.9); this.flash = 1; this.flashAt.copy(p); m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.16, { lie: face, from: 1.3 + 0.5 * big, to: 1.7 + 0.7 * big, near: 0.8, par: 7 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.cream, 0.26, { lie: face, from: 0.4, to: 1.9 + 0.8 * big, near: 0.6, par: 0.45 }); k.burst(p, 24 + 16 * big, 12, HUE.gold, 0.055, 0.5, 0.2, e.from * 0.7, 0.1); k.burst(p, 12, 9, HUE.ice, 0.05, 0.4, 0.3, -e.from * 0.4, 0); break; }
      case 'counter': { const p = P.copy(s.plate); this.flash = 1.2; this.flashAt.copy(p); m.add(MARK.star, p.x, p.y, p.z, HUE.cream, 0.2, { lie: face, from: 1.9, to: 2.5, near: 1.2, par: 8 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.gold, 0.4, { lie: face, from: 0.6, to: 3.6, near: 1, par: 0.5 }); k.burst(p, 34, 13, HUE.gold, 0.07, 0.7, 0.35, 0, 0.4); k.burst(p, 14, 10, HUE.ice, 0.055, 0.5, 0.3, 0, 0.3); if (e.what === 'plate' || e.what === 'core') this.chunks.burst(p, 6 + Math.round(4 * e.power), 0.5, 5.6, 0, 0.6); break; }
      case 'hurt': { P.set(v.hero.x, 1.1, v.hero.z - 0.4); m.add(MARK.star, P.x, P.y, P.z, HUE.deep, 0.18, { lie: face, from: 0.9, to: 1.2, near: 0.5, par: 7 }); k.burst(P, 18, 7, HUE.gold, 0.05, 0.5, 0.4); break; }
      case 'evade': if (e.perfect) m.add(MARK.shock, v.hero.x, 0.06, v.hero.z, HUE.ice, 0.35, { lie: LIE.floor, from: 0.5, to: 1.5, par: 0.6 }); if (e.kind === 'claw') this.thud(v.dragon.attack?.x ?? 0, -1, 0.3); break;
      case 'land': k.dust(v.hero.x, v.hero.z, 5, 1.8, DUST, 0.25, 0.4, 0.2); break;
      case 'launch': m.add(MARK.shock, s.tip.x, s.tip.y, s.tip.z, HUE.cream, 0.6, { lie: face, from: 0.5, to: 5, near: 1, par: 0.5 }); k.burst(s.tip, 50, 12, HUE.gold, 0.08, 1, 0.4); break;
      case 'lit': k.burst(s.hilt, 16, 5, HUE.gold, 0.05, 0.5, 0.7); break;
    } void UP; void Q;
  }
  warm() { for (const o of this.root.children) o.visible = true; }
}
const has = (list: readonly AttackView[], id: number) => { for (const a of list) if (a.id === id) return true; return false; };
