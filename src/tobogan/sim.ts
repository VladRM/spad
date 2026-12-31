/**
 * The rules of the water slide (docs/TOBOGAN.md). Pure and seeded; no three, no DOM.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 *
 * A list of things to do (tuning.ts, COURSE) is played one after the other; every blow is a `Due` with four moments: first sign, he begins to move, it leaves him, it touches. It is judged only `graceMs` after the touch, so that a late sample still counts.
 * The shield is the only thing that sends a pearl back: raised shortly before the touch it returns, raised too early the pearl only drops into the water. The sword does something only while the crab lies before the hero (`chance`).
 */
import { clamp, easeOut, random } from '../comun/util.ts';
import { BETWEEN, BODY, COURSE, CRAB, EDGE, FEEL, HERO, HITS, KEYS, LINES, MERCY, PEARL, ROOM, SCENE, SPEED, STEP_MS, STOP, type Item, type Line, type Tempo } from './tuning.ts';
import { ANSWER, HEARTS, PIECES, type Blow, type CrabAct, type Hero, type HeroAct, type Intent, type Part, type SlideEvent, type SlideOptions, type SlideStats, type SlideView, type Thing } from './types.ts';

interface Due { t: Thing; start: number; wind: number; go: number; touch: number; done: boolean; went: boolean; begun: boolean; word: number; /** pearl of the rally */ rally: boolean; from: { x: number; y: number; z: number }; item: Item | null; again: boolean }
const BAD = 800, GOOD = 1200, NEVER = -99;
const ACT: Record<Blow, CrabAct> = { wave: 'slam', claw: 'reach', log: 'shove', pearl: 'throw' };

export class Slide {
  readonly view: SlideView; private readonly rnd: () => number; private readonly n: Tempo; private readonly only: boolean; private readonly body: boolean;
  private now = 0; private started = false; private acc = 0; private stopMs = 0; private intents: Intent[] = []; private events: SlideEvent[] = []; private paused: SlideView['why'] = null; private bad = NaN; private good = NaN; private skipTo = 0; private boostAt = -99; private rush = 1;
  private time = 0; private state: 'play' | 'lost' | 'won' = 'play'; private part: Part; private scene: SlideView['scene'] = null; private sceneAt = 0; private run = 0; private speed = 0; private edges: { at: number; deep: number; crab: boolean; hero: boolean }[] = []; private end = Infinity;
  private list: Item[] = []; private at = 0; private nextAt = 0; private dues: Due[] = []; private id = 0; private rally = 0; private exchange = 0; private mercy = 1; private seen: Record<Blow, number> = { wave: 0, claw: 0, log: 0, pearl: 0 }; private readonly sore = new Set<Blow>(); private pearls = 0; private early = 0;
  // hero
  private x = 0; private jumpAt = NEVER; private landed = true; private dashAt = NEVER; private dir: -1 | 1 = 1; private move: -1 | 0 | 1 = 0; private movedTo = 0; private leftAt = { [-1]: NEVER, 1: NEVER } as Record<number, number>; private duck = false; private duckAt = NEVER; private duckEnd = NEVER; private shield = false; private shieldAt = NEVER; private shieldEnd = NEVER; private fallAt = NEVER; private fallDeep = 0;
  private slashAt = NEVER; private struck = true; private degrees = -40; private chain = 0; private hurtAt = NEVER; private hearts = HEARTS; private lean = 0; private endedAt = NEVER; private sword: Intent['sword'] = null;
  // crab
  private act: CrabAct = 'slide'; private actAt = 0; private actLen = 0; private cx = 0; private cz = -CRAB.far; private cy = 0; private side: -1 | 1 = 1; private off = 0; private hitAt = NEVER; private crabFall = NEVER; private crabDeep = 0;
  private chance: { until: number; len: number; hits: number; needs: number; last: boolean; from: number } | null = null; private bonkAt = Infinity; private bonkNth = 0; private bonkLast = false;
  private said = new Set<Line>(); private saidAt = NEVER;
  private readonly stats: SlideStats = { seconds: 0, dodged: 0, dodgedOf: 0, returned: 0, pearls: 0, stopped: 0, hits: 0, heartsLost: 0, retries: 0, stars: 0 };

