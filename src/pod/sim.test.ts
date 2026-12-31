import { describe, expect, it } from 'vitest';
import { GOOD, KID, RoadBot, SLOW, type RoadSkill } from './bot.ts';
import { Road } from './sim.ts';
import { CAST, DRAGON, FIRE, HERO, LAST, numbers, PEEK, SIGHT, spacing, STRETCH, THROWS } from './tuning.ts';
import { ALIVE, LANDS, LANE, type Ask, type Intent, type Part, type RoadEvent, type RoadOptions, type RoadView, type Thing } from './types.ts';

type Seen = RoadEvent & { at: number };
const T0 = 1e12, FRAME = 1000 / 60, seeds = Array.from({ length: 24 }, (_, i) => i + 1);
const of = <K extends RoadEvent['type']>(all: Seen[], type: K) => all.filter((e): e is Extract<RoadEvent, { type: K }> & { at: number } => e.type === type);
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
function game(skill: RoadSkill, seed: number, o: Partial<RoadOptions> & { seconds?: number; fps?: number; camera?: boolean; stop?: boolean; look?: (v: RoadView) => void } = {}) {
  const g = new Road({ seed, body: skill.camera, ...o }), b = new RoadBot({ seed, skill, camera: o.camera }), all: Seen[] = []; let now = T0, lost = 0; g.start(now);
  while (now - T0 < (o.seconds ?? 420) * 1000 && g.view.state !== 'won') {
    now += 1000 / (o.fps ?? 60); for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); all.push(...g.drain().map(e => ({ ...e, at: now }))); o.look?.(g.view);
    if (g.view.state === 'lost') { lost++; if (o.stop) break; g.retry(now); }
  }
  return { state: g.view.state, seconds: (now - T0) / 1000, all, lost, stats: { ...g.view.stats }, view: g.view };
}
/** Thieves who carry off the light of the struck boss: they come from him at once, nearer than anything else (a missed one costs nothing). */
const lost = (all: Seen[]) => { const cuts = of(all, 'cut').filter(e => e.kind === 'dragon'); return of(all, 'seen').filter(e => e.kind === 'pup' && cuts.some(c => c.at === e.at)); };
const live = (v: RoadView) => v.things.filter(t => t.kind !== 'dragon' && (t.state === 'coming' || t.state === 'near')).sort((a, b) => a.left - b.left), alive = (t: { kind: Thing['kind'] | 'gap' }) => (ALIVE as readonly string[]).includes(t.kind);
/** Somebody with keys. */
class Hand {
  readonly g: Road; now = T0; all: Seen[] = []; private held = { duck: 0, shield: 0, raise: 0 };
  constructor(o: RoadOptions) { this.g = new Road(o); this.g.start(T0); this.all.push(...this.g.drain().map(e => ({ ...e, at: T0 }))); }
  get v(): RoadView { return this.g.view; }
  frame(i: Partial<Intent> = {}, late = 0) { this.now += FRAME; const on = (k: 'duck' | 'shield' | 'raise') => this.now < this.held[k]; this.g.push({ t: this.now - late, lean: 0, move: 0, duck: on('duck'), shield: on('shield'), raise: on('raise'), dash: null, jump: null, slash: null, sword: null, trouble: null, ...i }); this.g.tick(this.now); const e = this.g.drain().map(x => ({ ...x, at: this.now })); this.all.push(...e); return e; }
  hold(k: 'duck' | 'shield' | 'raise', ms: number) { this.held[k] = this.now + ms; }
  until(what: (v: RoadView) => boolean, max = 30, i: Partial<Intent> = {}) { for (let n = 0; n < max * 60; n++) { if (what(this.v)) return true; this.frame(i); } return false; }
  wait(s: number) { for (let n = 0; n < s * 60; n++) this.frame(); }
  first(kind: Thing['kind'], left: number) { return this.until(v => v.things.some(t => t.kind === kind && t.state !== 'passed' && t.state !== 'hit' && t.left <= left)); }
  slash = { slash: { degrees: -90, power: 0.7, ago: 0 } };
}

