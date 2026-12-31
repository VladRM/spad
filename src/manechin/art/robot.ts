/**
 * The training robot that ran wild (blender/manechin_robot.py): one wheel on a turntable, a barrel that turns, four arms on two rails, a face behind dark glass. Everything he does is read from the view.
 * His head always looks at the hero, whatever the barrel does. An arm is a chain (upper arm, forearm or junk, fist) hung on its shoulder by a spring: what is missing in length, the spring gives.
 * Space of `rig`: his axis is x = z = 0, the floor under his wheel y = 0. Angles of arms run round that axis, 0 towards the hero, + to the right of the picture.
 */
import { BufferAttribute, Color, Euler, Group, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, TubeGeometry, Curve, Vector3, type MeshStandardMaterial, type Object3D } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, material, springy } from '../../comun/load.ts';
import { REACH, ROBOT_Z, TIME } from '../tuning.ts';
import type { ArmView, DummyEvent, DummyView, Junk, Piece } from '../types.ts';

const RAD = Math.PI / 180, TAU = Math.PI * 2, LIFT = 0.42, ROLL = 2.55, LONG: Record<Junk, number> = { broom: 2.75, umbrella: 2.9, pan: 2.45 }, ROW = [2.05, 2.98], UP = new Vector3(0, 1, 0);
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3(), M = new Matrix4(), Q = new Quaternion(), E = new Euler();
/** Shares of the way of a sweep: 72 degrees in front of the hero 0.4 s before the touch, at him at 0, fastest there. */
const SIDE = 72, sweepAngle = (left: number) => SIDE * (1 - (1 - clamp01(left / 0.4)) ** 1.5), SPEED = 270;

interface Arm { id: number; phi: number; r: number; y: number; at: number; pole: number; socket: Object3D; spring: Mesh; piece: Record<Piece, Object3D>; pop: ReturnType<typeof springy>; tip: Vector3; shoulder: Vector3; joint: Vector3; open: number; flat: number; /** materials of its own, so that the arm that comes glows */ skin: MeshStandardMaterial[]; heat: number }
interface Loose { o: Object3D; v: Vector3; spin: Vector3; low: number; rest: number; still: boolean; side: number }