  constructor(o: SlideOptions) {
    this.rnd = random(o.seed * 104729 + 7); this.body = !!o.body; this.n = o.body ? BODY : KEYS; this.only = !!o.only; this.part = o.part ?? 0;
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, part: this.part, progress: 0, scene: null, sceneK: 0, sceneT: 0, run: 0, speed: 0, edges: [], end: Infinity, hero: { x: 0, y: 0, act: 'slide', since: 0, k: 0, dir: 1, lean: 0, shield: false, up: 0, degrees: -40, chain: 0, hearts: HEARTS, safe: false }, crab: { act: 'slide', x: 0, y: 0, z: -CRAB.far, since: 0, k: 0, side: 1, off: 0, hit: 1e9 }, things: [], chance: null, rally: 0, hint: null, hintLeft: 0, sword: null, stats: this.stats };
    this.begin(this.part, true); this.write();
  }
  start(now: number) { this.now = now; this.started = true; }
  push(i: Intent) {
    if (this.state !== 'play') return; if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > BAD && !this.paused) this.halt(i.trouble); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && this.paused !== 'user' && i.t - this.good >= GOOD) this.resume(i.t); }
    if (!this.paused && i.t >= this.skipTo) this.intents.push(i);
  }
  tick(now: number) {
    if (!this.started) return; const gone = clamp(now - this.now, 0, 250); this.now = Math.max(this.now, now); if (!this.paused) {
      const list = this.intents; this.intents = []; for (const i of list) this.take(i);
      this.acc += gone * this.pace(); while (this.acc >= STEP_MS) { this.acc -= STEP_MS; if (this.stopMs > 0) { this.stopMs -= STEP_MS; continue; } this.step(STEP_MS / 1000); }
    }
    this.write();
  }
  /** Time runs a touch slower at the top of a jump. */
  private pace() { const q = (this.time - this.jumpAt) / HERO.airtime; return this.landed || q <= FEEL.from || q >= FEEL.to ? 1 : 1 - FEEL.slow * Math.sin(Math.PI * (q - FEEL.from) / (FEEL.to - FEEL.from)); }
  drain() { const e = this.events; this.events = []; return e; }
  pause(_now: number, _why: 'user') { this.halt('user'); }
  private halt(why: 'missing' | 'close' | 'user') { if (this.state !== 'play') return; if (!this.paused) this.emit({ type: 'pause' }); this.paused = why; this.bad = this.good = NaN; this.release(); this.write(); }
  resume(now: number) {
    if (!this.paused) return; this.paused = null; this.now = now; this.acc = 0; this.skipTo = now; this.bad = this.good = NaN; this.emit({ type: 'resume' });
    // what was about to touch begins again, so that nobody comes back into a blow
    for (const d of [...this.dues]) if (!d.done) { const back = Math.max(0, d.start + (d.touch - d.start) * 0.15 - this.time); if (this.time > d.start) this.shift(d, Math.max(back, this.time - d.start)); }
    this.write();
  }
  private shift(d: Due, by: number) { d.start += by; d.wind += by; d.go += by; d.touch += by; d.went = d.begun = false; d.t.state = 'warn'; d.word = Infinity; }
  /** This part again, all hearts, a little milder; from its middle, when he had got past it. Armour that is off stays off. */
  retry(now: number) { this.now = now; this.skipTo = now; this.acc = this.stopMs = 0; this.paused = null; this.state = 'play'; this.stats.retries++; this.mercy = Math.min(1.35, this.mercy * MERCY); this.hearts = HEARTS; this.emit({ type: 'retry' }); const far = this.at; this.begin(this.part, false); if (this.part < 2) { const l = this.list, half = l.findIndex((q, n) => n > l.length / 2 && l[n - 1].do === 'pearl'); if (half > 0 && far > half) this.at = half; } this.write(); }

  // ───────────── the parts
  private begin(p: Part, first: boolean) {
    this.part = p; this.at = 0; this.dues = []; this.chance = null; this.bonkAt = Infinity; this.scene = null; this.rally = this.exchange = 0; this.list = [...COURSE[p]]; this.x = 0; this.jumpAt = this.dashAt = this.hurtAt = this.fallAt = this.slashAt = NEVER; this.landed = this.struck = true; this.release(); this.cx = this.cy = 0; this.crabFall = NEVER; this.chain = 0;
    if (first) this.off = p ? ROOM[(p - 1) as Part] : 0; this.edges = this.edges.filter((e) => e.at < this.run); this.end = Infinity; this.speed = SPEED[p]; this.cz = -CRAB.far; this.emit({ type: 'part', index: p });
    if (p === 2) this.arrive(); else { this.set('laugh', CRAB.laugh); this.nextAt = this.time + SCENE.start; if (!p) this.say('hello'); }
  }
  private enter(p: Part) { this.part = p; this.at = 0; this.list = [...COURSE[p]]; this.emit({ type: 'part', index: p }); this.set('laugh', CRAB.laugh); this.nextAt = this.time + SCENE.start * 0.8; if (p === 1) this.say('steps'); if (p === 2) this.arrive(); }
  /** The slide ends in a great fall into the basin: he flies, brakes on the terrace, and there the crab waits. */
  private arrive() { this.scene = 'arrive'; this.sceneAt = this.time; this.speed = SPEED[1]; const d = this.speed * SCENE.fall; this.end = this.run + d; this.edges.push({ at: this.end, deep: EDGE.last, crab: false, hero: false }); this.nextAt = Infinity; this.emit({ type: 'scene', what: 'arrive' }); }
  private over() { if (this.only || this.part === 2) this.win(); else this.enter((this.part + 1) as Part); }
  private win() { this.state = 'won'; this.endedAt = this.time; const s = this.stats, share = s.dodgedOf ? s.dodged / s.dodgedOf : 1; s.stars = s.retries === 0 && s.heartsLost <= 1 && share >= 0.85 ? 3 : s.retries <= 1 && share >= 0.6 ? 2 : 1; this.emit({ type: 'won' }); }

  // ───────────── one step of time
  private step(dt: number) {
    this.time += dt; if (this.state === 'play') this.stats.seconds += dt; const t = this.time;
    // the canal
    let v: number = this.end < Infinity ? 0 : SPEED[this.part]; if (this.scene === 'arrive') { const k = t - this.sceneAt; v = k < SCENE.fall ? SPEED[1] : SPEED[1] * Math.max(0, 1 - (k - SCENE.fall) / 1.1) ** 1.5; this.speed = v; } else this.speed += (v - this.speed) * Math.min(1, dt * 1.5); if (this.state === 'lost') this.speed *= Math.exp(-1.5 * dt); const b = (t - this.boostAt) / FEEL.boostFor; this.rush = b >= 0 && b < 1 ? 1 + FEEL.boost * Math.sin(Math.PI * Math.sqrt(b)) : 1; this.run += this.speed * this.rush * dt;
    for (const e of this.edges) {
      if (!e.crab && e.at - this.run <= -this.cz) { e.crab = true; this.crabFall = t; this.crabDeep = e.deep; this.set('fly', EDGE.fall * Math.sqrt(e.deep / EDGE.deep) + 0.15); }
      if (!e.hero && e.at <= this.run) { e.hero = true; this.fallAt = t; this.fallDeep = e.deep; this.jumpAt = NEVER; this.landed = true; this.emit({ type: 'edge', deep: e.deep }); }
    }
    if (this.edges.length > 6) this.edges.shift();
    if (this.fallAt > 0 && t - this.fallAt >= this.fallFor(this.fallDeep)) { this.fallAt = NEVER; this.emit({ type: 'land', deep: this.fallDeep }); }
    if (this.crabFall > 0 && t - this.crabFall >= this.fallFor(this.crabDeep)) { this.crabFall = NEVER; this.emit({ type: 'splash', deep: this.crabDeep }); }
    this.hero(dt); this.crab(dt);
    if (this.state !== 'play') return;
    if (this.scene) { this.sceneStep(); return; }
    this.blows(); this.strikes(); this.direct();
  }
  private fallFor(deep: number) { return EDGE.fall * Math.sqrt(deep / EDGE.deep); }
  private sceneStep() {
    const s = this.time - this.sceneAt; if (this.scene === 'arrive') { if (s >= SCENE.arrive) { this.scene = null; this.nextAt = this.time + 0.2; } else if (s > SCENE.fall + 0.75 && this.act !== 'laugh') { this.set('laugh', 1.1); this.say('pool'); } return; }
    if (s > 1.7 && this.act === 'beaten') this.set('laugh', 1.5); else if (s > 3.2 && this.act !== 'gift' && this.act !== 'beaten') { this.set('gift', 99); this.say('gift', true); } if (s > 5 && !this.said.has('alone')) { this.said.add('alone'); this.emit({ type: 'gift' }); } if (s >= SCENE.end) this.win();
  }

  // ───────────── what comes next
  private direct() {
    if (this.time < this.nextAt || this.chance || this.bonkAt < Infinity || this.dues.some((d) => !d.done)) return;
    if (this.at >= this.list.length) { this.over(); return; }
    const it = this.list[this.at++]; if (it.do === 'edge') { this.edges.push({ at: this.run + EDGE.ahead, deep: EDGE.deep, crab: false, hero: false }); this.nextAt = this.time + EDGE.ahead / SPEED[this.part] + EDGE.fall + 0.15; return; }
    const d = this.blow(it, this.time), two = this.list[this.at]; this.nextAt = Infinity;
    if (two && two.do !== 'edge' && two.with) { this.at++; const touch = d.touch + this.n.pair * this.mercy, e = this.blow(two, Math.max(touch - this.n.lead[two.do] * this.mercy, (d.t.what === 'claw' ? d.touch + 0.35 : d.go + 0.12))); void e; }
  }
  private blow(it: Item & { do: Blow }, start: number, o: { nth?: number; touch?: number; again?: boolean } = {}): Due {
    const what = it.do, lead = this.n.lead[what] * this.mercy, touch = o.touch ?? start + lead, travel = lead * (1 - this.n.wind), go = touch - travel, side = it.side ?? (this.rnd() < 0.5 ? -1 : 1);
    const d: Due = { t: { id: ++this.id, what, state: 'warn', x: 0, y: 0, z: this.cz, side, left: touch - start, k: 0, nth: o.nth ?? 1 }, start, wind: Math.max(start, go - lead * this.n.wind), go, touch, done: false, went: false, begun: false, word: Infinity, rally: this.part === 2 && what === 'pearl', from: { x: 0, y: 0, z: 0 }, item: it, again: !!o.again };
    this.dues.push(d); this.dues.sort((a, b) => a.touch - b.touch); return d;
  }
  private blows() {
    const t = this.time, grace = this.n.graceMs / 1000;
    for (const d of this.dues) {
      const o = d.t; o.left = Math.max(0, d.touch - t); o.k = clamp((t - d.start) / (d.touch - d.start)); if (t < d.start || d.done && o.state !== 'past') { if (d.done) this.move2(d); continue; }
      if (!d.begun && t >= d.wind) { d.begun = true; this.side = o.what === 'claw' || o.what === 'log' ? o.side : this.side; this.set(ACT[o.what], d.go - d.wind); this.emit({ type: 'warn', id: o.id, what: o.what, side: o.side, seconds: d.touch - t }); const n = this.seen[o.what]++; if (n < this.n.words || o.what === 'claw' || this.sore.has(o.what)) d.word = d.touch - this.n.word[o.what] * (o.what === 'pearl' ? Math.min(1, this.window() / 1000 / this.n.word.pearl) : 1); if (o.what === 'pearl' && !this.pearls) this.say('pearl'); }
      if (!d.went && t >= d.go) { d.went = true; o.state = 'come'; d.from = o.what === 'pearl' && !(o.nth > 1) ? { x: this.cx, y: 2.9, z: this.cz + 1.6 } : { x: o.x, y: o.y, z: this.cz + 1.2 }; if (o.what === 'pearl') { this.stats.pearls++; this.pearls++; } this.emit({ type: 'go', id: o.id, what: o.what, side: o.side }); }
      this.move2(d); if (!d.done && (t >= d.touch + grace || t >= d.touch && o.what === 'pearl' && this.shield && this.shieldAt <= d.touch)) this.judge(d);
    }
    this.dues = this.dues.filter((d) => !d.done || (d.t.state === 'back' ? this.bonkAt < Infinity : t < d.touch + 0.9));
  }
  /** Where it is now. */
  private move2(d: Due) {
    const o = d.t, t = this.time, k = (t - d.go) / Math.max(0.01, d.touch - d.go), f = d.from;
    if (o.state === 'back') { const q = clamp(1 - (this.bonkAt - t) / PEARL.back), high = this.bonkLast ? 1 : 0.6; o.x = this.x * (1 - q) + this.cx * q; o.y = PEARL.chest + (2.9 - PEARL.chest) * q + high * Math.sin(Math.PI * q); o.z = -0.6 + (this.cz + 1.6 + 0.6) * q; return; }
    if (o.state === 'sunk') { const s = t - d.touch; o.y = Math.max(-1, PEARL.chest + 1.6 * s - 7 * s * s); o.z = -0.8 - 1.5 * s; return; }
    if (o.what === 'pearl') {
      if (!d.went) { if (o.nth > 1) { const u = clamp((t - d.start) / (d.go - d.start)); o.x = this.cx * (1 - u) + (this.cx + 0.4) * u; o.y = 3 + 26 * u * (1 - u) * Math.min(1, (d.go - d.start) / 2); o.z = this.cz + 1.4; } else { o.x = this.cx; o.y = 2.9; o.z = this.cz + 1.5; } return; }
      const q = clamp(k, 0, this.shield ? 0.9 : 1); o.x = f.x + (0 - f.x) * Math.min(1, q); o.z = f.z + (-0.35 - f.z) * q; o.y = f.y + (PEARL.chest - f.y) * q + PEARL.arc * 4 * q * (1 - q); return;
    }
    if (!d.went) { o.x = o.what === 'log' ? o.side * 6 : this.cx; o.z = o.what === 'log' ? this.cz + 0.5 : this.cz + 1.2; o.y = 0; return; }
    if (o.what === 'claw') { o.z = -0.2; o.x = o.side * 4 * (1 - 2 * clamp((t - d.touch + 0.16) / 0.32)); o.y = 1.5; return; }
    if (t > d.touch) o.state = 'past'; o.z = f.z * (1 - k); o.x = o.what === 'log' ? o.side * (6 - 3.9 * easeOut(k * 2.2)) : 0; o.y = 0;
  }
  private window() { return (this.pearls <= this.n.first ? this.n.easyMs : this.n.reflectMs) * this.mercy; }
  private judge(d: Due) {
    d.done = true; const o = d.t, late = this.n.lateMs / 1000, T = d.touch; let ok = false, near = false;
    if (o.what === 'wave') { const a = T - this.jumpAt; ok = a > -late && a < HERO.clears; near = ok && a < 0.25; }
    else if (o.what === 'claw') { ok = this.duck ? this.duckAt <= T + late : this.duckAt <= T + late && this.duckEnd >= T - 0.12; near = ok && T - this.duckAt < 0.25; }
    else if (o.what === 'log') { const a = T - this.leftAt[-o.side]; ok = a > -late && a < HERO.stepIn + HERO.stepHold + 0.12 || this.move === -o.side; near = ok && a < 0.3; }
    if (o.what === 'pearl') { this.pearl(d, late); return; }
    this.stats.dodgedOf++; if (ok) { this.stats.dodged++; if (o.what === 'claw') this.boostAt = this.time; this.sore.delete(o.what); this.emit({ type: 'evade', what: o.what, side: o.side, near }); } else this.hurt(o.what);
    if (this.state !== 'play') return; this.after(T);
  }
  /** The next thing may begin, when nothing else is on its way. */
  private after(T: number) { if (this.act === 'reach') this.set('back', CRAB.back); if (!this.dues.some((x) => !x.done)) this.nextAt = Math.max(this.time, T + this.n.rest); }
  private pearl(d: Due, late: number) {
    const o = d.t, T = d.touch, up = this.shield && this.shieldAt <= T + late || !this.shield && this.shieldAt <= T + late && this.shieldEnd >= T - 0.05, age = (T - this.shieldAt) * 1000;
    if (up && age <= this.window()) {
      this.stats.returned++; this.sore.delete('pearl'); this.early = 0; o.state = 'back'; this.bonkAt = this.time + PEARL.back; this.bonkNth = o.nth; if (d.rally) this.rally++; this.bonkLast = d.rally && this.rally >= 3; this.emit({ type: 'reflect', nth: d.rally ? this.rally : 1, perfect: age < 280 }); this.stop(STOP.reflect); return;
    }
    if (up) { this.stats.stopped++; o.state = 'sunk'; this.emit({ type: 'stop' }); if (++this.early >= 2) this.say('early'); this.sore.add('pearl'); } else { o.state = 'past'; this.hurt('pearl'); if (this.state !== 'play') return; }
    this.set('laugh', 0.9); this.nextAt = T + 1.1; if (d.rally) this.list.push({ do: 'pearl' }); else if (!d.again && this.at <= this.list.length) { this.list.splice(this.at, 0, { do: 'pearl' }); }
  }
  /** The pearl is back at him. */
  private strikes() {
    const t = this.time; if (t >= this.bonkAt) {
      this.bonkAt = Infinity; const nth = this.bonkNth;
      if (this.part === 2 && !this.bonkLast) { // he beats it high into the air, uses the time for another blow, and strikes it when it comes down
        this.set('swat', 0.55); this.emit({ type: 'swat', nth: this.rally }); if (this.rally === 1) this.say('again'); const it = BETWEEN[this.exchange++ % BETWEEN.length] as Item & { do: Blow }, d = this.blow(it, t + 0.5), gap = Math.max(this.n.pair * this.mercy, it.do === 'claw' ? 2.0 : 0);
        const p = this.blow({ do: 'pearl' }, t, { nth: nth + 1, touch: Math.max(d.touch + gap, t + this.n.shields) }); p.wind = Math.max(p.wind, d.touch + (it.do === 'claw' ? 0.4 : 0)); this.nextAt = Infinity;
      } else { this.set(this.bonkLast ? 'nose' : 'dizzy', 99); this.stop(STOP.bonk); this.emit({ type: 'bonk', nth: this.part === 2 ? 3 : 1 }); this.say(this.bonkLast ? 'nose' : 'ouch', this.bonkLast); const last = this.bonkLast, len = last ? Infinity : this.n.chance * this.mercy; this.chance = { until: t + CRAB.come + len, len, hits: 0, needs: last ? HITS.last : HITS.usual, last, from: t + CRAB.come * 0.8 }; this.chain = 0; }
    }
    const c = this.chance; if (!c) return; if (t >= c.from && t - 1 / 120 < c.from) this.emit({ type: 'chance', last: c.last });
    if (c.last) { const idle = t - Math.max(c.from, this.slashAt, this.hitAt); if (t - c.from > 5 && !c.hits) this.say('alone'); if (idle > (c.hits ? HITS.every * 2 : HITS.alone)) this.hit(); }
    else if (t >= c.until) { this.chance = null; this.set('back', CRAB.back); this.nextAt = t + CRAB.back + this.n.rest * 0.5; this.emit({ type: 'escape' }); }
  }
  private hit() {
    const c = this.chance!; c.hits++; this.stats.hits++; this.hitAt = this.time; const room = ROOM[this.part], left = room - this.off, final = c.hits >= c.needs; let piece = -1; const later = this.list.slice(this.at).filter((q) => q.do === 'pearl').length, lose = c.last ? (final ? left : c.hits % 2 ? Math.min(1, left - 1) : 0) : c.hits === 1 ? Math.min(left, 1) : final && left > later ? 1 : 0;
    if (lose > 0) { piece = this.off; this.off += lose; } this.emit({ type: 'hit', n: c.hits, piece, last: final }); this.stop(c.last && final ? STOP.last : STOP.hit); if (piece >= 4) this.say('plate');
    if (!final) return; this.chance = null; if (c.last) { this.off = PIECES; this.scene = 'end'; this.sceneAt = this.time; this.said.delete('alone'); this.dues = []; this.set('beaten', 99); this.emit({ type: 'scene', what: 'end' }); } else { this.set('back', CRAB.back); this.nextAt = this.time + CRAB.back + this.n.rest * 0.5; }
  }

  // ───────────── the hero
  private take(i: Intent) {
    const back = (this.now - i.t) / 1000, at = (ago: number) => this.time - Math.max(0, back) - ago / 1000, n = this.n; this.lean = i.lean; this.sword = i.sword; if (this.state !== 'play' || this.scene === 'end') { this.release(); return; }
    if (i.jump) this.leap(at(i.jump.ago));
    if (i.dash) this.dash(i.dash.dir, at(i.dash.ago)); if (i.move) { if (this.move !== i.move && !(this.dir === i.move && this.time - this.dashAt < 0.6)) this.dash(i.move, at(i.dash ? 0 : n.heldAgoMs)); this.leftAt[i.move] = Math.max(this.leftAt[i.move], at(0)); } this.move = i.move;
    if (i.duck !== this.duck) { this.duck = i.duck; if (i.duck) { this.duckAt = at(n.heldAgoMs); this.emit({ type: 'duck' }); } else this.duckEnd = at(0); }
    if (i.shield !== this.shield) { this.shield = i.shield; const a = at(n.shieldAgoMs); if (i.shield) { if ((a - this.shieldEnd) * 1000 >= HERO.rest || this.shieldEnd === NEVER) this.shieldAt = a; } else this.shieldEnd = at(0); this.emit({ type: 'shield', on: i.shield }); }
    if (i.slash) this.slash(i.slash.degrees);
  }
  private release() { this.move = 0; if (this.duck) this.duckEnd = this.time; if (this.shield) { this.shieldEnd = this.time; this.emit({ type: 'shield', on: false }); } this.duck = this.shield = false; }
  private get flying() { return this.fallAt > 0; }
  private leap(at: number) { if (this.time - this.jumpAt < HERO.airtime * 0.92 || this.flying) return; this.jumpAt = at; this.landed = false; this.emit({ type: 'jump' }); }
  private dash(dir: -1 | 1, at: number) { if (this.time - this.dashAt < 0.3 && this.dir === dir) return; this.dir = dir; this.dashAt = at; this.leftAt[dir] = at; this.emit({ type: 'dash', dir }); }
  private slash(degrees: number) { if (this.time - this.slashAt < HERO.every) return; this.slashAt = this.time; this.struck = false; this.degrees = degrees; if (this.chance && this.time > this.chance.from - 0.15) this.chain++; this.emit({ type: 'slash', degrees }); }
  private hero(dt: number) {
    const t = this.time; if (!this.landed && t - this.jumpAt >= HERO.airtime) { this.landed = true; this.emit({ type: 'land', deep: 0 }); }
    if (!this.struck && t - this.slashAt >= HERO.slashLand) { this.struck = true; if (this.chance && t >= this.chance.from - 0.05) this.hit(); }
    const s = t - this.dashAt, away = this.move ? this.move : s < HERO.stepIn + HERO.stepHold ? this.dir : 0, goal = away * HERO.step + (away ? 0 : clamp(this.lean, -1, 1) * 0.25); this.x += (goal - this.x) * (1 - Math.exp(-(away ? 17 : 8) * dt));
  }
  private hurt(what: Blow) {
    this.sore.add(what); if (this.time - this.hurtAt < HERO.safe) return; this.hurtAt = this.time; this.hearts--; this.stats.heartsLost++; this.stop(STOP.hurt); this.emit({ type: 'hurt', what, hearts: Math.max(0, this.hearts) });
    if (this.hearts <= 0) { this.state = 'lost'; this.endedAt = this.time; this.dues = []; this.chance = null; this.release(); this.set('laugh', 99); this.emit({ type: 'lost' }); }
  }

  // ───────────── the crab
  private set(a: CrabAct, len: number) { this.act = a; this.actAt = this.time; this.actLen = len; }
  private crab(dt: number) {
    const t = this.time, s = t - this.actAt, a = this.act; if (s >= this.actLen && (a === 'laugh' || a === 'swat' || a === 'back' || a === 'fly' || (a !== 'slide' && a !== 'reach' && a !== 'dizzy' && a !== 'nose' && s > this.actLen + 0.45))) { if (this.state === 'play') this.set('slide', 0); }
    const pool = this.end < Infinity, far = pool ? CRAB.pool : CRAB.far, down = a === 'dizzy' || a === 'nose' || a === 'beaten' || this.scene === 'end'; let z = -far, x = Math.sin(t * 0.9) * (pool ? 1.3 : 0.9), rate = 3.4;
    if (a === 'reach') { z = -CRAB.reach; x = this.side * 0.5; rate = 4.5; } else if (down) { z = -CRAB.near; x = 0; rate = 7.5; } else if (a !== 'slide' && a !== 'laugh') { x *= 0.3; }
    const k = 1 - Math.exp(-rate * dt); this.cz += (z - this.cz) * k; this.cx += (x - this.cx) * k;
    if (this.crabFall > 0) { const q = (t - this.crabFall) / this.fallFor(this.crabDeep); this.cy = this.crabDeep * (1 - q * q) + 0.9 * 4 * q * (1 - q); } else this.cy = 0;
  }

  // ───────────── small things
  private emit(e: SlideEvent) { this.events.push(e); }
  private stop(ms: number) { this.stopMs = Math.max(this.stopMs, ms); }
  private say(id: Line, sure = false) { if (!sure && (this.said.has(id) || this.time - this.saidAt < 3.5)) return; this.said.add(id); this.saidAt = this.time; this.emit({ type: 'say', who: id === 'alone' || id === 'early' || id === 'pearl' ? 'helper' : 'enemy', text: LINES[id], ms: 2300 }); }
  private write() {
    const v = this.view, h = v.hero, c = v.crab, t = this.time, up = this.jumpAt; v.now = this.now; v.time = t; v.state = this.paused ? 'paused' : this.state; v.why = this.paused; v.pace = this.paused || this.stopMs > 0 ? 0 : this.pace(); v.part = this.part; v.scene = this.scene; v.sceneT = this.scene ? t - this.sceneAt : 0; v.sceneK = this.scene ? clamp(v.sceneT / SCENE[this.scene]) : 0;
    v.run = this.run; v.speed = this.speed * this.rush; v.edges = this.edges; v.end = this.end; v.rally = this.rally; v.sword = this.sword; v.progress = this.part === 2 ? clamp((this.rally + (this.scene === 'end' ? 2 : this.chance?.last ? 1 : 0)) / 5) : clamp(this.at / this.list.length);
    const j = t - up, q = clamp(j / HERO.airtime); let act: HeroAct = 'slide', since = t, k = 0; h.y = j < HERO.airtime ? HERO.jump * 4 * q * (1 - q) : 0;
    if (this.state === 'lost') { act = 'down'; since = t - this.endedAt; } else if (this.scene === 'end' && v.sceneT > 5) { act = 'won'; since = v.sceneT - 5; } else if (this.state === 'won') { act = 'won'; since = t - this.endedAt + (this.part === 2 ? SCENE.end - 5 : 0); }
    else if (t - this.hurtAt < HERO.hurt) { act = 'hurt'; since = t - this.hurtAt; k = since / HERO.hurt; } else if (this.flying) { act = 'fly'; since = t - this.fallAt; k = since / this.fallFor(this.fallDeep); h.y = this.fallDeep * (1 - k * k) + 0.5 * 4 * k * (1 - k); }
    else if (t - this.slashAt < HERO.slashLen) { act = 'slash'; since = t - this.slashAt; k = since / HERO.slashLen; } else if (j < HERO.airtime) { act = 'jump'; since = Math.max(0, j); k = q; } else if (t - this.dashAt < 0.3) { act = 'dash'; since = Math.max(0, t - this.dashAt); k = clamp(since / 0.3); } else if (this.duck) { act = 'duck'; since = Math.max(0, t - this.duckAt); k = clamp(since / 0.15); }
    h.x = this.x; h.act = act; h.since = since; h.k = clamp(k); h.dir = this.dir; h.lean = this.lean; h.shield = this.shield && this.state === 'play'; h.up = Math.max(0, t - this.shieldAt); h.degrees = this.degrees; h.chain = this.chain; h.hearts = this.hearts; h.safe = t - this.hurtAt < HERO.safe;
    c.act = this.act; c.x = this.cx; c.y = this.cy; c.z = this.cz; c.since = t - this.actAt; c.k = this.actLen ? clamp(c.since / this.actLen) : 0; c.side = this.side; c.off = this.off; c.hit = (t - this.hitAt) * 1000;
    v.things = this.dues.filter((d) => t >= d.start && !(d.done && d.t.what === 'claw')).map((d) => d.t); const g = this.chance; if (g && t >= g.from) { v.chance ??= { left: 0, k: 0, hits: 0, needs: 0, last: false }; v.chance.left = g.last ? Infinity : Math.max(0, g.until - t); v.chance.k = g.last ? 1 : clamp(v.chance.left / g.len); v.chance.hits = g.hits; v.chance.needs = g.needs; v.chance.last = g.last; } else v.chance = null;
    v.hint = null; v.hintLeft = 0; if (this.state === 'play' && !this.paused) { const d = this.dues.find((x) => !x.done && t >= x.word && t < x.touch); if (d && !this.done(d.t.what)) { v.hint = ANSWER[d.t.what]; v.hintLeft = d.touch - t; } else if (v.chance && (this.stats.hits < 3 || v.chance.last && !v.chance.hits)) { v.hint = 'strike'; v.hintLeft = v.chance.left; } }
  }
  /** He is already doing it: no word needed. */
  private done(w: Blow) { return w === 'wave' ? this.time - this.jumpAt < HERO.airtime : w === 'claw' ? this.duck : w === 'log' ? this.time - this.dashAt < 0.6 || !!this.move : this.shield; }
}
export type SlideHero = Hero;
