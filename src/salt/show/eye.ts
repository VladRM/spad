/**
 * The camera of the epic leap, laid over that of a road: always straight behind him; close and low while he gathers, low under him in the slow breath over the edge; as he darts off the lens opens wide and he gets away from it a little, then it catches up and goes down with him.
 *   before the road's camera is used:   eye.update(v.leap ?? null, hero.z, dt); eye.mix(camera);
 * It comes in softly near the ring and goes after the landing; without a leap mix() does nothing. `wind`, `dark`: for show/fx.ts.
 */
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import { clamp01, damp } from '../../comun/load.ts';
import { LEAP, type LeapEvent, type LeapShow } from '../leap.ts';

/** distance, height over him, height of the aim over him, how far ahead the aim is, lens; how quickly it gets there */
export type Shot = readonly [number, number, number, number, number, number];
const NEAR: Shot = [5.0, 2.45, 1.2, 9, 50, 3], GATHER: Shot = [4.1, 1.85, 0.6, 5, 44, 5], BURST: Shot = [4.6, 0.9, 1.5, 9, 66, 12], DART: Shot = [2.9, 1.7, -0.9, 12, 86, 9], FALL: Shot = [4.5, 2.4, -1.2, 9, 66, 5], DOWN: Shot = [4.5, 1.75, 0.75, 7, 52, 12], POOR: Shot = [6, 2.2, 0.3, 8, 64, 8], HANG: Shot = [5.0, 3.7, 1.2, 5, 54, 4], AFTER: Shot = [5.5, 2.7, 1.2, 7, 54, 3.2];
const at = new Vector3(), aim = new Vector3(), q = new Quaternion(), roll = new Quaternion(), M = new Matrix4(), UP = new Vector3(0, 1, 0), BACK = new Vector3(0, 0, 1);
export class LeapEye {
  /** Share of the wind lines, darkness round the edge. */ wind = 0; dark = 0; /** Its share in the picture. */ weight = 0;
  private readonly now = [...NEAR]; private y = 0; private z = NaN; private t = 0; private shook = 0; private dip = 0; private punch = 0; private flying = false; private fov = 50; private near = 13; private on = false;
  reset() { this.z = NaN; this.weight = this.y = this.shook = this.dip = this.punch = this.wind = this.dark = 0; this.on = false; }
  onEvent(e: LeapEvent) {
    const big = 'kind' in e && e.kind === 'epic';
    if (e.type === 'launch') { this.shook = big ? 1 : 0.4; this.punch = 0.4; } else if (e.type === 'dart') { this.shook = 0.55; this.punch = 1; } else if (e.type === 'touch') { this.shook = big ? 1.9 : 0.4; this.dip = big ? -0.6 : -0.15; } else if (e.type === 'grab') { this.shook = 0.8; this.dip = -0.2; } else if (e.type === 'full') this.shook = Math.max(this.shook, 0.25);
  }
  /** dt: real seconds. */
  update(l: LeapShow | null, z: number, dt: number) {
    const p = l?.phase, holds = !!l && p !== 'far' && p !== 'done', n = this.now, epic = l?.kind === 'epic'; this.t += dt; this.flying = p === 'air';
    if (holds && !this.on && this.weight < 0.01) { this.z = z; for (let i = 0; i < 5; i++) n[i] = NEAR[i]; this.y = 0; } this.on = holds; this.weight = holds ? Math.min(1, this.weight + dt / 0.7) : Math.max(0, this.weight - dt / 0.8);
    const s = !holds ? AFTER : p === 'near' ? NEAR : p === 'gather' ? GATHER : p === 'air' ? (!epic ? POOR : l.rush <= 0 && l.u < 0.5 ? BURST : l.u < 0.72 ? DART : FALL) : p === 'hang' || p === 'climb' ? HANG : epic ? DOWN : AFTER;
    const k = 1 - Math.exp(-dt * s[5]); for (let i = 0; i < 5; i++) n[i] += (s[i] - n[i]) * k; const up = holds && p !== 'near' && p !== 'gather';
    this.y = damp(this.y, up ? l.y : 0, up ? (p === 'air' && !epic && l.u < 0.3 ? 7 : 12) : 8, dt); if (Number.isNaN(this.z) || Math.abs(z - this.z) > 12) this.z = z; this.near = damp(this.near, epic && this.flying && l.rush > 0.4 ? 7.5 : 14, 12, dt); this.z = damp(this.z, z, this.near, dt);
    this.shook *= Math.exp(-dt * 6.5); this.dip = damp(this.dip, 0, 7, dt); this.punch *= Math.exp(-dt * 5);
    this.wind = damp(this.wind, p !== 'air' ? 0 : epic ? Math.max(l.rush, l.since < 0.1 ? 0.7 : 0) : l!.u < 0.2 ? 0.35 : l!.u > 0.68 ? 0.3 : 0.04, 14, dt); this.dark = damp(this.dark, p === 'gather' ? 0.55 + 0.3 * l!.light : p === 'near' ? 0.45 * (1 - clamp01((l!.pace - LEAP.still) * 1.4)) : 0, 7, dt);
    const a = this.t, sh = this.shook * 0.1 + (p === 'gather' ? 0.012 * l!.light : 0), y = n[1] + this.y + this.dip, edge = p === 'hang' || p === 'climb';
    at.set(sh * Math.sin(a * 61), Math.max(edge ? 1.7 : 0.55, y) + sh * Math.sin(a * 53 + 1), this.z - n[0] + (p === 'air' || p === 'down' ? 0 : 0.45)); aim.set(sh * 0.5 * Math.sin(a * 47), n[2] + this.y + this.dip * 0.5, this.z + n[3]); this.fov = n[4] + 5 * this.punch * (this.flying ? 1 : 0.6);
    this.place.copy(at); q.setFromRotationMatrix(M.lookAt(at, aim, UP)); this.turn.copy(q).multiply(roll.setFromAxisAngle(BACK, 0.006 * this.shook * Math.sin(a * 37)));
  }
  private readonly place = new Vector3(); private readonly turn = new Quaternion();
  /** The road's camera has been set for this picture: now the leap takes its share. */
  mix(c: PerspectiveCamera) {
    if (this.weight <= 0) return; const w = this.weight * this.weight * (3 - 2 * this.weight); c.position.lerp(this.place, w); c.quaternion.slerp(this.turn, w);
    const fov = c.fov + (Math.min(105, this.fov + (c.aspect < 1.5 ? (1.5 - c.aspect) * 24 : 0)) - c.fov) * w; if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
}
