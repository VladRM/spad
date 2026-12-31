/** The recruits of the mini-arenas: the guards of src/garzi, smaller, with too big heads; the armoured one is full size in a steel barrel. */
import * as THREE from 'three';
import { Sign, Trail, type Effects, type SignShape } from '../../garzi/effects.ts';
import { blend, clamp, Figure, GOLD, guardPose, LIGHT, LOOK, sinceBlow, smooth, swinging, untilBlow, type Pose } from '../../garzi/figures.ts';
import type { Blow, Kind } from '../../garzi/types.ts';
import type { Recruit, RoadView } from './types.ts';

const SMALL = 0.85, /** a stout body: wider than tall guards are */ STOUT = 1.24, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WHITE = new THREE.Color('#fff'), GOLDEN = new THREE.Color(GOLD), CALM = new THREE.Color('#C9CEDA');
const SIGN: Record<Blow, SignShape | null> = { low: 'floor', high: 'band', spin: 'band', thrust: 'lane', slam: 'lane', heavy: 'lane', quake: 'disc', arrow: null };
/** Their colours in the garrison are too dark for a road at night: body, armour. */
const BRIGHT: Record<Kind, [string, string]> = { lance: ['#17A574', '#5FE3A8'], hammer: ['#6E1B36', '#A92C4C'], bow: ['#8A4FD6', '#C79BFF'] }, CREAM = '#FBEBD0', EYES: Record<Kind, string> = { lance: '#F2FFD8', hammer: '#FFE3D2', bow: '#FFE6FA' };
/** A soft light round the edge, so that a figure comes off the night behind it. */
const rim = (m: THREE.MeshStandardMaterial) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += vec3(.62, .74, 1.) * .75 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.6);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'd-rim'; };
const glow = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
export interface Actor { fig: Figure; size: number; shown: Pose | null; from: Pose | null; key: string; sign: Sign | null; trail: Trail; ghost: number; beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; dart: THREE.Mesh; blob: THREE.Mesh; shell: THREE.Group | null; d: number; total: number; glint: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; gone: boolean; clang: number; /** drawn so much nearer to the hero than the rules have him, and where */ near: number; x: number; z: number }

export class Recruits {
  readonly root = new THREE.Group(); readonly actors = new Map<number, Actor>();
  constructor(private readonly fx: Effects, private readonly blobs: THREE.Material) {}

