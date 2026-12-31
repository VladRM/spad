/**
 * The great dragon on the road: the very one of the fight (src/solar/art/dragon-rig.ts, same body, same size, always), here he flies. The rules say where he is and in which mood; this file is how he flies it:
 *   flee   ahead over the bridge on heavy wings, his face over his shoulder, laughing now and then
 *   throw  what the rules throw at the same moment decides: a wheel or a wagon is flung back with both claws, a column or a girder whipped with the tail, a wave of fire breathed onto the road; on an empty road he winds up before
 *   tired  he swings round and sinks to the sword, tongue out, arms wide, the sun in his chest bare and shining
 *   hurt   head thrown aside, plates fly, a glowing cut stays (src/solar/view/fx/wounds.ts), and with every hit the cracks round his heart and shoulders grow
 *   down   the stolen light leaves him (`freed`, point('lantern') leads it; it turns from gold to the hero's blue), he snatches at it, shakes his fist at us, and is off to his terrace: that he plays to the end also when the rules have forgotten him
 * He follows the rules on a spring and leans into every curve; while something is on its way to the hero no part of him hangs below LOW, so that he is never before it. Time of the acts is v.time, of springs and flashes the player's.
 * view/cameo.ts borrows him with `stunt`: then place, pose and fire are its own.
 */
import { Group, Matrix4, Vector3, type InstancedMesh, type Mesh, type Object3D, type PerspectiveCamera } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp } from '../../comun/fx/glsl.ts';
import { I, makeRig, mirror, N, type Pose, type Rig, type Side, type Want } from '../../solar/art/dragon-rig.ts';
import type { DragonRig, SolarEvent, SolarRigs, SolarView, Spot } from '../../solar/types.ts';
import { Wounds } from '../../solar/view/fx/wounds.ts';
import type { FlyerRig, MakeFlyer } from '../look.ts';
import type { RoadEvent, RoadView, Thing, ThingKind } from '../types.ts';
import { Coat } from './flyer-coat.ts';
import { Fire } from './flyer-fire.ts';
import { AHEAD, BACK, beat, bump, COIL, DART, ease, FIST, HURL, JEER, LASH, LIFT, live, OUCH, play, POUR, shake, SIP, SNATCH, SORE, SPENT, toward, window, type Track } from './flyer-poses.ts';

/** A role outside the chase (view/cameo.ts), written anew before every update. */
export interface Stunt {
  /** World place of his soles, turn, lean. */ x: number; y: number; z: number; yaw: number; pitch: number; roll: number;
  /** A new word = a new act: the pose before runs out softly in about `soft` seconds. */ key: string; soft: number; pose(p: Pose): void;
  /** Wing beats: how strongly, how fast (1 = as ever). */ wings: number; rate: number;
  /** World point he looks at; how much fire he holds in his throat; whether it runs out of his mouth, where to, how far on over the floor. */ look: Vector3; intake: number; blow: boolean; aim: Vector3; past: number;
}
export interface Flyer extends FlyerRig { /** the stolen light has left him and is free */ readonly freed: boolean; stunt: Stunt | null }

