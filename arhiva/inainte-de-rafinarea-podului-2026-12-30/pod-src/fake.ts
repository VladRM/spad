/**
 * A road moved by hand, for the picture: every kind of thing comes, one after another, without rules. fakeRoad(t) is a plain function of the seconds t;
 * the same t gives the same picture. Row of things (one every 2.6 s): see ROW; bugs come as a streak of three in different lanes, beetle and moth in turn; every second barrel is the huge one over two lanes,
 * a blaze is taken on the shield (`hero.fire` burns, `ignite`, `cool`) and the next streak is a big one that one swing takes; the dragon flies ahead and swoops down as in the rules;
 * and in the second round the things are thrown (`thrown`: an arc from far ahead to their place, LANDS).
 */
import { ALIVE, LANDS, LANE, type Lamp, type Place, type Recruit, type RoadEvent, type RoadView, type Thing, type ThingKind } from './types.ts';

const SPEED = 8.5, GAP = 2.6, SEEN = 3.2, STREAK = 3, BEAT = 0.55, /** after the fire: so many, closer, all with one swing */ BIG = 6, CLOSE = 0.3, JUMP = 0.09, BURN = 6;
const ROW: ThingKind[] = ['pup', 'wheel', 'blaze', 'pup', 'column', 'trolley', 'puff', 'girder', 'wheel', 'pup', 'dragon'];
/** Middle of each of them, as in the rules. */
const HIGH: Record<ThingKind, number> = { pup: 1.35, puff: 1.45, dragon: 4.5, wheel: 0.85, trolley: 1.1, column: 0.35, girder: 1.6, blaze: 1 };
/** After so many seconds everything has been seen, also thrown. */
export const FAKE_ALL = ROW.length * 2 * GAP + 3;
const LAMPS: Lamp[] = []; for (let i = 0; i < 90; i++) LAMPS.push({ z: 4 + i * 6, side: i % 2 ? 1 : -1, lit: 0 });
export interface FakeOptions { /** only this kind */ only?: ThingKind; /** the player cuts, jumps, ducks at the right time (default) */ good?: boolean; /** in the mini-arena */ fight?: boolean }

