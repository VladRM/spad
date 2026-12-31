/** The fights of level 4 before the Scorpion are seen like every other fight: from behind the hero. Plays them with the bot and measures the real cameras. */
import { Vector3, type PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { GuardsBot, GOOD as GUARD } from '../../garzi/bot.ts';
import { Guards } from '../../garzi/sim.ts';
import { GuardsCamera } from '../../garzi/view/camera.ts';
import { GOOD, RoadBot } from '../bot.ts';
import { Road } from '../sim.ts';
import type { Part } from '../types.ts';
import { RoadCamera } from './camera.ts';

const DT = 1 / 60, F = new Vector3(), P = new Vector3(), wrap = (a: number) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), deg = (a: number) => Math.abs(wrap(a)) * 180 / Math.PI;
interface Body { x: number; y: number; z: number }
type Spot = Omit<Body, 'y'>;
interface Look { what: string; /** line camera-hero against the way he looks at his guard; the look of the camera against the same; degrees */ line: number; look: number; /** turn of the camera since the last picture, degrees per second */ turn: number; /** middle of the hero, feet and head of the guard in the picture (-1..1) */ hero: number; foe: number; /** share of the guard that shows above the hero */ free: number }
class Meter {
  readonly all: Look[] = []; private was = NaN;
  take(what: string, c: PerspectiveCamera, h: Body, g: Spot, tall: number) {
    const axis = Math.atan2(g.x - h.x, g.z - h.z), at = c.position; c.getWorldDirection(F); const way = Math.atan2(F.x, F.z), turn = Number.isNaN(this.was) ? 0 : deg(way - this.was) / DT; this.was = way;
    const hero = P.set(h.x, h.y + 0.9, h.z).project(c).x, top = P.set(h.x, h.y + 1.7, h.z).project(c).y, foot = P.set(g.x, 0, g.z).project(c).y, head = P.set(g.x, tall, g.z).project(c), foe = head.x, apart = Math.abs(foe - hero) > 0.22;
    this.all.push({ what, line: deg(Math.atan2(h.x - at.x, h.z - at.z) - axis), look: deg(way - axis), turn, hero, foe, free: apart ? 1 : Math.max(0, Math.min(1, (head.y - Math.max(foot, top)) / (head.y - foot))) });
  }
  cut() { this.was = NaN; }
  most(k: 'line' | 'look' | 'turn', what?: string) { return this.all.reduce((m, l) => what && l.what !== what ? m : Math.max(m, l[k]), 0); }
  table() { const by = new Map<string, Look[]>(); for (const l of this.all) by.set(l.what, [...by.get(l.what) ?? [], l]); const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]; return [...by].map(([w, a]) => `${w.padEnd(16)} n ${String(a.length).padStart(5)}  line ${mid(a.map(l => l.line)).toFixed(0).padStart(3)} max ${Math.max(...a.map(l => l.line)).toFixed(0).padStart(3)}  look ${mid(a.map(l => l.look)).toFixed(0).padStart(3)} max ${Math.max(...a.map(l => l.look)).toFixed(0).padStart(3)}  hero x ${mid(a.map(l => l.hero)).toFixed(2)}  free ${mid(a.map(l => l.free)).toFixed(2)} min ${Math.min(...a.map(l => l.free)).toFixed(2)}  turn ${Math.max(...a.map(l => l.turn)).toFixed(0)}`).join('\n'); }
}
const TALL = { lance: 2, hammer: 2.2, bow: 2.1 } as const, show = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SHOW;
const see = (h: Body, g: Spot, tall: number) => [new Vector3(h.x, h.y, h.z), new Vector3(h.x, h.y + 1.7, h.z), new Vector3(g.x, 0, g.z), new Vector3(g.x, tall, g.z)];

function arena(part: Part, seed: number) {
  const g = new Road({ seed, part, arena: true }), b = new RoadBot({ seed, skill: GOOD }), c = new RoadCamera(), m = new Meter(), after = new Meter(); let now = 1e12, own = 0; c.resize(1600, 900); g.start(now);
  for (let n = 0; n < 60 * 90 && own < 3.5; n++) {
    now += 1000 * DT; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); const v = g.view, h = v.hero, f = v.recruits.find(r => r.id === v.focus); c.update(v, g.drain(), DT, f && v.at === 'fight' ? see(h, f, TALL[f.kind]) : []);
    if (v.at === 'fight' && f && f.act !== 'enter' && f.act !== 'beaten') m.take(h.act === 'special' || h.act === 'raise' ? 'special' : v.chance || f.act === 'open' || f.act === 'hurt' || h.act === 'slash' ? 'hero strikes' : h.act === 'move' ? `${f.kind} ${f.act}` : h.act, c.camera, h, f, TALL[f.kind]); else m.cut();
    if (m.all.length > 60 && v.at !== 'fight') { own += DT; after.take(v.at, c.camera, h, { x: h.x, z: h.z + 5 }, 2); if (v.state === 'won') break; }
  }
  return { m, after };
}
function guards(round: 0 | 1 | 2 | 3, seed: number) {
  const g = new Guards({ seed, round }), b = new GuardsBot({ seed, skill: GUARD }), c = new GuardsCamera(), m = new Meter(); let now = 1e12; c.resize(1600, 900); g.start(now);
  for (let n = 0; n < 60 * 60 && g.view.round === round && g.view.state === 'play'; n++) {
    now += 1000 * DT; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); const v = g.view, h = v.hero, f = v.guards.find(r => r.id === v.focus); c.update(v, g.drain(), DT, f ? [...see(h, f, TALL[f.kind]), ...v.guards.filter(o => o !== f && o.act !== 'beaten' && o.act !== 'enter').map(o => new Vector3(o.x, 1, o.z))] : []);
    if (f && f.act !== 'enter' && f.act !== 'beaten') m.take(h.act === 'special' || h.act === 'raise' ? 'special' : v.guards.filter(o => o.act !== 'beaten').length > 1 ? 'two guards' : v.chance || h.act === 'slash' ? 'hero strikes' : h.act === 'move' ? `${f.kind} ${f.act}` : h.act, c.camera, h, f, TALL[f.kind]); else m.cut();
  }
  return m;
}

describe('the camera stands behind the hero', () => {
  it.each([0, 1, 2] as const)('arena %i of the road', part => {
    const { m, after } = arena(part, 4); if (show) console.log(`arena ${part}\n${m.table()}\nafter\n${after.table()}`); expect(m.all.length).toBeGreaterThan(120);
    for (const l of m.all) if (!['dash', 'hero strikes', 'special', 'hurt'].includes(l.what) && !l.what.endsWith('after') && !l.what.endsWith('strike')) expect(l.line, l.what).toBeLessThan(6);   // nobody has stepped aside: straight behind him
    expect(m.most('line')).toBeLessThan(35); expect(after.most('look')).toBeLessThan(25); expect(after.most('turn')).toBeLessThan(60);   // and no swing round him when it goes on
    for (const l of m.all) if (l.what.endsWith('warn')) expect(l.free, 'the recruit over the head of the hero').toBeGreaterThan(0.65);
  });
  it.each([0, 1, 2, 3] as const)('round %i of the guards', round => {
    const m = guards(round, 4); if (show) console.log(`round ${round}\n${m.table()}`); expect(m.all.length).toBeGreaterThan(120);
    for (const l of m.all) if (l.what.endsWith('warn')) { expect(l.line, l.what).toBeLessThan(8); expect(l.free, 'the guard over the head of the hero').toBeGreaterThan(0.6); }
  });
});