describe('the rule', () => {
  const ANSWER: Record<Thing['kind'], Ask[]> = { pup: ['slash'], puff: ['slash'], dragon: ['slash'], wheel: ['side', 'left', 'right'], trolley: ['side', 'left', 'right'], column: ['jump'], girder: ['duck'], blaze: ['shield'] };
  it('alive = the sword, a dead thing = never, only fire = the shield; each has its word at the first meeting', () => {
    const met = new Set<string>();
    for (const body of [false, true]) for (const seed of seeds.slice(0, 12)) {
      const words = new Map<string, number>(); let was: Ask | null = null;
      const r = game(body ? KID : GOOD, seed, { look: v => {
        const t = live(v).filter(q => q.left > 0)[0]; if (v.at === 'run' && v.hint && v.hint !== was && t) { words.set(t.kind, Math.max(words.get(t.kind) ?? 0, t.left)); expect(ANSWER[t.kind], t.kind).toContain(v.hint); } was = v.hint;
        for (const q of v.things) { expect(q.skin !== undefined, q.kind).toBe(q.kind === 'pup'); if (q.thrown) expect(alive(q)).toBe(false); if (q.kind === 'pup') { expect(q.places.length).toBe(1); if (q.state !== 'cut' && q.k > 0.1 && v.part < 2) { expect(q.y).toBeGreaterThan(1.15); expect(q.y).toBeLessThan(1.55); } } } } });
      for (const e of r.all) if (e.type === 'seen' && e.ask) { met.add(e.kind); expect(ANSWER[e.kind], e.kind).toContain(e.ask); expect(e.ask === 'slash').toBe(alive(e)); }
      if (!body && !r.stats.stumbles) for (const [k, least] of [['pup', 1.1], ['wheel', 1.1], ['trolley', 1.1], ['column', 0.8], ['girder', 1.1], ['puff', 1.1]] as const) expect(words.get(k) ?? 0, `word for ${k}`).toBeGreaterThan(least);
    }
    expect(met.size).toBe(7);
  });
  it('about three quarters are pups; what is written by hand keeps its promises', () => {
    for (const [i, set] of STRETCH.entries()) for (const [part, all] of set.entries()) for (const beats of all) {
      const n = beats.reduce((s, b) => s + (b.n ?? 1), 0), hits = beats.reduce((s, b) => s + (alive(b) ? b.n ?? 1 : 0), 0); expect(hits / n).toBeGreaterThan(0.6); expect(hits / n).toBeLessThan(0.86);
      for (const k of ['column', 'girder'] as const) { const c = beats.filter(b => b.kind === k).length; if (part) expect(c).toBeGreaterThan(0); else expect(c).toBe(0); expect(c).toBeLessThanOrEqual(2); }
      const fires = beats.filter(b => b.kind === 'blaze').length; expect(fires).toBeGreaterThan(0); expect(fires).toBeLessThanOrEqual(part ? 2 : 1); const x = beats.findIndex(b => b.kind === 'gap'); expect(x).toBe(part ? -1 : beats.length - 2); if (!part) expect(beats[x + 1].kind).toBe('pup');
      beats.forEach((b, j) => { if (b.kind === 'blaze') { const big = beats[j + 1]; expect(big?.kind).toBe('pup'); expect(big.n).toBeGreaterThanOrEqual(i ? 4 : 6); expect(big.n).toBeLessThanOrEqual(i ? 5 : 8); } const a = beats[j - 1]; if (!a) return; if (a.kind === 'puff') expect(['column', 'girder', 'blaze']).not.toContain(b.kind); if (b.kind === 'puff') expect(['wheel', 'trolley']).not.toContain(a.kind); if (a.side && b.kind === 'pup') expect(b.n).toBeLessThanOrEqual(2); if (b.side && a.kind === 'pup') expect(a.n).toBe(1); expect(spacing(a, b, !!i)).toBeGreaterThanOrEqual(numbers(!!i).ROAD.gap); });
    }
    for (const t of THROWS) { expect(t.flat().filter(b => b.kind === 'blaze').length).toBe(1); for (const hit of t) hit.forEach((b, j) => { if (b.kind === 'blaze') { expect(hit[j + 1].kind).toBe('pup'); expect(hit[j + 1].n).toBeGreaterThanOrEqual(6); } }); for (const hit of t) expect(alive(hit[hit.length - 1])).toBe(false); expect(t.flat().filter(b => b.kind === 'column').length).toBeLessThanOrEqual(2); expect(t.flat().filter(b => b.kind === 'girder').length).toBeLessThanOrEqual(2); }
  });
  it('one swing, one flyer, in any lane; too early is remembered; his light lights a lamp and fills the sword', () => {
    const h = new Hand({ seed: 1, part: 1 }); h.until(v => live(v).filter(t => t.kind === 'pup').length === 3 && live(v)[0].left < 0.9); h.frame(h.slash); expect(of(h.all, 'cut').length).toBe(0); h.wait(0.42); const c = of(h.all, 'cut'); expect(c.length).toBe(1); expect(c[0]).toMatchObject({ kind: 'pup', nth: 1, of: 3 }); expect(h.v.light).toBeGreaterThan(0); expect(of(h.all, 'lamp').length).toBeGreaterThan(0);
    const t = h.v.things.find(q => q.id === c[0].id)!, z = t.z; h.wait(0.2); expect(t.state).toBe('cut'); expect(t.z).toBe(z);
    const lanes = new Set<number>(); for (const seed of [2, 3, 4, 5, 6, 7, 8, 9]) { const w = new Hand({ seed }); for (let n = 0; n < 60 * 24 && w.v.at === 'run'; n++) { const next = live(w.v)[0]; if (next?.state === 'near') { lanes.add(next.places[0]); w.frame(w.slash); } else w.frame(); } expect(of(w.all, 'missed').length).toBe(0); expect(w.v.stats.light).toBe(of(w.all, 'cut').length); } expect(lanes.size).toBe(3);
  });
  it('a missed flyer costs nothing but his light: no stumble, no slowing; a net not cut slows him a little', () => {
    const h = new Hand({ seed: 2 }); h.first('pup', 0.01); let least = 99; for (let n = 0; n < 40; n++) { h.frame(); least = Math.min(least, h.v.hero.speed); } expect(of(h.all, 'missed').length).toBe(1); expect(least).toBeGreaterThan(7.9); expect(h.v.stats.stumbles).toBe(0);
    const w = new Hand({ seed: 2, part: 1 }); w.first('puff', 0.02); const trips = w.v.stats.stumbles; w.wait(0.15); expect(of(w.all, 'missed').some(e => e.kind === 'puff')).toBe(true); expect(w.v.hero.speed).toBeLessThan(5.5); expect(w.v.stats.stumbles).toBe(trips);
  });
  it('the sword on a dead thing only clanks: it does not help', () => {
    const h = new Hand({ seed: 2 }); h.first('wheel', 0.3); h.frame(h.slash); expect(of(h.all, 'clank').length).toBe(1); h.wait(0.6); expect(of(h.all, 'stumble').length).toBe(1); expect(of(h.all, 'cut').length).toBe(0);
  });
  it('who only strikes runs into the things, but reaches every arena', () => {
    for (const body of [false, true]) for (const part of [0, 1, 2] as Part[]) { const r = game({ ...KID, only: 'slash', every: 300 }, 5, { part, body, seconds: 75, stop: true }); expect(of(r.all, 'arena').length).toBe(1); expect(r.stats.stumbles).toBeGreaterThan(1); expect(r.stats.light).toBeGreaterThan(3); }
  });
});