export function fakeRoad(t: number, o: FakeOptions = {}): RoadView {
  const good = o.good !== false, z = o.fight ? 157.5 : t * SPEED, things: Thing[] = [], place = (n: number): Place => ([-1, 0, 1] as const)[(n * 7 + 1) % 3]; let y = 0, duck = false, x = 0, slash = -1, deg = -30, shield = false, fire = 0;
  if (!o.fight) for (let n = Math.max(0, Math.floor(t / GAP) - 2); n < t / GAP + 2; n++) {
    const kind = o.only ?? ROW[n % ROW.length], burning = kind === 'pup' && !o.only && ROW[(n + ROW.length - 1) % ROW.length] === 'blaze', many = burning ? BIG : kind === 'pup' ? STREAK : 1, big = kind === 'wheel' && (o.only ? n % 2 === 1 : n % ROW.length === 8), side: Place = n % 2 ? 1 : -1, thrown = !ALIVE.includes(kind) && (o.only ? n % 4 > 1 : n >= ROW.length);
    for (let j = 0; j < many; j++) {
      const touch = 3 + n * GAP + j * (burning ? CLOSE : BEAT), left = touch - t, at = kind === 'pup' ? place(n + j) : kind === 'wheel' || kind === 'trolley' ? place(n) : 0; if (good && kind === 'blaze' && left <= 0) fire = Math.max(fire, 1 + left / BURN - Math.max(0, -left - (GAP - 0.3 + BIG * JUMP)) / 0.55); if (left > SEEN || left < -1) continue;
      const cut = ALIVE.includes(kind), lane = kind === 'wheel' || kind === 'trolley', degrees = [-30, -150, -90, 20][(n + j) % 4], early = cut && good ? 0.3 + (burning ? j * (CLOSE - JUMP) : 0) : 0, over = left < early, state = over ? (good ? (cut ? 'cut' : 'passed') : cut && kind !== 'puff' ? 'passed' : 'hit') : cut && left < 0.7 ? 'near' : 'coming';
      const since = over ? early - left : state === 'near' ? 0.7 - left : SEEN - left, k = Math.min(1, 1 - left / SEEN), tx = big ? -side * LANE / 2 : -at * LANE, own = lane ? 2.2 : kind === 'pup' ? 1.8 : kind === 'blaze' ? 3 : 0;
      const one: Thing = { id: n * 10 + j, kind, x: tx, y: HIGH[kind], z: touch * SPEED + Math.max(left, state === 'cut' ? early : -9) * own, places: lane ? (big ? [0, side] : [at]) : kind === 'pup' ? [at] : [-1, 0, 1], group: n + 1, left, k, state, since, degrees };
      if (kind === 'pup') { one.skin = (n + j) % 2 as 0 | 1; one.y += 0.12 * Math.sin(Math.max(left, state === 'cut' ? early : -9) * 5 + j * 2); }
      if (kind === 'dragon') { const low = left > 1.4 ? 0 : 1 - Math.exp(-5.5 * (1.4 - left)), up = over ? Math.min(1, (early - left) * 1.5) : 0, d = low * (1 - up); one.z = z + 14.5 - 11.3 * d; one.x = Math.sin(t * 1.4) * (2 - 1.5 * d); one.y = 4.5 - 2.8 * d + 0.3 * Math.sin(t * 2.6) * (1 - 0.7 * d); one.mood = over ? 'hurt' : left < 1.4 ? 'tired' : left < 2 ? 'throw' : 'flee'; one.hp = 3; }
      if (thrown) { one.thrown = true; if (k < LANDS) { const u = k / LANDS, from = touch * SPEED - SEEN * SPEED + 14.5; one.x = tx * u; one.y = 4.5 + (HIGH[kind] - 4.5) * u + (kind === 'blaze' ? 0 : 4 * 1.6 * u * (1 - u)); one.z = from + (one.z - from) * u; } }
      things.push(one);
      if (good && !cut) { const w = Math.abs(left); if (kind === 'column' && w < 0.36) y = 1.3 * (1 - (left / 0.36) ** 2); if (kind === 'girder' && w < 0.4) duck = true; if (kind === 'blaze' && left < 0.6 && left > -0.35) shield = true; if (lane && (at === 0 || big) && w < 0.6) x = (big ? side : 1) * LANE * Math.min(1, (0.6 - w) / 0.2); }
      if (good && cut && (!burning || !j) && left < early + 0.12 && left > early - 0.22) { slash = early + 0.12 - left; deg = degrees; }
    }
  }
  for (const l of LAMPS) l.lit = Math.min(1, Math.max(0, (z + 14 - l.z) / 10)) * (l.z < 260 ? 1 : 0);
  const warn = (t % 5) / 5, foe: Recruit = { id: 1, kind: 'lance', x: 0, z: 160.6, yaw: Math.PI, act: t % 5 < 1.8 ? 'warn' : t % 5 < 2.0 ? 'strike' : t % 5 < 2.3 ? 'after' : 'open', since: t % 5 < 1.8 ? t % 5 : t % 5 < 2 ? t % 5 - 1.8 : t % 5 < 2.3 ? t % 5 - 2 : t % 5 - 2.3, k: Math.min(1, warn * 5 / 1.8), blow: t % 5 < 2.3 ? 'thrust' : null, nth: 1, of: 1, left: Math.max(0, 1.8 - t % 5), from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' }, armour: false, needs: 2 };
  return {
    now: t * 1000, time: t, pace: 1, state: 'play', why: null, part: 0, at: o.fight ? 'fight' : 'run', progress: Math.min(1, z / 150),
    hero: { x, y, z, yaw: 0, act: slash >= 0 ? 'slash' : y > 0 ? 'jump' : duck ? 'duck' : 'move', since: slash >= 0 ? slash : 0.2, k: 0.5, dir: 1, shield, riposte: null, degrees: deg, hearts: 5, maxHearts: 5, safe: false, lean: 0, place: 0, lateral: -x / LANE, speed: o.fight ? 0 : SPEED, stumble: 0, fire },
    things, lamps: LAMPS, recruits: o.fight ? [foe] : [], focus: 1, arenas: [160, 330, 500], end: 540, chance: null, light: (t * 0.05) % 1, hint: null, sword: null,
    stats: { seconds: t, light: 0, lightOf: 40, stumbles: 0, clean: 0, perfect: 0, heartsLost: 0, retries: 0 },
  };
}
/** What happened between two pictures: `seen`, `strike`, `cut`, `missed`, `stumble`, as the rules would say it. */
export function fakeEvents(a: RoadView, b: RoadView): RoadEvent[] {
  const out: RoadEvent[] = []; if (!a.hero.fire && b.hero.fire) out.push({ type: 'ignite' }); if (a.hero.fire && !b.hero.fire) out.push({ type: 'cool' }); if (a.hero.shield !== b.hero.shield) out.push({ type: 'shield', on: b.hero.shield });
  for (const n of b.things) {
    const p = a.things.find((x) => x.id === n.id), alive = ALIVE.includes(n.kind); if (!p) { out.push({ type: 'seen', id: n.id, kind: n.kind, ask: null, seconds: n.left }); continue; }
    if (p.left > 0 && n.left <= 0 && !alive) out.push({ type: 'strike', id: n.id, kind: n.kind });
    if (p.state === n.state) continue; if (n.state === 'cut') out.push({ type: 'cut', id: n.id, kind: n.kind, degrees: n.degrees, nth: n.id % 10 + 1, of: n.kind !== 'pup' ? 1 : Math.max(STREAK, ...b.things.map((x) => (x.group === n.group ? x.id % 10 + 1 : 0))) });
    else if (alive && (n.state === 'passed' || n.state === 'hit')) out.push({ type: 'missed', id: n.id, kind: n.kind }); else if (n.state === 'hit') out.push({ type: 'stumble', id: n.id, kind: n.kind });
  }
  return out;
}
