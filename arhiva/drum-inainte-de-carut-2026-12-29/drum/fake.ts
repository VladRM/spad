/**
 * A road moved by hand, for the picture: every kind of thing comes, one after another, without rules. fakeRoad(t) is a plain function of the seconds t;
 * the same t gives the same picture. Row of things (one every 2.6 s): see ROW; then again, with their surprises (`twist`) and two lanes.
 */
import { BOUNCE, LAND, LANE, type Lamp, type Place, type Recruit, type RoadEvent, type RoadView, type Thing, type ThingKind } from './types.ts';

const SPEED = 8.5, GAP = 2.6, SEEN = 3.2, ROW: ThingKind[] = ['ball', 'lantern', 'chimney', 'centipede', 'web', 'moth', 'ladder', 'loot', 'thief'];
/** After so many seconds everything has been seen, also the surprises. */
export const FAKE_ALL = ROW.length * 2 * GAP + 3;
const LAMPS: Lamp[] = []; for (let i = 0; i < 90; i++) LAMPS.push({ z: 4 + i * 6, side: i % 2 ? 1 : -1, lit: 0 });
export interface FakeOptions { /** only this kind */ only?: ThingKind; /** the player cuts, jumps, ducks at the right time (default) */ good?: boolean; /** in the mini-arena */ fight?: boolean }

