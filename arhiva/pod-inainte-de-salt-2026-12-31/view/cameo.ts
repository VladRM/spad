/**
 * The great dragon where the rules know nothing of him; only pictures, played by the rig of the last stretch (../art/flyer.ts, `stunt`):
 *   the beginning  he sweeps in low from behind, over the lens and over the hero, wings from edge to edge; the lamps of the bridge go out one after the other under him; he swings round, roars fire across the sky, and is off ahead
 *   a blaze        in the stretches before his own he shoots past across the road far ahead, and the wave begins where his breath meets the stone
 * Ways are key places before the hero, joined by a smooth curve. When he is gone the rig is reset, so the last stretch begins as ever.
 * The world reads `theft` (root.userData.theft): where the sun in his chest is, how strongly he burns, and when a lamp goes out.
 */
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../../comun/fx/glsl.ts';
import { I, type Pose } from '../../solar/art/dragon-rig.ts';
import type { Flyer, Stunt } from '../art/flyer.ts';
import { AHEAD, AIR, BACK, DART, POUR, SIP, SKY, toward, window } from '../art/flyer-poses.ts';
import type { FlyerRig } from '../look.ts';
import type { RoadEvent, RoadView, Thing } from '../types.ts';

/** What the world reads (root.userData.theft): where he is, how strongly he burns, and when a lamp so far before the hero goes out in his wind. */
export interface Theft { at: Vector3; /** 0..1 */ full: number; dark(ahead: number): number }

/** Seconds; x, y (soles), z before the hero; turn, pitch, roll. */
type Way = readonly (readonly [number, number, number, number, number, number, number])[];
const HELLO: Way = [[0, 2.0, 9.6, -13, 0, 0.12, -0.1], [0.28, 1.2, 7.4, -4.5, 0, 0.2, 0.08], [0.66, 0.2, 4.6, 5, 0, 0, 0.1], [1.05, -0.8, 3.4, 11, -0.25, -0.3, 0.3], [1.45, -1.0, 3.5, 12.5, -Math.PI, -0.1, 0], [2.25, -0.8, 3.7, 13, -Math.PI, 0, 0], [2.62, 0.8, 4.6, 17, -Math.PI * 1.75, -0.1, 0.4], [3.1, 3.0, 10, 36, -Math.PI * 2, -0.25, 0.1], [3.9, 5.5, 25, 104, -Math.PI * 2, -0.15, 0]];
/** z here is added to the place of the wave. */
const PAST: Way = [[0, 15, 11, 3, -1.5, 0.2, -0.3], [0.35, 8, 7.2, 1.5, -1.75, 0.05, -0.15], [0.75, 1.5, 6.2, 0.5, -1.75, 0, 0], [1.15, -5.5, 7.6, 3, -1.3, -0.15, 0.3], [1.75, -17, 15, 17, -0.8, -0.3, 0.35]];
const ROAR = [1.5, 2.2] as const, FIRE = [0.2, 0.95] as const;
/** Farther than this he does not breathe: the wave would be a spark in the haze. */
const FAR = 24, NEAR = 15;
/** Value of a column at t: through all key places, without corners. */
function along(w: Way, t: number, c: number) {
  let i = 0; while (i < w.length - 2 && t >= w[i + 1][0]) i++; const a = w[i], b = w[i + 1], len = b[0] - a[0], k = clamp((t - a[0]) / len), slope = (j: number) => { const p = w[Math.max(0, j - 1)], n = w[Math.min(w.length - 1, j + 1)]; return (n[c] - p[c]) / (n[0] - p[0]); };
  const k2 = k * k, k3 = k2 * k; return a[c] * (2 * k3 - 3 * k2 + 1) + b[c] * (3 * k2 - 2 * k3) + (slope(i) * (k3 - 2 * k2 + k) + slope(i + 1) * (k3 - k2)) * len;
}

