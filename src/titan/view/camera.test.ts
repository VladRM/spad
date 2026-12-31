import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { fakeTitan } from '../fake.ts';
import { MASTS, PLATE } from '../frame.ts';
import type { TitanView } from '../types.ts';
import { LIMIT, TitanCamera } from './camera.ts';

const p = new Vector3(), DT = 1 / 60, WIDE = 16 / 9;
/** A point of the plate, which turns by -tilt about its middle. */
const at = (c: TitanCamera, tilt: number, x: number, y: number, z: number) => p.set(x * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - x * Math.sin(tilt), z).project(c.camera);
const seen = (c: TitanCamera, v: TitanView, x: number, y: number, z: number, edge = 1) => { at(c, v.tilt, x, y, z); return Math.abs(p.x) <= edge && Math.abs(p.y) <= edge && p.z < 1; };
const start = (v: TitanView, aspect = WIDE) => { const c = new TitanCamera(); c.resize(aspect); c.snap(); c.update(v, [], DT); return c; };
const settle = (v: TitanView, aspect = WIDE) => { const c = start(v, aspect); for (let i = 0; i < 180; i++) c.update(v, [], DT); return c; };

describe('camera of Spinarea', () => {
  it('shows the hero from foot to crest, the ground round his feet and the masts, also in narrow windows', () => {
    for (const aspect of [WIDE, 4 / 3, 1]) for (const x of [-3.5, 0, 3.5]) for (const part of [0, 1, 2] as const) {
      const v = fakeTitan({ part, hero: { x } }), c = settle(v, aspect), why = `${aspect.toFixed(2)} x ${x} part ${part}`;
      expect(seen(c, v, x, 0, 1.3), why).toBe(true); expect(seen(c, v, x, 1.9, 0, 0.95), why).toBe(true); at(c, 0, x, 0.8, 0); expect(p.y, why).toBeLessThan(0);
      for (const m of Object.values(MASTS)) if (m.part === part) expect(seen(c, v, m.x, m.height, m.z), `${why} mast`).toBe(true);
    }
  });
  it('keeps hero and sword in the picture in the big moments and on a tilted plate', () => {
    const cases: Parameters<typeof fakeTitan>[0][] = [{ hero: { act: 'raise' }, storm: { held: 3 } }, { hero: { act: 'raise', x: 3 }, storm: { held: 1 } }, { hero: { act: 'throw' } }, { hero: { act: 'duck' } }, { hero: { act: 'slash' } }, { tilt: PLATE.tilt, hero: { x: 3.5 } }, { tilt: PLATE.tilt, hero: { x: -3.5 } }, { tilt: -PLATE.tilt, hero: { x: -3.5 } }];
    for (const x of cases) { const v = fakeTitan(x), c = settle(v), y = v.hero.act === 'raise' ? 3.6 : 2, why = JSON.stringify(x); expect(seen(c, v, v.hero.x, 0, 0), why).toBe(true); expect(seen(c, v, v.hero.x, y, 0), why).toBe(true); }
  });
  it('does not lose him when a mast is cut', () => {
    const v = fakeTitan({ part: 2, threats: [{ kind: 'fall', id: 1, stage: 'warn', k: 0.8, left: 0.3, mast: 'D', x: 0, angle: 0.7, half: 1.2 }] as TitanView['threats'] }), c = settle(v), after = fakeTitan({ part: 2 }); let low = 1;
    for (let i = 0; i < 90; i++) { c.update(after, i ? [] : [{ type: 'cut', what: 'mast', id: 1, mast: 'D', degrees: -30, x: 0, y: 2.2, z: -1, combo: 1 }], DT); at(c, 0, 0, 0, 0); low = Math.min(low, p.y); }
    expect(low).toBeGreaterThan(-1);
  });
  it('takes only a share of the tilt', () => { const c = settle(fakeTitan({ tilt: PLATE.tilt })); expect(Math.abs(c.camera.rotation.z)).toBeLessThan(PLATE.tilt * PLATE.camera + 0.02); expect(Math.abs(c.camera.rotation.z)).toBeLessThanOrEqual(LIMIT.roll + 1e-6); });
  it('never whips: not in the flight to the next plate, not when moments change quickly', () => {
    const c = start(fakeTitan()); let top = 0, step = 0; const last = c.camera.position.clone();
    for (let i = 0; i < 600; i++) {
      const s = i * DT, v = fakeTitan(s < 3 ? { lurch: s / 3, hero: { act: 'fly' } } : { hero: { act: (['raise', 'throw', 'duck', 'jump'] as const)[Math.floor(s * 2) % 4], x: 3.5 * Math.sin(s * 2) } });
      c.update(v, [], DT); top = Math.max(top, c.turning); step = Math.max(step, c.camera.position.distanceTo(last)); last.copy(c.camera.position);
    }
    expect(top).toBeLessThanOrEqual(LIMIT.turn); expect(step).toBeLessThan(1.2);
  });
  it('shakes, but not for long and not far', () => {
    const v = fakeTitan(), c = settle(v), rest = c.camera.position.clone(); let far = 0;
    for (let i = 0; i < 150; i++) { c.update(v, i ? [] : [{ type: 'footfall', power: 1, side: 'L' } as never], DT); far = Math.max(far, c.camera.position.distanceTo(rest)); }
    expect(far).toBeGreaterThan(0.03); expect(far).toBeLessThan(1); expect(c.camera.position.distanceTo(rest)).toBeLessThan(0.03);
  });
});
