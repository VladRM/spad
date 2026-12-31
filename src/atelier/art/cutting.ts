/**
 * Everything that is cut in the air: the crystals with the golden piece inside, their white lines, what he throws, who hangs on the hook, and all halves that fly off. The very geometry on the screen is sliced along the blow (src/titan/art/slice.ts).
 * A half keeps its own geometry and is freed when it has left the picture. Reads the view; the events only say when a cut happened.
 */
import { AdditiveBlending, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, TorusGeometry, Vector3, type BufferGeometry, type IUniform, type Material, type Object3D } from 'three';
import { bump, clamp01, ease, lerp } from '../../comun/load.ts';
import { light, RAD, u } from '../../comun/fx/glsl.ts';
import makeHelper, { type Helper } from '../../joc/art/helper.ts';
import { slice } from '../../titan/art/slice.ts';
import { BOX } from '../tuning.ts';
import { type AtelierEvent, type AtelierView, type Block, type Piece, type Thing } from '../types.ts';
import type { Fx } from '../view/fx.ts';
import { makePot, makeThings, type Pieces } from './pieces.ts';
import { bite, plane, type Robot } from './robot.ts';
import { makeCrystal, makeSkin, type CrystalLook, type Skin } from './skin.ts';

const Y = new Vector3(0, 1, 0), A = new Vector3(), B = new Vector3(), N = new Vector3(), Q = new Quaternion(), P = new Quaternion();
const drawn = new PlaneGeometry(2, 2);

// ───────────────────────── the white line
interface LineSkin { mesh: Mesh; u: { len: IUniform<number>; show: IUniform<number>; run: IUniform<number>; grey: IUniform<number> } }
function makeLine(): LineSkin {
  const x = { len: u(1), show: u(0), run: u(-1), grey: u(0) }, m = light(x as never, 'uniform float len; varying vec2 p; varying float at; void main() { p = position.xy; at = position.x * len; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * len, position.y * .16, 0., 1.); }',
    `uniform float len, show, run, grey; varying vec2 p; varying float at;
    void main() { vec4 o = vec4(0.); float y = abs(p.y) * .16, end = len * show - abs(at), aa = .008, cap = smoothstep(.2, .1, len - abs(at)), w = .042 + .02 * cap;
      if (end < 0.) discard; over(o, NIGHT, .75 * smoothstep(w + .05, w + .012, y)); vec3 c = mix(vec3(1.), vec3(.55, .56, .66), grey); add(o, c, .35 * (1. - grey) * exp(-y * 22.)); over(o, c, smoothstep(w + aa, w - aa, y) * (1. - .45 * grey));
      if (run >= 0.) { float d = at - (run * 2. - 1.) * len; vec2 q = vec2(d, y); float r = length(q * vec2(d < 0. ? .45 : 1.4, 1.)); over(o, ICE, smoothstep(.16, .05, r)); over(o, vec3(1.), smoothstep(.07, .03, r)); }
      gl_FragColor = o; }`, { depth: false });
  const mesh = new Mesh(drawn, m); mesh.renderOrder = 8; mesh.frustumCulled = false; return { mesh, u: x };
}
/** Along a line in its block: from where to where it lies on the crystal that is still there. */
function chord(b: Block, i: number): [number, number] {
  const l = b.lines[i]!, a = l.out * RAD, px = Math.cos(a) * l.d, py = Math.sin(a) * l.d, dx = -Math.sin(a), dy = Math.cos(a), [w, h] = BOX[b.piece]; let lo = -9, hi = 9;
  const clip = (nx: number, ny: number, d: number) => { const k = nx * dx + ny * dy, r = d - nx * px - ny * py; if (Math.abs(k) < 1e-4) return; if (k > 0) hi = Math.min(hi, r / k); else lo = Math.max(lo, r / k); };
  clip(1, 0, w); clip(-1, 0, w); clip(0, 1, h); clip(0, -1, h); clip(0.7, 0.7, (w + h) * 0.62); clip(-0.7, 0.7, (w + h) * 0.62); clip(0.7, -0.7, (w + h) * 0.62); clip(-0.7, -0.7, (w + h) * 0.62);
  for (const c of b.lines) if (c.cut) { const d = plane(c, c.err, A); clip(A.x, A.y, d); } return hi - lo < 0.3 ? [-0.2, 0.2] : [lo, hi];
}

