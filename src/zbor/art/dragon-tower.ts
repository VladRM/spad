/**
 * Chapter 2: the great dragon as an actor in the tower of the sun. The same body as before (rig, coat, lamps, jet of dragon.ts, always the same size), another way to play it. He is large because he is near, never because he is drawn larger.
 * The rules say what he does (mood, act, k, gulp); where he is follows from the sun and from the side he comes from:
 *   burst, gulp   out of the wall in a third of a second, head three quarters to us, the jaws beside the sun, then over it; they close with `gulp.k`. From below he stands up like a cobra, snout to the sky
 *   jaw           a hit: head thrown aside, eyes shut, the jaws spring open and come back; a tooth or a scale flies; the fewer hits he still needs the more he squints, stars round his head
 *   freed         thrown back, whirls, shakes his head      rage   down along the wall in a wide spiral, out of the way; in the fight he is soon gone through the wall again, to come back through another
 *   swallowed     a glowing lump down the neck, cheeks and belly swell, "oh"; then it wants out: spit, with the jet of dragon-fire.ts
 *   tail          the block of the rules (dragon-toys.ts, Whip); his own tail is then not drawn, there is only one
 *   stuck         tail between two wheels, on the side where the hero is not
 * The frame: the rig has a floor at y = 0 and an "up"; the shaft has neither. So he is computed LOW units higher and unrolled, and `body` carries all of it to where it is seen: w = inverse(body) * world.
 */
import { Color, Euler, type Group, type InstancedMesh, Matrix4, type Mesh, type MeshStandardMaterial, type Object3D, Quaternion, type SkinnedMesh, Vector3, type Vector4 } from 'three';
import { clamp, damp, ease, HUE, lerp, rnd, wrap } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import type { Coat } from '../../pod/art/flyer-coat.ts';
import { beat, live } from '../../pod/art/flyer-poses.ts';
import { I, mirror, N, SCALE, type Pose, type Rig, type Want } from '../../solar/art/dragon-rig.ts';
import type { FlightEvent, FlightView } from '../types.ts';
import { LIFT, type Air } from '../view/part.ts';
import type { Jet } from './dragon-fire.ts';
import { BURSTING, CAUGHT, COBRA, FULL, GRAB, HURL, OUCH, SPIRAL, TAUNT } from './dragon-poses.ts';
import type { Lamps } from './dragon-sun.ts';
import { Chips, Toons, Wheels, Whip } from './dragon-toys.ts';

const AXIS = LIFT + 0.5, LOW = 40, /** his middle over his soles */ MIDDLE = 1.9 * SCALE, HEAD = SCALE * 1.04, NECK = 12, /** from the hinge of the jaw to where the sun sits between the teeth */ DEEP = 2.0, NEAR = 13, /** while the sun is still far he stands no farther than this and lets it come */ WAIT = 9;
const WARM = srgb('#FF9A32'), HOT = srgb('#FF6A1C');
const V = new Vector3(), W = new Vector3(), D = new Vector3(), P = new Vector3(), SUN = new Vector3(), C = new Vector3(), MOUTH = new Vector3(), HEART = new Vector3(), HEADP = new Vector3(), Q = new Quaternion(), Q2 = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), INV = new Matrix4(), ONE = new Color(1, 1, 1), K = new Color();
type Doing = 'off' | 'gulp' | 'thrown' | 'rage' | 'leave' | 'belly' | 'spit' | 'stuck' | 'root';

