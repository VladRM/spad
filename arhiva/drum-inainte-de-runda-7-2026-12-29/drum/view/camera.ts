/**
 * The director of the road. All shots are the same few numbers (angle, distance, height, aim, lens), so one runs into the next without a cut:
 *   run      behind him, low; wider with speed; leans with a step aside, sinks under wings and ladders, rises with a jump
 *   thief    looks up to him; closer when he is tired; a short shot from the side when he loses the lantern
 *   recruit  turns to the side so far that hero and recruit always stand beside each other: before a blow a little, when he is open or struck nearly from the side
 *   special  from below while the sword grows, wide from the side for the blow, then after the one who flies
 *   joy, gate from behind (low, the great light), much later the last look back over the lit road; the crane at the very beginning
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp, RAD, wrap } from '../../act/view/fx/glsl.ts';
import { SPOT } from '../tuning.ts';
import type { RoadEvent, RoadView } from '../types.ts';

/** Angle; distance behind the pivot; height of the eye; height of the aim; how far beyond the pivot it is; sideways, of the eye and of the aim; lens; pivot between hero 0 and recruit 1. */
const YAW = 0, DIST = 1, EYE = 2, LOOK = 3, AHEAD = 4, SIDE = 5, AIM = 6, FOV = 7, MID = 8, N = 9;
/** Seconds after the victory; before that the light of the gate has already carried a player of the whole level away. */
const LOOK_BACK = 3.8;
const P = new Vector3(), UP = new Vector3(), AT = new Vector3();
export class RoadCamera {
  readonly camera = new PerspectiveCamera(56, 16 / 9, 0.1, 260);
  private readonly now = new Float64Array(N); private readonly vel = new Float64Array(N); private readonly goal = new Float64Array(N);
  private fresh = true; private t = 0; private x = 0; private z = 0; private lift = 0; private wasX = 0; private drift = 0; private roll = 0; private run = 0; private kick = 0; private kickV = 0; private shake = 0; private out = 0;
  /** On which side of the hero the recruit is seen, +1 right. */ private side: 1 | -1 = -1; private axis = 0; private foeX = 0; private foeZ = 3; private struck = 9; private robbed = 9; private crane = 9; private back = 0; private end = 0; private joy = 0; private gate = 0;
  private asideOn = 0; private asideNow = 0; private views = -1; private w = 16; private h = 9;

  resize(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / Math.max(1, h); this.views = -1; this.camera.updateProjectionMatrix(); }
  aside(on: boolean) { this.asideOn = on ? 1 : 0; }
  /** The next picture is where it should be, without a way there. */
  snap() { this.fresh = true; this.vel.fill(0); this.back = this.kick = this.kickV = this.shake = this.out = this.end = this.joy = this.gate = this.roll = this.drift = this.lift = 0; this.struck = this.robbed = this.crane = 9; this.side = -1; }
  private hit(push: number, shake: number) { this.kickV += push; this.shake = Math.min(1, Math.max(this.shake, shake)); }
  private feel(e: RoadEvent, v: RoadView) {
    switch (e.type) {
      case 'part': if (e.index === 0 && v.at === 'run' && v.stats.seconds < 1) this.crane = 0; break;
      case 'strike': if (e.kind === 'chimney') this.hit(-1.2, 0.42); break;
      case 'land': this.hit(-0.8, 0.22); break;
      case 'evade': if (e.ask === 'shield') this.hit(-2.6, 0.32); else if (e.perfect) this.hit(2.2, 0); break;
      case 'stumble': this.hit(-4.5, 0.6); break;
      case 'missed': if (e.kind === 'web') this.hit(-3.5, 0.4); break;
      case 'cut': if (e.kind === 'thief') { this.hit(7, 0.5); if (e.nth === e.of) this.robbed = 0; } else if (e.kind === 'web') this.hit(6, 0.42); else this.hit(e.nth === 1 ? 0.8 : 0, 0); /* a lantern is lit, not struck */ break;
      case 'swing': for (const g of v.recruits) if (g.id === e.id && g.blow === 'slam') this.hit(-2.5, 0.6); break;
      case 'hit': if (e.special) { this.struck = 0; this.hit(13, 0.9); } else this.hit(5 + 1.6 * e.nth, 0.26 + 0.1 * e.nth); break;
      case 'clang': this.hit(-1.8, 0.16); break;
      case 'special': this.hit(-3, 0.1); break;
      case 'hurt': this.hit(-6, 0.7); break;
      case 'beaten': this.hit(3, 0.35); break;
    }
  }
  private set(yaw: number, dist: number, eye: number, look: number, ahead: number, side: number, aim: number, fov: number, mid: number) { const g = this.goal; g[YAW] = yaw; g[DIST] = dist; g[EYE] = eye; g[LOOK] = look; g[AHEAD] = ahead; g[SIDE] = side; g[AIM] = aim; g[FOV] = fov; g[MID] = mid; }