  private make(g: Recruit): Actor {
    const fig = new Figure(g.kind), size = g.armour ? 1 : SMALL, glint = new THREE.Mesh(this.fx.star, new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false })); glint.renderOrder = 8;
    fig.root.scale.set(size * (g.armour ? 1 : STOUT), size, size); fig.head.scale.setScalar(g.armour ? 1 : 1.5); const chest = (fig.torso.children.find((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh).material; fig.root.traverse((o) => { o.castShadow = false; const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!m?.isMeshStandardMaterial) return; if (!m.onBeforeCompile || m.customProgramCacheKey() !== 'd-rim') rim(m); const c = `#${m.color.getHexString()}`.toUpperCase(), look = LOOK[g.kind]; if (c === look.body) m.color.set(m === chest ? BRIGHT[g.kind][0] : CREAM); else if (c === look.armour) m.color.set(BRIGHT[g.kind][1]); else if (m.color.r + m.color.g + m.color.b < 0.12) m.color.set('#4A4170'); }); let shell: THREE.Group | null = null;
    // big round eyes in front of the visor
    if (!g.armour) for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 9), glow('#FFFFFF')), dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), glow('#1B2145')); eye.position.set(s * 0.066, 0.04, 0.15); dot.position.set(-s * 0.012, -0.004, 0.045); eye.add(dot); fig.head.add(eye); }
    if (g.armour) {
      // a steel barrel with hoops and bolts: nobody thinks that a sword goes through it
      shell = new THREE.Group(); const steel = new THREE.MeshStandardMaterial({ color: '#AEB9DE', roughness: 0.28, metalness: 0.35, side: THREE.DoubleSide }), hoop = new THREE.MeshStandardMaterial({ color: '#5F6A9C', roughness: 0.4 });
      for (const s of [0, 1]) { const half = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 12, s * Math.PI - Math.PI / 2, Math.PI), steel); half.scale.set(1.0, 0.86, 0.92); half.name = 'half'; shell.add(half); }
      for (const y of [-0.3, 0.05, 0.4]) { const r = Math.sqrt(0.64 - (y / 0.86) ** 2) * 1.02, h = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 28).rotateX(Math.PI / 2), hoop); h.scale.z = 0.92; h.position.y = y; shell.add(h); }
      const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), hoop, 7), m = new THREE.Matrix4(); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2; bolts.setMatrixAt(i, m.makeTranslation(Math.sin(a) * 0.79, 0.22, Math.cos(a) * 0.73)); } shell.add(bolts); shell.position.set(0, 0.36, 0.02); fig.torso.add(shell);
    }
    const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), this.blobs), beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), glow(GOLD, 0.8)), dart = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.9, 5).rotateX(Math.PI / 2), glow(GOLD)), trail = new Trail(GOLD);
    const a: Actor = { fig, size, shown: null, from: null, key: '', sign: null, trail, ghost: 9, beam, dart, blob, shell, d: 3, total: 1, glint, gone: false, clang: 9, near: 0, x: g.x, z: g.z }; beam.visible = dart.visible = glint.visible = false; this.root.add(fig.root, blob, beam, dart, glint, trail.mesh); this.actors.set(g.id, a); return a;
  }
  private drop(id: number) { const a = this.actors.get(id)!; this.root.remove(a.fig.root, a.blob, a.beam, a.dart, a.glint, a.trail.mesh); if (a.sign) this.root.remove(a.sign.mesh); a.fig.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.actors.delete(id); }
  reset() { for (const id of [...this.actors.keys()]) this.drop(id); }

  update(v: RoadView, dt: number, cam: THREE.Camera) {
    for (const id of [...this.actors.keys()]) if (!v.recruits.some((g) => g.id === id)) this.drop(id);
    for (const g of v.recruits) this.one(g, v, dt, cam);
  }
  private one(g: Recruit, v: RoadView, dt: number, cam: THREE.Camera) {
    const a = this.actors.get(g.id) ?? this.make(g), fig = a.fig, h = v.hero; let gx = g.x, gz = g.z; { const d = Math.hypot(h.x - g.x, h.z - g.z), near = g.act === 'enter' || g.act === 'beaten' ? 0 : clamp((d - 1.7) / 1.5) * (g.kind === 'bow' ? 0.8 : g.armour ? 0.1 : 0.3); a.near += (near - a.near) * (1 - Math.exp(-dt * 8)); gx += (h.x - g.x) / d * a.near; gz += (h.z - g.z) / d * a.near; a.x = gx; a.z = gz; a.d = d - a.near; } let y = 0, tumble = 0, roll = 0;
    let p = guardPose(g, v.time); const key = `${g.act}${g.blow}`; if (key !== a.key) { a.from = a.shown; a.key = key; }
    if (g.act === 'enter') {
      // from the top of the gatepost, arms going round, and a landing that is nearly one
      const k = clamp((g.k - 0.08) / 0.67), after = clamp((g.k - 0.75) / 0.25), w = Math.sin(v.time * 22); p.lift = 0; p.squash = 1; y = 2.3 * (1 - k * k) + Math.sin(k * Math.PI) * 1.1;
      if (k < 1) { p.free = [1, 0]; p.handL = [0.75, 1.5 + 0.35 * w, 0.2]; p.footL = [0.4, 0.35 + 0.2 * w, 0.15]; p.footR = [-0.4, 0.35 - 0.2 * w, -0.1]; p.tilt = 0.25 * w; } else { p.squash = 1 - 0.32 * Math.sin(Math.min(1, after * 2) * Math.PI); p.bend += 0.6 * (1 - after) * Math.cos(after * 9); p.tilt = 0.3 * (1 - after) * Math.sin(after * 14); }
    } else if (g.act === 'beaten') { const s = g.since; p = guardPose({ ...g, act: 'hurt', k: 0 }, v.time); y = 9.5 * s - 5 * s * s; tumble = -s * (g.armour ? 6 : 10); roll = s * 3; }
    else if (a.from && g.act !== 'strike' && g.act !== 'after' && g.since < 0.14) p = blend(a.from, p, smooth(g.since / 0.14));
    // clumsy: the helmet is too big, the weapon too heavy
    if (!g.armour && (g.act === 'idle' || g.act === 'warn')) { p.nod += 0.18 * Math.sin(v.time * 5.2); p.tilt += 0.07 * Math.sin(v.time * 3.1); if (g.act === 'warn' && g.k > 0.35 && g.k < 0.75) p.tilt += 0.12 * Math.sin(v.time * 17) * (0.75 - g.k); }
    const since = g.hurt.since / 1000, hit = clamp(1 - since / 0.17); if (hit > 0 && g.act !== 'beaten') p = { ...p, squash: p.squash * (1 - 0.2 * hit), bend: p.bend - 0.5 * hit }; a.clang += dt; if (a.clang < 0.35) p = { ...p, tilt: p.tilt + 0.16 * Math.sin(a.clang * 60) * (1 - a.clang / 0.35) }; a.shown = p;
    a.gone = g.act === 'beaten' && g.since > 0.97; fig.root.visible = !a.gone; fig.root.position.set(gx, y, gz); fig.root.rotation.set(tumble, g.yaw, roll, 'YXZ'); if (fig.bolt) fig.bolt.visible = g.act === 'warn'; fig.pose(p, a.d / a.size); fig.flash(hit > 0.35 ? 1 : hit * 1.6); if (a.shell) a.shell.visible = g.needs > 0;
    a.blob.visible = !a.gone; a.blob.position.set(gx, 0.1, gz); a.blob.scale.setScalar(Math.max(0.05, (g.armour ? 0.85 : 0.6) * (1 - y * 0.13)));
    if (fig.eye) { fig.eye.color.set(EYES[g.kind]); if (g.act === 'warn' && untilBlow(g) < 0.14) fig.eye.color.copy(WHITE); }
    const warn = g.act === 'warn', danger = warn || g.act === 'strike'; fig.glow.color.copy(danger ? GOLDEN : CALM); if (warn) { fig.glow.color.lerpColors(CALM, GOLDEN, smooth(g.since / 0.12)); if (untilBlow(g) < 0.1) fig.glow.color.copy(WHITE); }
    this.sign(a, g, dt); this.sweep(a, g);
    const eye = warn && (g.blow === 'thrust' || g.kind === 'bow'); a.glint.visible = eye; if (eye) { a.glint.position.copy(g.kind === 'bow' ? fig.nock : fig.tip); a.glint.quaternion.copy(cam.quaternion); a.glint.rotateZ(v.time * 2); a.glint.scale.setScalar(0.6 * (0.35 + 0.65 * g.k)); a.glint.material.color.copy(untilBlow(g) < 0.1 ? WHITE : GOLDEN); }
    // the arrow: a line to the chest that fills up, then the arrow itself on the same line
    const line = g.blow === 'arrow' && warn, to = V(h.x, 1.12 + h.y, h.z), fly = g.blow === 'arrow' && g.act === 'strike' && g.left > 0; a.beam.visible = line; a.dart.visible = fly;
    if (line) { const full = fig.nock.distanceTo(to), hot = untilBlow(g) < 0.08, w = hot ? 0.13 : 0.05 + 0.05 * g.k; a.beam.position.copy(fig.nock); a.beam.lookAt(to); a.beam.scale.set(w, w, full * clamp(0.12 + g.k * 0.88)); a.beam.material.color.copy(hot ? WHITE : GOLDEN); }
    if (fly) { a.dart.position.lerpVectors(fig.nock, to, 1 - clamp(g.left / 0.4)); a.dart.lookAt(to); this.fx.burst(a.dart.position, 1, GOLD, null, 0.7, 0.05, 0.3, 0); }
  }
  private sign(a: Actor, g: Recruit, dt: number) {
    const shape = g.blow ? SIGN[g.blow] : null, coming = !!shape && (g.act === 'warn' || (g.act === 'strike' && g.left > 0)); if (g.act === 'warn') a.total = Math.max(0.1, g.since + g.left);
    if (coming && shape) {
      if (!a.sign) { a.sign = new Sign(shape); this.root.add(a.sign.mesh); } const m = a.sign.mesh, d = a.d; m.position.set(a.x, 0.11, a.z); m.rotation.set(0, g.yaw, 0);
      if (shape === 'floor') m.scale.set(d * g.from, 1, d); if (shape === 'band') { m.scale.set(d * g.from, 0.34, d); m.position.y = 1.36; }
      if (shape === 'lane') { const w = g.blow === 'slam' ? 1.6 : 1; m.scale.set(w, 1, d + 0.4); m.position.x += Math.sin(g.yaw) * 0.5; m.position.z += Math.cos(g.yaw) * 0.5; }
      a.sign.set(clamp(1 - g.left / a.total), g.act === 'warn' ? smooth(g.since / 0.14) : 1, g.left < 0.1 ? 1 : 0); a.ghost = 0;
    } else if (a.sign) { a.ghost += dt; a.sign.set(1, a.ghost < 0.22 && (g.act === 'strike' || g.act === 'after') ? clamp(1 - a.ghost / 0.2) : 0, 1); }
  }
  private sweep(a: Actor, g: Recruit) {
    const t = a.trail, B = g.blow, fig = a.fig; if (!B || !SIGN[B] || !(swinging(g) || (sinceBlow(g) >= 0 && sinceBlow(g) < 0.3))) { t.hide(); return; }
    const F = V(Math.sin(g.yaw), 0, Math.cos(g.yaw)), W = B === 'slam' ? V(0, -1, 0) : V(-g.from * F.z, 0, g.from * F.x), mid = V(a.x, B === 'slam' ? 1.5 : fig.tip.y, a.z), to = V().subVectors(fig.tip, mid), fade = clamp((0.3 - sinceBlow(g)) / 0.15);
    if (B === 'thrust') { t.set(V().copy(mid).setY(mid.y - 0.12), F, V(0, 1, 0), 0.09, 0.09, 0.6, Math.hypot(to.x, to.z) + 0.3, fade); return; }
    const from = -Math.PI / 2, head = Math.atan2(to.dot(W), to.dot(F)), r = Math.hypot(to.dot(F), to.dot(W)); t.set(mid, F, W, head, clamp(head - from, 0, 2.6), r * 0.45, r + 0.12, fade);
  }
  /** The barrel bursts. */
  crack(id: number, way: THREE.Vector3) { const a = this.actors.get(id); if (!a?.shell) return; a.shell.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh) { m.updateWorldMatrix(true, false); this.fx.scrap(m, way); } }); a.shell.visible = false; }
}
export { LIGHT };
