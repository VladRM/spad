import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { fakeView } from '../fake.ts';
import type { ActView } from '../types.ts';
import { ActCamera, LIMIT } from './camera.ts';

const p = new Vector3(), DT = 1 / 60;
const seen = (c: ActCamera, x: number, y: number, z: number, edge = 1) => { p.set(x, y, z).project(c.camera); return Math.abs(p.x) <= edge && Math.abs(p.y) <= edge && p.z < 1; };
const start = (v: ActView, aspect = 16 / 9) => { const c = new ActCamera(); c.resize(aspect); c.snap(); c.update(v, [], DT); return c; };

describe('camera', () => {
  it('stands behind the hero and shows both in full, also in narrow windows', () => {
    for (const aspect of [16 / 9, 4 / 3, 1]) for (const theta of [0, 1.3, -2.8]) {
      const v = fakeView({ hero: { theta } }), c = start(v, aspect);
      expect(seen(c, v.hero.x, 0, v.hero.z)).toBe(true); expect(seen(c, v.hero.x, 1.65, v.hero.z)).toBe(true); expect(seen(c, 0, 3.2, 0)).toBe(true); expect(seen(c, 0, 0, 0)).toBe(true);
      expect(Math.hypot(c.camera.position.x, c.camera.position.z)).toBeGreaterThan(Math.hypot(v.hero.x, v.hero.z) + 4);
    }
  });
  it('follows a dash and a long run without sudden turns, and never loses hero or boss', () => {
    const c = start(fakeView()); let theta = 0, top = 0;
    for (let i = 0; i < 300; i++) {
      theta += i < 20 ? 0.5 / 20 : i < 60 ? 0 : i < 80 ? -1 / 20 : i < 200 ? 0.62 * DT : 0; const v = fakeView({ hero: { theta, act: 'dash' } }); c.update(v, [], DT); top = Math.max(top, Math.abs(c.yawV));
      expect(seen(c, v.hero.x, 0.9, v.hero.z, 0.75)).toBe(true); expect(seen(c, 0, 2, 0, 0.8)).toBe(true);
    }
    expect(top).toBeLessThanOrEqual(LIMIT.yaw); expect(Math.abs(c.yaw - theta)).toBeLessThan(0.02);
  });
  it('comes round calmly when a charge has run past the hero', () => {
    const c = start(fakeView()); const hx = 2.5, hz = 6; let last = c.yaw, lost = 0;
    for (let i = 0; i < 240; i++) {
      const z = Math.min(7, i * 15 * DT), dx = hx, dz = hz - z, v = fakeView({ boss: { z, act: 'attack' }, hero: { x: hx, z: hz, theta: Math.atan2(dx, dz), r: Math.hypot(dx, dz) } }); c.update(v, [], DT);
      let d = c.yaw - last; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); expect(Math.abs(d)).toBeLessThan(LIMIT.yaw * DT + 1e-6); last = c.yaw; expect(seen(c, hx, 0.9, hz, 0.95)).toBe(true); if (!seen(c, 0, 1.5, z)) lost++;
      expect(Math.hypot(c.camera.position.x, c.camera.position.z)).toBeLessThan(LIMIT.out + 0.5);
    }
    expect(lost).toBeLessThan(45);
  });
  it('keeps hero, sword and boss in the picture in the big moments', () => {
    const cases: Parameters<typeof fakeView>[0][] = [{ hero: { act: 'raise', epic: { charge: 1, ready: true, raised: 1 } } }, { hero: { act: 'epic', k: 0.5 } }, { boss: { act: 'break', k: 0.5 } }, { boss: { act: 'final' } }, { state: 'won' }, { boss: { act: 'intro', k: 0.2 }, state: 'intro' }, { hero: { act: 'duck' } }, { hero: { act: 'slash', r: 4.3 } }, { hero: { act: 'jump', y: 1.3 } }];
    for (const x of cases) { const v = fakeView(x), c = start(v); for (let i = 0; i < 400; i++) { c.update(v, [], DT); if (i % 40 === 0) { expect(seen(c, v.hero.x, v.hero.y, v.hero.z), JSON.stringify(x)).toBe(true); expect(seen(c, v.hero.x, v.hero.y + 2.2, v.hero.z), JSON.stringify(x)).toBe(true); expect(seen(c, 0, 2.6, 0), JSON.stringify(x)).toBe(true); } } }
  });
  it('shakes, but not for long and not far', () => {
    const v = fakeView(), c = start(v), rest = c.camera.position.clone(); let far = 0;
    for (let i = 0; i < 90; i++) { c.update(v, i < 5 ? [{ type: 'break', part: 'batteryL' }] : [], DT); far = Math.max(far, c.camera.position.distanceTo(rest)); }
    expect(far).toBeGreaterThan(0.05); expect(far).toBeLessThan(1.6); expect(c.camera.position.distanceTo(rest)).toBeLessThan(0.02);
  });
});