describe('the road', () => {
  it('keeps the spacing of the design: a streak on its beat, everything else one move at a time and long in sight', () => {
    for (const skill of [GOOD, KID]) for (const seed of seeds) {
      const n = numbers(skill.camera), count: Record<string, number> = {}; let empty = 0, part = 0;
      const r = game(skill, seed, { look: v => {
        const next = live(v); if (v.at === 'fight') expect(v.things.length).toBe(0);
        next.forEach((t, i) => { const p = next[i - 1]; if (!p) return; const d = t.left - p.left; if (p.group === t.group) { expect(d).toBeCloseTo(n.ROAD.beat, 3); expect(t.places[0]).not.toBe(p.places[0]); } else expect(d, `${p.kind} ${t.kind}`).toBeGreaterThan((p.kind === 'column' || p.kind === 'girder' ? n.ROAD.legs : n.ROAD.gap) - 0.03); });
        const dead = next.filter(t => !alive(t)); expect(dead.length).toBeLessThanOrEqual(2); if (dead.length > 1) expect(dead[1].left - dead[0].left).toBeGreaterThan(n.ROAD.seen - 1.05);
        if (v.things.some(t => t.kind === 'dragon' && t.state === 'near')) expect(next.length).toBe(0); const x = v.gaps?.[v.part]; if (v.at === 'run' && !next.length && v.part < 2 && !(x && v.hero.z > x.ring - 3.1 * n.ROAD.speed && v.hero.z < x.land + 2.4 * n.ROAD.speed)) empty++;
      } });
      /* a streak taken with one swing leaves the road empty for a moment */ expect(empty / 60 / 2).toBeLessThan(skill.camera ? 5 : 3.8); const gifts = new Set<RoadEvent>(lost(r.all));
      for (const e of r.all) { if (e.type === 'part') part = e.index; if (e.type !== 'seen' || e.kind === 'dragon') continue; expect(e.seconds).toBeGreaterThanOrEqual(gifts.has(e) ? numbers(skill.camera).FLYER.lost - 0.01 : e.kind === 'pup' ? SIGHT[skill.camera ? 1 : 0] : 2.7); if (e.ask === 'jump' || e.ask === 'duck') count[part + e.ask] = (count[part + e.ask] ?? 0) + 1; }
      for (const k in count) expect(count[k], k).toBeLessThanOrEqual(2); for (const w of of(r.all, 'warn')) expect(w.seconds).toBeGreaterThanOrEqual(n.FIGHT.warn * (Math.floor(w.id / 100) === 2 && !skill.camera ? CAST[1][0].quick! : 1) - 0.001); expect(of(r.all, 'say').length).toBeLessThanOrEqual(8);
    }
  });
  it('always leaves a lane free; no puff behind a wheel or a trolley that covers him; nothing is read through a net', () => {
    for (const skill of [GOOD, KID, SLOW]) for (const seed of seeds) { const known = new Set<number>(); game(skill, seed, { look: v => {
      const next = live(v); for (const [i, t] of next.entries()) {
        const p = next[i - 1]; if (t.kind === 'wheel' || t.kind === 'trolley') { expect(t.places).toContain(0); expect(t.places.length).toBeLessThanOrEqual(2); }
        if (!known.has(t.group)) { known.add(t.group); if (p?.kind === 'puff') expect(p.left).toBeLessThan(skill.camera ? 0.3 : 0.55); }
      } } }); }
  });
  it('what follows a dead thing is seen only when that is about to pass, long enough, its first flyer beside it; a pup is never in the lane of the wheel or trolley behind him', () => {
    let after = 0, before = 0; for (const skill of [GOOD, KID, SLOW]) for (const seed of seeds) { const known = new Set<number>(), i = skill.camera ? 1 : 0; game(skill, seed, { look: v => {
      const next = live(v); for (const [j, t] of next.entries()) {
        for (const o of next.slice(0, j)) { if (o.group === t.group) continue; if (!alive(o)) expect(o.left, `${o.kind} ${t.kind}`).toBeLessThanOrEqual(PEEK[i] + 0.01); if (o.kind === 'pup' && (t.kind === 'wheel' || t.kind === 'trolley')) { before++; expect(t.places).not.toContain(o.places[0]); } }
        if (known.has(t.group)) continue; known.add(t.group); const o = next[j - 1]; if (t.kind === 'pup' && o && !alive(o)) { after++; expect(t.left).toBeGreaterThan(SIGHT[i]); if (o.kind === 'wheel' || o.kind === 'trolley') expect(o.places).not.toContain(t.places[0]); }
      } } }); }
    expect(after).toBeGreaterThan(100); expect(before).toBeGreaterThan(100);
  });
  it('stretches of 22 to 30 s with keys, and seeds differ', () => {
    const roads = new Set<string>(); for (const seed of seeds) { const r = game(GOOD, seed), part = of(r.all, 'part'), arena = of(r.all, 'arena'); for (const p of [0, 1, 2]) { const s = (arena[p].at - part[p].at) / 1000; expect(s).toBeGreaterThan(22); expect(s, `part ${p}`).toBeLessThan(p < 2 ? 30.5 : 41); } roads.add(of(r.all, 'seen').map(e => e.kind).join()); }
    expect(roads.size).toBeGreaterThanOrEqual(8);
  });
  it('a late sample of the camera still saves him', () => {
    const h = new Hand({ seed: 1, body: true }); const there = () => h.v.things.some(t => t.kind === 'wheel' && t.left <= 0); for (let n = 0; n < 2000 && !there(); n++) h.frame({}, 100); for (let n = 0; n < 5; n++) h.frame({}, 100); h.frame({ dash: { dir: 1, ago: 110 }, move: 1 }, 100); h.wait(0.3); const s = of(h.all, 'seen').find(e => e.kind === 'wheel')!; expect(s.ask).toBe('side'); expect(h.v.stats.stumbles).toBe(0); expect(h.v.stats.clean).toBe(1);
  });
  it('the boss: throws only things, which fly from him and lie at their place in time; one thing at a time, a calm road before each strike', () => {
    for (const [skill, body] of [[GOOD, false], [GOOD, true], [KID, true], [SLOW, true]] as const) for (const seed of seeds) {
      let was = T0, tired = 0, least = 9, thrown = 0, down = 0, freed = 0; const seen = new Set<number>();
      const r = game(skill, seed, { body, part: 2, look: v => {
        if (v.at !== 'run') return; const next = live(v), boss = v.things.find(t => t.kind === 'dragon'); expect(new Set(next.map(t => t.group)).size).toBeLessThanOrEqual(1);
        for (const t of next) { if (!alive(t)) expect(t.thrown).toBe(true); if (!t.thrown) continue; if (!seen.has(t.id)) { seen.add(t.id); thrown++; expect(Math.abs(t.x - boss!.x) + Math.abs(t.z - boss!.z)).toBeLessThan(1.5); } if (t.k >= LANDS) { expect(t.x).toBeCloseTo(-t.places.reduce<number>((a, p) => a + p, 0) / t.places.length * LANE, 5); expect(t.y).toBeLessThan(1.7); expect(t.left).toBeLessThan(2); } }
        if (boss && !down) { if (boss.mood === 'tired') { expect(next.length).toBe(0); if (boss.state === 'coming') tired += v.time - was; else { if (tired) least = Math.min(least, tired); tired = 0; } } else tired = 0; }
        if (boss?.mood === 'down' && !down) down = v.time; if (down) { expect(next.length).toBe(0); if (v.light >= 1 && !freed) freed = v.time; } was = v.time; } });
      expect(thrown).toBeGreaterThan(1); expect(least).toBeGreaterThan(0.6); expect(least).toBeLessThan(1.05); expect(freed - down).toBeGreaterThan(LAST.free - 0.05);
      expect(of(r.all, 'arena')[0].at - of(r.all, 'ready')[0].at).toBeGreaterThan(1650); expect(of(r.all, 'cut').filter(e => e.kind === 'dragon').length).toBe(3); expect(numbers(body).FLYER.throw * (1 - LANDS)).toBeGreaterThan(1.55);
    }
  });
  it('the boss: without a strike he trips by himself before a minute', () => {
    for (const body of [false, true]) { const r = game({ ...KID, only: 'nothing' }, 3, { part: 2, body, seconds: 65, stop: true }), at = (t: 'arena' | 'ready') => of(r.all, t)[0].at - T0; expect(of(r.all, 'cut').at(-1)).toMatchObject({ kind: 'dragon', nth: 3 }); expect(at('ready')).toBeLessThan(57000); expect(at('arena')).toBeLessThan(63000); }
  });
  it('struck, he loses light: two and three pups try to carry it away, and all of it is counted once', () => {
    for (const body of [false, true]) for (const seed of seeds) { const r = game(GOOD, seed, { body, part: 2 }), gifts = lost(r.all), sizes = gifts.filter(e => e.ask).map(h => gifts.filter(e => e.at === h.at).length); expect(sizes.sort()).toEqual([2, 3]); if (!body) expect(r.stats.lightOf).toBe(3 + of(r.all, 'seen').filter(e => e.kind === 'pup').length); expect(r.stats.light).toBeLessThanOrEqual(r.stats.lightOf); }
  });
  it('before a camera lights he missed come again as a streak; never with keys', () => {
    let back = 0; for (const seed of seeds) for (const body of [false, true]) { const r = game({ ...SLOW, camera: body }, seed, { body }), n = of(r.all, 'seen').filter(e => e.kind === 'pup' || e.kind === 'puff').length + 3; if (body) back += n - r.stats.lightOf; else expect(n).toBe(r.stats.lightOf); } expect(back).toBeGreaterThan(20);
  });
  it('a step alone lasts 0.8 s, a held one as long as it is held', () => {
    const h = new Hand({ seed: 2 }); h.wait(0.3); h.frame({ dash: { dir: 1, ago: 0 } }); expect(h.v.hero.place).toBe(1); h.wait(0.6); expect(h.v.hero.place).toBe(1); expect(h.v.hero.x).toBeLessThan(-1.6); h.wait(0.3); expect(h.v.hero.place).toBe(0);
    h.frame({ dash: { dir: -1, ago: 0 }, move: -1 }); h.until(() => false, 1.2, { move: -1 }); expect(h.v.hero.place).toBe(-1); h.wait(0.05); expect(h.v.hero.place).toBe(0);
  });
  it('what came again counts once: never more light than there is', () => {
    for (const seed of seeds) { const r = game(SLOW, seed); expect(r.stats.light).toBeLessThanOrEqual(r.stats.lightOf); expect(r.view.light).toBeLessThanOrEqual(1); }
  });
  it('with keys everything answers in the next picture; a jump pressed just before landing follows', () => {
    const h = new Hand({ seed: 2 }); h.wait(0.5); h.frame({ dash: { dir: 1, ago: 0 } }); expect(h.v.hero.act).toBe('dash'); expect(h.v.hero.x).toBeLessThan(-0.05); h.wait(0.06); h.frame({ dash: { dir: -1, ago: 0 } }); h.wait(0.4); expect(h.v.hero.place).toBe(-1); expect(h.v.hero.x).toBeGreaterThan(1.6);
    h.frame({ jump: { ago: 0 } }); expect(h.v.hero.y).toBeGreaterThan(0); h.wait(0.6); h.frame({ jump: { ago: 0 } }); h.wait(0.3); expect(h.v.hero.act).toBe('jump'); expect(of(h.all, 'jump').length).toBe(2); h.wait(0.8); h.frame({ jump: { ago: 0 } }); h.wait(0.2); h.frame({ jump: { ago: 0 } }); h.wait(0.8); expect(of(h.all, 'jump').length).toBe(3);
  });
  it('a break in the middle never costs anything', () => {
    for (const body of [false, true]) { const h = new Hand({ seed: 7, body }); h.first('wheel', 0.3); h.g.pause(h.now, 'user'); const z = h.v.hero.z; h.now += 60000; h.g.tick(h.now); expect(h.v.hero.z).toBe(z); h.g.resume(h.now); h.wait(1); expect(h.v.stats.stumbles).toBe(0); expect(h.v.state).toBe('play'); }
  });
});