// ───────────────────────── halves in the air
/** From here on a half shrinks away: nearer it would fill the picture. */
const NEAR = 1.2;
interface Chunk { root: Group; free: (() => void)[]; v: Vector3; axis: Vector3; w: number; age: number; life: number; fade: IUniform<number> | null; heat: IUniform<number>[]; g: number; /** melts away */ small?: boolean }
interface Gem { id: number; piece: Piece; root: Group; look: CrystalLook; shell: BufferGeometry; own: boolean; back: Mesh; front: Mesh; gold: Mesh; goldOwn: boolean; skin: Skin; halo: Mesh; lines: LineSkin[]; mats: Material[]; q0: Quaternion | null; at0: Vector3 }
interface Toss { id: number; mesh: Mesh; skin: Skin; own: BufferGeometry | null; line: LineSkin | null; axis: Vector3; rate: number }

export class Cutting {
  readonly root = new Group(); readonly dim = u(1); helper!: Helper; /** where the helper's body is */ readonly helperAt = new Vector3(3, 2.3, -4.6); /** he talks / laughs for so long */ talk = 0; joy = 0; sad = 0;
  private readonly chunks: Chunk[] = []; private gems: Gem[] = []; private tosses: Toss[] = []; private t = u(0); private readonly things = makeThings(); private readonly potGeometry = makePot(); private readonly pot: Mesh; private readonly potSkin = makeSkin(); private readonly hook = new Group(); private potCut = false; private earGone = 0; private ear: Object3D | null = null; private readonly k: Pieces; private readonly robot: Robot; private readonly fx: Fx; private readonly halo: ShaderMaterial; private readonly spare: LineSkin[] = [];
  private constructor(k: Pieces, robot: Robot, fx: Fx) {
    this.k = k; this.robot = robot; this.fx = fx; this.pot = new Mesh(this.potGeometry, this.potSkin); this.pot.castShadow = true;
    const iron = new MeshStandardMaterial({ color: '#8d8794', metalness: 0.6, roughness: 0.4 }), chain = new Mesh(new CylinderGeometry(0.025, 0.025, 4, 6), iron), claw = new Mesh(new TorusGeometry(0.13, 0.035, 6, 14, 4.4), iron); chain.position.y = 2.75; claw.position.y = 0.62; claw.rotation.z = 2; this.hook.add(chain, claw, this.pot); this.hook.visible = false; this.root.add(this.hook);
    this.halo = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; void main() { float r = length(p); gl_FragColor = vec4(vec3(1., .42, .04) * .5 * pow(max(0., 1. - r), 1.6), 1.);\n#include <colorspace_fragment>\n}' });
  }
  static async make(k: Pieces, robot: Robot, fx: Fx) { const c = new Cutting(k, robot, fx); c.helper = await makeHelper(); c.helper.root.scale.setScalar(1.25); c.ear = c.helper.root.getObjectByName('ear') ?? null; c.root.add(c.helper.root); return c; }

  reset() { for (const g of this.gems) this.scrap(g); for (const t of this.tosses) this.drop(t); for (const c of this.chunks) this.free(c); this.gems = []; this.tosses = []; this.chunks.length = 0; this.hook.visible = false; this.potCut = false; this.earGone = this.talk = this.joy = this.sad = 0; }

  // ── gems
  private gem(b: Block): Gem {
    const look: CrystalLook = { heat: u(0), fade: u(1), t: this.t, dim: this.dim }, mb = makeCrystal(look, true), mf = makeCrystal(look, false), shell = this.k.crystal[b.piece], skin = makeSkin(), root = new Group(), g: Gem = { id: b.id, piece: b.piece, root, look, shell, own: false, back: new Mesh(shell, mb), front: new Mesh(shell, mf), gold: new Mesh(this.k.cast[b.piece].geometry, skin), goldOwn: false, skin, halo: new Mesh(drawn, this.halo), lines: [], mats: [mb, mf, skin], q0: null, at0: new Vector3() };
    skin.u.gold.value = 1; g.back.renderOrder = 3; g.halo.renderOrder = 3.5; g.front.renderOrder = 4; g.gold.castShadow = true; const [w, h] = BOX[b.piece]; g.halo.scale.set(w * 0.95, h * 0.95, 1); root.add(g.back, g.halo, g.front, g.gold);
    b.lines.forEach((_, i) => { const l = this.spare.pop() ?? makeLine(); l.u.show.value = 0; g.lines.push(l); root.add(l.mesh); this.lay(g, b, i); }); this.root.add(root); this.gems.push(g); return g;
  }
  private lay(g: Gem, b: Block, i: number) { const l = g.lines[i]!, s = b.lines[i]!, [lo, hi] = chord(b, i), a = s.out * RAD, m = (lo + hi) / 2; l.mesh.position.set(Math.cos(a) * s.d - Math.sin(a) * m, Math.sin(a) * s.d + Math.cos(a) * m, BOX[b.piece][2] + 0.03); l.mesh.rotation.z = a + Math.PI / 2; l.u.len.value = (hi - lo) / 2 + 0.16; }
  private scrap(g: Gem) { g.root.removeFromParent(); if (g.own) g.shell.dispose(); if (g.goldOwn) g.gold.geometry.dispose(); for (const m of g.mats) m.dispose(); for (const l of g.lines) { l.mesh.removeFromParent(); this.spare.push(l); } }
  private crystalChunk(geo: BufferGeometry, from: Group, v: Vector3, life = 1.5): Chunk {
    const look: CrystalLook = { heat: u(1), fade: u(0.9), t: this.t, dim: this.dim }, m = makeCrystal(look, false), a = new Mesh(geo, m); a.renderOrder = 4; return this.chunk([a], [m], [geo], from, v, life, look.fade, [look.heat]);
  }
  /** Meshes that fly off from where `from` stands; they turn round their own middle. */
  private chunk(meshes: Mesh[], mats: Material[], geos: BufferGeometry[], from: Object3D, v: Vector3, life: number, fade: IUniform<number> | null, heat: IUniform<number>[]): Chunk {
    const root = new Group(), g = geos[0]!; g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new Vector3()); for (const m of meshes) { m.position.copy(c).negate(); root.add(m); } root.quaternion.copy(from.quaternion); root.position.copy(c).applyQuaternion(from.quaternion).add(from.position); this.root.add(root);
    const k: Chunk = { root, free: [() => { for (const x of geos) x.dispose(); for (const m of mats) m.dispose(); }], v: v.clone(), axis: new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), w: 1.6 + 2 * Math.random(), age: 0, life, fade, heat, g: 7 }; this.chunks.push(k); return k;
  }
  private free(c: Chunk) { c.root.removeFromParent(); for (const f of c.free) f(); }

  // ── a cut
  private cut(e: Extract<AtelierEvent, { type: 'cut' }>, v: AtelierView) {
    const b = v.blocks.find((x) => x.id === e.id), g = this.gems.find((x) => x.id === e.id) ?? (b ? this.gem(b) : null); if (!g || !b) return; this.pose(g, b); const l = b.lines[e.line]!, d = plane(l, e.err, N), dir = N.clone().applyQuaternion(g.root.quaternion);
    A.copy(N).multiplyScalar(l.d).applyQuaternion(g.root.quaternion).add(g.root.position); this.fx.streak(A, e.degrees, 2.6, 0.3); this.fx.along(A, e.degrees, 0.8, 26); if (e.clean) this.fx.ring(A, 1.1);
    const s = slice(g.shell, N, d); if (s) {
      s.face.dispose(); if (g.own) g.shell.dispose(); g.shell = s.back; g.own = true; g.back.geometry = g.front.geometry = s.back; const c = this.crystalChunk(s.front, g.root, B.copy(dir).multiplyScalar(2.9).add(A.set(0, 1.1, 2.6))), old = g.gold.geometry, p = e.err ? slice(old, N, bite(l, e.err, N)) : null;
      // what a crooked cut takes off the piece flies away with the waste
      if (p) { p.face.dispose(); if (g.goldOwn) old.dispose(); g.gold.geometry = p.back; g.goldOwn = true; const skin = makeSkin(); skin.u.gold.value = 1; const m = new Mesh(p.front, skin); m.position.copy(c.root.children[0]!.position); c.root.add(m); c.free.push(() => { p.front.dispose(); skin.dispose(); }); }
    }
    g.look.heat.value = g.skin.u.heat.value = 1; g.lines[e.line]!.mesh.visible = false; b.lines.forEach((x, i) => { if (!x.cut) this.lay(g, b, i); });
    if (e.nth === e.of) this.shatter(g);
  }
  /** The rest of the crystal has done its duty: it bursts into four, and out comes the piece. */
  private shatter(g: Gem) {
    let list = [g.shell]; const kept = g.own ? null : g.shell; for (const a of [0.5, 2.1]) { const next: BufferGeometry[] = []; for (const x of list) { const s = slice(x, N.set(Math.cos(a), Math.sin(a), 0.25).normalize(), 0.03); if (!s) { next.push(x); continue; } s.face.dispose(); if (x !== kept) x.dispose(); next.push(s.front, s.back); } list = next; }
    for (const x of list) { if (x === kept) continue; x.computeBoundingBox(); x.boundingBox!.getCenter(A).applyQuaternion(g.root.quaternion); const c = this.crystalChunk(x, g.root, B.copy(A).multiplyScalar(3.4).add(N.set(0, 0.6, 0.4)), 0.5); c.w = 4; c.g = 3; c.small = true; }
    g.own = false; g.shell = this.k.crystal[g.piece]; g.back.visible = g.front.visible = g.halo.visible = false; for (const l of g.lines) l.mesh.visible = false; this.fx.star(g.root.position, 1.3, true); this.fx.sparks.burst(g.root.position, 22, 3.4, new Color(1, 0.72, 0.2), 0.05, 0.6);
  }
  private pose(g: Gem, b: Block) { g.root.position.set(b.x, b.y, b.z); const s = b.since; g.root.rotation.set(0.07 * Math.sin(s * 1.3 + 1), 0.13 * Math.sin(s * 0.9 + b.id), b.turn * RAD); if (b.state === 'come') { const k = 1 - b.k; g.root.rotation.y += k * 2.5; g.root.rotation.x += k * 1.2; } }

  // ── what he throws
  private toss(x: Thing): Toss { const skin = makeSkin(), mesh = new Mesh(this.things[x.mark === null ? x.kind : 'ball'], skin), line = x.mark === null ? null : this.spare.pop() ?? makeLine(); mesh.castShadow = true; const t: Toss = { id: x.id, mesh, skin, own: null, line, axis: new Vector3(Math.sin(x.id * 7), Math.cos(x.id * 3), 0.4 * Math.sin(x.id)).normalize(), rate: x.mark === null ? 3.6 : 0 }; this.root.add(mesh); if (line) { line.u.show.value = 1; line.u.run.value = -1; line.u.grey.value = 0; line.u.len.value = 0.75; line.mesh.visible = true; this.root.add(line.mesh); } this.tosses.push(t); return t; }
  private drop(t: Toss) { t.mesh.removeFromParent(); t.own?.dispose(); t.skin.dispose(); if (t.line) { t.line.mesh.removeFromParent(); this.spare.push(t.line); t.line = null; } }
  private snip(e: Extract<AtelierEvent, { type: 'snip' }>, v: AtelierView) {
    const x = v.things.find((q) => q.id === e.id), t = this.tosses.find((q) => q.id === e.id); if (!x || !t) return; const a = (e.degrees + 90) * RAD, n = N.set(Math.cos(a), Math.sin(a), 0), dir = n.clone(); n.applyQuaternion(Q.copy(t.mesh.quaternion).invert()); const s = slice(t.mesh.geometry, n, 0.001);
    A.copy(t.mesh.position); this.fx.streak(A, e.degrees, 2.7, 0.3, 0); this.fx.along(A, e.degrees, 0.4, 20); if (e.clean) { this.fx.ring(A, 1.4); this.fx.star(A, 1); } if (!s) return; s.face.dispose();
    // the halves fly past the eye, one on each side of the blow
    const go = (g: BufferGeometry, k: number) => { const skin = makeSkin(); skin.u.heat.value = 1; const m = new Mesh(g, skin); m.castShadow = true; const c = this.chunk([m], [skin], [g], t.mesh, B.copy(dir).multiplyScalar(k * 4.4).add(A.set(Math.sign(t.mesh.position.x) * 0.8, 1.2, 4)), 1.1, null, [skin.u.heat]); c.w = 3.4; const out = Math.sign(t.mesh.position.x); if (c.v.x * out < 0.7) c.v.x = out * 0.7; /* never back across his face */ };
    if (e.clean) { go(s.front, 1); t.own = s.back; t.mesh.geometry = s.back; t.skin.u.heat.value = 1; if (t.line) t.line.mesh.visible = false; } else { go(s.front, 1); go(s.back, -1); t.mesh.visible = false; if (t.line) t.line.mesh.visible = false; }
  }
  private oops(e: Extract<AtelierEvent, { type: 'oops' }>) {
    A.copy(this.hook.position); this.fx.streak(A, e.degrees, 2.4, 0.3); this.fx.along(A, e.degrees, 0.5, 18); this.sad = 2.6;
    if (e.what === 'pot') { const a = (e.degrees + 90) * RAD, s = slice(this.potGeometry, N.set(Math.cos(a), Math.sin(a), 0), 0.05); if (!s) return; s.face.dispose(); this.potCut = true; for (const [g, k] of [[s.front, 1], [s.back, -1]] as const) { const skin = makeSkin(); skin.u.heat.value = 1; this.chunk([new Mesh(g, skin)], [skin], [g], this.hook, B.set(Math.cos(a) * k * 1.8, Math.sin(a) * k * 1.8 + 1, 1.6), 1.6, null, [skin.u.heat]); } return; }
    if (this.ear && !this.earGone) { const m = this.ear.clone(true), box = new Group(); this.ear.getWorldPosition(box.position); this.ear.getWorldQuaternion(m.quaternion); m.scale.multiplyScalar(1.25); m.position.set(0, 0, 0); box.add(m); this.root.add(box); this.chunks.push({ root: box, free: [], v: new Vector3(1.4, 3.4, 2), axis: new Vector3(0.3, 0.2, 1).normalize(), w: 9, age: 0, life: 1.8, fade: null, heat: [], g: 7 }); this.earGone = 5; }
  }

  onEvent(e: AtelierEvent, v: AtelierView) {
    if (e.type === 'cut') this.cut(e, v); else if (e.type === 'snip') this.snip(e, v); else if (e.type === 'oops') this.oops(e); else if (e.type === 'say' && e.who === 'helper') this.talk = Math.min(1.6, e.ms / 1000);
    else if (e.type === 'done') { if (e.breath) { this.joy = 1.5; const b = v.blocks.find((x) => x.id === e.id); if (b) this.fx.fireworks(A.set(b.x, b.y, b.z)); } } else if (e.type === 'slip') { const b = v.blocks.find((x) => x.id === e.id); if (b) { A.set(b.x, b.y, b.z + BOX[b.piece][2]); this.fx.streak(A, e.degrees, 1.7, 0.18, 1); this.fx.sparks.burst(A, 16, 3, new Color(1, 0.8, 0.4), 0.04, 0.4); } }
    else if (e.type === 'light' || e.type === 'spark') this.joy = 9; else if (e.type === 'fit') this.joy = Math.max(this.joy, 0.5);
  }

  update(v: AtelierView, t: number, dt: number, side: number) {
    this.t.value = t;
    for (const b of v.blocks) {
      const g = this.gems.find((x) => x.id === b.id) ?? this.gem(b); g.look.heat.value *= Math.exp(-dt * 0.9); g.skin.u.heat.value = g.look.heat.value;
      if (b.state !== 'done') { this.pose(g, b); const next = b.lines.findIndex((l) => !l.cut); g.lines.forEach((l, i) => { if (b.lines[i]!.cut) return; l.u.show.value = b.state === 'come' ? ease((b.k - 0.55) / 0.45) : 1; l.mesh.visible = l.u.show.value > 0; l.u.grey.value += ((b.covered ? 1 : 0) - l.u.grey.value) * (1 - Math.exp(-dt * 14)); l.u.run.value = v.hint === 'line' && i === next && !b.covered ? Math.min(1.2, (t * 0.75) % 1.5) : -1; }); const breathe = 1 + 0.015 * Math.sin(t * 5); g.gold.scale.setScalar(breathe); continue; }
      // out of the crystal, a turn in the air, and onto the robot
      if (!g.q0) { g.q0 = g.root.quaternion.clone(); g.at0.copy(g.root.position); if (v.robot.pieces[b.piece].errs.length) this.robot.dress(b.piece, v.robot.pieces[b.piece].errs); }
      this.robot.place(b.piece, A, Q); const k = b.k, go = ease((k - 0.12) / 0.88); g.root.position.lerpVectors(g.at0, A, go); g.root.position.y += 0.9 * bump(k); g.root.quaternion.slerpQuaternions(g.q0, Q, go).multiply(P.setFromAxisAngle(Y, Math.PI * 2 * go)); g.gold.scale.setScalar(1 + 0.12 * bump(k / 0.3)); g.root.visible = true; if (Math.random() < dt * 60) this.fx.sparks.one(g.root.position.x, g.root.position.y, g.root.position.z, 0, 0.2, 0, 0.5, new Color(1, 0.75, 0.3), 0.09, 0, 3, 0.5);
    }
    for (let i = this.gems.length - 1; i >= 0; i--) if (!v.blocks.some((b) => b.id === this.gems[i]!.id)) this.scrap(this.gems.splice(i, 1)[0]!);
    for (const x of v.things) {
      const m = this.tosses.find((q) => q.id === x.id) ?? (x.state === 'fly' ? this.toss(x) : null); if (!m) continue; m.mesh.position.set(x.x, x.y, x.z); m.skin.u.heat.value *= Math.exp(-dt);
      if (x.state === 'fly') { if (m.rate) m.mesh.quaternion.setFromAxisAngle(m.axis, m.rate * (x.k * 2.2)); else { m.mesh.quaternion.setFromAxisAngle(A.set(0.5, 1, 0).normalize(), 0.3 * Math.sin(x.k * 6)); } m.mesh.scale.setScalar(ease(x.k / 0.08)); }
      else if (x.state === 'back') m.mesh.rotateX(-dt * 14); else if (x.state === 'hit') m.mesh.visible = false;
      if (m.line && x.state === 'fly') { m.line.mesh.position.set(x.x, x.y, x.z + 0.52); m.line.mesh.rotation.z = x.mark! * RAD; }
    }
    for (let i = this.tosses.length - 1; i >= 0; i--) if (!v.things.some((x) => x.id === this.tosses[i]!.id)) this.drop(this.tosses.splice(i, 1)[0]!);
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i]!; c.age += dt; if (c.age > c.life || c.root.position.z > NEAR + 1.4) { this.free(c); this.chunks.splice(i, 1); continue; }
      c.v.y -= c.g * dt; c.root.position.addScaledVector(c.v, dt); c.root.quaternion.premultiply(P.setFromAxisAngle(c.axis, c.w * dt)); const k = c.age / c.life; if (c.fade) { c.fade.value = 0.9 * (1 - ease(c.small ? k : (k - 0.55) / 0.45)); if (c.small) c.root.scale.setScalar(1 - 0.55 * k); } else c.root.scale.setScalar(1 - ease((k - 0.75) / 0.25)); c.root.scale.multiplyScalar(1 - ease((c.root.position.z - NEAR) / 1.4)); for (const h of c.heat) h.value = Math.exp(-c.age * 0.7);
    }
    this.friends(v, t, dt, side);
  }

  /** The helper: by his machine, under a block that falls, or on the hook. */
  private friends(v: AtelierView, t: number, dt: number, side: number) {
    this.talk -= dt; this.joy -= dt; this.sad -= dt; this.earGone = Math.max(0, this.earGone - dt); const p = v.passer, me = p?.what === 'helper', at = this.helperAt, pushed = v.blocks.find((b) => b.id === v.push);
    if (p && p.k > -0.1) { this.hook.visible = true; this.hook.position.set(p.x, p.y, p.z); this.hook.rotation.z = 0.16 * Math.sin(p.k * 13); if (!me) { if (p.hit < 0) this.potCut = false; this.pot.visible = !this.potCut; } else this.pot.visible = false; } else this.hook.visible = false;
    if (me && p.k > -0.1) A.set(p.x, p.y, p.z); else if (pushed) A.set(pushed.x, pushed.y - BOX[pushed.piece][1] - 0.35, pushed.z); else if (v.part === 2) A.set(-side * 3.3, 1.75 + 0.15 * Math.sin(t), -3.6); else A.set(-side * 3.2, 2.45, -4.4);
    const jump = me && Math.abs(at.x - A.x) > 1.5; if (jump) at.copy(A); else at.lerp(A, 1 - Math.exp(-dt * (me ? 30 : pushed ? 14 : 4))); const r = this.helper.root; r.position.copy(at); r.rotation.set(0, me ? 0 : lerp(0, side * 0.55, 1), me ? this.hook.rotation.z : 0);
    if (this.ear) this.ear.scale.setScalar(this.earGone > 0.35 ? 0.001 : 1 - clamp01(this.earGone / 0.35)); this.helper.update(t, dt, this.talk > 0, this.sad > 0 || (me && p.hit < 0) ? 'worried' : this.joy > 0 ? 'happy' : 'calm');
  }
  /** Every shader and picture once, before the game. */
  warm(on: boolean) { this.hook.visible = this.pot.visible = on; }
}
