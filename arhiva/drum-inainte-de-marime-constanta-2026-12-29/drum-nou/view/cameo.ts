/**
 * The theft, told at the very beginning: the little thief swoops in beside the hero, holds up the big lantern, the lamps close by fly into it, he laughs at us and whizzes away; behind him the street goes dark.
 * Only a picture: he is a make-believe Thing for the rig of the third stretch (thief.ts, `stunt`), the rules know nothing of him. When he is gone the rig is reset, so that stretch begins as ever.
 * The town reads `theft` (root.userData.theft): where the light flies to, and when a lamp goes out.
 */
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../../act/view/fx/glsl.ts';
import type { Stunt, Thief } from '../art/thief.ts';
import { LOOKS, type Pose } from '../art/thief-acts.ts';
import type { ThiefRig } from '../look.ts';
import type { RoadEvent, RoadView, Thing } from '../types.ts';

export interface Theft { /** the lantern in his hands */ at: Vector3; /** how much it shines, 0..1 */ full: number; /** seconds of the night at which a lamp so far before the hero goes out */ dark(ahead: number): number }
/** Seconds: he is there, the light comes to him, he laughs, crouches, is off, is gone. */
const HERE = 0.42, TAKE = 0.5, LAUGH = 0.74, CROUCH = 1.22, OFF = 1.38, GONE = 2.7;
/** From aside past the lens to his place, on the side where the sword is not; far away over the lamps. Units before the hero. */
const FROM = [5.6, 6.2, -3.5], POSE = [2.25, 2.6, 2.6], LOW = [2.35, 2.35, 2.1], AWAY = [4.5, 4.3, 92], CLIMB = 9, RUSH = 1.9, SIZE = 1.45;
const back = (k: number) => { const u = clamp(k) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };

export class Cameo {
  private t = -1; private t0 = 0; private rig: Thief | null = null;
  private readonly thing: Thing = { id: -7, kind: 'thief', x: 0, y: 0, z: 0, places: [], group: 0, left: 9, k: 0, state: 'coming', since: 0, degrees: 0, mood: 'flee', hp: 3 };
  private readonly stunt: Stunt = { act: 'hello', size: SIZE, shine: 1, pose: (p) => this.pose(p) };
  private readonly theft: Theft = { at: new Vector3(), full: 0, dark: (ahead) => ahead < 9 ? TAKE + 0.03 * Math.max(0, ahead + 6) : OFF + (GONE - 0.25 - OFF) * clamp((ahead - LOW[2]) / (AWAY[2] - LOW[2])) ** (1 / RUSH) };

  onEvent(e: RoadEvent, v: RoadView, rig: ThiefRig) { if (e.type === 'part' && e.index === 0 && v.at === 'run' && v.stats.seconds < 1 && v.hero.z < 3 && 'stunt' in rig) { this.stop(); this.rig = rig as Thief; this.t0 = v.time; this.t = 0; } else if (e.type === 'retry') this.stop(); }
  /** Who is to be shown now, null = nobody. `robber`: the true one always goes first. */
  who(v: RoadView, robber: Thing | null): Thing | null {
    if (!this.rig) return robber; const t = this.t = v.time - this.t0; if (robber || t < 0 || t > GONE || v.at !== 'run') { this.stop(); return robber; }
    const o = this.thing, s = this.stunt, a = t < HERE ? FROM : t < OFF ? POSE : LOW, b = t < HERE ? POSE : t < OFF ? LOW : AWAY, u = clamp((t - OFF) / (GONE - OFF)), k = t < HERE ? back(t / HERE) : t < OFF ? ease((t - CROUCH) / (OFF - CROUCH)) : u ** RUSH, up = t < OFF ? k : 1 - (1 - u) ** 2.6;
    o.x = lerp(a[0], b[0], t < OFF ? k : ease(u * 2)); o.y = lerp(a[1], b[1], up) + (t < OFF ? 0 : CLIMB * k); o.z = v.hero.z + lerp(a[2], b[2], k); s.act = t < LAUGH ? 'hello' : t < CROUCH ? 'laugh' : 'look'; s.size = SIZE * (1 - ease((u - 0.8) / 0.2) * 0.98); s.shine = 1 + 1.1 * clamp((t - TAKE) / 0.6); this.rig.stunt = s; return o;
  }
  /** After the rig has moved: the town may look. */
  tell(): Theft | null { if (!this.rig) return null; this.rig.point('lantern', this.theft.at); this.theft.full = clamp((this.t - TAKE - 0.2) / 0.5) * (1 - ease((this.t - GONE + 0.3) / 0.3)); return this.theft; }
  stop() { if (!this.rig) return; this.rig.reset(); this.rig = null; this.t = -1; }

  private pose(p: Pose) {
    const t = this.t, q = (o: Partial<Pose>) => { Object.assign(p, o); };
    if (t < CROUCH) { // the lantern high up beside his head; it jumps with every flame that falls in
      const full = clamp((t - TAKE) / 0.5); p.wink = p.out = 0; p.yaw = 0.12; p.lx = -0.8; p.ly = t < 0.16 ? 0.1 : 0.85; p.lz = 0.55; p.lr = 0.12 * Math.sin(t * 17); p.lt = 0; p.ls = 1.2 + 0.25 * full + (full > 0 && full < 1 ? 0.09 * Math.sin(t * 48) : 0); p.lookY = -0.3;
      if (t > HERE - 0.1 && t < LAUGH) { q(LOOKS.grin); p.lookX = -0.7; p.lookY = 0.5; p.hr = -0.16; p.ax = 0.95; p.ay = 0.1; p.az = 0.3; }
    } else if (t < OFF) { q(LOOKS.sly); q({ sq: 0.84, pitch: -0.2, yaw: 0.5, hy: -0.4, lx: -0.5, ly: 0, lz: 0.5, ls: 1.3, k0: 0.9, k1: 0.7, ax: 0.7, ay: -0.3, az: 0.4, a0: 0.9, a1: 0.9, a2: 0.9 }); }
    else { const lie = Math.min(1, (t - OFF) / 0.12); q(LOOKS.glee); q({ yaw: 2.75, pitch: 0.75 * lie, sq: 1 + 0.3 * lie * clamp(2 - (t - OFF) * 2), hy: 0, roll: 0, lx: -0.62, ly: 0.75, lz: 0.2, ls: 1.45, ax: 0.6, ay: 0.7, az: 0.3, k0: -0.7, k1: -0.5 }); }
  }
}