describe('the stolen fire', () => {
  /** Runs up to the fire and does everything right except what the test does. */
  const upTo = (o: Partial<RoadOptions> = {}, left = 0.4) => { const h = new Hand({ seed: 2, ...o }); for (let n = 0; n < 60 * 60; n++) { const t = live(h.v)[0]; if (t?.kind === 'blaze' && t.left <= left) break; if (t && alive(t) && t.state === 'near' && t.left < 0.35) h.frame(h.slash); else if (t && !alive(t) && t.kind !== 'blaze' && t.left < 0.25 && h.v.hero.act !== 'jump' && h.v.hero.act !== 'duck' && !h.v.hero.place) h.frame(t.kind === 'column' ? { jump: { ago: 0 } } : t.kind === 'girder' ? (h.hold('duck', 500), {}) : { dash: { dir: t.places.includes(1) ? -1 : 1, ago: 0 } }); else h.frame(); } expect(live(h.v)[0].kind).toBe('blaze'); return h; };
  it('taken on the shield it sets the sword on fire; one swing takes the whole streak, pup after pup; then the sword cools', () => {
    for (const body of [false, true]) {
      const h = upTo({ body }); h.hold('shield', 500); h.wait(0.6); expect(of(h.all, 'evade').at(-1)!.ask).toBe('shield'); expect(of(h.all, 'ignite').length).toBe(1); expect(h.v.hero.fire).toBeGreaterThan(0.9); expect(h.v.stats.stumbles).toBe(0);
      const before = of(h.all, 'cut').length, light = h.v.stats.light; expect(h.until(v => live(v)[0]?.kind === 'pup' && live(v)[0].state === 'near', 4)).toBe(true); const n = live(h.v).length; expect(n).toBeGreaterThanOrEqual(body ? 4 : 6); h.frame(h.slash); expect(h.v.hero.fire).toBeGreaterThan(0); h.wait(1);
      const cuts = of(h.all, 'cut').slice(before); expect(cuts.map(c => c.nth)).toEqual(cuts.map((_, i) => i + 1)); expect(cuts.length).toBe(n); for (const [i, c] of cuts.entries()) { expect(c.of).toBe(n); if (i) expect(Math.abs(c.at - cuts[i - 1].at - FIRE.eachMs)).toBeLessThan(18); }
      expect(h.v.stats.light - light).toBe(n); h.wait(0.6); expect(h.v.hero.fire).toBe(0); expect(of(h.all, 'cool').length).toBe(1); expect(of(h.all, 'missed').length).toBe(0);
    }
  });
  it('without the shield he only stumbles: no heart, no fire; a step, a jump, a squat, the sword do not help', () => {
    for (const how of ['nothing', 'side', 'jump', 'duck', 'slash'] as const) { const h = upTo({}, 0.25); if (how === 'duck') h.hold('duck', 500); h.frame(how === 'side' ? { dash: { dir: 1, ago: 0 } } : how === 'jump' ? { jump: { ago: 0 } } : how === 'slash' ? h.slash : {}); h.wait(0.5); expect(of(h.all, 'stumble').at(-1), how).toMatchObject({ kind: 'blaze' }); expect(h.v.hero.fire).toBe(0); expect(h.v.stats.heartsLost).toBe(0); expect(h.v.hero.hearts).toBe(HERO.hearts); }
  });
  it('a shield held all the way, also through a blow, is up in time; nobody strikes = it burns down alone', () => {
    const h = upTo({}, 2.5); h.hold('shield', 9000); h.wait(0.6); h.frame(h.slash); h.wait(2.4); expect(of(h.all, 'ignite').length).toBe(1); expect(h.v.stats.stumbles).toBe(0); const at = of(h.all, 'ignite')[0].at; expect(h.until(() => of(h.all, 'cool').length > 0, 9)).toBe(true); const s = (of(h.all, 'cool')[0].at - at) / 1000; expect(s).toBeGreaterThan(3.5); expect(s).toBeLessThan(FIRE.burns + 0.6);
    // Too heavy after 4.5 s, and up again by itself: also when the fire comes just then.
    for (const early of [4.2, 4.4, 4.6, 4.9, 5.2]) { const w = upTo({ seed: 2, part: 1 }, 0.01), t = new Hand({ seed: 2, part: 1 }), when = (w.now - T0) / 1000 - early; for (let n = 0; n < when * 60; n++) t.frame(); t.hold('shield', 9000); t.until(() => of(t.all, 'ignite').length > 0 || of(t.all, 'stumble').some(e => e.kind === 'blaze'), 9); expect(of(t.all, 'ignite').length, `${early}`).toBe(1); }
  });
  it('for everybody: each fire is followed by its big streak, while the sword still burns; hint only the shield', () => {
    for (const skill of [GOOD, KID]) for (const seed of seeds.slice(0, 12)) {
      let fire = 0, wait = false, lit = 0; const r = game(skill, seed, { look: v => { const t = live(v)[0]; if (v.at === 'run' && t?.kind === 'blaze' && v.hint) expect(v.hint).toBe('shield'); if (v.hero.fire > 0.95) wait = true; if (wait && t?.kind === 'pup' && t.state === 'near') { wait = false; lit++; expect(v.hero.fire).toBeGreaterThan(0.2); } expect(v.hero.fire).toBeLessThanOrEqual(1); if (v.at !== 'run') expect(v.hero.fire).toBe(0); } });
      const all = of(r.all, 'seen').filter(e => e.ask && e.kind !== 'dragon'); all.forEach((e, i) => { if (e.kind !== 'blaze') return; fire++; const next = all[i + 1]; expect(next.kind).toBe('pup'); const n = of(r.all, 'seen').filter(q => q.at === next.at && q.kind === 'pup').length; expect(n).toBeGreaterThanOrEqual(skill.camera ? 4 : 6); expect(n).toBeLessThanOrEqual(skill.camera ? 5 : 8); }); expect(fire).toBeGreaterThanOrEqual(2); if (skill === GOOD) expect(lit).toBeGreaterThan(0); expect(of(r.all, 'ignite').length).toBe(of(r.all, 'cool').length);
    }
  });
  it('the great dragon flies high ahead, swoops until his head is in reach, and climbs away in the end', () => {
    for (const body of [false, true]) { let high = 0, last = null as null | { y: number; far: number }; const r = game(GOOD, 6, { part: 2, body, look: v => { const d = v.things.find(t => t.kind === 'dragon'); if (!d) return; const far = d.z - v.hero.z; if (d.state === 'near') { expect(far).toBeLessThan(3.6); expect(d.y).toBeGreaterThan(1.4); expect(d.y).toBeLessThan(2.1); expect(Math.abs(d.x)).toBeLessThan(0.8); } if (d.mood === 'throw') { high++; expect(far).toBeGreaterThan(12.5); expect(far).toBeLessThan(16.2); expect(d.y).toBeGreaterThan(3.8); expect(d.y).toBeLessThan(5.2); } if (d.mood === 'down') last = { y: d.y, far }; } }); expect(high).toBeGreaterThan(20); expect(last!.far).toBeGreaterThan(35); expect(last!.y).toBeGreaterThan(DRAGON.high * 1.8); expect(r.state).toBe('won'); }
  });
});