/** Eyes of light behind the glass. */
function makeFace() {
  const u = { slant: { value: 1 }, open: { value: 0 }, wide: { value: 1 }, happy: { value: 0 }, dizzy: { value: 0 }, line: { value: 0 }, look: { value: [0, 0] }, time: { value: 0 }, power: { value: 1 }, mouth: { value: 0 } };
  const g = new SphereGeometry(1, 28, 16, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.72, 1.3), m = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: u,
    vertexShader: 'varying vec2 p; void main() { p = vec2(uv.x * 2. - 1., uv.y * 2. - 1.) * vec2(1.12, .66); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float slant, open, wide, happy, dizzy, line, time, power, mouth; uniform vec2 look;
      void main() { float s = p.x < 0. ? -1. : 1.; vec2 q = p - vec2(s * .47, .02) - look * vec2(.12, .08); q.x *= s; float aa = fwidth(p.x) * 1.4;
        float e = length(q / vec2(.31 * wide, max(.02, .30 * wide * open))) - 1.; e *= .26; float cut = q.y - (.10 - .16 * slant + q.x * slant * .85) - (1. - slant) * .5; float eye = max(e, cut);
        eye = mix(eye, max(abs(length(q - vec2(0., -.13)) - .25) - .055, -.05 - q.y), step(.5, happy)); float a = atan(q.y, q.x), r = length(q); eye = mix(eye, max(abs(fract(r * 7. - a / 6.2832 + time * 1.6) - .5) / 7. - .032, r - .29), step(.5, dizzy)); eye = mix(eye, max(abs(q.y) - .022, abs(q.x) - .24), step(.5, line));
        float o = max(abs(length((p - vec2(look.x * .1, -.46)) / vec2(1.5, 1.)) - .09 * mouth) - .03, -mouth * 9. + .01); float d = min(eye, mouth > .05 ? o : 9.);
        float on = smoothstep(aa, -aa, d), glow = exp(-max(0., d) * 9.) * .55; vec3 c = mix(vec3(1., .70, .08), vec3(1., .93, .45), smoothstep(0., -.10, d)); float edge = smoothstep(1.12, .9, abs(p.x)) * smoothstep(.66, .5, abs(p.y));
        gl_FragColor = vec4(mix(vec3(1., .5, .05), c, on), max(on, glow * edge) * power); }` })); m.scale.set(0.852, 0.512, 0.792); m.renderOrder = 3; return { mesh: m, u };
}
/** His gloves are red: nothing else that stands at the sides is, so a hand is seen at once. */
function redden(o: Object3D) {
  const done = new Map<unknown, unknown>(), red = new Color('#E2321F'); o.traverse((x) => { const m = x as Mesh, old = m.geometry?.attributes.color; if (!old) return; let g = done.get(m.geometry) as Mesh['geometry'] | undefined; if (!g) { g = m.geometry.clone(); const c = new Float32Array(old.count * 3); for (let i = 0; i < old.count; i++) { const p = [old.getX(i), old.getY(i), old.getZ(i)], hi = Math.max(...p), lo = Math.min(...p), pale = hi > 0.3 && (hi - lo) / hi < 0.4; [red.r, red.g, red.b].forEach((v, j) => { c[i * 3 + j] = pale ? v * (0.45 + 0.75 * hi) : p[j]!; }); } g.setAttribute('color', new BufferAttribute(c, 3)); done.set(m.geometry, g); } m.geometry = g; });
}
class Helix extends Curve<Vector3> { override getPoint(t: number, out = new Vector3()) { const a = t * TAU * 7; return out.set(t, 0.17 * Math.cos(a), 0.17 * Math.sin(a)); } }

export class Robot {
  readonly root = new Group(); readonly rig = new Group(); /** what lies about, in the space of the world */ readonly floor = new Group();
  private readonly arms: Arm[]; private readonly loose: Loose[] = []; private readonly face = makeFace(); private readonly tilt = new Group(); private readonly body: Object3D; private readonly head: Object3D; private readonly wheel: Object3D; private readonly disc: Object3D; private readonly lights: Object3D; private readonly stub: Object3D; private readonly nut: Object3D;
  private yaw = 0; private spin = 0; private z = 0; private t = 0; private look = 0; private since = 99; private shock = 0; private laugh = 0; private off = 0; private twist = springy(0, 90, 7); private duckY = springy(0, 140, 8); private lean = springy(0, 60, 5); private stubK = 0; private readonly hidden = new Map<string, boolean>(); private readonly dropped = new Set<string>(); private blink = 2;
  /** how far to the side he reels at the end, so that the sword of the cheering hero does not cross his face */ away = -0.9; private aside = 0; private busy = 0;
  /** degrees by which the barrel turns in a second */ whirl = 0;
  private constructor(m: Awaited<ReturnType<typeof loadModel>>) {
    const take = (n: string) => { const o = m.part(n); o.removeFromParent(); o.position.set(0, 0, 0); return o; };
    this.disc = take('disc'); this.lights = take('lights'); this.disc.add(this.lights); this.disc.position.set(0, LIFT, ROBOT_Z); this.root.add(this.disc, this.rig, this.floor);
    const shop = Object.fromEntries(['socket', 'upper', 'fore', 'glove', 'broom', 'umbrella', 'pan', 'stub', 'nut'].map((n) => [n, take(n)])) as Record<string, Object3D>; for (const n of ['piston', 'rod', 'case']) take(n);
    redden(shop.glove!); this.wheel = m.part('wheel'); this.body = m.part('body'); this.head = m.part('head'); this.rig.add(this.tilt); this.tilt.add(m.root); this.face.mesh.position.set(0, 0.56, 0.17); this.head.add(this.face.mesh);
    const g = new TubeGeometry(new Helix(), 150, 0.032, 5), n = g.attributes.position.count, col = new Float32Array(n * 3).fill(0.42); g.setAttribute('color', new BufferAttribute(col, 3));
    this.arms = [0, 1, 2, 3].map((id) => {
      const socket = shop.socket!.clone(), spring = new Mesh(g, material('metal')); spring.castShadow = true; const piece = Object.fromEntries((['glove', 'fore', 'upper', 'broom', 'umbrella', 'pan'] as Piece[]).map((k) => [k, shop[k]!.clone()])) as Record<Piece, Object3D>; this.tilt.add(socket, spring, ...Object.values(piece));
      const own = new Map<unknown, MeshStandardMaterial>(); for (const o of Object.values(piece)) o.traverse((x) => { const q = x as Mesh; if (!q.isMesh || Array.isArray(q.material)) return; let c = own.get(q.material); if (!c) own.set(q.material, c = (q.material as MeshStandardMaterial).clone()); q.material = c; });
      return { skin: [...own.values()].filter((c) => !!c.emissive), heat: 0, id, phi: 90, r: 3.5, y: 2, at: 90, pole: 1, socket, spring, piece, pop: springy(1, 160, 9), tip: new Vector3(), shoulder: new Vector3(), joint: new Vector3(), open: 0, flat: 1 };
    });
    this.stub = shop.stub!; this.nut = shop.nut!; this.tilt.add(this.stub); this.stub.visible = false; this.reset();
  }
  static async make() { return new Robot(await loadModel('manechin/robot')); }
  reset() {
    for (const l of this.loose) l.o.removeFromParent(); this.loose.length = 0; this.dropped.clear(); for (const n of ['target', 'panel_0', 'panel_1', 'panel_2', 'panel_3']) { const o = this.part(n); if (o) o.visible = true; } const c = this.part('crest'); if (c) c.visible = true;
    for (const a of this.arms) { a.phi = a.at = a.id === 0 || a.id === 3 ? 95 : 265; a.r = 5; a.y = 2; a.heat = 0; a.pop = springy(1, 160, 9); } this.yaw = this.spin = this.z = this.off = this.aside = this.busy = this.shock = this.laugh = this.stubK = 0; this.since = 99; this.stub.visible = false; this.hidden.clear();
  }
  /** After a retry the pieces stay where they fell; only he collects himself. */
  again() { this.shock = 0; this.laugh = 1.2; }
  private part(n: string): Object3D | undefined { return this.body.getObjectByName(n) ?? this.head.getObjectByName(n); }

  onEvent(e: DummyEvent, v: DummyView) {
    if (e.type === 'tear') { const a = this.arms[e.arm]!; for (const p of e.pieces) this.fling(a.piece[p], e.degrees, a.tip.x, p); this.shock = e.last ? 1.5 : 0.9; this.twist.kick(-Math.sign(a.tip.x || 1) * (e.last ? 9 : 5)); this.lean.kick(e.last ? -3.2 : -1.8); for (let i = 0; i < 2; i++) this.nuts(a.joint); }
    else if (e.type === 'junk') { this.arms[e.arm]!.pop = springy(0, 150, 8); this.duckY.kick(1.6); this.laugh = 0.8; }
    else if (e.type === 'stuck') { this.shock = 0.8; this.twist.kick(this.arms[e.arm]!.tip.x > 0 ? 4 : -4); } else if (e.type === 'free' || e.type === 'hurt') this.laugh = 1.3;
    else if (e.type === 'crack') { const n = ['target', 'panel_0', 'panel_2', 'panel_1', 'panel_3', 'crest'][e.nth - 1]!, o = this.part(n); this.shock = 0.35; this.lean.kick(-4); this.twist.kick(e.degrees > -90 && e.degrees < 90 ? 5 : -5); if (o?.visible) { this.fling(o, e.degrees, (Math.random() - 0.5) * 2, 'part'); o.visible = false; } this.nuts(this.point('belly', D)); }
    else if (e.type === 'warn' && e.arm !== null) { this.lean.kick(0.7); } else if (e.type === 'friend') { this.duckY.kick(5); } void v;
  }
  /** A copy of what came off flies away and stays. */
  private fling(src: Object3D, degrees: number, x: number, kind: Piece | 'part') {
    src.updateWorldMatrix(true, true); const o = src.clone(); o.visible = true; src.matrixWorld.decompose(o.position, o.quaternion, o.scale); this.floor.add(o); o.traverse((y) => { const q = y as Mesh; if (q.isMesh && !Array.isArray(q.material) && (q.material as MeshStandardMaterial).emissiveIntensity && armPiece(kind)) { q.material = (q.material as MeshStandardMaterial).clone(); (q.material as MeshStandardMaterial).emissiveIntensity = 0; } }); const c = Math.cos(degrees * RAD), s = Math.sin(degrees * RAD), side = Math.abs(c) > 0.35 ? Math.sign(c) : Math.sign(x || 1), k = Math.random();
    this.loose.push({ o, side, v: new Vector3(side * (4.6 + 2.6 * k), 5.4 + 2 * Math.max(0, s) + k, -2.4 - 2.4 * Math.random()), spin: new Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, -side * (7 + 4 * k)), low: kind === 'glove' ? 0.42 : kind === 'pan' ? 0.12 : kind === 'umbrella' ? 0.62 : kind === 'part' ? 0.12 : 0.3, rest: 0, still: false }); if (this.loose.length > 34) this.loose.shift()!.o.removeFromParent();
  }
  private nuts(at: Vector3) { const o = this.nut.clone(); o.position.copy(at); this.floor.add(o); const side = Math.random() < 0.5 ? -1 : 1; this.loose.push({ o, side, v: new Vector3(side * (2 + 4 * Math.random()), 4 + 3 * Math.random(), 2 * Math.random() - 1), spin: new Vector3(9, 3, 7), low: 0.09, rest: 0, still: false }); }
  private fall(dt: number) {
    for (const l of this.loose) {
      if (l.still) continue; const p = l.o.position; l.v.y -= 17 * dt; p.addScaledVector(l.v, dt); Q.setFromEuler(E.set(l.spin.x * dt, l.spin.y * dt, l.spin.z * dt)); l.o.quaternion.premultiply(Q); const wall = p.z < -8 ? 6.5 : 7.6; if (Math.abs(p.x) > wall) { p.x = Math.sign(p.x) * wall; l.v.x *= -0.3; } if (p.z < -11) { p.z = -11; l.v.z *= -0.4; }
      if (p.y < l.low) { p.y = l.low; l.v.y = Math.abs(l.v.y) > 1.6 ? -l.v.y * 0.36 : 0; l.v.x *= 0.7; l.v.z *= 0.7; l.spin.multiplyScalar(0.45); l.rest++; if (Math.abs(p.x) < 3.2 && l.rest > 1) l.v.x += l.side * 1.6; }
      // it comes to lie along the floor
      if (l.rest > 1) { X.set(1, 0, 0).applyQuaternion(l.o.quaternion); D.copy(X).setY(0).normalize(); Q.setFromUnitVectors(X, D); const k = 1 - Math.exp(-dt * 9); l.o.quaternion.premultiply(new Quaternion().slerp(Q, k)); if (l.rest > 3 && l.v.lengthSq() < 0.05 && Math.abs(X.y) < 0.03) l.still = true; }
    }
  }

  update(v: DummyView, t: number, dt: number) {
    const s = v.scene, bare = s === 'bare', stop = s === 'stop', friend = s === 'friend', whirl = v.robot.whirl; this.t = t; this.shock = Math.max(0, this.shock - dt); this.laugh = Math.max(0, this.laugh - dt);
    // ── where he stands, how the barrel turns
    this.whirl = damp(this.whirl, whirl * (bare ? 760 : 330), 4, dt); this.spin -= this.whirl * dt; this.z = v.robot.z; const moved = ease(this.z), off = clamp01((moved * ROLL - 2.6) / 0.3 + 1) * (moved > 0.85 ? 1 : 0);
    this.off = damp(this.off, off, 14, dt); this.aside = damp(this.aside, stop || friend ? 1 : 0, 2.2, dt); this.rig.position.set(this.away * this.aside, LIFT + 0.02 - this.off * 0, ROBOT_Z + moved * ROLL);
    const arm = v.arms.filter((a) => a.act === 'warn' || a.act === 'sweep' || a.act === 'stuck').sort((a, b) => a.left - b.left)[0], at = arm ? this.arms[arm.id]! : null; this.busy = damp(this.busy, arm || v.piston.act === 'warn' ? 1 : 0, 5, dt); const signed = at ? wrap(at.phi) : 0;
    const turned = whirl > 0.02 || bare ? 0 : at ? signed * 0.42 : 5 * Math.sin(t * 1.1); this.yaw = damp(this.yaw, turned, at && arm!.act === 'sweep' ? 20 : 7, dt); if (whirl < 0.02) this.spin = damp(this.spin, Math.round(this.spin / 360) * 360, 5, dt); const twist = this.twist.to(0, dt), wake = s === 'intro' && v.part === 0 ? ease((v.sceneSince - 0.5) / 0.5) : 1;
    this.body.rotation.y = (this.yaw + this.spin) * RAD + twist * 0.12; for (const n of ['rail_lo', 'rail_hi']) this.tilt.getObjectByName(n)!.rotation.y = this.body.rotation.y * 0.8;
    // a top that runs out: it reels wider and wider, then it stands
    const reel = bare ? 0.05 : stop ? 0.05 + 0.2 * bump(v.sceneSince / TIME.stop) : 0, slump = stop ? ease((v.sceneSince - 1) / 0.6) : friend ? 1 - ease(v.sceneSince / 0.5) : 0, a = t * (stop ? 5.5 : 9), breath = Math.sin(t * 2.6);
    this.tilt.rotation.set(reel * Math.cos(a) + this.lean.to(0, dt) * 0.05 + slump * 0.13 + (at && arm!.act === 'warn' ? 0.035 : 0), 0, reel * Math.sin(a) - signed * RAD * (arm?.act === 'sweep' ? 0.10 : 0.05)); this.tilt.position.y = this.duckY.to(0, dt) * 0.12 + 0.02 * breath - (1 - wake) * 0.12;
    this.wheel.rotation.x = moved * 3.4 + (bare ? Math.sin(t * 20) * 0.04 : 0); this.wheel.rotation.y = this.body.rotation.y * 0.35;
    // ── the turntable
    this.disc.rotation.y = (this.spin * 0.35 + this.yaw * 0.3) * RAD;
    // ── the head: always at the hero
    const h = this.head, dizzy = bare && v.sceneSince > 1.2 || stop; this.look = damp(this.look, at && (arm!.act === 'stuck') ? clampTo(signed * 1.3, 26) : -v.hero.x * 7, 9, dt); h.rotation.set((1 - wake) * 0.32 + slump * 0.38 + 0.03 * breath + (this.laugh ? 0.09 * Math.sin(t * 22) * Math.min(1, this.laugh * 2) : 0), this.look * RAD + (dizzy ? 0.3 * Math.sin(t * 5) : 0), (dizzy ? 0.16 * Math.sin(t * 6.3) : 0) + (this.shock ? 0.05 * Math.sin(t * 44) : 0) + (friend ? 0.13 * Math.sin(t * 3.2) : 0));
    this.head.position.y = 3.66 + (this.shock ? 0.16 * bump(Math.min(1, this.shock / 0.9)) : 0) + this.duckY.x * 0.1;
    this.expression(v, dt, wake, slump); for (const x of v.arms) this.arm(this.arms[x.id]!, x, v, t, dt, whirl);
    // the little hand that says hello
    const out = friend ? ease((v.sceneSince - 0.9) / 0.35) : 0; this.stub.visible = out > 0.01; if (this.stub.visible) { const k = this.arms[3]!; this.stub.position.copy(k.shoulder); A.set(0.75, 0.9 + 0.12 * Math.sin(t * 11), 0.45).normalize(); this.along(this.stub, A, UP); this.stub.scale.set(out * (1 + 0.12 * Math.sin(t * 11)), 1.25, 1.25); this.stub.rotateZ(0.35 * Math.sin(t * 11)); }
    this.root.updateMatrixWorld(true); this.fall(dt);
  }
  private expression(v: DummyView, dt: number, wake: number, slump: number) {
    const u = this.face.u, s = v.scene, friend = s === 'friend' && v.sceneSince > 0.45, dizzy = s === 'bare' && v.sceneSince > 1.2 || s === 'stop' && v.sceneSince < 1.1, off = s === 'stop' && v.sceneSince >= 1.1 || s === 'friend' && !friend || wake < 0.5, shock = this.shock > 0 && !friend, laugh = this.laugh > 0 && !shock || v.state === 'lost'; if ((this.blink -= dt) < 0) this.blink = 2 + 3 * Math.random();
    u.time.value = this.t; u.dizzy.value = dizzy ? 1 : 0; u.line.value = off ? 1 : 0; u.happy.value = friend || laugh ? 1 : 0; const k = 1 - Math.exp(-dt * 22); u.slant.value += ((shock ? 0 : 1) - u.slant.value) * k; u.open.value += ((this.blink < 0.1 ? 0.08 : 1) - u.open.value) * k; u.wide.value += ((shock ? 1.12 : 1) - u.wide.value) * k; u.mouth.value += ((shock ? 1 : 0) - u.mouth.value) * k; u.look.value = [this.look / 26, shock ? -0.5 : -0.35]; u.power.value = off ? 0.55 + 0.4 * Math.sin(this.t * 31) * (Math.sin(this.t * 7) > 0 ? 1 : 0) : 1 - slump * 0.3;
  }
  /** Turns o (which points along +x) to `dir`, its y as near `up` as it can. */
  private along(o: Object3D, dir: Vector3, up: Vector3) { X.copy(dir).normalize(); Z.crossVectors(X, up); if (Z.lengthSq() < 1e-5) Z.set(0, 0, 1); Z.normalize(); Y.crossVectors(Z, X); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
  private arm(a: Arm, x: ArmView, v: DummyView, t: number, dt: number, whirl: number) {
    const alive = v.scene !== 'intro' || v.part !== 0 ? 1 : ease((v.sceneSince - 0.7) / 0.5), side = x.side, row = x.row, whole = x.has.upper || !!x.junk, rest = side * (row ? 80 : 84) + 4 * Math.sin(t * 1.4 + x.id * 1.7), left = x.left;
    // ── where its end should be: angle, distance, height
    let phi = rest, r = 5.6, y = (row ? 4.05 : 1.75) + 0.09 * Math.sin(t * 1.9 + x.id), rate = 9, exact = false, spin = false, pole = row ? 1 : -1;
    if (!alive) { r = 2.2; y = row ? 1.9 : 0.8; } else if (alive < 1) { r = lerp(2.2, r, alive); y = lerp(row ? 1.9 : 0.8, y, alive); }
    if (v.part === 2 && whirl > 0.02 && (x.act === 'idle' || x.act === 'back')) { phi = rest + this.spin * 0.7; r = 3.0; y = row ? 3.7 : 3.15; spin = true; }
    if (v.scene === 'intro' && alive >= 1) { r -= 0.9 * bump((v.sceneSince - 1) / 0.9); y += (row ? 0.5 : 0.1) * bump((v.sceneSince - 1) / 0.9); }
    // the others make room: whatever is stretched out is what comes
    if (!spin && alive >= 1 && (x.act === 'idle' || x.act === 'back')) { r = lerp(r, 3.5, this.busy); y = lerp(y, row ? 4.5 : 2.3, this.busy); phi = lerp(phi, side * 112, this.busy); }
    const lift = x.ask === 'low' ? 0.4 : 1.82;
    if (x.act === 'warn') { const all = x.since + left - 0.4, k = clamp01(x.since / Math.max(0.2, all)), shake = 0.8 * k * Math.sin(t * 47 + x.id); phi = x.from * (lerp(104, SIDE, ease(k)) + shake); r = lerp(4.9, REACH, k); y = x.ask === 'low' ? lift + 0.03 * Math.sin(t * 31) : lift + 0.62 * bump(0.25 + 0.75 * k) + 0.02 * Math.sin(t * 40); pole = x.ask === 'low' ? 1 : 0.2; rate = 11; }
    else if (x.act === 'sweep' && left > 0) { phi = x.from * sweepAngle(left); r = REACH; y = lift; exact = true; pole = x.ask === 'low' ? 1 : 0.2; }
    else if (x.act === 'sweep' || x.act === 'stuck') {
      const p = -left; exact = true; pole = 0.7; if (x.jams) { phi = -x.from * (15 * (1 - Math.exp(-12 * p)) + 20 * Math.exp(-7 * p) * Math.sin(9 * p) + (x.act === 'stuck' ? 0.7 * Math.sin(t * 38) * (0.4 + 0.6 * bump((t * 1.1) % 1)) : 0)); const k = ease(p / 0.35); r = lerp(REACH, 4.75, k); y = lerp(lift, 1.2, k) + (x.act === 'stuck' ? 0.03 * Math.sin(t * 33) : 0); }
      else { const q = Math.min(p, 0.6); phi = -x.from * (SPEED * q - SPEED / 1.2 * q * q); r = REACH; y = lift; }
    }
    // ── there: always round his back, never past the hero, unless it sweeps
    if (exact) { const k = x.act === 'sweep' && x.since < 0.09 ? 1 - Math.exp(-dt * 45) : 1; a.phi += near(phi - a.phi) * k; a.r += (r - a.r) * k; a.y += (y - a.y) * k; }
    else if (spin) { a.phi += near(phi - a.phi) * (1 - Math.exp(-dt * 7)); a.r = damp(a.r, r, 6, dt); a.y = damp(a.y, y, 6, dt); }
    else { a.phi = damp(round(a.phi), round(phi), rate, dt); a.r = damp(a.r, r, rate, dt); a.y = damp(a.y, y, rate, dt); }
    a.at = a.phi + clampTo(near(a.at - a.phi), 34); a.at += near(a.phi - a.at) * (1 - Math.exp(-dt * (exact ? 16 : 9))); a.pole = damp(a.pole, pole, 8, dt);
    a.heat = damp(a.heat, x.act === 'warn' ? 0.75 + 0.25 * Math.sin(t * 9) : x.act === 'sweep' && left > -0.1 ? 1.2 : 0, 10, dt); for (const m of a.skin) { m.emissive.setRGB(1, 0.2, 0.02); m.emissiveIntensity = 0.2 * a.heat; }
    // ── the chain
    const S = a.shoulder.set(Math.sin(a.at * RAD) * 1.42, ROW[row]!, Math.cos(a.at * RAD) * 1.42), G = B.set(Math.sin(a.phi * RAD) * a.r, a.y - LIFT, Math.cos(a.phi * RAD) * a.r); X.set(Math.sin(a.at * RAD), 0, Math.cos(a.at * RAD)); a.socket.position.copy(S); this.along(a.socket, D.copy(X), UP);
    const P = a.piece, pop = clamp01(a.pop.to(1, dt) * 1.0); for (const k in P) P[k as Piece].visible = false; P.upper.visible = x.has.upper; P.fore.visible = x.has.fore; P.glove.visible = x.has.glove; if (x.junk) P[x.junk].visible = true; a.spring.visible = false; a.tip.copy(S); a.joint.copy(S); if (!whole) { this.tilt.localToWorld(a.tip); this.tilt.localToWorld(a.joint); return; }
    const l1 = x.has.upper ? 2 : 0, second = x.has.fore ? P.fore : x.junk ? P[x.junk] : null, l2 = x.has.fore ? 2 + (x.has.glove ? 0.7 : 0.1) : x.junk ? LONG[x.junk] : 0, both = l1 + l2, way = C.subVectors(G, S), far = way.length(); way.normalize();
    let base = 0; if (l1 && l2) { if (far > both * 0.985) base = far - both * 0.985; } else base = Math.max(0, far - both); base = Math.max(base, 0.12); const O = a.joint.copy(S).addScaledVector(way, base), d = Math.max(0.05, far - base);
    if (base > 0.2) { a.spring.visible = true; a.spring.position.copy(S); this.along(a.spring, way, UP); a.spring.scale.set(base + 0.1, 1, 1); }
    // two bones: the elbow goes to the side of the pole
    let e1 = way, e2 = way; if (l1 && l2 && d < both * 0.999) { const c = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), s = Math.sqrt(1 - c * c); D.set(X.x * 0.35, a.pole, X.z * 0.35).addScaledVector(way, -D.dot(way)).normalize(); e1 = A.copy(way).multiplyScalar(c).addScaledVector(D, s).normalize().clone(); D.copy(O).addScaledVector(e1, l1); e2 = G.clone().sub(D).normalize(); }
    const J = D.copy(O).addScaledVector(e1, l1); if (l1) { P.upper.position.copy(O); this.along(P.upper, e1, UP); }
    if (second) {
      second.position.copy(J); this.along(second, e2, UP); if (x.has.glove) { P.glove.position.copy(J).addScaledVector(e2, 2.12); P.glove.quaternion.copy(second.quaternion); P.glove.rotateX(x.act === 'sweep' || x.act === 'warn' ? (x.from > 0 ? 0 : Math.PI) : side > 0 ? 0 : Math.PI); }
      if (x.junk) { const stuck = x.act === 'stuck'; a.open = damp(a.open, stuck || x.act === 'idle' && v.scene === 'intro' ? 1 : 0, stuck ? 18 : 9, dt); if (x.junk === 'umbrella') second.scale.set(1, lerp(0.36, 1, a.open), lerp(0.36, 1, a.open)); if (x.junk === 'pan') second.rotateX((1 - a.open) * Math.PI / 2 + a.open * 0.2); if (x.junk === 'broom') second.rotateX(x.act === 'sweep' ? 0 : 0.4 * Math.sin(t * 3)); if (pop < 1) second.scale.multiplyScalar(Math.max(0.05, pop)); else if (x.junk !== 'umbrella') second.scale.setScalar(1); }
    }
    a.tip.copy(J).addScaledVector(e2, l2); if (l1 && !l2) a.tip.copy(J); this.tilt.localToWorld(a.tip); this.tilt.localToWorld(a.joint);
  }
  /** Where the light and the words sit. */
  point(what: 'head' | 'belly' | 'wheel', out: Vector3) { return what === 'head' ? this.head.localToWorld(out.set(0, 0.7, 0.5)) : what === 'belly' ? this.tilt.localToWorld(out.set(0, 2.45, 1.5)) : this.rig.localToWorld(out.set(0, 0.05, 0)); }
  tip(id: number, out: Vector3) { return out.copy(this.arms[id]!.tip); }
  joint(id: number, out: Vector3) { return out.copy(this.arms[id]!.joint); }
  socket(id: number, out: Vector3) { return this.tilt.localToWorld(out.copy(this.arms[id]!.shoulder)); }
}
/** pieces of an arm have a skin of their own, which must not glow on when they lie on the floor */
const armPiece = (kind: Piece | 'part') => kind !== 'part';
const wrap = (a: number) => ((a + 180) % 360 + 360) % 360 - 180, near = wrap, round = (a: number) => (a % 360 + 360) % 360, clampTo = (x: number, m: number) => Math.max(-m, Math.min(m, x));
