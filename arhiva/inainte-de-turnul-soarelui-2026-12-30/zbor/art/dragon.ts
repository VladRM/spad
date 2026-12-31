/**
 * The great dragon of the flight and all he carries and throws: the very one of the fight and of the road (src/solar/art/dragon-rig.ts, same size, always), in the coat of the road (src/pod/art/flyer-coat.ts). The rules say where he is and what he does; this file is how:
 *   far, flee  away from us on heavy wings, claws round the chains, the sun under him, his face over his shoulder
 *   beam       swings round, chest and throat glow, wings high; then the fan of fire (dragon-fire.ts)      balls   spits, one recoil for each      topple   coils and whips the tail to the side from which the tower comes
 *   hurt       thrown aside by every cut chain; the sun sags on those that are left (dragon-chains.ts)       netbreak   the net falls away, he looks after his sun and roars
 *   chapter 2  dives beside us; a bite comes from the side: he rears, eyes and throat burn, the head darts into the half it means and snaps shut      gone   up and away
 * Body: place on a spring, leaning into every move; poses run into each other softly (`finish`), as on the road. The claws are fixed to the chains, so the body hangs over the sun of the rules wherever it swings.
 * While a falling tower goes by, he, the sun and the net swerve into the gap (`aside`): nothing goes through stone, and nobody aims at a chain at that time.
 */
import { Color, Group, Vector3, type InstancedMesh, type Mesh, type MeshBasicMaterial, type Object3D, type Vector4 } from 'three';
import { clamp, damp, HUE, lerp, rnd } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import { Coat } from '../../pod/art/flyer-coat.ts';
import { beat, ease, live, toward, window } from '../../pod/art/flyer-poses.ts';
import { I, makeRig, mirror, N, type Pose, type Rig, type Want } from '../../solar/art/dragon-rig.ts';
import type { FlightEvent, FlightView } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';
import { Net } from './dragon-chains.ts';
import { Balls, Jet } from './dragon-fire.ts';
import { CROSSLY, DRAW, FACE, FLEE, LOSS, OUCH, PLUNGE, POUR, REAR, RISE, ROAR, SNAP, SORE, SPIT, TAUNT, WHIP, WIND } from './dragon-poses.ts';
import { Lamps, Orb } from './dragon-sun.ts';
import { slim } from './mount.ts';

/** Radius of the sun, and when it hangs over the hero. */
const BALL = 2.4, SMALL = 1.1, /** out of the net it swells to this, and keeps it through the whole fall: what grows is only the way that is gone */ LOOSE = 5.2, /** at the end it goes home: seconds after the catch, how long, how large it hangs in the sky */ HOME = { at: 1.8, len: 2.6, r: 6 };
/** The points of his claws are so far over the middle of the sun and so far aside; his soles over it. */
const GRIP = { up: 3.75, out: 1.75 } as const, SOLES = 3.45;
/** Turned round to us: not quite, so that chest, neck and tail are all seen. */
const ROUND = 2.45;
/** Hearts of his lights, linear. */
const WARM = srgb('#FF9A32'), GOLDEN = srgb('#FFC050');
const V = new Vector3(), W = new Vector3(), L = new Vector3(), R = new Vector3(), MOUTH = new Vector3(), HEART = new Vector3(), HEAD = new Vector3(), ORB = new Vector3();