export function fakeRoad(t: number, o: FakeOptions = {}): RoadView {
  const good = o.good !== false, z = o.fight ? 157.5 : t * SPEED, things: Thing[] = [], place = (n: number): Place => ([-1, 0, 1] as const)[(n * 7 + 1) % 3]; let y = 0, duck = false, shield = false, x = 0, slash = -1, deg = -30;
  if (!o.fight) for (let n = Math.max(0, Math.floor(t / GAP) - 1); n < t / GAP + 2; n++) {
    const kind = o.only ?? ROW[n % ROW.length], touch = 3 + n * GAP, left = touch - t, at = place(n), degrees = [-30, -150, -90, 20][n % 4], odd = Math.floor(n / ROW.length) % 2 === 1, lane = kind === 'ball' || kind === 'chimney', side: Place = n % 2 ? 1 : -1; if (left > SEEN || left < -1) continue;
    const cut = kind === 'lantern' || kind === 'web' || kind === 'thief', early = cut && good ? 0.35 : 0, over = left < early, state = over ? (good ? (cut ? 'cut' : 'passed') : 'hit') : cut && left < 0.7 ? 'near' : 'coming', since = over ? early - left : state === 'near' ? 0.7 - left : SEEN - left;
    const one = (id: number, tx: number, ty: number, dz = 0): Thing => ({ id, kind, x: tx, y: ty, z: touch * SPEED + dz, twist: odd, places: lane ? (odd && kind === 'ball' ? [0, side] : [at]) : [-1, 0, 1], group: n + 1, left: left + dz / SPEED, k: Math.min(1, 1 - left / SEEN), state, since, degrees });
    if (kind === 'lantern') for (let j = 0; j < 4; j++) things.push(one(n * 10 + j, (j % 3 - 1) * -LANE, 1.3 + 0.35 * Math.sin(t * 2 + j), j * 0.9));
    else if (kind === 'thief') things.push({ ...one(n * 10, Math.sin(t * 1.3) * 1.5, 1.9 + 0.2 * Math.sin(t * 3), 0), z: z + (left > 1.1 ? 11 : 11 - Math.min(1, (1.1 - left) / 0.7) * 8), mood: over ? 'hurt' : left < 1.1 ? 'tired' : left < 2 ? 'throw' : 'flee', hp: 3 });
    else if (kind === 'loot') { const k = Math.min(1, 1 - left / SEEN), [a, b] = BOUNCE, hop = (p: number, q: number, h: number) => { const u = (k - p) / (q - p); return 4 * h * u * (1 - u); }; things.push({ ...one(n * 10, 0, k < a ? 2.3 - 2.05 * k / a + hop(0, a, 2) : k < b ? 0.25 + hop(a, b, 1.5) : 0.25 + 0.85 * (k - b) / (1 - b) + hop(b, 1, 0.45)), z: touch * SPEED + Math.max(0, left) * 1.2 }); }
    else if (lane) things.push({ ...one(n * 10, odd && kind === 'ball' ? -side * LANE / 2 : -at * LANE, kind === 'ball' ? 0.95 : 0), z: touch * SPEED + (kind === 'ball' ? left * 2.2 : 0) });
    else things.push(one(n * 10, 0, { moth: 1.55, ladder: 1.5, centipede: 0.3 }[kind as string] ?? 1.2));
    if (good && !cut) { const w = Math.abs(left); if (kind === 'centipede' && w < 0.36) y = 1.3 * (1 - (left / 0.36) ** 2); if ((kind === 'moth' || kind === 'ladder') && w < 0.4) duck = true; if (kind === 'loot' && w < 0.5) shield = true; if (lane && (at === 0 || (odd && kind === 'ball')) && w < 0.6) x = (odd && kind === 'ball' ? side : 1) * LANE * Math.min(1, (0.6 - w) / 0.2); }
    if (good && cut && left < early + 0.12 && left > early - 0.22) { slash = early + 0.12 - left; deg = degrees; }
  }
  for (const l of LAMPS) l.lit = Math.min(1, Math.max(0, (z + 14 - l.z) / 10)) * (l.z < 260 ? 1 : 0);
  const warn = (t % 5) / 5, foe: Recruit = { id: 1, kind: 'lance', x: 0, z: 160.6, yaw: Math.PI, act: t % 5 < 1.8 ? 'warn' : t % 5 < 2.0 ? 'strike' : t % 5 < 2.3 ? 'after' : 'open', since: t % 5 < 1.8 ? t % 5 : t % 5 < 2 ? t % 5 - 1.8 : t % 5 < 2.3 ? t % 5 - 2 : t % 5 - 2.3, k: Math.min(1, warn * 5 / 1.8), blow: t % 5 < 2.3 ? 'thrust' : null, nth: 1, of: 1, left: Math.max(0, 1.8 - t % 5), from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' }, armour: false, needs: 2 };
  return {
    now: t * 1000, time: t, pace: 1, state: 'play', why: null, part: 0, at: o.fight ? 'fight' : 'run', progress: Math.min(1, z / 150),
    hero: { x, y, z, yaw: 0, act: slash >= 0 ? 'slash' : y > 0 ? 'jump' : duck ? 'duck' : 'move', since: slash >= 0 ? slash : 0.2, k: 0.5, dir: 1, shield, riposte: null, degrees: deg, hearts: 5, maxHearts: 5, safe: false, lean: 0, place: 0, lateral: -x / LANE, speed: o.fight ? 0 : SPEED, stumble: 0 },
    things, lamps: LAMPS, recruits: o.fight ? [foe] : [], focus: 1, arenas: [160, 330, 500], end: 540, chance: null, light: (t * 0.05) % 1, hint: null, sword: null,
    stats: { seconds: t, light: 0, lightOf: 40, stumbles: 0, clean: 0, perfect: 0, heartsLost: 0, retries: 0 },
  };
}
/** What happened between two pictures: `seen`, `strike`, `cut` (one globe of a group after another), as the rules would say it. */
export function fakeEvents(a: RoadView, b: RoadView): RoadEvent[] {
  const out: RoadEvent[] = [];
  for (const n of b.things) {
    const p = a.things.find((x) => x.id === n.id); if (!p) { out.push({ type: 'seen', id: n.id, kind: n.kind, ask: null, seconds: n.left }); continue; }
    if (n.kind === 'chimney' ? p.k < LAND && n.k >= LAND : p.left > 0 && n.left <= 0 && n.kind !== 'lantern' && n.kind !== 'web' && n.kind !== 'thief') out.push({ type: 'strike', id: n.id, kind: n.kind });
    if (n.kind === 'lantern' && n.state === 'cut') { const nth = n.id % 10; if (p.state !== 'cut' || p.since <= nth * 0.09) if (n.since > nth * 0.09) out.push({ type: 'cut', id: n.id, kind: 'lantern', degrees: n.degrees, nth: nth + 1, of: 4 }); }
    else if (n.state === 'cut' && p.state !== 'cut') out.push({ type: 'cut', id: n.id, kind: n.kind, degrees: n.degrees, nth: 1, of: 1 });
    if (n.state === 'hit' && p.state !== 'hit') out.push({ type: 'stumble', id: n.id, kind: n.kind });
  }
  return out;
}