export class Cameo {
  private t = -1; private t0 = 0; private act: 'hello' | 'past' = 'hello'; private rig: Flyer | null = null; private wave = -1; private from = 0; private flip = 1;
  private readonly thing: Thing = { id: -7, kind: 'dragon', x: 0, y: 0, z: 0, places: [], group: 0, left: 9, k: 0, state: 'coming', since: 0, degrees: 0, mood: 'flee', hp: 3 };
  private readonly s: Stunt = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, key: '', soft: 0.2, pose: (p) => this.pose(p), wings: 1, rate: 1, look: new Vector3(), intake: 0, blow: false, aim: new Vector3(), past: 0 };
  private readonly theft: Theft = { at: new Vector3(), full: 0, dark: (ahead) => { let a = 0, b = HELLO[HELLO.length - 1][0]; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (along(HELLO, m, 3) < ahead) a = m; else b = m; } return b; } };

  onEvent(e: RoadEvent, v: RoadView, rig: FlyerRig) {
    if (e.type === 'retry') this.stop(); if (!('stunt' in rig)) return;
    if (e.type === 'part' && e.index === 0 && v.at === 'run' && v.stats.seconds < 1 && v.hero.z < 3) this.begin('hello', v, rig as Flyer);
    else if (e.type === 'seen' && e.kind === 'blaze' && v.at === 'run' && !v.things.some((x) => x.kind === 'dragon')) { this.begin('past', v, rig as Flyer); this.wave = e.id; this.flip = -this.flip; for (const x of v.things) if (x.id === e.id) this.from = clamp(x.z - v.hero.z, NEAR, FAR); }
  }
  private begin(act: 'hello' | 'past', v: RoadView, rig: Flyer) { this.stop(); this.rig = rig; this.act = act; this.t0 = v.time; this.t = 0; }
  /** Who is to be shown now, null = nobody. `robber`: the one of the rules always goes first. */
  who(v: RoadView, robber: Thing | null): Thing | null {
    const R = this.rig; if (!R) return robber; const t = this.t = v.time - this.t0, hello = this.act === 'hello', w = hello ? HELLO : PAST; if (robber || t < 0 || t > w[w.length - 1][0] || v.at !== 'run') { this.stop(); return robber; }
    const s = this.s, h = v.hero, m = hello ? 1 : this.flip, base = h.z + (hello ? 0 : this.from); s.x = m * along(w, t, 1); s.y = along(w, t, 2); s.z = base + along(w, t, 3); s.yaw = m * along(w, t, 4); s.pitch = along(w, t, 5); s.roll = m * along(w, t, 6);
    if (hello) {
      const on = t > ROAR[0] && t < ROAR[1], q = ease((t - ROAR[0]) / 0.7); s.key = t < 0.95 ? 'sweep' : t < 2.25 ? 'sky' : 'off'; s.soft = t < 1.2 ? 0.4 : 0.32; s.blow = on; s.intake = window(t, 1.0, ROAR[0] + 0.2, 0.25); s.past = 3; s.aim.set(s.x + lerp(11, 8, q), s.y + lerp(5.2, 9.5, q), s.z - lerp(3, 6, q)); if (t < ROAR[0] - 0.12 || t > ROAR[1]) s.look.set(h.x, 1.4, h.z); else s.look.copy(s.aim);
      s.wings = t < 0.75 ? 0.35 : on ? 0.55 : 1.1; s.rate = t < 0.75 ? 0.7 : t > 2.25 ? 1.5 : 1.15;
    } else {
      const on = t > FIRE[0] && t < FIRE[1]; let z = s.z - 3; for (const x of v.things) if (x.id === this.wave) z = x.z; s.key = t < 0.12 ? 'draw' : t < FIRE[1] ? 'pour' : 'off'; s.soft = 0.2; s.blow = on; s.intake = 1 - ease((t - 0.2) / 0.2); s.past = 2; s.aim.set(clamp(s.x - m * 1.5, -2.2, 2.2), 0.4, Math.max(h.z + 8, z)); s.look.copy(s.aim); s.wings = 0.8; s.rate = 1.25;
    }
    R.stunt = s; const o = this.thing; o.x = s.x; o.y = s.y; o.z = s.z; return o;
  }
  /** After the rig has moved: the world may look. */
  tell(): Theft | null { if (!this.rig || this.act !== 'hello') return null; this.rig.point('lantern', this.theft.at); this.theft.full = ease(this.t / 0.3) * (1 - ease((this.t - 3) / 0.8)) * (0.55 + 0.45 * window(this.t, ROAR[0], ROAR[1] + 0.15)); return this.theft; }
  stop() { if (!this.rig) return; this.rig.stunt = null; this.rig.reset(); this.rig = null; this.t = this.wave = -1; }

  private pose(p: Pose) {
    const t = this.t;
    if (this.act === 'hello') {
      if (t < 0.95) { p.set(AHEAD); { const d = 0.42 * window(t, 0.25, 0.95, 0.25); p[I.uR] = p[I.uL] = 0.34 - d; p[I.fR] = p[I.fL] = 0.24 - 0.8 * d; } p[I.sR] = p[I.sL] = -0.25; toward(p, AIR, ease((t - 0.6) / 0.3)); }      // two sails from edge to edge
      else if (t < 2.25) { p.set(SKY); toward(p, SIP, 0.35 * (1 - ease((t - 1.35) / 0.15))); if (t > ROAR[0]) { p[I.hx] += 0.05 * Math.sin(t * 61); p[I.hy] += 0.05 * Math.sin(t * 53); p[I.jaw] += 0.05 * Math.sin(t * 57); } }
      else { p.set(DART); toward(p, BACK, 0.4 * (1 - ease((t - 2.4) / 0.4))); }
    } else { p.set(t < 0.12 ? SIP : t < FIRE[1] ? POUR : DART); if (t < FIRE[1]) { p[I.yaw] = 0; p[I.hx] = -0.3 * this.flip; p[I.nx] = 0; p[I.nz] = -0.2; p[I.ny] = 1.1; p[I.hz] = 1.9; p[I.hy] = 0.1; p[I.cw] = 0; } }
  }
}