describe('the mini-arenas', () => {
  it('evade once, strike twice, and the same against his other blow; one strike only: next time one is enough', () => {
    const h = new Hand({ seed: 3, part: 0, arena: true, only: true }), dodge = (blow = 'thrust') => { h.until(v => v.recruits.some(r => r.act === 'warn' && r.left < 0.3)); expect(h.v.recruits[0].blow).toBe(blow); h.frame(blow === 'low' ? { jump: { ago: 0 } } : { dash: { dir: 1, ago: 0 } }); h.until(v => !!v.chance, 2); expect(h.v.chance).not.toBeNull(); };
    dodge(); expect(h.v.chance!.needs).toBe(2); h.frame(h.slash); h.wait(0.4); expect(h.v.chance!.needs).toBe(1); h.until(v => !v.chance, 5); dodge(); expect(h.v.chance!.needs).toBe(1); h.frame(h.slash); h.wait(0.3); expect(h.v.chance).toBeNull(); expect(h.v.recruits[0].hp).toBe(0.5); dodge('low'); expect(h.v.chance!.needs).toBe(2); h.frame(h.slash); h.wait(0.4); h.frame(h.slash); expect(CAST[0][0].then).toBe('low'); h.until(v => v.state === 'won', 6); expect(of(h.all, 'beaten').length).toBe(1); expect(h.v.state).toBe('won'); expect(h.v.stats.heartsLost).toBe(0);
  });
  it('who does nothing or only swings runs the road but loses the arena, and may try again', () => {
    for (const only of ['nothing', 'slash'] as const) for (const part of [0, 1, 2] as Part[]) for (const body of [false, true]) { const r = game({ ...KID, only }, 5 + part, { part, body, seconds: 90, stop: true }); expect(r.state, `${only} ${part}`).toBe('lost'); expect(of(r.all, 'beaten').length).toBe(0); expect(r.stats.heartsLost).toBe(HERO.hearts); }
    const h = new Hand({ seed: 1, arena: true }); h.until(v => v.state === 'lost', 30); h.g.retry(h.now); expect(h.v.state).toBe('play'); expect(h.v.hero.hearts).toBe(HERO.hearts); expect(h.v.at).toBe('fight');
  });
  it('the last special cannot be missed: sword up and down; later the sword up, any slash, nothing at all', () => {
    const ways: [string, number, (h: Hand) => void][] = [['up and down', 1, h => { h.hold('raise', 420); h.wait(0.42); h.frame(h.slash); }], ['too short', 0, h => { h.hold('raise', 100); h.wait(0.1); h.frame(h.slash); }], ['up', 6.5, h => { h.hold('raise', 3000); h.wait(0.8); }], ['any', 10.5, h => { h.frame(h.slash); }], ['nothing', 18.5, () => undefined]];
    for (const [name, after, act] of ways) for (const body of after ? [false, true] : [false]) {
      const h = new Hand({ seed: 8, part: 2, arena: true, body }); h.until(v => v.recruits.some(r => (r.act === 'warn' || r.act === 'strike') && r.left < 0.3)); h.hold('shield', 500); h.until(v => !!v.chance, 3); h.frame(h.slash); h.wait(0.5); h.frame(h.slash);
      h.until(v => v.hint === 'special', 20); expect(h.v.hint).toBe('special'); expect(h.v.light).toBe(1); h.wait(after); act(h); h.wait(0.7); expect(of(h.all, 'special').length, `${name} ${body}`).toBe(after ? 1 : 0); if (!after) continue; expect(of(h.all, 'hit').at(-1)!.special).toBe(true); h.until(v => v.leap?.phase === 'near' && v.leap.waited > 0.1, 12); h.hold('duck', 600); h.until(v => v.state === 'won', 12); expect(h.v.state).toBe('won'); expect(h.v.lamps.filter(l => l.z > h.v.arenas[1]).every(l => l.lit > 0)).toBe(true);
    }
  });
});

