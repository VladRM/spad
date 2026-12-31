/**
 * Looking at the picture without the rules (development only). garzi-lab.html?…
 *   blow=low,high,thrust,slam,quake,spin,arrow,heavy (one or more)  wind=1 (seconds)  from=-1|1  two=1  deg=-35  still=1 (the hero does not answer)
 *   then=smash|legs|flank|return|special|none (instead of the riposte that belongs to the answer)  hint=0  charge=0..3  speed=1
 *   t=1.2 runs up to that moment and stays there; without it, it plays (click = sound). A blow begins at 0.5 and lands at 0.5 + wind.
 */
import { BLOWS, FakeFight } from './fake.ts';
import { GuardsStage } from './stage.ts';
import type { Blow } from './types.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), root = document.querySelector<HTMLElement>('#app')!, canvas = document.createElement('canvas'); canvas.className = 'scene'; root.append(canvas);
const stage = new GuardsStage(canvas, root), make = () => new FakeFight({ blows: (q.get('blow')?.split(',') as Blow[]) ?? BLOWS, wind: num('wind', 1), still: q.has('still'), then: (q.get('then') as 'smash') ?? null, from: num('from', 1) < 0 ? -1 : 1, two: q.has('two'), deg: num('deg', -35), hint: num('hint', 1) > 0, charge: num('charge', 1) });
let fight = make(), at = 0;
/** Runs on to a moment, in steps of 1/60 s, and draws it. */
const show = (t: number) => { if (t < at) { fight = make(); stage.reset(); at = 0; } while (at < t - 1e-6) { const dt = Math.min(1 / 60, t - at); at += dt; stage.render(fight.view, fight.tick(dt), dt); } stage.render(fight.view, [], 0); };
stage.resize(); addEventListener('resize', () => stage.resize()); addEventListener('pointerdown', () => stage.unlock());
let last = performance.now();
const loop = () => { requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000) * num('speed', 1); last = now; if (q.has('t')) stage.render(fight.view, [], 0); else stage.render(fight.view, fight.tick(dt), dt); };
if (q.has('t')) show(num('t', 1)); requestAnimationFrame(loop); Object.assign(window, { __lab: { show, get view() { return fight.view; } }, __ready: true });