export class Tower {
  readonly whip = new Whip(); readonly wheels = new Wheels(); readonly chips = new Chips(); readonly toons = new Toons(); on = false;
  private readonly p = new Float64Array(N); private readonly last = new Float64Array(N); private readonly off = new Float64Array(N); private readonly vel = new Float64Array(N); private readonly run = new Float64Array(N); private key = '';
  private readonly want: Want = { x: 0, y: 0, z: 0, yaw: 0, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: false, L: false }, feet: false }, look: new Vector3(), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: () => this.pull, far: 6, y: 0, lift: 0, arch: 0.5 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1.6 };
  private readonly at = new Vector3(); private readonly go = new Vector3(); private yaw = 0; private yawV = 0; private rho = 0; private phase = 0; private pull = 0; private fresh = true;
  private doing: Doing = 'off'; private since = 0; private side: 1 | -1 = 1; private below = false; private burstAt = -9; private phi = 0; private way: 1 | -1 = 1; private flinch = 0; private dizzy = 0; private jaw = 0; private glow = 0; private red = 0; private fat = 0; private bulge = 0; private smoke = 0; private owe = 0; private hung = 0; private wasHot = false; private tooth = false; private omega = 1; private haste = 1.05; private wasZ = NaN; private out = false; private spare = 0;
  private readonly seg: InstancedMesh[] = []; private readonly skins: SkinnedMesh[] = []; private readonly mats: MeshStandardMaterial[] = []; private readonly flame: Mesh; private readonly head: Object3D; private readonly lids: Object3D[]; private readonly fan: Object3D | null;

  constructor(private readonly rig: Rig, private readonly coat: Coat, private readonly body: Group, private readonly lamps: Lamps, private readonly jet: Jet, private readonly hubs: InstancedMesh, private readonly eyes: Object3D[]) {
    let flame: Mesh | null = null; rig.root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const x = m.material as MeshStandardMaterial; if ((m as InstancedMesh).isInstancedMesh && /i_seg/.test(x.name)) this.seg.push(m as InstancedMesh); if ((m as SkinnedMesh).isSkinnedMesh) this.skins.push(m as SkinnedMesh); if (x.name === 'dragon_flame') flame = m; if (x.isMeshStandardMaterial && x.emissive && /dragon_body|_seg|_sleeve|elbow/.test(x.name) && !/metal/.test(x.name) && !this.mats.includes(x)) this.mats.push(x); });
    this.flame = flame!; const n = (k: string) => rig.root.getObjectByName(k)!; this.head = n('head'); this.lids = [n('lid_R'), n('lid_L')]; this.fan = rig.root.getObjectByName('i_fan') ?? null;
  }
  /** Nothing of the tower stays on him: the other chapters have him as he was. */
  leave() {
    if (!this.on) return; this.on = false; this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.body.visible = true; this.head.scale.setScalar(HEAD); for (const e of this.eyes) e.scale.setScalar(1); for (const m of this.mats) m.emissive.setRGB(0, 0, 0); for (const s of this.skins) s.matrixWorldAutoUpdate = true; this.plain(); this.whip.reset(); this.chips.reset(); this.toons.reset(); this.wheels.mesh.visible = false; this.rig.reset();
  }
  reset() { this.leave(); this.doing = 'off'; this.fresh = true; this.key = ''; this.burstAt = -9; this.flinch = this.dizzy = this.jaw = this.glow = this.red = this.fat = this.bulge = this.smoke = this.owe = this.rho = this.phase = this.spare = 0; this.hung = NaN; }
  private plain() { if (!this.wasHot) return; this.wasHot = false; for (const s of this.seg) { for (let i = 0; i < NECK; i++) s.setColorAt(i, ONE); s.instanceColor!.needsUpdate = true; } }

  /** Where the sun is between his teeth: sun.ts knows. */
  private ball(a: Air) { return SUN.copy(a.sun.at); }
  private begin(what: Doing, t: number) { this.doing = what; this.since = t; }

  onEvent(e: FlightEvent, v: FlightView, a: Air) {
    const t = a.t, j = this.rig.jolt, on = v.flyer.speed, s = this.side;
    if (e.type === 'burst') this.break(e.from, v, a);
    else if (e.type === 'jaw') {
      this.flinch = 1; const g = v.gulp, k = g ? 1 - e.needs / Math.max(1, g.of) : 1; this.dizzy = Math.max(this.dizzy, k); if (this.below) { j.hx.hit(0.3 * s, 9 * s); j.hy.hit(-0.5, -12); } else { j.hx.hit(0.5 * s, 14 * s); j.hy.hit(0.25, 8); } j.hroll.hit(0.22 * s, 7 * s); j.nod.hit(-0.12, -4); j.twist.hit(0.05 * s, 1.6 * s); j.roll.hit(0.05 * s, 2 * s); this.rig.flap(4); a.shake(0.3);
      this.rig.mouth(V); a.sparks.burst(V, 22, 13, HUE.cream, 0.1, 0.55, 0.3, 0, on / 13); a.sparks.burst(V, 12, 9, HUE.gold, 0.12, 0.7, 0.4, 0, on / 9); this.tooth = !this.tooth; for (let i = this.tooth ? 1 : 2; i-- > 0;) this.chips.fly(V, this.tooth, s * rnd(1, 5) * (this.below ? -1 : 1), rnd(3, 7), on);
    } else if (e.type === 'freed') { this.begin('thrown', t); this.out = false; this.flinch = 1; this.dizzy = 1; j.hx.hit(0.8 * s, 20 * s); j.hy.hit(0.5, 14); j.hroll.hit(0.4 * s, 10 * s); j.pitch.hit(-0.15, -5); j.tail.hit(0, 12 * s); this.rig.flap(7); a.shake(0.45); this.rig.mouth(V); for (let i = 0; i < 3; i++) this.chips.fly(V, i === 0, s * rnd(-3, 6), rnd(2, 8), on); }
    else if (e.type === 'swallow') { a.shake(0.4); this.rig.mouth(V); a.sparks.burst(V, 26, 11, HUE.gold, 0.12, 0.7, 0.3, 0, on / 11); j.hy.hit(0.2, 6); j.nod.hit(-0.2, -5); }
    else if (e.type === 'spit') { a.shake(0.6); j.hz.hit(0, -7); j.pitch.hit(-0.1, -4); this.rig.flap(-6); }
    else if (e.type === 'stuck') { j.pitch.hit(0.1, 5); this.rig.flap(6); a.shake(0.3); }
  }
  /** Through the wall. Whatever he did before, he now comes from there. */
  private break(from: 'left' | 'right' | 'below', v: FlightView, a: Air) {
    const b = this.ball(a), t = a.t; b.z = Math.min(b.z, v.flyer.z + WAIT); this.below = from === 'below'; this.side = from === 'left' ? 1 : from === 'right' ? -1 : /* not behind the hero */ v.flyer.x > b.x + 0.3 ? -1 : 1; this.burstAt = t; this.begin('gulp', t); this.dizzy = 0; const s = this.side, z = v.flyer.z; this.at.set(this.below ? b.x + s * 6 : s * 21, this.below ? -8 : b.y + 3, b.z - z + 3); this.go.set(this.below ? 0 : -s * 30, this.below ? 40 : 0, 0); this.rho = 0; this.yaw = this.below ? -s * 2.4 : -s * 2.0; this.yawV = 0; this.fresh = true; this.rig.reset(); this.jaw = 0.6;
    if (this.below) V.set(b.x + s * 5, AXIS - 11.6, b.z + 3); else V.set(s * 12, b.y + 1, b.z + 1); a.shake(0.6); a.sparks.burst(V, 26, 17, HUE.gold, 0.13, 0.8, 0.3, this.below ? 0 : -s * 0.6, v.flyer.speed / 17); a.sparks.burst(V, 12, 10, HUE.dust, 0.2, 1, 0.3, this.below ? 0 : -s * 0.6, v.flyer.speed / 10, 14);
  }

  update(v: FlightView, a: Air, dt: number) {
    if (!this.on) { this.on = true; for (const s of this.skins) { s.matrixWorldAutoUpdate = false; s.matrixWorld.identity(); } }
    const f = v.flyer, d = v.dragon, t = a.t, g = v.gulp ?? null, w = this.want, p = this.p, A = this.at, b = this.ball(a); b.z = Math.min(b.z, f.z + WAIT); const r = Math.max(0.6, a.sun.r); this.whip.update(v, a.sun.at, t); this.chips.update(a.sun.at, a.camera.position.z + 1.5, dt);
    // ── what he does
    let now = this.doing; const act = d.act, far = d.z + 14 /* where he is seen hanging: farther down, so that he is whole for more than a second */, fight = v.stretch === 'fight', tail = this.whip.ahead, rooted = d.mood === 'rage' && tail > 1 && tail < 70;
    if (act === 'stuck') { if (now !== 'stuck') { this.side = d.x < 0 ? -1 : 1; this.hung = far; this.fresh = now === 'off' || Math.abs(A.z - far + f.z) > 40; if (this.fresh) A.set(this.side * 8, AXIS + 3, far - f.z); this.begin('stuck', t); if (this.fresh) this.rig.reset(); } this.hung = far; }
    else if (now === 'stuck') { if (this.hung < f.z - 3) this.begin('off', t); }
    else if (act === 'gulp' && (g || now !== 'thrown')) { if (now !== 'gulp') this.break(g?.from ?? (d.side < 0 ? 'left' : 'right'), v, a); }
    else if (act === 'swallowed' || act === 'spit') { const to = act === 'spit' ? 'spit' : 'belly'; if (now !== to) this.begin(to, t); }
    else if (d.mood === 'hurt') { if (now === 'gulp' || now === 'spit' || now === 'belly') this.begin('thrown', t); }
    else if (d.mood === 'gone' || v.stretch === 'dive' || v.stretch === 'rise') { if (now !== 'off' && now !== 'leave') this.begin('leave', t); }
    else if (rooted) { if (now === 'off' || now === 'rage' || now === 'leave') { this.side = this.whip.root.x < 0 ? -1 : 1; this.begin('root', t); A.set(this.side * 17, this.whip.root.y, tail + 3); this.fresh = true; this.rig.reset(); } }
    else if (now === 'root') { if (!(tail > 1)) this.begin('off', t); }
    else if (now === 'off') { if (d.mood === 'rage' && (v.stretch === 'clock' || fight && t - this.since > 1.1 && t - this.burstAt > 1.1 && !this.wall(v, f.z, 60))) { this.begin('rage', t); this.fresh = true; this.rig.reset(); this.phi = this.side > 0 ? 0.6 : 2.5; A.set(9 * Math.cos(this.phi), AXIS + 9 * Math.sin(this.phi), 80); this.rho = this.phi + Math.PI / 2; } }
    else if (now === 'gulp' || now === 'spit') this.begin(now === 'spit' ? 'thrown' : 'rage', t);
    if (this.doing === 'thrown' && (fight ? Math.abs(A.x) > 19.5 : t - this.since > 0.9)) { this.phi = Math.atan2(A.y - AXIS, A.x); this.way = Math.sin(this.phi) * Math.cos(this.phi) > 0 ? 1 : -1; this.begin(fight ? 'off' : 'rage', t); }
    if (this.doing === 'rage' && fight && (t - this.since > 1.2 || this.wall(v, f.z + A.z, 12))) this.begin('leave', t);
    if (this.doing === 'leave' && Math.hypot(A.x, A.y - AXIS) > 19) this.begin('off', t); now = this.doing;
    const x = t - this.since, q = this.fresh, s = this.side; this.body.visible = now !== 'off'; this.wheels.mesh.visible = false; const o = a.dragon;
    if (now === 'off') { this.dizzy = 0; this.toons.update(HEADP, 0, 1, t, dt); this.plain(); this.jet.update(v.beam, MOUTH.set(0, AXIS + 3, f.z + 14), f, a.camera.position.z, f.speed, MOUTH, a.sparks, t, dt); for (let i = 0; i < 6; i++) this.lamps.set(i, HEADP, 0, 0, 0, 0, 0); o.shown = false; o.mouth.copy(MOUTH); o.chest.copy(MOUTH); this.fires(a, 0, t); this.fresh = true; this.wasZ = NaN; return; }

    // ── how: place of his middle, pose, head
    let key: string = now, pose: Pose = GRAB, soft = 0.3, rate = 9, tx = 0, ty = AXIS, tz = 14, turn = 0, whirl = 0, rho = 0, wings = 0.8, tempo = 1, mouthOn = 0, jaw = -1, intake = 0, glow = 0, eyes = 0.3, red = 0, fat = 0, bulge = 0, lump = -9, pinned = false, noTail = !Number.isNaN(tail) && tail < 70, tremble = 0; w.look.copy(a.hero.chest); w.tail.on = damp(w.tail.on, now === 'stuck' ? 1 : 0, q ? 1e3 : 12, dt); w.stiff = 1.6;
    if (now === 'gulp') {
      const age = t - this.burstAt, k = g ? g.k : 0, come = ease(age / 0.34), shut = ease((k - 0.12) / 0.86), fit = 2 * Math.asin(clamp(r * 0.96 / DEEP, 0, 0.72)); mouthOn = 1; pose = this.below ? COBRA : GRAB; key = this.below ? 'cobra' : 'grab'; soft = 0.16; rate = age < 0.5 ? 12 : 8; tempo = 1.1; wings = 0.5; eyes = 0.45 + 0.4 * k; glow = 0.35 + 0.4 * k;
      // the jaws: wide beside it, over it, then down on it
      const over = ease(k / 0.42), gap = (1 - over) * (0.7 + r * 0.75), dart = (this.below ? 6 : 9) * (1 - ease(age / 0.24)); jaw = lerp(1.42, Math.min(1.3, fit + 0.25), over); jaw = lerp(jaw, Math.max(0.55, fit * 0.72), shut) + 0.34 * this.flinch + 0.05 * Math.sin(t * 31) * k; tremble = 0.03 + 0.09 * k;
      const pitch = this.below ? 1.08 : -0.16 + 0.05 * Math.sin(t * 2.2), aim = this.below ? -s * 1.95 : -s * 2.05, up = 0.42 * jaw; this.point(b, aim, pitch, up, jaw, gap + dart, tremble, t); this.tilt = up;
      if (this.below) { tx = b.x + s * 3.8; ty = b.y - 7.3 + 0.6 * come - 0.6 * gap; tz = b.z - f.z + 2.6; turn = -s * 2.7; } else { tx = b.x + s * (6.0 + gap * 0.8); ty = b.y - 0.1; tz = b.z - f.z + 3.4; turn = -s * 2.25; const most = 11; if (tx * s > most) tx = s * most; }
      // every hit drives him back a little
      tx += s * 0.7 * this.flinch;
    } else if (now === 'thrown') {
      const k = ease((x - 0.16) / 0.62), away = fight ? 14 * ease((x - 0.3) / 0.45) : 0; pose = OUCH; key = x < 0.7 || fight ? 'ouch' : 'sore'; if (key === 'sore') { pose = SPIRAL; soft = 0.5; } else soft = 0.07; rate = fight && x > 0.3 ? 9 : 6.5; tx = s * (8.4 + away); ty = AXIS + lerp(this.below ? -2.5 : 1, this.below && fight ? 0 : 3.2, k); tz = lerp(b.z - f.z + 1, 13, ease(x / 0.6)); turn = -s * lerp(2.3, 0.2, fight ? 0 : ease((x - 0.6) / 0.4)); whirl = -s * Math.PI * 2 * k; rho = s * 0.6 * Math.sin(Math.PI * k); jaw = lerp(1.38, 0.8, ease((x - 0.5) / 0.4)); wings = 1.1; tempo = 1.5; bulge = 0.5 * (1 - k);
      if (away > 5 && !this.out) { this.out = true; V.set(s * 12.2, A.y, f.z + A.z); a.sparks.burst(V, 20, 12, HUE.dust, 0.22, 0.9, 0.3, -s * 0.6, f.speed / 12, 12); a.sparks.burst(V, 14, 14, HUE.gold, 0.12, 0.7, 0.3, -s * 0.6, f.speed / 14); a.shake(0.3); }
    } else if (now === 'rage' || now === 'leave') {
      this.steer(v, f.z + A.z); this.omega = damp(this.omega, now === 'leave' ? 0.4 * this.way : this.way * this.haste, 5, dt); this.phi += dt * this.omega; const c = Math.cos(this.phi), n = Math.sin(this.phi), out = now === 'leave' ? 14 * ease((x - 0.12) / 0.5) : 0, R = 8.9 + out; pose = SPIRAL; key = 'spiral'; soft = 0.35; rate = now === 'leave' ? 9 : 6; tx = R * c; ty = AXIS + R * n; tz = (fight ? 14.5 : 25) /* among the wheels well ahead, so that he never hides the next gap */ + 1.5 * Math.sin(t * 1.3); rho = this.phi + Math.PI / 2; turn = 0.15 * this.way; wings = 0.42; tempo = 1.6; glow = 0.4; eyes = 0.6;
      if (now === 'leave' && x > 0.3 && !this.out) { this.out = true; V.set(12.2 * c, AXIS + 12.2 * n, f.z + tz); a.sparks.burst(V, 20, 11, HUE.dust, 0.22, 0.9, 0.2, -c * 0.6, f.speed / 11, 12); a.sparks.burst(V, 12, 13, HUE.gold, 0.12, 0.7, 0.2, -c * 0.6, f.speed / 13); } if (now === 'rage') this.out = false;
    } else if (now === 'root') {      // he holds on to the wall where his tail comes out, and laughs
      const gone = ease((9 - tail) / 6); pose = TAUNT; soft = 0.3; rate = q ? 1e3 : 7; tx = this.whip.root.x + s * (0.8 + 6 * gone); ty = this.whip.root.y - 0.5; tz = tail + 2.4; pinned = true; turn = -s * 0.5; wings = 0.5; eyes = 0.5; glow = 0.3; if (Math.abs(this.whip.root.x) < 8.4) tx = s * (9.6 + 6 * gone);
    } else if (now === 'belly' || now === 'spit') {
      const k = d.k, u = now === 'belly' ? x : 9; const m = v.beam, level = m ? Math.abs(Math.cos(m.degrees * Math.PI / 180)) : 1; /* beside the band that will burn, or over it: both he and it are to be seen */ tx = m ? s * lerp(clamp(m.x * s + m.half + 3.2, 3.4, 6), 2.6, ease((level - 0.35) / 0.5)) : s * 3; ty = LIFT + 3.3 + 0.25 * f.y; if (m) ty = lerp(ty, clamp(m.y + m.half + LIFT + 2.6, ty, LIFT + 7.5), ease((level - 0.5) / 0.4)); w.look.copy(a.camera.position); tz = 11.5; rate = 5.5; turn = -s * 2.85; wings = 0.6;
      if (now === 'belly') { const push = ease((k - 0.62) / 0.36); pose = push > 0.02 ? BURSTING : FULL; key = push > 0.02 ? 'push' : 'full'; soft = u < 0.3 ? 0.14 : 0.34; jaw = u < 0.1 ? 0.02 : 0.05 + 0.2 * ease((u - 0.55) / 0.2) * (1 - push) + 0.1 * push * Math.abs(Math.sin(t * 23)); lump = -1 + 15 * (1 - clamp(u / 0.62)); fat = ease((u - 0.42) / 0.35) * (1 + 0.09 * Math.sin(t * 9) + 0.12 * push * Math.sin(t * 27)); red = ease((u - 0.3) / 0.8) * (0.75 + 0.25 * push); bulge = ease((u - 0.2) / 0.25) * (0.8 + 0.35 * push); glow = 1; intake = 0.75 * push; tremble = 0.02 + 0.12 * push; tempo = 1.3; eyes = push; this.dizzy = damp(this.dizzy, 0, 3, dt);
        this.owe += dt * (4 + 14 * push) * ease((u - 0.45) / 0.3); if (this.owe > 1) { this.owe %= 1; const m = this.smoke++ % 2 ? 1 : -1; if (this.smoke % 3) V.set(m * 1.35, 0.75, -0.2); else V.set(m * 0.4, 0.1, 2.0); this.head.localToWorld(V); W.set(m * 1.9, 0.9, this.smoke % 3 ? -0.2 : 2.6); this.head.localToWorld(W); D.subVectors(W, V).normalize().multiplyScalar(5 + 3 * push); this.toons.puff(V, D.x, D.y + 1.6, f.speed + D.z - 2, 0.55 + 0.35 * push, rnd(0.5, 0.8)); }
      } else { const back = ease((x - 0.1) / 0.8); pose = HURL; soft = 0.09; jaw = 1.32; tz = 11.5 + 10 * back; ty += 1.5 * back; rate = 7; intake = 0.9; glow = 1; fat = 1 - ease(x / 0.25); red = 1 - 0.7 * ease(x / 0.7); bulge = 1 - 0.4 * back; wings = 0.7; eyes = 0.9; tremble = 0.09; if (v.beam) { V.set(v.beam.x, v.beam.y + LIFT, f.z); w.look.copy(V); } }
    } else {      // stuck
      const tug = Math.sin(t * 5.6), jerk = Math.max(0, tug) ** 2, near = Math.max(0, f.x * s - 3), swing = Math.sin(t * 2.6); pose = CAUGHT; soft = 0.2; rate = 9; tx = s * (7.9 + 0.35 * near) + 0.7 * swing; ty = AXIS + 3.4 - 0.9 * jerk; tz = this.hung - f.z; rho = Math.PI + s * 0.12 + 0.13 * swing; turn = s * (Math.PI - 0.5) + 0.3 * Math.sin(t * 1.9); wings = 1.1; tempo = 2.1; eyes = 0.6; glow = 0.5; red = 0.3 + 0.3 * jerk; bulge = 0.5 * jerk; jaw = 0.55 + 0.55 * Math.abs(Math.sin(t * 8.4)); this.dizzy = 0; noTail = false;
      this.wheels.set(s * 6.6, AXIS + 9.4, this.hung + 0.8, 0.05 * Math.sin(t * 11), a.sun.at); if (x < 0.8) { this.owe += dt * 40; while (this.owe > 1) { this.owe--; const n = this.wheels.nip; a.sparks.one(n.x, n.y, n.z - 0.6, rnd(-7, 7), rnd(-3, 8), rnd(-9, 2), rnd(0.3, 0.6), HUE.gold, 0.12, 0.03, 0, 9); } }
    }

    // ── on a spring; the pose, softly out of the last one
    this.flinch = damp(this.flinch, 0, this.flinch > 0.6 ? 5 : 11, dt); this.jaw = q ? Math.max(0, jaw) : damp(this.jaw, Math.max(0, jaw), 24, dt); this.fat = damp(this.fat, fat, 14, dt); this.red = damp(this.red, red, 8, dt); this.bulge = damp(this.bulge, bulge, 12, dt); this.glow = damp(this.glow, glow, 9, dt); this.spare = damp(this.spare, eyes, 10, dt); if (now !== 'gulp') this.tilt = 0;
    if (q && now !== 'gulp') { A.x = tx; A.y = ty; if (now !== 'rage') A.z = tz; this.go.set(0, 0, 0); this.yaw = turn; this.yawV = 0; this.rho = rho; }
    this.yaw = turn + wrap(this.yaw - turn); for (let n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; n-- > 0;) { const G = this.go, k = rate * rate, c = 2 * rate * 0.92; G.x += ((tx - A.x) * k - G.x * c) * h; G.y += ((ty - A.y) * k - G.y * c) * h; G.z += ((tz - A.z) * k - G.z * c) * h; A.x += G.x * h; A.y += G.y * h; A.z += G.z * h; this.yawV += ((turn - this.yaw) * 60 - this.yawV * 14) * h; this.yaw += this.yawV * h; } if (pinned && now === 'root') { A.z = tz; this.go.z = 0; }
    this.rho = rho + wrap(this.rho - rho); this.rho = damp(this.rho, rho, 7, dt);
    p.set(pose); if (this.side < 0) mirror(p); if (jaw >= 0) p[I.jaw] = this.jaw; if (this.flinch > 0.35) { p[I.lid] = 1.25; p[I.low] = 0.5; p[I.brow] = -0.3; }
    if (now === 'gulp') { p[I.hp] = -this.tilt; p[I.look] = 1; if (this.below) p[I.hr] += -0.1 * s; else p[I.hr] += -0.16 * s; }
    if (now === 'thrown') { const k = 1 - ease((x - 0.9) / 0.4); p[I.hw] += 0.75 * Math.sin(t * 19) * k; p[I.hr] += 0.35 * Math.sin(t * 19 + 1) * k; }
    if (now === 'rage' || now === 'leave') { p[I.hx] += 0.2 * Math.sin(t * 9); p[I.jaw] += 0.16 * Math.sin(t * 7); }
    if (now === 'stuck') { const m = t * 12.5; p[I.ry] += 1.5 * Math.sin(m); p[I.rz] += 1.1 * Math.cos(m); p[I.ly] += 1.5 * Math.sin(m + 2.4); p[I.lz] += 1.1 * Math.cos(m + 2.4); p[I.hx] += 0.5 * Math.sin(t * 5.6); p[I.hr] += 0.2 * Math.sin(t * 8.4); /* the wing over the way stays folded up */ const l = s < 0; p[l ? I.uR : I.uL] = 1.35; p[l ? I.fR : I.fL] = 1.45; }
    if (tremble && now !== 'gulp') { p[I.hx] += tremble * Math.sin(t * 57); p[I.hy] += tremble * Math.sin(t * 49); p[I.cr] += 0.3 * tremble * Math.sin(t * 43); }
    p[I.swell] += 0.46 * this.fat; const cs = Math.cos(this.yaw); p[I.roll] += clamp(-this.go.x * 0.02 * cs, -0.3, 0.3); this.phase += dt * 7.4 * tempo; live(p, t, now === 'gulp' ? 0.35 : 0.8); beat(p, this.phase, wings * (now === 'stuck' ? 0.75 : 0.92));
    if (key !== this.key || q) { for (let i = 0; i < N; i++) { this.off[i] = q ? 0 : this.last[i] - p[i]; this.vel[i] = q ? 0 : clamp(this.run[i], -30, 30); } this.key = key; }
    const kk = 5.2 / soft, e = Math.exp(-kk * dt); for (let i = 0; i < N; i++) { const o1 = this.off[i], u = this.vel[i], c = (u + kk * o1) * dt; this.off[i] = (o1 + c) * e; this.vel[i] = (u - kk * c) * e; if (now === 'gulp' && (i === I.jaw || i === I.hp || i === I.look)) continue; p[i] += this.off[i]; if (dt > 1e-5) this.run[i] = q ? 0 : (p[i] - this.last[i]) / dt; } this.last.set(p);

    // ── the frame, and the body in it
    C.set(A.x, A.y, f.z + A.z); this.body.rotation.set(0, 0, this.rho); V.set(C.x, C.y + LOW, C.z).applyAxisAngle(W.set(0, 0, 1), this.rho); this.body.position.set(C.x - V.x, C.y - V.y, 0); this.body.updateMatrixWorld(); INV.copy(this.body.matrixWorld).invert();
    w.x = C.x; w.y = C.y + LOW - MIDDLE; w.z = C.z; w.yaw = this.yaw + whirl; w.look.applyMatrix4(INV); w.mouthOn = q ? mouthOn : damp(w.mouthOn, mouthOn, mouthOn ? 16 : 11, dt); if (mouthOn) { w.mouth.copy(P).applyMatrix4(INV); w.look.copy(D).multiplyScalar(60).add(P).applyMatrix4(INV); } w.intake = damp(w.intake, intake, 14, dt); w.core = 1.2 * this.glow; w.open = damp(w.open, now === 'belly' || now === 'spit' ? 0.3 : 0, 8, dt);
    if (now === 'stuck') { V.copy(this.wheels.nip).applyMatrix4(INV); this.pull = Math.atan2(V.x - w.x, V.z - w.z); w.tail.far = Math.max(2, Math.hypot(V.x - w.x, V.z - w.z) + 0.6); w.tail.y = V.y; w.tail.arch = 0.9 * Math.sin(t * 11) * 0.4; w.stiff = 6; }
    this.rig.update(p, w, t, dt); this.fresh = false; if (this.flame.visible) this.flame.position.applyMatrix4(INV);

    // ── on top of the rig: what only the tower asks of his face, neck and tail
    this.head.scale.set(HEAD * (1 + 0.24 * this.fat), HEAD * (1 + 0.08 * this.fat), HEAD); const cross = 0.62 * clamp(this.dizzy * 1.15) * (now === 'gulp' || now === 'thrown' ? 1 : 0) + 0.3 * this.bulge; for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, y = this.eyes[i]; y.scale.setScalar(1 + 0.34 * this.bulge); y.rotation.y -= m * cross; if (now === 'gulp') y.rotation.x += 0.18; }
    if (this.dizzy > 0.45 && this.flinch < 0.35 && now === 'gulp') this.lids[s > 0 ? 0 : 1].rotation.x = Math.max(this.lids[s > 0 ? 0 : 1].rotation.x, 0.75);
    const warm = lump > -2 && lump < 13; if (warm || noTail) for (const m of this.seg) { const M = m.instanceMatrix.array as Float32Array; if (warm) for (let i = 0; i < NECK; i++) { const n = Math.exp(-(((i - lump) / 1.25) ** 2)), k = 1 + 0.75 * n; for (let c = 0; c < 8; c++) M[i * 16 + c] *= k; m.setColorAt(i, K.setRGB(1 + 3.2 * n, 1 + 1.7 * n, 1 + 0.2 * n)); } if (noTail) for (let i = NECK + 1; i < m.count; i++) for (let c = 0; c < 11; c++) M[i * 16 + c] = 0; if (warm) m.instanceColor!.needsUpdate = true; }
    if (warm) this.wasHot = true; else this.plain(); if (noTail && this.fan) this.fan.scale.setScalar(0.0001);
    for (const m of this.mats) m.emissive.setRGB(0.42 * this.red, 0.012 * this.red, 0.006 * this.red);

    // ── for the others, lights
    this.rig.mouth(MOUTH); this.rig.chest(HEART); this.rig.head(HEADP); o.mouth.copy(MOUTH); o.chest.copy(HEART); o.head.copy(HEADP); o.shown = HEADP.z > f.z + 1 && HEADP.z - f.z < 60; W.set(0, 2.15, 0).applyQuaternion(this.head.getWorldQuaternion(Q)).add(HEADP); this.toons.update(W, now === 'gulp' || now === 'thrown' || now === 'rage' ? this.dizzy : 0, 1, t, dt); if (now === 'rage') this.dizzy = damp(this.dizzy, 0, 1.4, dt);
    this.jet.update(v.beam, MOUTH, f, a.camera.position.z, f.speed, HEART, a.sparks, t, dt); const full = now === 'belly' || now === 'spit' ? this.fat : 0; this.coat.update(now === 'gulp' ? b : HEART, MOUTH, now === 'gulp' ? 3.4 : 1.2 + 1.8 * full, t); const L = this.lamps, hub = this.hubs.instanceMatrix.array as Float32Array; L.tick(t); for (let i = 0; i < 2; i++) { const j = i * 16; V.set(hub[j + 12], hub[j + 13], hub[j + 14]).applyMatrix4(this.body.matrixWorld); L.set(i, V, 1.15, 0.8, 0.4, 0.07, 0.5); }
    const pulse = 0.9 + 0.1 * Math.sin(t * 6.5 + 6 * full * Math.sin(t * 4)), c = 0.5 + 0.8 * this.glow * pulse * (1 - 0.6 * full) + 0.75 * full; L.set(2, HEART, 1.8 + 0.8 * this.glow + 1.2 * full, c, 0.55 * c, 0.12 * c, 0.6); const m = now === 'gulp' ? 0.1 : 0.2 + 1.1 * w.intake + 0.9 * this.jet.heat; L.set(3, MOUTH, 1 + 1.5 * w.intake + 1.3 * this.jet.heat, m, 0.55 * m, 0.12 * m, 0.9); for (let i = 0; i < 2; i++) { const k = this.flinch > 0.35 ? 0 : this.spare * 0.5; this.eyes[i].getWorldPosition(V); L.set(4 + i, V, k > 0.03 ? 0.7 + 0.5 * k : 0, 1.1 * k, 0.6 * k, 0.12 * k, 0.9); }
    this.fires(a, full, t); this.smash(v, a, C.z);
  }
  private tilt = 0;
  /** A floor lies before him, nearer than so much. */
  private wall(v: FlightView, z: number, most: number) { for (const b of v.blocks) if (b.kind === 'floor' && b.broken === undefined && b.z > z - 1 && b.z < z + most) return true; return false; }
  /** To and fro along the upper half of the wall (below, the hero would hide him), to where the next beam or wheel is not when he meets it. */
  private steer(v: FlightView, z: number) {
    const now = Math.sin(this.phi); if (now < -0.25) this.way = Math.cos(this.phi) > 0 ? 1 : -1; this.haste = 1.05; let near: FlightView['blocks'][number] | null = null; for (const b of v.blocks) if ((b.kind === 'arm' || b.kind === 'gear') && b.z > z - 2 && b.z < z + 45 && (!near || b.z < near.z)) near = b; if (!near) return; let best = -1e9, to = 0;
    for (let i = 0; i < 16; i++) { const g = (i - 8) / 16 * Math.PI * 2, up = Math.sin(this.phi + g), x = 8.9 * Math.cos(this.phi + g), y = 0.5 + 8.9 * up; if (up < -0.35) continue; let room = 4; for (const b of v.blocks) { if (b.kind !== 'arm' && b.kind !== 'gear' || Math.abs(b.z - near.z) > 3) continue; const w = ((b.turn ?? 0) + (b.spin ?? 0) * Math.max(0, b.z - z) / Math.max(1, v.flyer.speed)) * Math.PI / 180, rx = x - b.x, ry = y - b.y, c = -Math.cos(w), n = Math.sin(w); room = Math.min(room, b.kind === 'gear' ? Math.hypot(rx, ry) - b.hx : Math.max(Math.abs(rx * c + ry * n) - b.hx, Math.abs(ry * c - rx * n) - b.hy)); } const k = room * 2 - Math.abs(g) * 0.9; if (k > best) { best = k; to = g; } }
    if (now < -0.25) return; if (Math.abs(to) > 0.25) this.way = to > 0 ? 1 : -1; this.haste = clamp(Math.abs(to) * 1.6, 0.35, 2.4);
  }
  /** He goes through a floor of stone: it flies. */
  private smash(v: FlightView, a: Air, z: number) { if (this.wasZ < z && z - this.wasZ < 6) for (const b of v.blocks) if (b.kind === 'floor' && b.broken === undefined && b.z > this.wasZ && b.z <= z && Math.hypot(C.x - b.x, C.y - b.y - LIFT) > b.hx - 1) { V.set(C.x, C.y, b.z - 0.8); a.sparks.burst(V, 22, 12, HUE.dust, 0.26, 0.9, 0.2, 0, 0.4, 12); a.sparks.burst(V, 12, 14, HUE.gold, 0.12, 0.7, 0.2, 0, 0.6); a.shake(0.25); } this.wasZ = z; }
  /** Puts the jaws round `b`: P and D (for Want.mouth and Want.look) from where the snout points (yaw, pitch up), how far the upper jaw is thrown up from there, how wide they are, and how far they still are from it. */
  private point(b: Vector3, yaw: number, pitch: number, up: number, jaw: number, gap: number, shake: number, t: number) {
    D.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); Q.setFromEuler(E.set(-pitch, yaw, 0, 'YXZ')).multiply(Q2.setFromEuler(E.set(-up, 0, 0, 'YXZ'))); const m = jaw * 0.5; V.set(0, -0.42 * HEAD - Math.sin(m) * DEEP + 0.12, 0.05 * HEAD + Math.cos(m) * DEEP).applyQuaternion(Q);
    // the place of the head, then what the rig wants to hear: the mouth it would give that head
    P.copy(b).sub(V).addScaledVector(D, -gap); P.x += shake * Math.sin(t * 47); P.y += shake * Math.sin(t * 41); P.addScaledVector(D, 1.75 * SCALE); P.y -= 0.42 * SCALE;
  }
  /** Light on the stones: his throat or belly, and what burns. */
  private fires(a: Air, full: number, t: number) { const at = a.s.u.uFire.value as Vector4[], c = a.s.u.uFireC.value as Color[], h = this.jet.heat * (0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 17 + 1)), from = full > 0.05 ? HEART : MOUTH; at[1].set(from.x, from.y, from.z, full > 0.05 ? 20 : 8); c[1].copy(full > 0.05 ? HOT : WARM).multiplyScalar(Math.max(2.6 * full, this.body.visible ? 0.9 * this.want.intake : 0) + 2 * h); for (let i = 0; i < 3; i++) { this.jet.at(0.3 + 0.33 * i, V); at[2 + i].set(V.x, V.y, V.z, 11); c[2 + i].copy(WARM).multiplyScalar(2.4 * h); } }
}