  /** dt: real seconds. see: points that must be inside the picture in an arena. glance: something beside the road that is worth a look. */
  update(v: RoadView, events: readonly RoadEvent[], dt: number, see: readonly Vector3[], glance: Vector3 | null = null) {
    for (const e of events) this.feel(e, v); const h = v.hero, c = this.camera, G = this.goal, slow = dt * Math.max(0.5, Math.min(1, v.pace)); this.t += dt; this.struck += slow; this.robbed += slow; this.crane += dt;
    if (this.fresh || Math.abs(h.z - this.z) > 8) { this.x = this.wasX = h.x; this.z = h.z; }
    this.x = damp(this.x, h.x, 8, dt); this.z = damp(this.z, h.z, h.speed > 1 ? 70 : 13, dt); this.lift = damp(this.lift, h.y, 10, dt); this.run = damp(this.run, clamp((h.speed - 1.5) / 5) * (1 - 0.7 * h.stumble), 3.5, dt);
    if (dt > 0) this.drift = damp(this.drift, clamp((h.x - this.wasX) / dt, -9, 9), 9, dt); this.wasX = h.x;
    let foe = null as RoadView['recruits'][number] | null; for (const g of v.recruits) if (g.id === v.focus) foe = g; const fight = v.at === 'fight', won = v.state === 'won', grand = won && v.part === 2; let time = 0.3;
    this.joy = v.at === 'cheer' || won && !grand ? this.joy + (this.struck < 1.75 ? 0 : dt) : 0; const naked = v.at === 'cheer' && this.struck < 1.75;   /* who lost his armour is laughed at first */ this.gate = v.at === 'gate' || grand ? this.gate + dt : 0; this.end = grand ? this.end + dt : 0;
    if (fight) {
      // Where he is or will be; who flies away is followed only with the eyes.
      if (foe && foe.act !== 'beaten') { if (foe.act === 'enter') { this.foeX = 0; this.foeZ = v.arenas[v.part] + SPOT[foe.kind]; } else { this.foeX = foe.x; this.foeZ = foe.z; } } else if (!foe) { this.foeX = 0; this.foeZ = v.arenas[v.part] + 1.5; }
      if (h.x > 0.55) this.side = 1; else if (h.x < -0.55) this.side = -1;                    // a step aside: the recruit stays on the inner side
      const dx = this.foeX - h.x, dz = this.foeZ - h.z, d = Math.hypot(dx, dz), stout = foe?.armour ? 1.75 : 1.4, near = v.chance || h.act === 'slash' || foe?.act === 'open' || foe?.act === 'hurt' || foe?.act === 'beaten' || !!foe?.armour && foe.act === 'after';
      const special = h.act === 'special' || this.struck < 1.3; if (!special && foe?.act !== 'beaten' && d > 0.8) this.axis = Math.atan2(dx, dz); const to = this.axis, long = clamp((d - 3.6) / 1.6), yaw = to + this.side * Math.asin(clamp(stout / (near || special ? 1.55 : Math.max(1.5, d * lerp(0.72, 0.52, long))), 0, near || special ? 0.86 : 0.66));
      if (special) { this.set(to + this.side * 1.12, 6.1 - 0.9 * ease(this.struck - 0.4), 1.5, (h.act === 'special' && this.struck > 1.3 ? 0.95 : 1.05) + 1.1 * ease((this.struck - 0.3) / 0.6) * (this.struck < 1.3 ? 1 : 0), 0, 0, 0, 50, 0.5); time = h.act === 'special' && this.struck > 1.3 ? 0.12 : 0.3; }
      else if (h.act === 'raise') { this.set(to + this.side * 1.0, 5.3, 1.05, 1.7, 0, 0, 0, 54, 0.3); time = 0.22; }
      else if (near) { const up = foe?.act === 'beaten' ? ease(foe.since / 0.5) : 0; this.set(yaw, 5.0 + 0.7 * up, 1.95, 1.05 + 0.7 * up, 0, 0, 0, 46, 0.5); time = 0.17; }
      else { this.set(yaw, 4.0 + 0.25 * d + long * 0.55 - 0.4 * clamp((d - 5.3) / 3), 1.95, 1.02, 0, 0, 0, lerp(44, 37, long) + 9 * clamp((d - 5.3) / 3), 0.5 * Math.min(1, 4.6 / d) * (1 - 0.6 * clamp((d - 5.3) / 3))); time = foe?.act === 'enter' ? 0.34 : 0.2; if (foe?.act === 'enter') G[LOOK] += 0.9 * (1 - ease(foe.k * 1.35)); }
      G[LOOK] += this.lift * 0.35; G[EYE] += this.lift * 0.12;
    } else if (grand) {
      // First he stands small before the great light, seen from behind, slowly nearer: the light of the gate grows out of this picture into the next road (road-light.ts).
      // Whoever plays the road alone stays longer: then round him, until the whole road lies behind him, full of light.
      const near = clamp(this.end / 3.8), k = ease((this.end - LOOK_BACK) / 2.2); this.set(lerp(0, Math.PI * 0.955, k), lerp(8.2 - 1.3 * near, 2.02, k), lerp(2.45, 2.2, k), lerp(2.55, 1.72, k), lerp(3, 3.4, k), 0, lerp(0, -0.75, k), lerp(56, 66, k), 0); time = this.end < 1 ? 0.5 : 0.14;   // 2.02: before the veil of light in the gate, not in it
    } else if (naked) { this.set(this.axis + this.side * 1.12, 5.4, 1.5, 1.3, 0, 0, 0, 50, 0.5); time = 0.3; }
    else if (this.joy > 0) { const k = ease(this.joy / 0.9); this.set(lerp(this.side * 0.7, this.side < 0 ? -2.25 : 2.75, k), 3.7, lerp(1.9, 1.15, k), 1.2, 0, 0, 0.35 * this.side, 47, 0); time = 0.26; this.back = 0.5; }
    else if (v.at === 'gate') { const k = ease(this.gate / 1.4); this.set(0, lerp(4.4, 7.4, k), lerp(2.2, 3.7, k), lerp(1.3, 2.4, k), 8, -0.5 * (1 - k), -0.3 * (1 - k), lerp(58, 64, k), 0); time = 0.42; }
    else {
      const still = (1 - this.run) * (1 - h.stumble); this.set(0, 3.75 + 1.3 * still, 2.72 - 0.5 * still + this.lift * 0.42, /* high enough to see over his head what comes in his own lane */ 1.2 - 0.08 * still + this.lift * 0.45, 8, -0.75 + this.x * 0.3, -0.4 + this.x * 0.32, 52 + 10.5 * this.run, 0); this.back = Math.max(0, this.back - dt * 0.18); time = 0.24 + this.back * 0.4;
      let thief = null as RoadView['things'][number] | null; for (const o of v.things) if (o.kind === 'thief') thief = o;
      if (thief && thief.mood !== 'down') { const near = thief.state === 'near' || thief.mood === 'hurt' ? 1 : 0; G[LOOK] += 0.12 - 0.02 * near; G[AIM] -= clamp(thief.x - h.x, -2, 2) * (0.1 + 0.12 * near); G[FOV] -= 6 * near; G[YAW] = -0.21 * near; G[EYE] += 0.12 * near; }   // tired: beside the hero, never behind him
      if (glance && this.robbed > 1.1) { const dz = glance.z - h.z; G[AIM] -= clamp(0.5 * (glance.x - this.x) * 11.5 / Math.max(2, dz + 3.5), -2.4, 2.4) * ease((9 - dz) / 4) * ease((dz + 1.2) / 1.5); }
      if (this.robbed < 1.15) { const k = Math.sin(Math.PI * clamp(this.robbed / 1.15)); G[YAW] = -0.42 * k; G[EYE] = lerp(G[EYE], 1.3, k); G[LOOK] += 0.5 * k; G[FOV] -= 6 * k; G[AHEAD] = lerp(8, 5, k); time = 0.16; }
    }
    // ── every number glides to its place, without a jerk at the start
    const X = this.now, V = this.vel; if (this.fresh) for (let i = 0; i < N; i++) X[i] = G[i]; G[YAW] = X[YAW] + wrap(G[YAW] - X[YAW]);
    if (dt > 0) for (let i = 0; i < N; i++) { const w = 2 / time, q = w * dt, f = 1 / (1 + q + 0.48 * q * q + 0.235 * q * q * q), d = X[i] - G[i], a = (V[i] + w * d) * dt; V[i] = (V[i] - w * a) * f; X[i] = G[i] + (d + a) * f; }
    const n = Math.max(1, Math.ceil(dt / 0.009)), s = dt / n; for (let i = 0; i < n; i++) { this.kickV += (-this.kick * 210 - this.kickV * 19) * s; this.kick += this.kickV * s; } this.shake = Math.max(0, this.shake - dt * 2.7);
    // ── the crane of the first moment: from the roofs down behind him
    const high = 1 - ease(this.crane / 1.9), yaw = X[YAW], F0 = Math.sin(yaw), F1 = Math.cos(yaw), R0 = -F1, R1 = F0, dist = Math.max(1.9, X[DIST] - this.kick * 1.1 + this.out + high * 2.6);
    const px = this.x + (this.foeX - this.x) * X[MID], pz = this.z + (this.foeZ - this.z) * X[MID], q = this.shake * this.shake * 0.1, t = this.t, ax = Math.sin(t * 61) * q, ay = Math.sin(t * 73 + 1) * q, step = Math.sin(t * 9.4) * 0.018 * this.run;
    P.set(px - F0 * dist + R0 * (X[SIDE] + ax), X[EYE] + ay + step + high * 3.6, pz - F1 * dist + R1 * (X[SIDE] + ax));
    // ── nothing goes through the lens: under wings and ladders, over a lantern that was missed
    let under = 0; if (v.at === 'run') for (const o of v.things) { const dz = Math.abs(o.z - P.z - 0.4); if (o.kind === 'moth' || o.kind === 'ladder') { const k = ease((5 - dz) / 3.2); under = Math.max(under, ease((7.2 - dz) / 2.6)); P.y = lerp(P.y, Math.min(P.y, 0.92), k); } else if (o.kind === 'lantern' && o.state !== 'cut' && Math.abs(o.x - P.x) < 1.5) P.y = Math.max(P.y, lerp(P.y, o.y + 1.35, ease((3.4 - dz) / 2.4))); }
    if (fight) { const cz = v.arenas[v.part], x = P.x, z = P.z - cz, r = Math.hypot(x, z); if (r > 6.5 && Math.abs(x) > 2.4) { P.x *= 6.5 / r; P.z = cz + z * 6.5 / r; } }
    c.position.copy(P); AT.set(px + F0 * X[AHEAD] + R0 * X[AIM], X[LOOK] - 0.64 * under + ay * 0.5 - high * 0.5, pz + F1 * X[AHEAD] + R1 * X[AIM]);
    this.roll = damp(this.roll, clamp(-this.drift * 0.0075, -0.05, 0.05) * (fight ? 0.35 : 1) + Math.sin(t * 47) * q * 0.25, 14, dt); UP.set(R0 * Math.sin(this.roll), Math.cos(this.roll), R1 * Math.sin(this.roll)); c.up.copy(UP); c.lookAt(AT);
    const least = 2 * Math.atan(Math.tan(36 * RAD) / c.aspect) / RAD, fov = Math.max(X[FOV] - this.kick * 4.2, least); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    this.asideNow = this.fresh ? this.asideOn : damp(this.asideNow, this.asideOn, 5, dt); if (this.asideNow < 0.002) this.asideNow = 0; if (this.asideNow !== this.views) { this.views = this.asideNow; if (this.asideNow) c.setViewOffset(this.w, this.h, -this.w * 0.17 * this.asideNow, 0, this.w, this.h); else c.clearViewOffset(); }
    c.updateMatrixWorld();
    let most = 0; for (const p of see) { AT.copy(p).project(c); if (AT.z < 1) most = Math.max(most, Math.abs(AT.x - 0.34 * this.asideNow) / 0.94, AT.y / 0.93, -AT.y / 1.02); } const want = fight && v.state === 'play' ? clamp((most - 1) * 5 + (most > 0.93 ? this.out : 0), 0, 1.6) : 0; this.out = damp(this.out, want, want > this.out ? 5 : 1.6, dt);
    this.fresh = false;
  }
}