export class GreatDragon implements Part {
  readonly root = new Group(); private readonly body = new Group(); private readonly coat: Coat; private readonly orb = new Orb(); private readonly lamps = new Lamps(); private readonly net = new Net(); private readonly jet = new Jet(); private readonly balls = new Balls(); private readonly hubs: InstancedMesh; private readonly eyes: Object3D[];
  private readonly p = new Float64Array(N); private readonly last = new Float64Array(N); private readonly off = new Float64Array(N); private readonly vel = new Float64Array(N); private readonly run = new Float64Array(N); private key = ''; private first = true;
  private readonly want: Want = { x: 0, y: 0, z: 0, yaw: 0, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: false, L: false }, feet: false }, look: new Vector3(), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: (u) => this.whip - this.trail * (1 - u), far: 8.4, y: 5, lift: 0, arch: 0.5 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1.4 };
  /** Place before the hero (z), speed of it. */ private readonly at = new Vector3(); private readonly go = new Vector3(); private yaw = 0; private spin = 0; private roll = 0; private phase = 0; private side: 1 | -1 = 1; private sideAt = -9; private whip = Math.PI; private trail = 0;
  private readonly aside = new Vector3(); private sag = 0; private sagV = 0; private swing = 0; private swingV = 0; private pain = 0; private burst = 0; private spat = -9; private snapped = -9; private mood = ''; private since = 0; private act = ''; private actAt = 0; private broke = -9; private glow = 0; private spare = 0; private struck = false; private hung = 0; private sunSize = BALL; private readonly shift = new Vector3(); private loose = 0; private leap = 0; private held = 0;

  constructor(private readonly rig: Rig) {
    this.root.name = 'dragon'; slim(rig.root); this.coat = new Coat(rig.root); this.coat.seal(); this.body.add(rig.root); this.root.add(this.body, this.net.root, this.orb.mesh, this.lamps.mesh, this.jet.root, this.balls.mesh); let hubs: InstancedMesh | null = null;
    // his shadow falls nowhere: the light of the figures reaches only round the hero
    rig.root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const n = (m.material as { name: string }).name; m.castShadow = m.receiveShadow = false; (m.material as MeshBasicMaterial).fog = false; /* far away he is small, but never pale */ if (/dragon_cracks$/.test(n)) m.visible = false; if ((m as InstancedMesh).isInstancedMesh && /i_hub/.test(n)) hubs = m as InstancedMesh; }); this.hubs = hubs!; this.eyes = ['eye_R', 'eye_L'].map((k) => rig.root.getObjectByName(k)!);
  }
  reset() {
    this.first = true; this.key = this.mood = this.act = ''; this.rig.reset(); this.net.reset(); this.jet.reset(); this.balls.reset(); this.yaw = this.spin = this.roll = this.phase = this.pain = this.burst = this.sag = this.sagV = this.swing = this.swingV = this.glow = this.hung = 0; this.side = 1; this.sideAt = this.spat = this.snapped = this.broke = -9; this.aside.set(0, 0, 0); this.sunSize = BALL; this.struck = false;
    const w = this.want; w.tail.on = w.intake = w.open = w.core = w.mouthOn = 0; w.tipOn.R = w.tipOn.L = 0; w.stiff = 1.4;
  }

  onEvent(e: FlightEvent, v: FlightView, a: Air) {
    const j = this.rig.jolt, vz = v.flyer.speed;
    if (e.type === 'chain') {
      this.net.spot(e.id, V, v.flyer.z); a.sparks.burst(V, e.hp ? 14 : 34, e.hp ? 9 : 15, HUE.ice, 0.09, 0.6, 0.25, 0, vz / 16); a.sparks.burst(V, e.hp ? 10 : 22, 10, HUE.gold, 0.08, 0.7, 0.3, 0, vz / 12); this.net.hit(e.id, e.hp); this.rig.flap(e.hp ? 3 : 6);
      if (e.hp) { j.roll.hit(0.05, 1.6); j.pitch.hit(0, -1.2); this.sagV -= 3; } else { const s = Math.sign(V.x - v.sun.x) || 1; j.y.hit(-0.1, -4); j.roll.hit(0.12 * s, 4.6 * s); j.pitch.hit(-0.1, -3.6); j.hx.hit(-0.3 * s, -12 * s); j.hy.hit(0.2, 9); j.tail.hit(0, 11 * s); j.tailZ.hit(0, 9); this.sagV -= 9; this.swingV += 7 * s; this.pain = 1.2; }
    } else if (e.type === 'struck') {
      this.rig.chest(V); if (e.by === 'ball') { a.sparks.burst(V, 30, 14, HUE.gold, 0.1, 0.7, 0.3, 0, vz / 14); a.sparks.burst(V, 16, 10, HUE.ice, 0.09, 0.5, 0.2, 0, vz / 10); j.pz.hit(0.2, 7); j.pitch.hit(-0.1, -3.6); j.hz.hit(0.3, 12); j.hy.hit(0.2, 8); j.hroll.hit(0.2, 6); this.rig.flap(5); this.pain = 1; }
      else { V.x += rnd(-0.9, 0.9); V.y += rnd(-0.9, 0.9); V.z -= 0.8; a.sparks.burst(V, e.by === 'ray' ? 12 : 5, 7, HUE.ice, 0.07, 0.4, 0.2, 0, vz / 7); const k = e.by === 'ray' ? 1.6 : 0.5, s = Math.random() < 0.5 ? -1 : 1; j.roll.hit(0, 1.3 * k * s); j.hx.hit(0, 3 * k * s); j.pitch.hit(0, -0.8 * k); this.pain = Math.max(this.pain, 0.3 * k); }
    } else if (e.type === 'scene' && e.what === 'netbreak') { this.net.drop(); this.broke = a.t; this.rig.flap(6); }
    else if (e.type === 'scene' && e.what === 'caught') { a.flash = 1; V.set(v.sun.x, v.sun.y + LIFT, v.sun.z); a.sparks.burst(V, 60, 16, HUE.cream, 0.1, 1, 0.2, 0, vz / 16); a.sparks.burst(V, 30, 11, HUE.ice, 0.1, 1.1, 0.3, 0, vz / 11); }
    else if (e.type === 'act' && e.act === 'beam') { a.shake(v.beam?.fierce ? 0.55 : 0.32); j.hz.hit(-0.2, -8); this.rig.flap(-4); }
    else if (e.type === 'act' && e.act === 'bite') { this.snapped = a.t; a.shake(0.4); this.rig.mouth(V); a.sparks.burst(V, 16, 8, HUE.gold, 0.08, 0.45, 0.2, 0, vz / 8); }
    else if (e.type === 'warn' && e.act === 'topple') this.struck = false;
    else if (e.type === 'evade' && e.act === 'bite') this.pain = Math.max(this.pain, 0.3);
  }

  /** Where he has to swerve so that he does not go through a tower that falls across: written into V. */
  private room(v: FlightView) {
    V.set(0, 0, 0); let most = 0; for (const b of v.blocks) { if (b.kind !== 'falling') continue; const d = Math.abs(b.z - v.sun.z), k = ease((26 - d) / 17); if (k <= most) continue; most = k; if (b.hy > 5) { const s = Math.sign(b.x), free = b.x - s * (b.hx + 6), over = (v.sun.x - free) * s; V.set(over > 0 ? -s * over * k : 0, 0, 0); } else V.set(0, Math.max(0, b.y + b.hy + 3.2 - v.sun.y) * k, 0); } return V;
  }

  update(v: FlightView, a: Air, dt: number) {
    const f = v.flyer, d = v.dragon, t = a.t, p = this.p, w = this.want, A = this.at, q = this.first, falling = v.chapter === 2 || v.sun.state !== 'held', far = v.chapter === 0;
    if (d.mood !== this.mood) { this.mood = d.mood; this.since = t; } const act = d.act ?? ''; if (act !== this.act) { this.act = act; this.actAt = t; } const x = t - this.since, y = t - this.actAt;
    // ── sun: where the rules have it, on what is left of the net
    this.room(v); const quick = q ? 1e3 : 6; this.aside.x = damp(this.aside.x, V.x, quick, dt); this.aside.y = damp(this.aside.y, V.y, quick, dt); for (let n = Math.ceil(dt / 0.008), h = dt / Math.max(1, n); n-- > 0;) { this.sagV += (-this.sag * 95 - this.sagV * 6) * h; this.sag += this.sagV * h; this.swingV += (-this.swing * 60 - this.swingV * 4.5) * h; this.swing += this.swingV * h; }
    const caught = v.sun.state === 'caught', held = !falling; this.shift.set(this.aside.x + (held ? this.swing : 0), this.aside.y + (held ? this.sag : 0) + LIFT, 0); ORB.set(v.sun.x, v.sun.y, v.sun.z).add(this.shift);
    this.hung = caught ? damp(this.hung, 1, 5, dt) : 0; this.loose = damp(this.loose, falling ? 1 : 0, q ? 1e3 : 1.6, dt); this.leap = damp(this.leap, v.chapter === 2 && !caught ? f.rush ?? 0 : 0, 9, dt); this.held = caught ? this.held + dt : 0; this.sunSize = lerp(lerp(BALL, LOOSE, this.loose), SMALL, this.hung); if (caught) { /* on the point of the raised sword, but lower on the blade as long as the camera is so near that it would be cut off by the top of the picture */ V.copy(a.hero.tip); V.y += SMALL * 0.9; { const c = a.camera, far = V.z - c.position.z, top = W.set(V.x, V.y + SMALL * 1.25, V.z).project(c).y; V.y -= Math.max(0, top - 0.94) * far / c.projectionMatrix.elements[5]; } ORB.lerp(V, ease(this.hung)); ORB.x += 0.1 * Math.sin(t * 2.2) * this.hung; ORB.y += 0.12 * Math.sin(t * 3.1) * this.hung; /* and home into the sky, the only sun there is */ const up = ease((this.held - HOME.at) / HOME.len); if (up > 0) { const c = a.camera.position; V.set(c.x - 6 * up, c.y + 26 * up, c.z + 92); ORB.lerp(V, up * up); this.sunSize = lerp(this.sunSize, HOME.r, up * up); } }

    // ── what he does
    let key = 'flee', soft = 0.42, turn = 0, wings = 1, tempo = 1, intake = 0, glow = 0, tail = 0, hold = held ? 1 : 0, mouth = 0, tx = d.x + this.aside.x * 1.05, ty = d.y - 4 + SOLES + this.aside.y, rate = 6.5, eyes = 0, pose: Pose = FLEE; const z = d.z - f.z; w.look.copy(a.hero.chest); w.stiff = damp(w.stiff, 1.4, 5, dt);
    if (this.first || Math.abs(tx) > 1.6 && t - this.sideAt > 4 && !act && d.mood !== 'hurt') { const s = tx > 0 ? -1 : 1; if (s !== this.side) { this.side = s; this.sideAt = t; } }       // his face towards the middle of the picture
    if (d.mood === 'gone') { key = 'gone'; pose = RISE; const g = x; tx = this.side * -6 + d.x * 0.6; ty = d.y + 3 + 9 * g * g; wings = 1.15; tempo = 1.5; rate = 5; }
    else if (v.chapter === 1 && falling || d.mood !== 'far' && falling && v.chapter < 2) {     // the net has just broken
      const g = t - this.broke; if (g > 0.4) this.side = tx > 0 ? -1 : 1; /* he turns through the middle of the picture, not out of it */ key = g < 0.4 ? 'ouch' : g < 1.25 ? 'loss' : 'roar'; pose = g < 0.4 ? OUCH : g < 1.25 ? LOSS : ROAR; soft = g < 0.4 ? 0.1 : 0.3; turn = g < 0.4 ? this.turned() : g < 1.25 ? 0.4 : ROUND * 0.9; if (g < 1.25) w.look.copy(ORB); intake = g > 1.35 ? 0.5 : 0; glow = intake; ty = d.y - 1; wings = g < 0.3 ? 0.3 : 1.1; tempo = 1.25;
    } else if (v.chapter === 2) {
      ty = d.y - 2.2; rate = 5; key = 'plunge'; pose = PLUNGE; wings = 0.55; tempo = 1.2; const out = d.x > 0 ? 1 : -1; this.side = out > 0 ? -1 : 1;
      if (d.mood === 'hurt') { key = x < 0.42 ? 'ouch' : 'plunge'; if (x < 0.42) { pose = OUCH; soft = 0.1; } tx = out * 13; ty += 2; }
      else if (act === 'bite') {
        // seen from behind: he is at the left edge for +1. He means the half on his own side
        const s = -d.side, k = d.k, dart = ease((k - 0.74) / 0.22), shut = t - this.snapped < 0.5, back = shut ? ease((t - this.snapped - 0.16) / 0.3) : 0, r = clamp(k * 2.4); this.side = s > 0 ? -1 : 1; key = dart > 0 && back < 0.6 ? 'snap' : 'rear'; pose = key === 'snap' ? SNAP : REAR; soft = key === 'snap' ? 0.12 : 0.4; turn = -s * this.side * (1.2 + 0.75 * r); tempo = 1.3; rate = 7;
        tx = s * lerp(12.5, 10.2 - 1.4 * dart, r); ty = lerp(d.y - 2, f.y * 0.5 - 1.6, r); const in1 = dart * (1 - back); mouth = ease(k * 2) * 0.96; w.mouth.set(s * lerp(6.4 + 0.4 * Math.sin(t * 5) * (1 - dart), 2.9, in1), LIFT + lerp(f.y * 0.5 + 2.3 + 0.3 * Math.sin(t * 7), f.y * 0.7 + 0.7, in1), f.z + lerp(6.8, 4.9, in1)); w.look.set(-s * 5, LIFT + f.y * 0.7 + 0.5, f.z + lerp(1.5, -1, in1)); intake = 0.22 + 0.2 * k; glow = 1; eyes = 0.5 + 0.5 * k;
      }
    } else if (d.mood === 'hurt') { key = x < 0.45 ? 'ouch' : 'sore'; pose = x < 0.45 ? OUCH : SORE; soft = x < 0.45 ? 0.1 : 0.32; turn = x < 0.4 ? this.turned() : 0; wings = x < 0.25 ? 0.3 : 1.15; tempo = 1.3; }
    else if (act === 'beam') {
      const b = v.beam, k = b?.k ?? 0, hot = !!b && (b.live || k > 0.93); turn = ROUND; if (!b) { key = 'face'; pose = FACE; soft = 0.3; } else { V.set(b.x, b.y + LIFT, f.z); w.look.copy(V); if (hot) { key = 'pour'; pose = POUR; soft = 0.12; intake = 0.7; glow = 1; wings = 0.7; } else { key = k < 0.12 ? 'face' : 'draw'; pose = k < 0.12 ? FACE : DRAW; soft = 0.38; intake = ease(k * 1.15); glow = ease(k * 1.4); wings = 0.6; } }
    } else if (act === 'balls') {
      turn = ROUND; const n = v.balls.length; let young = 9; for (const b of v.balls) if (!b.back) young = Math.min(young, v.time - b.since); if (young < 0.1 && t - this.spat > 0.25) { this.spat = t; const j = this.rig.jolt; j.hz.hit(-0.3, -13); j.pitch.hit(0, -2.2); j.pz.hit(0, 4); this.rig.flap(3); this.burst = 1; }
      const s = t - this.spat; key = s < 0.24 ? 'spit' : n || y < 1.2 ? 'draw' : 'face'; pose = s < 0.24 ? SPIT : key === 'draw' ? DRAW : FACE; soft = s < 0.24 ? 0.08 : 0.26; intake = s < 0.24 ? 0.5 : 0.85 * ease(y / 0.5); glow = 0.8; wings = 0.75;
    } else if (act === 'topple') {
      let b = null as FlightView['blocks'][number] | null; for (const c of v.blocks) if (c.kind === 'falling' && (!b || c.tip < b.tip)) b = c; const s = b && b.x < 0 ? -1 : 1; if (y < 0.9) { this.side = s < 0 ? 1 : -1; key = y < 0.2 ? 'wind' : 'whip'; pose = y < 0.2 ? WIND : WHIP; soft = 0.14; turn = y < 0.2 ? 0.9 : 0.2; tail = window(y, 0.02, 0.85, 0.14); const g = ease((y - 0.08) / 0.34); this.whip = s * lerp(3.0, 0.75, g); this.trail = s * 0.8 * Math.sin(Math.PI * clamp(y / 0.5)); w.tail.y = ORB.y + SOLES + 2.2; w.tail.lift = 1.2; w.stiff = 5; }
      if (b && y > 0.34 && !this.struck) { this.struck = true; a.shake(0.3); for (let i = 0; i < 3; i++) { V.set(b.x - Math.sign(b.x) * b.hx * rnd(0.2, 1), b.y + LIFT + b.hy * rnd(0.1, 0.9), b.z - b.hz - 0.5); a.sparks.burst(V, 12, 16, HUE.gold, 0.22, 1.1, 0.4); } }
    } else {      // away with it, now and then a laugh; the last chain makes him cross
      const m = (t * 0.19) % 1; if (d.mood === 'rage') { key = 'cross'; pose = CROSSLY; tempo = 1.25; glow = 0.4; } else if (!far && m > 0.55 && m < 0.75 && this.pain < 0.1) { key = 'taunt'; pose = TAUNT; } wings = 1.05; tx += 0.5 * Math.sin(t * 0.9);
    }
    const jaw = p[I.jaw]; p.set(pose); if (this.act === 'bite' && t - this.snapped < 0.5) p[I.jaw] = t - this.snapped > 0.03 ? 0.02 : jaw; if (key === 'taunt') { p[I.hy] += 0.16 * Math.abs(Math.sin(t * 11)); p[I.jaw] += 0.16 * Math.sin(t * 22); } if (key === 'draw' || key === 'rear') { const k = 0.03 + 0.05 * intake; p[I.hx] += k * Math.sin(t * 47); p[I.hy] += k * Math.sin(t * 41); } if (key === 'pour' || key === 'roar') { p[I.hx] += 0.07 * Math.sin(t * 61); p[I.hy] += 0.07 * Math.sin(t * 53); p[I.jaw] += 0.05 * Math.sin(t * 57); }
    if (this.side < 0) mirror(p);

    // ── on a spring, leaning into every move
    if (q) { A.set(tx, ty, z); this.go.set(0, 0, 0); this.yaw = turn * this.side; this.spin = 0; }
    for (let n = Math.max(1, Math.ceil(dt / 0.01)), s = dt / n; n-- > 0;) { const G = this.go, k = rate * rate, c = 2 * rate * 0.9; G.x += ((tx - A.x) * k - G.x * c) * s; G.y += ((ty - A.y) * k - G.y * c) * s; A.x += G.x * s; A.y += G.y * s; const r = 7; this.spin += ((turn * this.side - this.yaw) * r * r - this.spin * 2 * r * 0.85) * s; this.yaw += this.spin * s; } A.z = z + (mouth ? ease(d.k * 2) * 1.6 : 0);
    const cs = Math.cos(this.yaw); this.roll = damp(this.roll, clamp(-this.go.x * 0.07 * cs - this.spin * 0.08, -0.6, 0.6), 8, dt); p[I.roll] += this.roll; p[I.pitch] += clamp(-this.go.y * 0.04, -0.3, 0.3); this.phase += dt * 7.4 * tempo * (held && !far ? 0.86 : 1); live(p, t, 0.8); beat(p, this.phase, wings * 0.92);

    // ── one pose runs out softly into the next (as flyer.ts)
    this.pain = damp(this.pain, 0, 4.5, dt); if (this.pain > 0.02) { const k = Math.min(1, this.pain); p[I.jaw] = Math.max(p[I.jaw], 0.95 * k); p[I.lid] += (0.7 - p[I.lid]) * k * 0.7; p[I.brow] += (-0.34 - p[I.brow]) * k; }
    if (key !== this.key) { for (let i = 0; i < N; i++) { this.off[i] = q ? 0 : this.last[i] - p[i]; this.vel[i] = q ? 0 : clamp(this.run[i], -30, 30); } this.key = key; }
    const kk = 5.2 / soft, e = Math.exp(-kk * dt); for (let i = 0; i < N; i++) { const o = this.off[i], u = this.vel[i], c = (u + kk * o) * dt; this.off[i] = (o + c) * e; this.vel[i] = (u - kk * c) * e; p[i] += this.off[i]; if (dt > 1e-5) this.run[i] = q ? 0 : (p[i] - this.last[i]) / dt; } this.last.set(p);
    w.x = A.x; w.y = A.y + LIFT; w.z = f.z + A.z; w.yaw = this.yaw; w.intake = damp(w.intake, intake, 14, dt); w.mouthOn = damp(w.mouthOn, mouth, mouth > w.mouthOn ? 9 : 6, dt); w.tail.on = damp(w.tail.on, tail, tail > w.tail.on ? 18 : 6, dt); this.glow = damp(this.glow, glow, 9, dt); w.core = 1.2 * this.glow; w.open = damp(w.open, glow > 0.3 ? 1 : 0, 8, dt);
    // claws on the chains: they stay beside the sun, whichever way he turns
    { const c = Math.cos(this.yaw + p[I.yaw]), s = Math.sin(this.yaw + p[I.yaw]), o = GRIP.out; for (const k of ['R', 'L'] as const) { const m = k === 'R' ? 1 : -1; w.tipOn[k] = q ? hold : damp(w.tipOn[k], hold, hold ? 9 : 14, dt); w.tip[k].set(ORB.x + m * o * c, ORB.y + GRIP.up - 0.45 * this.sag, ORB.z - m * o * 0.55 * s + 0.1); } }
    this.rig.update(p, w, t, dt); this.first = false;

    // ── what he carries
    this.rig.mouth(MOUTH); this.rig.chest(HEART); this.rig.head(HEAD); this.rig.claw('R', L); this.rig.claw('L', R); if (held || this.broke > -9) { const flip = L.x < R.x; if (flip) { V.copy(L); L.copy(R); R.copy(V); } this.net.update(v.chains, this.shift, ORB, BALL, L, R, f.z, t, dt); } else this.net.root.visible = false; if (held) this.net.root.visible = true;
    for (const c of v.chains) if (held && c.hp === 1 && dt > 0 && rnd(0, 1) < dt * 26) { this.net.spot(c.id, W, f.z); a.sparks.one(W.x + rnd(-0.2, 0.2), W.y, W.z - 0.5, rnd(-2, 2), rnd(0.5, 3), f.speed + rnd(-2, 1), rnd(0.35, 0.7), HUE.gold, 0.09, 0, 0, 9); }
    const eye = a.camera.position; this.orb.set(ORB, this.sunSize, eye.distanceTo(ORB), 1 + 0.12 * Math.sin(t * 5.3) + 0.9 * a.flash + 0.55 * this.leap, this.hung * 0.75, t, falling && !caught ? 1 : 0); a.sun.at.copy(ORB); a.sun.r = this.sunSize; a.sun.on = damp(a.sun.on, v.chapter === 2 && !caught ? 1 : 0, 6, dt);
    this.jet.update(v.beam, MOUTH, f, eye.z, f.speed, V.lerpVectors(HEART, ORB, 0.45), a.sparks, t, dt); this.balls.update(v.balls, v.time, MOUTH, HEART, f.z, f.speed, a.sparks, t, dt); this.burst = damp(this.burst, 0, 9, dt);

    // ── lights: on his body, for the others, on the stones
    const warm = held ? 5.5 - 3 * this.glow : 1 + 0.4 * this.glow; this.coat.update(held ? ORB : HEART, MOUTH, warm, t); this.lamps.tick(t); const B = this.lamps, g = this.glow, pulse = 0.9 + 0.1 * Math.sin(t * 6.5), hub = this.hubs.instanceMatrix.array as Float32Array; for (let i = 0; i < 2; i++) { const j = i * 16; W.set(hub[j + 12], hub[j + 13], hub[j + 14]); B.set(i, W, 1.15, 0.8 * pulse, 0.4 * pulse, 0.07, 0.5); }
    { const c = 0.5 + 0.8 * g * pulse; B.set(2, HEART, 1.8 + 0.8 * g, c, 0.55 * c, 0.12 * c, 0.6); const m = 0.2 + 1.1 * w.intake + 1.6 * this.burst + 0.8 * this.jet.heat + 0.5 * eyes; B.set(3, MOUTH, 1.0 + 1.5 * w.intake + 1.2 * this.burst + 1.3 * this.jet.heat, m, 0.55 * m, 0.12 * m, 0.9); this.spare = damp(this.spare, Math.max(eyes, key === 'draw' ? 0.35 * g : 0), 10, dt); for (let i = 0; i < 2; i++) { const e1 = this.spare; this.eyes[i].getWorldPosition(W); B.set(4 + i, W, e1 > 0.03 ? 0.9 + 0.7 * e1 : 0, 1.3 * e1, 0.75 * e1, 0.15 * e1, 0.9); } }
    const o = a.dragon; o.mouth.copy(MOUTH); o.chest.copy(HEART); o.head.copy(HEAD); o.shown = v.chapter > 0 && d.mood !== 'gone' && HEAD.z - f.z < 60;
    { const at = a.s.u.uFire.value as Vector4[], c = a.s.u.uFireC.value as Color[], flick = 0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 17 + 1), h = this.jet.heat * flick; at[0].set(ORB.x, ORB.y, ORB.z, caught ? 26 : 15); c[0].copy(GOLDEN).multiplyScalar(caught ? 2.6 : 1.8); at[1].set(MOUTH.x, MOUTH.y, MOUTH.z, 8); c[1].copy(WARM).multiplyScalar(0.9 * w.intake + 2 * h); for (let i = 0; i < 3; i++) { this.jet.at(0.3 + 0.33 * i, V); at[2 + i].set(V.x, V.y, V.z, 11); c[2 + i].copy(WARM).multiplyScalar(2.4 * h); } }
  }
  /** Half round, as he was: a blow does not turn him first. */
  private turned() { return Math.abs(this.yaw) > 1.2 ? ROUND : 0; }
  warm(on: boolean) { if (on) this.net.root.visible = true; }
}
export const makeDragon = async () => new GreatDragon(await makeRig());