describe('who plays', () => {
  const play = (k: RoadSkill, n: number) => seeds.slice(0, n).map(s => game(k, s));
  it('a child of seven finishes at the first go in 2:10 to 3:00 and stumbles little', () => {
    const r = play(KID, 24); for (const g of r) { expect(g.state).toBe('won'); expect(g.seconds).toBeGreaterThan(130); expect(g.seconds).toBeLessThan(185); } expect(r.filter(g => !g.lost).length / r.length).toBeGreaterThanOrEqual(0.9); expect(median(r.map(g => g.stats.stumbles))).toBeLessThanOrEqual(3); expect(median(r.map(g => g.seconds))).toBeLessThan(165);
  });
  it('a slow one gets there in less than 3:30; a good one with keys is clean and needs about two minutes', () => {
    const slow = play(SLOW, 24), good = play(GOOD, 24); for (const g of slow) { expect(g.state).toBe('won'); expect(g.seconds).toBeLessThan(210); } for (const g of good) { expect(g.seconds).toBeGreaterThan(100); expect(g.seconds).toBeLessThan(138); }
    expect(median(slow.map(g => g.stats.stumbles))).toBeLessThanOrEqual(3); expect(median(slow.map(g => g.stats.light / g.stats.lightOf))).toBeGreaterThanOrEqual(0.75);
    expect(median(good.map(g => g.stats.stumbles))).toBe(0); expect(median(good.map(g => g.stats.heartsLost))).toBe(0); expect(good.every(g => g.state === 'won' && !g.lost)).toBe(true); expect(median(good.map(g => g.stats.light / g.stats.lightOf))).toBeGreaterThan(0.95);
  });
  it('is repeatable; the picture rate and the parts do not matter', () => {
    const a = game(KID, 7), b = game(KID, 7); expect(b.all).toEqual(a.all); expect(b.stats).toEqual(a.stats); for (const fps of [30, 144]) expect(game(GOOD, 7, { fps }).state).toBe('won'); expect(game(GOOD, 7, { camera: true, body: true }).state).toBe('won');
    for (const part of [0, 1, 2] as Part[]) for (const arena of [false, true]) { const r = game(GOOD, 9, { part, arena, only: true }); expect(r.state).toBe('won'); expect(r.view.part).toBe(part); expect(r.seconds).toBeLessThan(arena ? 32 : 62); expect(of(r.all, 'arena').length).toBe(1); }
  });
});

