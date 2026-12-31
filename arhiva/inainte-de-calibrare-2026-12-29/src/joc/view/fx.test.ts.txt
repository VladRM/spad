import { describe, expect, it } from 'vitest';
import { Battle, DIR_DEG, mirrorLevel, mod } from '../core/battle.ts';
import { LEVELS } from '../levels/index.ts';
import type { BattleView, CutDir, EnemyId } from '../types.ts';
import { CAMERA, DUEL_CENTRE, ENEMY_BOX } from '../../comun/frame.ts';
import { BOUNDS, crossing, frontAt, ghostAngle, lineEnds, PLATE, plateAt, SPOT, START, sweepOf } from './fx.ts';
import { boundsFor, cameraFor, Quality } from './stage.ts';

describe('attack line', () => {
  it('stays inside the picture at every angle and is long enough to show its direction', () => {
    for (let a = 0; a < 180; a += 5) {
      const [lo, hi] = lineEnds(a), r = a * Math.PI / 180;
      expect(hi - lo).toBeGreaterThan(4); expect(lo).toBeLessThan(-1.9); expect(hi).toBeGreaterThan(1.9);
      for (const d of [lo, hi]) { const y = DUEL_CENTRE[1] + d * Math.sin(r); expect(Math.abs(d * Math.cos(r))).toBeLessThanOrEqual(BOUNDS.x + 1e-6); expect(y).toBeLessThanOrEqual(BOUNDS.y1 + 1e-6); expect(y).toBeGreaterThanOrEqual(BOUNDS.y0 - 1e-6); }
    }
  });
  it('its fronts meet exactly at the impact, at an even pace', () => {
    expect(frontAt(START)).toBe(0); expect(frontAt(1)).toBe(1); expect(frontAt(0)).toBe(0);
    expect(frontAt((START + 1) / 2)).toBeCloseTo(0.5);
  });
  it('knows where the blade crosses it', () => {
    expect(crossing({ x: 0, y: 1.2 }, { x: 0, y: 3.2 }, 0)).toBeCloseTo(0);
    expect(crossing({ x: 0.7, y: 1.2 }, { x: 0.7, y: 3.2 }, 0)).toBeCloseTo(0.7);
    expect(crossing({ x: -1, y: 3 }, { x: 1, y: 3 }, 90)).toBeCloseTo(3 - DUEL_CENTRE[1]);
    expect(crossing({ x: -1, y: 2.1 }, { x: 1, y: 2.2 }, 0)).toBeNull();            // nearly parallel
    expect(crossing({ x: 0, y: 4 }, { x: 0, y: 6 }, 0)).toBeNull();                 // far above
  });
  it('the ghost points up; level, away from the sword hand unless the sword lies the other way', () => {
    expect(ghostAngle(45, null)).toBe(45); expect(ghostAngle(135, 10)).toBe(135);
    for (const a of [null, 82, 60, 160, -90]) { expect(ghostAngle(0, a)).toBe(180); expect(ghostAngle(180, a === null ? a : 180 - a, true)).toBe(0); }
    expect(ghostAngle(0, 20)).toBe(0); expect(ghostAngle(0, 160, true)).toBe(180);
  });
  it('knows how every hold of the game will turn, for both hands', () => {
    let n = 0;
    for (const l of LEVELS) for (const level of [l, mirrorLevel(l)]) level.phases.forEach((p, phase) => p.beats.forEach((x) => {
      if (x.kind !== 'hold') return; n++;
      const line = mod(x.line, 180), view = { ...new Battle(level, { hand: 'right', startPhase: phase }).view, now: 1000, beat: { kind: 'hold', attack: x.attack, line, guard: mod(line + 90, 180), k: 0.25, impactAt: 1000 + 0.75 * x.windup, held: 0, aligned: false, ghost: false, turned: false } } as BattleView;
      expect(sweepOf(view)).toBe(x.sweep);
    }));
    expect(n).toBeGreaterThan(5);
  });
});
describe('plate', () => {
  /** Picture 1280 x 720 of a point in the plane of the plate. */
  const see = (x: number, y: number) => { const [, cy, cz] = CAMERA.pos, tilt = Math.atan2(cy - CAMERA.look[1], cz - CAMERA.look[2]), dy = y - cy, dz = cz - PLATE.z, d = dz * Math.cos(tilt) - dy * Math.sin(tilt), k = 360 / Math.tan(CAMERA.fov * Math.PI / 360) / d; return { x: 640 + x * k, y: 360 - (dy * Math.cos(tilt) + dz * Math.sin(tilt)) * k }; };
  /** Dizzy eyes in that plane, measured on the models: how far out, lowest, highest (with the size of an eye). */
  const EYES: Record<EnemyId, [number, number, number]> = { dummy: [0.7, 3.12, 3.7], crab: [0.7, 3.4, 4], beetle: [0.8, 2.3, 3.15], scorpion: [0.85, 2.45, 3.15], dragon: [1.4, 3.7, 4.55] };
  it('leaves the eyes free and stays out of the lower right corner, arrow included', () => {
    for (const [id, [l, r, y]] of Object.entries(SPOT)) {
      const [wide, low, high] = EYES[id as EnemyId];
      for (const x of [l, r]) { const under = y + PLATE.r * 0.87 <= low + 0.01, beside = Math.abs(x) - PLATE.r * 0.87 >= wide - 0.05, above = Math.abs(x) - PLATE.r >= wide - 0.2 && y >= high; expect(under || beside || above, `${id} ${x}`).toBe(true); expect(Math.abs(x)).toBeLessThan(2); }
      for (const [dir, deg] of Object.entries(DIR_DEG)) for (const side of [-1, 1]) {
        const [x, at] = plateAt(id as EnemyId, side, dir as CutDir), a = deg * Math.PI / 180, p = see(x + 1.8 * PLATE.r * Math.cos(a), at + 1.8 * PLATE.r * Math.sin(a));
        expect(p.x > 1280 * 0.62 && p.y > 720 * 0.53, `${id} ${dir} ${side}`).toBe(false);
      }
    }
  });
});
describe('camera', () => {
  it('is untouched at 16:9 and shows enemy and duel in narrower windows', () => {
    expect(cameraFor(16 / 9)).toEqual({ fov: 45, back: 0 }); expect(cameraFor(2.4)).toEqual({ fov: 45, back: 0 });
    for (const a of [1.6, 4 / 3, 1, 0.75, 0.5]) { const b = boundsFor(a); expect(b.x).toBeGreaterThan(3.5); expect(b.y1).toBeGreaterThan(4); }
    const { fov, back } = cameraFor(0.75); expect(Math.tan(fov * Math.PI / 360) * 0.75 * (6.2 + 4 + back)).toBeGreaterThan(ENEMY_BOX.w / 2);
  });
});
describe('quality', () => {
  it('goes down when pictures are dear, never above 2, and does not bounce', () => {
    const q = new Quality(3); expect(q.ratio).toBe(2);
    for (let i = 0; i < 400; i++) q.frame(24);
    const low = q.ratio; expect(low).toBeLessThan(1.5); expect(low).toBeGreaterThanOrEqual(0.8);
    let changes = 0; for (let i = 0; i < 5000; i++) changes += +q.frame(3); expect(changes).toBeLessThan(6); expect(q.ratio).toBeLessThan(2);
  });
  it('ignores a hidden tab', () => { const q = new Quality(2); for (let i = 0; i < 300; i++) q.frame(1000); expect(q.ratio).toBe(2); });
});