/** Lowest point of his way (soles, world) while something comes along the road under him; the eye of the camera is at 2.7: what is higher never stands before a thing. */
const LOW = 3.4;
/** His soles are so far under the point of the rules; spent, the sun in his chest is at the height of the sword and so far beyond the point of the rules. */
const UNDER = 1.4, SUN = { up: 2.75, on: 1.5 } as const;
/** Real seconds from the event to the blade in him (contract of the parts of the road). */
const CONTACT = 0.033;
/** After the last blow, game seconds: his light is free (as LAST.free of the rules), he has found himself again, turns away, is out of sight. */
const FREE = 1.3, FOUND = 0.95, TURN = 2.3, GONE = 5.2;
/** Seconds an act of throwing lasts; the fire runs that long. */
const TOSS = 1.0, BLOW = 0.62;
const THROW: Record<'claw' | 'tail' | 'fire' | 'call', Track> = {
  claw: [[0, LIFT], [0.12, HURL, 'i'], [0.42, HURL], [TOSS, BACK, 's']], tail: [[0, COIL], [0.16, LASH, 'i'], [0.5, LASH], [TOSS, BACK, 's']],
  fire: [[0, SIP], [0.12, POUR, 'i'], [BLOW + 0.05, POUR], [TOSS, BACK, 's']], call: [[0, SIP], [0.14, JEER, 'b'], [0.6, JEER], [TOSS, BACK, 's']],
};
const HOW: Record<Exclude<ThingKind, 'dragon'>, keyof typeof THROW> = { wheel: 'claw', trolley: 'claw', column: 'tail', girder: 'tail', blaze: 'fire', pup: 'call', puff: 'call' };
/** What throws a shadow: the skin of the wings, their bars, the links of neck and tail (materials), body and chest (nodes). */
const BROAD = /web|i_seg|i_sleeve|i_bar/, broad = (m: Object3D) => { for (let o: Object3D | null = m, i = 0; o && i < 2; o = o.parent, i++) if (o.name === 'body' || o.name === 'chest') return true; return false; };
/** Dark joints that never move against the plates beside them are drawn together with these (colours are in the corners): the links of neck, tail and arms, the back of the head, the thighs. */
function slim(root: Object3D) {
  const all: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) all.push(o as Mesh); }); const name = (m: Mesh) => (m.material as { name: string }).name, join = (a?: Mesh, b?: Mesh) => { if (!a || !b) return; const g = mergeGeometries([a.geometry, b.geometry]); if (g) { a.geometry = g; b.removeFromParent(); } };
  for (const k of ['i_seg', 'i_sleeve']) join(all.find((m) => name(m) === `dragon_paint_${k}`), all.find((m) => name(m) === `dragon_joint_${k}`));
  join(all.find((m) => m.parent?.name === 'head' && name(m) === 'dragon_paint' && m.name === 'head_1'), all.find((m) => m.parent?.name === 'head' && name(m) === 'dragon_joint'));
  for (const k of ['R', 'L']) { const b = all.find((m) => m.name === `piece_5_${k}`), a = all.find((m) => m.name === `thigh_${k}_1`); if (a && b && name(a) === name(b)) { b.updateMatrix(); const g = b.geometry.clone().applyMatrix4(b.matrix); b.geometry = g; join(a, b); } }
}
const V = new Vector3(), W = new Vector3();

