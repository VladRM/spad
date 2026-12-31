import { describe, expect, it } from 'vitest';
import type { Intent } from './types.ts';
import { KeysInput } from './keys.ts';

async function rig() {
  const el = new EventTarget(); let now = 1.7e12;
  const keys = new KeysInput({ target: el, clock: () => now, size: () => ({ w: 1200, h: 700 }) }), out: Intent[] = [];
  await keys.start();
  const send = (name: string, p: object = {}) => { el.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { ctrlKey: false, metaKey: false, altKey: false, repeat: false }, p)); };
  /** Runs `ms` at 60 pictures a second. */
  const run = (ms: number) => { const from = out.length; for (let t = 0; t < ms; t += 16) { now += 16; out.push(...keys.poll(now)); } return out.slice(from); };
  const mouse = (name: string, x: number, y: number, p: object = {}) => send(name, { clientX: x, clientY: y, pointerType: 'mouse', isPrimary: true, pointerId: 1, buttons: 0, button: 0, ...p });
  const finger = (name: string, id: number, x: number, y: number) => send(name, { clientX: x, clientY: y, pointerType: 'touch', isPrimary: id === 1, pointerId: id });
  const pass = (ms: number) => { now += ms; };
  run(50);
  return { keys, send, run, mouse, finger, pass, out };
}
const down = (code: string, p = {}) => ['keydown', { code, ...p }] as const, up = (code: string) => ['keyup', { code }] as const;
const slashes = (v: Intent[]) => v.filter((i) => i.slash).map((i) => Math.round(i.slash!.degrees));

describe('KeysInput', () => {
  it('press dashes once, hold keeps moving, the last key leads', async () => {
    const r = await rig();
    r.send(...down('KeyD')); const a = r.run(200);
    expect(a.filter((i) => i.dash).map((i) => i.dash)).toEqual([{ dir: 1, ago: 0 }]); expect(a.at(-1)!.move).toBe(1); expect(a.at(-1)!.lean).toBeGreaterThan(0.5);
    r.send(...down('KeyD', { repeat: true })); expect(r.run(50).some((i) => i.dash)).toBe(false);
    r.send(...down('ArrowLeft')); expect(r.run(50).filter((i) => i.dash).map((i) => i.dash!.dir)).toEqual([-1]);
    r.send(...up('ArrowLeft')); const b = r.run(50); expect(b.at(-1)!.move).toBe(1); expect(b.some((i) => i.dash)).toBe(false);
    r.send(...up('KeyD')); expect(r.run(50).at(-1)!.move).toBe(0);
  });
  it('a tap shorter than a picture is not lost, times only grow', async () => {
    const r = await rig();
    for (const c of ['KeyA', 'KeyS', 'KeyK', 'Space', 'KeyJ']) { r.send(...down(c)); r.send(...up(c)); }
    const v = r.run(16);
    expect(v.some((i) => i.dash?.dir === -1) && v.some((i) => i.duck) && v.some((i) => i.shield) && v.some((i) => i.jump) && v.some((i) => i.slash)).toBe(true);
    for (let i = 1; i < r.out.length; i++) expect(r.out[i].t).toBeGreaterThan(r.out[i - 1].t);
    expect(v.at(-1)).toMatchObject({ duck: false, shield: false, move: 0 });
  });
  it('E raises while held and strikes when let go; losing the focus frees without striking', async () => {
    const r = await rig();
    r.send(...down('KeyE')); expect(r.run(600).every((i) => i.raise && !i.slash)).toBe(true);
    r.send(...up('KeyE')); const v = r.run(50); expect(slashes(v)).toEqual([-90]); expect(v.at(-1)!.raise).toBe(false);
    r.send(...down('KeyL')); r.send(...down('KeyD')); r.send(...down('KeyK')); r.run(50); r.send('blur');
    const w = r.run(50); expect(w.at(-1)).toMatchObject({ raise: false, move: 0, shield: false }); expect(slashes(w)).toEqual([]);
  });
  it('clicks take turns, a drag gives its direction, once', async () => {
    const r = await rig();
    for (let i = 0; i < 3; i++) { r.mouse('mousedown', 600, 300, { buttons: 1 }); r.pass(40); r.mouse('mouseup', 600, 300); r.run(300); }
    expect(slashes(r.out)).toEqual([-150, -30, -90]);
    r.mouse('mousedown', 600, 300, { buttons: 1 }); expect(slashes(r.run(80))).toEqual([]);
    const held = r.run(60); expect(slashes(held)).toHaveLength(1); expect(held.find((i) => i.slash)!.slash!.ago).toBeGreaterThan(80);
    r.mouse('mouseup', 600, 300); r.run(400);
    const n = r.out.length;
    r.mouse('mousedown', 400, 300, { buttons: 1 });
    for (let i = 1; i <= 10; i++) { r.mouse('pointermove', 400 + i * 45, 300, { buttons: 1 }); r.run(16); }
    r.mouse('mouseup', 850, 300); r.run(400);
    expect(slashes(r.out.slice(n))).toEqual([0]);
  });
  it('a quick stroke cuts, slow pointing does not; the sword follows the mouse and rests without it', async () => {
    const r = await rig();
    expect(r.out.at(-1)!.sword).toBeNull();
    for (let i = 0; i <= 60; i++) { r.mouse('pointermove', 300 + i * 6, 350); r.run(16); }
    r.run(200); expect(slashes(r.out)).toEqual([]); expect(r.out.at(-1)!.sword).not.toBeNull();
    for (let i = 0; i <= 10; i++) { r.mouse('pointermove', 800 - i * 50, 200 + i * 30); r.run(16); }
    r.run(300); const s = slashes(r.out); expect(s).toHaveLength(1); expect(Math.abs(s[0] + 149)).toBeLessThan(15);
  });
  it('the right button is the shield, also when it is let go outside', async () => {
    const r = await rig();
    r.mouse('mousedown', 600, 300, { button: 2, buttons: 2 }); expect(r.run(100).at(-1)!.shield).toBe(true);
    r.mouse('pointermove', 610, 300, { buttons: 0 }); expect(r.run(50).at(-1)!.shield).toBe(false);
  });
  it('two thumbs', async () => {
    const r = await rig(), last = () => r.run(32).at(-1)!;
    r.finger('pointerdown', 1, 200, 400); r.finger('pointermove', 1, 260, 405); expect(r.run(16).some((i) => i.dash?.dir === 1)).toBe(true); expect(last().move).toBe(1);
    r.finger('pointermove', 1, 200, 405); expect(last().move).toBe(-1); r.finger('pointerup', 1, 200, 405); expect(last().move).toBe(0);
    r.finger('pointerdown', 1, 200, 400); r.finger('pointermove', 1, 200, 340); expect(r.run(16).some((i) => i.jump)).toBe(true); r.finger('pointerup', 1, 200, 340);
    r.finger('pointerdown', 2, 900, 400); r.finger('pointerup', 2, 900, 400); expect(slashes(r.run(16))).toHaveLength(1);
    r.finger('pointerdown', 2, 900, 400); expect(r.run(250).at(-1)!.shield).toBe(true);
    r.finger('pointerdown', 3, 1000, 400); expect(last()).toMatchObject({ shield: false, raise: true });
    r.finger('pointerup', 3, 1000, 400); expect(slashes(r.run(16))).toEqual([-90]); r.finger('pointerup', 2, 900, 400); expect(last()).toMatchObject({ raise: false, shield: false });
  });
});