describe('the epic leap (docs/SALT.md)', () => {
  const at = (h: Hand, phase: string, max = 40) => h.until(v => v.leap?.phase === phase, max);
  /** Up to the ring, whatever happens on the way. */
  const ring = (o: Partial<RoadOptions> = {}) => { const h = new Hand({ seed: 2, ...o }); expect(at(h, 'near')).toBe(true); h.until(v => v.leap!.waited > 0.3, 5); return h; };
  it('one in the first stretch, one behind the last arena; nothing else is asked 3 s before the ring and 2 s after the landing', () => {
    for (const skill of [GOOD, KID]) for (const seed of seeds) { const n = numbers(skill.camera), leaps = new Map<string, number>(), touches: { z: number; part: number }[] = [], r = game(skill, seed, { look: v => { if (v.at !== 'run') return; for (const t of live(v)) if (Math.abs(t.left) < 0.02) touches.push({ z: v.hero.z, part: v.part }); } });
      for (const e of of(r.all, 'launch')) leaps.set(e.kind, (leaps.get(e.kind) ?? 0) + 1); expect([...leaps.values()].reduce((a, b) => a + b, 0)).toBe(2);
      for (const p of [0, 1] as const) { const x = r.view.gaps![p]; if (!x) continue; for (const t of touches) if (t.part === p) expect(t.z < x.ring - 2.9 * n.ROAD.speed || t.z > x.land + 1.9 * n.ROAD.speed, `${p} ${t.z - x.ring}`).toBe(true); expect(r.view.arenas[p] - x.land).toBeGreaterThan(20); expect(r.view.lamps.some(l => l.z > x.edge && l.z < x.far)).toBe(false); } }
  });
  it('crouched and up again he flies over it and lands on the ring; a jump read late is thrown away; the road goes on from there', () => {
    for (const body of [false, true]) { const h = ring({ body, part: 0 }); { const z = h.v.hero.z; h.wait(0.2); expect(h.v.hero.z - z).toBeLessThan(0.3); } const x = h.v.gaps![0]!; h.hold('duck', 600); h.wait(0.62); expect(h.v.leap!.phase).toBe('air'); h.wait(0.15); h.frame({ jump: { ago: 0 } }); let top = 0; h.until(v => { top = Math.max(top, v.hero.y); return v.leap!.phase === 'down'; }, 6); expect(top).toBeGreaterThan(5); expect(h.v.hero.z).toBeCloseTo(x.land, 1); expect(h.v.hero.y).toBeCloseTo(0, 1);
      h.hold('duck', 500); h.wait(1.2); expect(of(h.all, 'duck').length).toBe(0); expect(of(h.all, 'jump').length).toBe(0); h.wait(0.8); expect(h.v.hero.speed).toBeGreaterThan(5); expect(h.v.stats.stumbles).toBeLessThan(6); }
  });
  it('a plain jump only just gets there: he hangs, climbs, and loses nothing', () => {
    const h = ring({ part: 0 }); h.frame({ jump: { ago: 0 } }); let low = 0; h.until(v => { low = Math.min(low, v.hero.y); return v.leap!.phase === 'done'; }, 8); expect(low).toBeLessThan(-1.3); expect(of(h.all, 'grab').length).toBe(1); expect(h.v.state).toBe('play'); expect(h.v.stats.heartsLost).toBe(0); expect(of(h.all, 'jump').length).toBe(0);
  });
  it('whoever does nothing waits at the ring, is told, and never falls; a break does not matter', () => {
    const h = ring({ part: 0 }); h.wait(3); expect(h.v.hint).toBe('duck'); h.wait(20); expect(h.v.leap!.phase).toBe('near'); expect(h.v.hero.y).toBe(0); h.g.pause(h.now, 'user'); h.now += 30000; h.g.resume(h.now); h.wait(0.3); h.hold('duck', 500); h.wait(1); expect(h.v.leap!.phase).toBe('air'); h.g.pause(h.now, 'user'); const z = h.v.hero.z; h.now += 30000; h.g.resume(h.now); expect(h.v.hero.z).toBeCloseTo(z, 1); expect(at(h, 'done', 8)).toBe(true);
  });
});