class GreatDragon implements Flyer {
  readonly root = new Group(); stunt: Stunt | null = null; private readonly fire = new Fire(); private readonly wounds: Wounds; private readonly coat: Coat; private readonly hubs: InstancedMesh; private readonly hubM = new Matrix4();
  private readonly p = new Float64Array(N); private readonly last = new Float64Array(N); private readonly off = new Float64Array(N); private readonly vel = new Float64Array(N); private readonly run = new Float64Array(N);
  private readonly want: Want = { x: 0, y: 0, z: 0, yaw: 0, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: false, L: false }, feet: false }, look: new Vector3(), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: (u) => this.whip - this.trail * (1 - u), far: 8.4, y: 5, lift: 0, arch: 0.5 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1 };
  /** Where he is before the hero, how fast that changes. */ private readonly at = new Vector3(); private readonly go = new Vector3(); private yaw = 0; private spin = 0; private roll = 0;
  private first = true; private key = ''; private soft = 0.3; private t = 0; private phase = 0; private mood: Thing['mood'] | null = null; private since = 0; private hp = 3; /** +1: his face comes over his side R, left on the screen */ private side: 1 | -1 = 1; private sideAt = -9; private empty = 0; private id = 0;
  private how: keyof typeof THROW = 'claw'; private toss = -9; private tossed = -1; private readonly aim = new Vector3(); private whip = Math.PI; private trail = 0; private pain = 0;
  private pend = -1; private degrees = 0; private fell = -9; private falling = false; freed = false; private readonly ball = new Vector3(); private readonly ballAt = new Vector3(); private quiet = true; private hold = 0;
  private camera: PerspectiveCamera | null = null; private readonly solar = { phase: 1, state: 'play', boss: { act: 'idle', since: 0, x: 0, y: 0, z: 0, yaw: 0, parts: { core: 1, batteryL: 1, batteryR: 1 } } } as unknown as SolarView; private readonly rigs = { camera: null, arena: { glow() {} } } as unknown as SolarRigs; private readonly told: SolarEvent[] = [];

  constructor(private readonly rig: Rig) {
    this.root.name = 'flyer'; const body: DragonRig = { root: rig.root, point: (what: Spot, o: Vector3) => what === 'core' ? rig.chest(o) : what === 'batteryL' ? rig.battery('L', o) : what === 'batteryR' ? rig.battery('R', o) : what === 'clawL' ? rig.claw('L', o) : what === 'clawR' ? rig.claw('R', o) : what === 'mouth' ? rig.mouth(o) : rig.head(o), aim: (o) => rig.aim(o), update() {}, onEvent() {}, reset() {} };
    slim(rig.root); this.coat = new Coat(rig.root); let hubs: InstancedMesh | null = null; rig.root.traverse((o) => { if ((o as InstancedMesh).isInstancedMesh && /i_hub/.test(((o as Mesh).material as { name: string }).name)) hubs = o as InstancedMesh; }); this.hubs = hubs!;
    this.wounds = new Wounds(body); this.coat.seal(); this.root.add(rig.root, this.fire.root, this.wounds.root); this.root.visible = false;
    // The shadow of one who flies is wings, back and tail; the small things of his face and hands need none (half of his draw calls).
    rig.root.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.castShadow) m.castShadow = BROAD.test((m.material as { name: string }).name) || broad(m); if (o.name === 'web') (o as Mesh).onBeforeRender = (_r, _s, c) => { if ((c as PerspectiveCamera).isPerspectiveCamera) this.camera = c as PerspectiveCamera; }; });
  }
  reset() {
    this.stunt = null; this.root.visible = false; this.first = true; this.key = ''; this.mood = null; this.falling = this.freed = false; this.pend = -1; this.toss = this.fell = this.sideAt = -9; this.tossed = -1; this.hp = 3; this.pain = this.empty = this.hold = this.phase = this.spin = this.roll = 0; this.side = 1; this.rig.reset(); this.fire.reset(); this.wounds.reset(); this.told.length = 0;
    const w = this.want; w.tail.on = w.intake = w.open = w.core = 0; w.stiff = 1; w.cell.R = w.cell.L = 1; const q = this.solar.boss.parts; q.core = q.batteryL = q.batteryR = 1; this.quiet = true;
  }
  point(what: 'head' | 'lantern' | 'body', o: Vector3) { return what === 'head' ? this.rig.head(o) : what === 'lantern' && this.falling ? o.copy(this.ball) : this.rig.chest(o); }
  onEvent(e: RoadEvent, v: RoadView) {
    if (e.type === 'cut' && e.kind === 'dragon') { this.pend = CONTACT; this.degrees = e.degrees; }
    else if (e.type === 'seen' && e.kind !== 'dragon' && this.mood && !this.stunt && this.mood !== 'hurt' && !this.falling) { if (v.time - this.toss < 0.8) return; this.how = HOW[e.kind]; this.toss = v.time; this.tossed = e.id; if (this.how === 'claw' || this.how === 'tail') this.rig.jolt.pitch.hit(0, this.how === 'claw' ? 2.6 : 0.8); this.rig.flap(this.how === 'claw' ? -4 : 3); }
    else if (e.type === 'missed' && e.kind === 'dragon') this.hold = 1;
    else if (e.type === 'retry') this.reset();
  }

  update(v: RoadView, o: Thing | null, t: number, dt: number) {
    const bent = this.first ? 0 : clamp(t - this.t, 0, 0.1); this.t = t; if (this.stunt) { this.play(v, this.stunt, bent, dt); return; }
    if (o && !this.falling && o.id !== this.id) { this.reset(); this.id = o.id; }
    if (!o && !this.falling) { if (!this.quiet) this.reset(); return; }
    const h = v.hero, p = this.p, A = this.at, w = this.want, soon = this.coming(v);
    if (o) { if (o.mood !== this.mood) { this.mood = o.mood ?? 'flee'; this.since = t; if (this.mood === 'tired') this.toss = -9; } if (o.mood === 'down' && !this.falling && this.pend < 0) this.lose(t); }
    this.root.visible = true; this.quiet = false; const x = t - this.since, busy = t - this.toss < TOSS, y = t - this.toss; this.empty = soon ? 0 : this.empty + bent; if (this.hold > 0) this.hold = Math.max(0, this.hold - bent / 1.1);

    // ── where the rules have him, and how he turns
    let tx = o?.x ?? 0, ty = (o?.y ?? 4) - UNDER, tz = o ? o.z - h.z : 12, turn = 0, rate = 4.2, wings = 1, tempo = 1, key = '', soft = 0.34, intake = 0, blow = false, open = 0, core = 0, tail = 0; w.look.set(h.x, h.y + 1.3, h.z);
    if (Math.abs(A.x) > 0.7 && t - this.sideAt > 3.5 && !busy && !this.falling && this.mood !== 'tired' && this.mood !== 'hurt' && (A.x > 0 ? 1 : -1) === this.side) { this.side = A.x > 0 ? -1 : 1; this.sideAt = t; }      // over the shoulder towards the middle of the road
    if (this.falling) {
      const f = t - this.fell, s = this.side; key = f < 0.42 ? 'ouch' : f < FOUND ? 'snatch' : f < TURN ? 'fist' : 'dart'; turn = f < TURN ? Math.PI : 0; open = 1 - ease((f - 1) / 0.4); core = -0.8 * ease(f / 0.3); wings = f < 0.35 ? 0.3 : 1.05; tempo = f > TURN ? 1.45 : 1.3; soft = f < 0.42 ? 0.1 : 0.26; rate = f < 0.5 ? 6 : 3.6;
      if (f < 0.42) { tx = s * 2.6; ty = 2.6; tz = 6.5; p.set(OUCH); } else if (f < FOUND) { tx = s * 2.6; ty = 3.3; tz = 9; p.set(SNATCH); w.look.copy(this.ball); } else if (f < TURN) { tx = s * 1.8; ty = 3.4; tz = 10.5; p.set(FIST); shake(p, t, window(f, FOUND + 0.1, TURN - 0.05)); } else { const g = f - TURN; tx = s * 2.4; ty = 4 + 7 * ease(g / 2.4); tz = 11 + 26 * g * g; rate = 9; p.set(DART); if (g < 0.3) toward(p, FIST, 1 - ease(g / 0.3)); }
      if (f > GONE) { this.reset(); return; }
    } else if (this.mood === 'tired') {
      key = 'spent'; turn = Math.PI; rate = 5.2; open = ease((x - 0.15) / 0.3); core = 1.3 * open; ty = Math.max(-0.35, (o?.y ?? 2) - SUN.up); tz += SUN.on + 0.9; wings = 0.62; tempo = 0.85; p.set(SPENT); const c = Math.sin(t * 7.5); p[I.swell] += 0.04 * c; p[I.by] += 0.05 * c; p[I.jaw] += 0.1 * c; p[I.hy] += 0.09 * Math.sin(t * 7.5 - 0.8); p[I.hr] += 0.08 * Math.sin(t * 1.7); /* his head hangs on our left, away from the sword */
    } else if (this.mood === 'hurt') { key = x < 0.42 ? 'ouch' : 'sore'; soft = x < 0.42 ? 0.1 : 0.3; turn = x < 0.35 ? Math.PI : 0; rate = 5; wings = x < 0.2 ? 0.3 : 1.1; tempo = 1.3; p.set(x < 0.42 ? OUCH : SORE); open = 1 - ease(x / 0.4); core = open; }
    else {
      if (busy) {
        key = this.how; play(THROW[this.how], y, p); soft = 0.13;
        if (this.how === 'fire') { intake = 1 - ease((y - 0.1) / 0.3); blow = y > 0.07 && y < BLOW; if (blow) { p[I.hx] += 0.05 * Math.sin(t * 61); p[I.hy] += 0.05 * Math.sin(t * 53); p[I.jaw] += 0.05 * Math.sin(t * 57); } }
        if (this.how === 'tail') { tail = window(y, 0, 0.62, 0.14); const q = ease(y / 0.36); this.whip = Math.PI + this.side * lerp(1.5, -1.35, q); this.trail = -this.side * 0.7 * bump(y / 0.4); w.tail.y = A.y + 1.0; w.tail.lift = 1.1 * (1 - q); w.stiff = 5; }
      } else {
        const m = (t * 0.27 + this.id * 0.31) % 1; key = 'back'; p.set(BACK); if (this.hold > 0) { key = 'jeer'; p.set(JEER); } else if (this.empty > 0.25 && x > 0.6) { key = 'lift'; toward(p, LIFT, ease((this.empty - 0.25) / 0.45)); intake = 0.35 * ease((this.empty - 0.3) / 0.4); } else if (m > 0.8 && x > 1) { key = 'ahead'; p.set(AHEAD); } else if (m > 0.42 && m < 0.62) { key = 'jeer'; p.set(JEER); }
        if (key === 'jeer') { p[I.hy] += 0.16 * Math.abs(Math.sin(t * 11)); p[I.jaw] += 0.16 * Math.sin(t * 22); }
        soft = 0.45; wings = 1 - 0.75 * window(t % 4.7, 3.5, 4.5, 0.25);
      }
      const weary = 3 - this.hp; tx += 1.0 * Math.sin(t * 0.8) + 0.12 * weary * Math.sin(t * 5.1); ty += 0.3 * Math.sin(t * 1.27 + 1) - 0.12 * weary * Math.abs(Math.sin(t * 2.7)); if (soon) ty = Math.max(ty, LOW);
    }
    if (this.side < 0 && key !== 'spent') mirror(p);
    // ── on a spring, leaning into the curve
    if (this.first) { A.set(tx, ty + 7, tz - 16); this.go.set(0, 0, 14); this.yaw = turn; this.spin = 0; }
    for (let n = Math.max(1, Math.ceil(bent / 0.01)), s = bent / n; n-- > 0;) { const G = this.go, k = rate * rate, c = 2 * rate * 0.92; G.x += ((tx - A.x) * k - G.x * c) * s; G.y += ((ty - A.y) * k - G.y * c) * s; G.z += ((tz - A.z) * k - G.z * c) * s; A.addScaledVector(G, s); const to = turn * this.side, r = turn || Math.abs(this.yaw) > 1.2 ? 8 : 5; this.spin += ((to - this.yaw) * r * r - this.spin * 2 * r * 0.85) * s; this.yaw += this.spin * s; }
    if (soon && !this.falling && this.mood !== 'tired' && this.mood !== 'hurt') A.y = Math.max(A.y, LOW - 0.25); const cs = Math.cos(this.yaw); this.roll = damp(this.roll, clamp(-this.go.x * 0.085 * cs - this.spin * 0.10, -0.75, 0.75), 9, bent); p[I.roll] += this.roll; p[I.pitch] += clamp(this.go.z * 0.022 * cs - this.go.y * 0.05, -0.45, 0.45);
    // the fire goes where the wave begins
    if (busy && this.how === 'fire') { for (const q of v.things) if (q.id === this.tossed) this.aim.set(q.x * 0.5 + A.x * 0.15, 0.4, q.z); if (y > 0.02) w.look.lerp(this.aim, 0.55); }
    this.phase += bent * 7.4 * tempo; live(p, t, 1); beat(p, this.phase, wings);
    w.x = A.x; w.y = A.y; w.z = h.z + A.z; w.yaw = this.yaw; this.finish(v, key, soft, intake, blow, 3.2, tail, open, core, dt);
    if (this.falling) this.free(v, t);
  }

  /** What is the same for every act: the pose before runs out, blows, body, wounds, fire. */
  private finish(v: RoadView, key: string, soft: number, intake: number, blow: boolean, past: number, tail: number, open: number, core: number, dt: number) {
    const p = this.p, w = this.want, t = this.t, first = this.first;
    if (this.pend >= 0 && (this.pend -= dt) <= 0) { this.pend = -1; this.struck(v); }
    { const k = this.pain; this.pain = damp(k, 0, 5, dt); p[I.jaw] = Math.max(p[I.jaw], 0.95 * Math.min(1, k)); p[I.lid] += (0.75 - p[I.lid]) * Math.min(1, k) * 0.7; p[I.brow] += (-0.34 - p[I.brow]) * Math.min(1, k); }
    if (key !== this.key) { for (let i = 0; i < N; i++) { this.off[i] = first ? 0 : this.last[i] - p[i]; this.vel[i] = first ? 0 : clamp(this.run[i], -30, 30); } this.key = key; }
    const kk = 5.2 / soft, e = Math.exp(-kk * dt); for (let i = 0; i < N; i++) { const o = this.off[i], u = this.vel[i], c = (u + kk * o) * dt; this.off[i] = (o + c) * e; this.vel[i] = (u - kk * c) * e; p[i] += this.off[i]; if (dt > 1e-5) this.run[i] = first ? 0 : (p[i] - this.last[i]) / dt; } this.last.set(p);
    w.intake = damp(w.intake, intake, 18, dt); w.tail.on = damp(w.tail.on, tail, tail > w.tail.on ? 18 : 6, dt); if (!tail) w.stiff = damp(w.stiff, 1, 5, dt); w.open = first ? open : damp(w.open, open, 9, dt); w.core = first ? core : damp(w.core, core, 9, dt); const q = this.solar.boss.parts; w.cell.R = q.batteryR; w.cell.L = q.batteryL;
    this.rig.update(p, w, t, dt); this.first = false;
    const F = this.fire; F.begin(dt); F.breathe(blow, this.rig.mouth(V), this.aim, past, t, dt); for (const s of SIDES) F.whirl(this.rig.wing(s, W), s === 'R' ? 1 : -1, v.hero.speed, 0.35 + 0.4 * Math.max(0, Math.cos(this.phase)), dt);
    if (!this.falling) { const k = Math.max(0, w.core) * w.open; F.shine(this.rig.chest(W), 2.9 + 0.3 * Math.sin(t * 6.5), k * 0.85, 0, 0, 0.9); }
    { const sun = Math.max(0, 1 + 0.5 * Math.min(0, w.core) * 2) - 0.3 * Math.min(1, Math.max(0, w.core)), beat1 = 0.92 + 0.08 * Math.sin(t * 6.5); this.rig.chest(W); this.coat.update(W, this.rig.mouth(V), sun, t); F.halo(2, W, 1.9, sun * beat1, 0.55 * sun * beat1, 0.12 * sun * beat1, 0.5);
      for (let i = 0; i < 2; i++) { this.hubs.getMatrixAt(i, this.hubM); W.setFromMatrixPosition(this.hubM); F.halo(i, W, 1.15, 0.9 * beat1, 0.46 * beat1, 0.08, 0.5); } const m = 0.25 + 0.6 * w.intake + 0.35 * Math.max(0, p[I.mouth] - 0.3) * Math.min(1, p[I.jaw] * 1.6); this.rig.mouth(W); F.halo(3, W, 0.95 + 0.6 * w.intake, m, 0.5 * m, 0.1 * m, 0.7); }
    const B = this.solar.boss; B.x = w.x; B.y = w.y; B.z = w.z; B.yaw = w.yaw; this.rigs.camera = this.camera!; if (this.camera) { this.wounds.update(this.solar, this.told, this.rigs, dt, dt); this.told.length = 0; } F.end();
  }
  private play(v: RoadView, s: Stunt, bent: number, dt: number) {
    const w = this.want, p = this.p; this.root.visible = true; this.quiet = false; s.pose(p); p[I.pitch] += s.pitch; p[I.roll] += s.roll; this.phase += bent * 7.4 * s.rate; live(p, this.t, 0.8); beat(p, this.phase, s.wings); w.x = s.x; w.y = s.y; w.z = s.z; w.yaw = s.yaw; w.look.copy(s.look); this.aim.copy(s.aim); this.finish(v, s.key, s.soft, s.intake, s.blow, s.past, 0, 0, 0.2, dt);
  }
  /** Is something on its way to the hero? */
  private coming(v: RoadView) { for (const q of v.things) if (q.kind !== 'dragon' && (q.state === 'coming' || q.state === 'near')) return true; return false; }

  // ───────────────────────── what happens to him
  /** The blade is there: he is thrown away from the hero, up and aside, at once and also while time stands still. */
  private struck(v: RoadView) {
    const j = this.rig.jolt, a = this.degrees * Math.PI / 180, cut = Math.cos(a) /* +1: to the right of the picture = -x */, last = this.hp <= 1, k = last ? 1.35 : 1; this.hp--; j.pz.hit(0.25 * k, 8 * k); j.px.hit(-0.12 * cut, -5 * cut * k); j.y.hit(0.1, 5 * k); j.roll.hit(0.1 * cut, 4.4 * cut * k); j.pitch.hit(-0.1, -3.4 * k); j.twist.hit(0, -cut * 2.6 * k); j.hx.hit(-0.35 * cut, -16 * cut * k); j.hy.hit(0.15, 9 * k); j.hz.hit(0.35, 15 * k); j.nod.hit(-0.15, -6 * k); j.hroll.hit(0.12 * cut, 6 * cut); j.tail.hit(0, 13 * cut); j.tailZ.hit(0, 12); this.rig.flap(6 * k); this.pain = 1.3;
    const q = this.rig.chest(V); this.told.push({ type: 'hit', part: 'core', x: q.x, y: q.y, z: q.z - 0.6, power: last ? 1.3 : 1, n: 3, fire: v.hero.fire > 0, deep: true, degrees: this.degrees } as unknown as SolarEvent); this.fire.puff(q, 14, v.hero.speed);
    const hurt = this.solar.boss.parts, hp = this.hp; hurt.core = hp === 2 ? 0.62 : 0.3; if (hp === 2) hurt[this.side > 0 ? 'batteryL' : 'batteryR'] = 0.5; else { hurt.batteryL = Math.min(hurt.batteryL, 0.38); hurt.batteryR = Math.min(hurt.batteryR, 0.38); } if (last) this.lose(this.t);
  }
  private lose(t: number) { if (this.falling) return; this.falling = true; this.freed = false; this.fell = t; this.rig.chest(this.ball); this.ballAt.copy(this.ball); }
  /** The light he had swallowed: out of his chest, up over the road before us, gold turns to blue; when it is free it runs on along the bridge. */
  private free(v: RoadView, t: number) {
    const f = t - this.fell, h = v.hero, k = 1 - (1 - clamp(f / 0.85)) ** 2.4, g = Math.max(0, f - FREE), b = this.ball; this.freed = f >= FREE; b.set(lerp(this.ballAt.x, -this.side * 1.5, k), lerp(this.ballAt.y, 5.0, k) + 0.12 * Math.sin(t * 5), h.z + lerp(this.ballAt.z - this.zAt(h.z), 8.2, k) + 24 * g * g); b.y -= 0.9 * ease(g / 0.8); const out = 1 - ease((g - 0.7) / 0.6);
    this.fire.shine(b, (3.6 + 1.2 * bump(clamp((f - FREE + 0.2) / 0.4))) * (0.4 + 0.6 * ease(f / 0.2)), 1.5 * out, ease((f - 0.35) / 0.55), out * ease(f / 0.12), 0.3); if (out > 0) this.fire.puff(b, f < FREE ? 1 : 2, h.speed);
  }
  private z0 = NaN; private zAt(z: number) { if (this.freshBall !== this.fell) { this.freshBall = this.fell; this.z0 = z; } return this.z0; } private freshBall = -99;
}
const SIDES: readonly Side[] = ['R', 'L'];

const makeFlyer: MakeFlyer = async (): Promise<Flyer> => new GreatDragon(await makeRig());
export default makeFlyer;