describe('only the shield turns an arrow round', () => {
  it('it flies back by itself and is the first blow; the sword is the second; a slash given meanwhile spoils nothing', () => {
    for (const body of [false, true]) for (const early of [false, true]) {
      const h = new Hand({ seed: 8, part: 2, arena: true, body }); h.until(v => v.recruits.some(r => r.blow === 'arrow' && (r.act === 'warn' || r.act === 'strike') && r.left < 0.3)); h.hold('shield', 600); h.until(v => v.recruits[0].act === 'after', 3); expect(of(h.all, 'hit').length).toBe(0); expect(h.v.chance).toBeNull(); if (early) h.frame(h.slash);
      h.until(() => of(h.all, 'hit').length > 0, 1); expect(h.v.recruits[0].hurt.by).toBe('return'); expect(of(h.all, 'slash').length).toBe(early ? 1 : 0); expect(of(h.all, 'clang').length).toBe(0); if (!early) { h.wait(0.3); expect(h.v.chance).not.toBeNull(); h.frame(h.slash); } h.wait(0.6); expect(of(h.all, 'hit').length).toBe(2); expect(of(h.all, 'beaten').length).toBe(1);
    }
  });
  it('who steps aside strikes twice with the sword, and nothing flies back', () => {
    const h = new Hand({ seed: 8, part: 2, arena: true }); h.until(v => v.recruits.some(r => r.blow === 'arrow' && r.act === 'strike')); h.frame({ dash: { dir: 1, ago: 0 } }); h.until(v => !!v.chance, 3); h.frame(h.slash); h.wait(0.2); expect(h.v.recruits[0].hurt.by).toBe('burst'); h.wait(0.3); h.frame(h.slash); h.wait(0.4); expect(of(h.all, 'beaten').length).toBe(1);
  });
});
