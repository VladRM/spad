/**
 * The rules of level 1 (docs/ATELIER.md): blocks with white lines, what is cut stays as it was cut, and the robot made of it plays, breaks his heart and gets the spark. No three, no DOM, no clock; chance from the seed.
 *   const g = new Atelier({ seed }); g.start(now);   each picture: for (i of intents) g.push(i); g.tick(now); g.drain(); g.view
 * One slash is one decision, taken in slash(): somebody hangs in the way > the block line that fits best > the thing that arrives first > air.
 */
import { clamp, random } from '../comun/util.ts';
import { ARC, FLOAT, GAME, HAND, HEART, KEEP, LANE, WIDE, LINES, MEET, MERCY, PLACE, PLAIN, SAFE, STEP_MS, STOP, SWING, TIMES, WORK, numbers, type BlockSpec, type Numbers, type Throw } from './tuning.ts';
import { HEARTS, PIECES, type AtelierEvent, type AtelierOptions, type AtelierStats, type AtelierView, type Block, type Fitted, type Line, type Move, type Part, type Piece, type Text, type Thing } from './types.ts';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
interface B extends Mutable<Block> { lines: Line[]; spec: BlockSpec; /** time of the first cut */ first: number; fromX: number; helped: boolean }
interface T extends Mutable<Thing> { fly: number; tx: number; fromX: number; /** where it was cut */ at: [number, number, number] }
/** Signed degrees from line `b` to line `a`, both without direction: -90..90. */
export const between = (a: number, b: number) => { const d = (((a - b) % 180) + 180) % 180; return d > 90 ? d - 180 : d; };
/** The line itself, seen on the screen. */
export const lineAngle = (b: Block, l: Line) => l.out + 90 + b.turn;
/** What is seen of an error on the robot for ever: signed degrees. */
export const kept = (err: number) => clamp(err * KEEP.share, -KEEP.turn, KEEP.turn);
/** How a finished piece stands: turned, and shorter where two cuts lean against each other. */
export function shape(errs: readonly number[]) {
  if (!errs.length) return { turn: 0, short: 0 }; const k = errs.map(kept), mean = k.reduce((a, b) => a + b, 0) / k.length, lean = k.reduce((a, b) => a + Math.abs(b - mean), 0) / k.length;
  return { turn: k.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0), short: Math.min(KEEP.short, lean / KEEP.turn * KEEP.short) };
}

export class Atelier {
  readonly view: AtelierView;
  private readonly v: Mutable<AtelierView>; private readonly rnd: () => number; private readonly N: Numbers; private readonly side: 1 | -1; private readonly only: boolean;
  private out: AtelierEvent[] = []; private queue: Move[] = []; private at = NaN; private stopTo = -Infinity; private id = 0; private struck = -Infinity;
  private blocks: B[] = []; private things: T[] = []; private row: BlockSpec[] = []; private group: Throw[] = []; private nextGroup = 0; private wait = 0; private idle = 0; private dizzy = 0;
  private raised = 0; private raising = false; private ending = 0; private readonly said = new Set<Text>(); private tries = 0; private cutsIn = 0; private linesIn = 1;
  /** The robot and the numbers as they were when this part began. */ private saved: { pieces: Record<Piece, Fitted>; stats: AtelierStats } | null = null;

  constructor(o: AtelierOptions) {
    this.N = numbers(!!o.body); this.rnd = random(o.seed); this.side = o.hand === 'left' ? 1 : -1; this.only = !!o.only; const part = o.part ?? 0;
    const pieces = Object.fromEntries(PIECES.map((p) => [p, { on: false, since: 0, errs: [], breath: false }])) as unknown as Record<Piece, Fitted>;
    this.v = this.view = {
      now: 0, time: 0, pace: 1, state: 'play', why: null, part, progress: 0, scene: 'work', sceneSince: 0, hero: { act: 'idle', since: 0, degrees: 0, hearts: HEARTS, safe: false, raise: 0, lean: 0 }, blocks: this.blocks, things: this.things,
      robot: { pieces, mood: 'asleep', since: 0, x: this.side * PLACE.robot.x, z: PLACE.robot.z }, passer: null, push: -1, hint: null, sword: null,
      stats: { seconds: 0, lines: 0, clean: 0, helped: 0, breaths: 0, breathsOf: 0, oops: 0, snips: 0, returned: 0, heartsLost: 0, retries: 0, straight: 1, stars: 1 },
    };
    // whoever begins later finds the earlier pieces already there, a little crooked, as somebody left them
    for (const p of [0, 1] as const) if (p < part) for (const b of WORK[p]) pieces[b.piece] = { on: true, since: 99, errs: b.lines.map((_, i) => ((i + b.piece.length) % 4 === 0 ? (i % 2 ? -20 : 18) : 0)), breath: false };
  }

  // ───────────────────────── life
  start(now: number) { this.at = now; this.v.now = now; this.begin(this.v.part); }
  push(m: Move) { this.queue.push(m); if (this.queue.length > 400) this.queue.shift(); }
  drain() { const e = this.out; this.out = []; return e; }
  pause(now: number, why: 'user') { this.tick(now); if (this.v.state !== 'play') return; this.v.state = 'paused'; this.v.why = why; this.emit({ type: 'pause' }); }
  resume(now: number) { if (this.v.state !== 'paused') return; this.v.state = 'play'; this.v.why = null; this.stopTo = -Infinity; this.at = now; this.queue = []; this.struck = -Infinity; this.emit({ type: 'resume' }); }
  /** This part again with all hearts; what the robot was made of before stays. */
  retry(now: number) {
    const s = this.saved!, { retries, heartsLost, seconds } = this.v.stats; this.tries++; this.v.robot.pieces = clone(s.pieces); this.v.stats = { ...s.stats, retries: retries + 1, heartsLost, seconds }; this.queue = []; this.at = now; this.v.state = 'play'; this.v.why = null; this.stopTo = this.struck = -Infinity;
    const from = Math.max(0, this.nextGroup - MERCY.back); this.emit({ type: 'retry' }); this.begin(this.v.part); if (this.v.part === 2) { this.play(); this.nextGroup = from; } this.say(LINES.retry, 1800);          // he is awake already: straight on
  }
  private emit(e: AtelierEvent) { this.out.push(e); }
  private say(text: Text, ms: number, who: 'helper' | 'enemy' = 'helper') { this.emit({ type: 'say', who, text, ms }); }
  private once(text: Text, ms: number, who?: 'helper' | 'enemy') { if (!this.said.has(text)) { this.said.add(text); this.say(text, ms, who); } }

  private begin(part: Part) {
    const v = this.v; v.part = part; v.progress = 0; this.blocks.length = this.things.length = 0; v.passer = null; v.push = -1; v.hint = null; this.idle = this.cutsIn = this.raised = this.dizzy = this.ending = 0; this.raising = false;
    Object.assign(v.hero, { act: 'idle', since: 0, hearts: HEARTS, safe: false, raise: 0 }); this.saved = { pieces: clone(v.robot.pieces), stats: { ...v.stats } }; this.emit({ type: 'part', index: part });
    if (part < 2) { this.scene('work'); this.mood('asleep'); v.robot.x = this.side * PLACE.robot.x; v.robot.z = PLACE.robot.z; this.row = WORK[part as 0 | 1].slice(); this.linesIn = this.row.reduce((n, b) => n + b.lines.length, 0); this.wait = 0.5; this.once(part ? LINES.belt : LINES.hello, 2200); }
    else { this.scene('wake'); this.mood('wake'); this.group = []; this.nextGroup = 0; this.emit({ type: 'wake' }); this.say(LINES.wake, 1600); }
  }
  private scene(s: AtelierView['scene']) { this.v.scene = s; this.v.sceneSince = 0; }
  private mood(m: AtelierView['robot']['mood']) { if (this.v.robot.mood !== m) { this.v.robot.mood = m; this.v.robot.since = 0; } }

  // ───────────────────────── time
  tick(now: number) {
    const v = this.v; v.now = now; if (v.state !== 'play') { this.at = now; this.queue = []; return; }
    if (now - this.at > 250) this.at = now - 250;                              // the page was away: nothing happens behind his back
    while (this.at + STEP_MS <= now && v.state === 'play') {
      this.at += STEP_MS; while (this.queue.length && this.queue[0]!.t <= this.at) this.take(this.queue.shift()!);
      v.pace = this.at < this.stopTo ? 0 : 1; if (v.pace) this.step(STEP_MS / 1000);
    }
  }
  private step(dt: number) {
    const v = this.v, h = v.hero; v.time += dt; v.sceneSince += dt; v.robot.since += dt; v.stats.seconds += dt; h.since += dt; this.idle += dt; for (const p of PIECES) v.robot.pieces[p].since += dt;
    if (this.safe > 0 && (this.safe -= dt) <= 0) h.safe = false; if (h.act === 'slash' && h.since > SWING || h.act === 'hurt' && h.since > 0.5) { h.act = 'idle'; h.since = 0; }
    this.moveBlocks(dt); this.movePasser(dt); this.moveThings(dt); if (v.state !== 'play') return;
    if (v.scene === 'work') this.work(dt); else if (v.scene === 'wake') this.wake(); else if (v.scene === 'game') this.game(dt); else if (v.scene === 'heart') this.heart(); else if (v.scene === 'spark') this.spark(dt); else if (v.sceneSince > TIMES.light) this.won();
    if (v.state === 'play') this.guide();
  }
  private safe = 0;

  // ───────────────────────── blocks
  private send(s: BlockSpec) {
    const b: B = { id: ++this.id, piece: s.piece, spec: s, lines: s.lines.map((l) => ({ ...l, cut: false, err: 0, by: null, since: 0 })), x: 0, y: 0, z: 0, turn: s.turn ?? 0, spin: (s.spin ?? 0) * this.N.spin, state: 'come', since: 0, k: 0, sunk: 0, falls: 0, covered: false, first: -1, fromX: s.piece === 'heart' ? this.side * PLACE.beside : -this.side * PLACE.machine.x, helped: false };
    this.blocks.push(b); this.v.stats.lines += b.lines.length; if (b.lines.length > 1) this.v.stats.breathsOf++; this.emit({ type: 'block', id: b.id, piece: b.piece }); this.place(b);
    if (s.pass) this.v.passer = { what: s.pass, x: -this.side * PLACE.pass, y: FLOAT.y, z: FLOAT.z + 1.2, k: -0.4, hit: -1 };
  }
  private place(b: B) {
    const heart = b.piece === 'heart', home = heart ? -this.side * 0.55 : (b.spec.x ?? 0) * FLOAT.apart, from = heart ? { y: 1.7, z: PLACE.kneel } : PLACE.machine, z = heart ? PLACE.kneel + 1.9 : FLOAT.z;
    if (b.state === 'come') { const e = 1 - (1 - b.k) ** 2; b.x = b.fromX + (home - b.fromX) * e; b.z = from.z + (z - from.z) * e; b.y = from.y + (FLOAT.y - from.y) * e + (heart ? 0.3 : 1.3) * Math.sin(Math.PI * e); }
    else if (b.state === 'float') { b.x = home; b.z = z; b.y = FLOAT.y - b.sunk * b.sunk * FLOAT.sink + 0.05 * Math.sin(b.since * 2.2); }
  }
  private moveBlocks(dt: number) {
    const v = this.v, N = this.N; v.push = -1;
    for (const b of this.blocks) {
      b.since += dt; for (const l of b.lines) if (l.cut) l.since += dt; if (b.state !== 'done') b.turn += b.spin * dt;
      if (b.state === 'come') { b.k = Math.min(1, b.since / N.come); if (b.k >= 1) { b.state = 'float'; b.since = 0; } }
      else if (b.state === 'float') {
        // sinking, and lifted by the helper; from the second fall on he also cuts a line, crooked: nobody can be stuck
        if (b.helped) { b.sunk = Math.max(0, b.sunk - dt / TIMES.lift); v.push = b.id; if (b.sunk <= 0) b.helped = false; }
        else if (!b.covered) { b.sunk = Math.min(1, b.sunk + dt / N.sink); if (b.sunk >= 1) this.fallen(b); }
      } else b.k = Math.min(1, b.since / TIMES.fit);
      this.place(b);
    }
    for (let i = this.blocks.length - 1; i >= 0; i--) { const b = this.blocks[i]!; if (b.state === 'done' && b.k >= 1) { this.blocks.splice(i, 1); this.fit(b); } }
  }
  private fallen(b: B) {
    b.falls++; b.helped = true; this.emit({ type: 'push', id: b.id }); if (b.falls < 2) { this.once(LINES.push, 1200); return; }
    this.say(LINES.help, 1600); this.cut(b, b.lines.findIndex((l) => !l.cut), (this.rnd() < 0.5 ? -1 : 1) * (22 + 12 * this.rnd()), 'helper');
  }
  private cut(b: B, i: number, err: number, by: 'you' | 'helper') {
    const v = this.v, s = v.stats, l = b.lines[i]!, clean = err === 0, nth = b.lines.filter((x) => x.cut).length + 1; l.cut = true; l.err = err; l.by = by; l.since = 0; this.cutsIn++; this.idle = 0; if (nth === 1) b.first = v.time; if (by === 'you') b.sunk *= 0.4;
    if (by === 'helper') s.helped++; else if (clean) s.clean++;
    this.emit({ type: 'cut', id: b.id, line: i, degrees: lineAngle(b, l) + err, err, clean, nth, of: b.lines.length, by }); this.stopTo = this.at + (nth === b.lines.length ? STOP.last : STOP.cut);
    if (nth < b.lines.length) return;
    const breath = nth > 1 && b.lines.every((x) => x.by === 'you') && v.time - b.first <= this.N.breath; b.state = 'done'; b.since = b.k = 0; if (breath) s.breaths++; else if (b.lines.some((x) => x.err)) this.once(LINES.crooked, 1500);
    v.robot.pieces[b.piece] = { on: false, since: 0, errs: b.lines.map((x) => x.err), breath }; this.emit({ type: 'done', id: b.id, piece: b.piece, breath }); this.wait = this.N.next; this.judge();
  }
  private fit(b: B) { const p = this.v.robot.pieces[b.piece]; p.on = true; p.since = 0; this.emit({ type: 'fit', piece: b.piece }); if (b.piece === 'base') this.once(LINES.first, 1900); }
  private judge() {
    const s = this.v.stats; let n = 0, sum = 0; for (const p of PIECES) for (const e of this.v.robot.pieces[p].errs) { n++; sum += Math.min(1, Math.abs(e) / 40); } s.straight = n ? 1 - sum / n : 1;
    s.stars = s.straight > 0.86 && s.oops === 0 && s.heartsLost < 3 && s.retries === 0 && s.helped < 2 ? 3 : s.straight > 0.55 ? 2 : 1;
  }

  // ───────────────────────── part 1 and 2: the work
  private work(dt: number) {
    const v = this.v; v.progress = clamp(this.cutsIn / this.linesIn); this.wait -= dt; if (this.wait > 0 || this.blocks.some((b) => b.state !== 'done')) return;
    if (this.row.length) { do this.send(this.row.shift()!); while (this.row[0]?.with); return; }
    if (this.blocks.length || v.passer || this.wait > -0.6) return;           // a breath to look at him
    if (this.only) this.won(); else this.begin((v.part + 1) as Part);
  }
  private movePasser(dt: number) {
    const p = this.v.passer; for (const b of this.blocks) b.covered = false; if (!p) return; const was = p.k; p.k += dt / this.N.pass; if (p.hit >= 0) p.hit += dt;
    if (was < 0 && p.k >= 0) { this.emit({ type: 'pass', what: p.what }); this.say(p.what === 'helper' ? LINES.pass : LINES.pot, 1700); }
    p.x = -this.side * PLACE.pass * (1 - 2 * p.k); p.y = FLOAT.y - 0.1 + 0.1 * Math.sin(p.k * 14); if (p.hit < 0 && this.inWay(p.k)) for (const b of this.blocks) if (b.state === 'float') b.covered = true;
    if (p.k >= 1) { if (p.hit < 0) this.say(LINES.spared, 1200); this.v.passer = null; }
  }
  private inWay(k: number) { return Math.abs(2 * PLACE.pass * (k - 0.5)) < 1.35; }

  // ───────────────────────── part 3: he plays
  private wake() {
    const v = this.v, r = v.robot, k = clamp((v.sceneSince - 1) / (TIMES.wake - 1)), e = k * k * (3 - 2 * k); r.x = this.side * PLACE.robot.x * (1 - e); r.z = PLACE.robot.z + (PLACE.stage.z - PLACE.robot.z) * e;
    if (v.sceneSince >= TIMES.wake) { this.play(); this.say(LINES.play, 1600, 'enemy'); }
  }
  private play() { const r = this.v.robot; r.x = PLACE.stage.x; r.z = PLACE.stage.z; this.scene('game'); this.mood('laugh'); this.wait = 0.2; }
  private slower() { return 1 + MERCY.each * Math.min(MERCY.most, this.tries); }
  private game(dt: number) {
    const v = this.v, N = this.N; v.progress = 0.8 * this.nextGroup / GAME.length; if (this.dizzy > 0) { this.dizzy -= dt; if (this.dizzy <= 0) this.mood('laugh'); return; }
    if (v.robot.mood === 'throw' && v.robot.since > 0.4) this.mood('laugh'); this.wait -= dt; if (this.wait > 0) return;
    if (!this.group.length) {
      // the next ones leave his hand while the last are still in the air; only after a marked one he waits what comes back
      if (this.things.some((x) => x.state === 'back' || x.state === 'fly' && (x.mark !== null || this.nextGroup >= GAME.length || x.left > N.rest + 0.2))) return;
      if (this.nextGroup >= GAME.length) { this.scene('heart'); this.mood('kneel'); this.emit({ type: 'kneel' }); this.say(LINES.kneel, 1900, 'enemy'); return; }
      this.group = GAME[this.nextGroup++]!.slice();
    }
    do this.throwOne(this.group.shift()!); while (this.group[0]?.with);
    this.wait = (this.group.length ? N.beat : N.rest) * this.slower();
  }
  private throwOne(s: Throw) {
    const fly = this.N.fly * this.slower(), x = s.x * LANE, last = this.things.at(-1), from = Math.sign(x || (last ? -last.fromX : this.rnd() - 0.5)); /* one for the middle comes from his other hand: never behind the one before */ this.v.robot.mood = 'throw'; this.v.robot.since = 0;
    this.things.push({ id: ++this.id, kind: s.kind, x: 0, y: HAND, z: PLACE.stage.z + 0.6, mark: s.mark ?? null, left: fly, k: 0, state: 'fly', since: 0, degrees: 0, fly, tx: x, fromX: from * 1.3, at: [0, 0, 0] }); this.emit({ type: 'throw', id: this.id });
  }
  private moveThings(dt: number) {
    const v = this.v, z0 = PLACE.stage.z + 0.6;
    for (const t of this.things) {
      t.since += dt;
      if (t.state === 'back') { const k = clamp(t.since / TIMES.back); const [x, y, z] = t.at; t.x = x * (1 - k); t.z = z + (v.robot.z + 0.8 - z) * k; t.y = y + (MEET.y + 0.85 - y) * k + 0.5 * Math.sin(k * Math.PI); if (k >= 1) { t.state = 'hit'; t.since = 0; this.dizzy = TIMES.dizzy; this.mood('dizzy'); v.stats.returned++; v.hero.hearts = Math.min(HEARTS, v.hero.hearts + 1); /* a heart comes back with it */ this.emit({ type: 'bonk', id: t.id }); this.once(LINES.bonk, 1200, 'enemy'); } }
      else if (t.state === 'fly') {
        t.left -= dt; const k = t.k = 1 - Math.max(0, t.left) / t.fly; const out = Math.sign(t.fromX) * WIDE, swing = Math.min(1, k / 0.35), home = clamp((k - 0.5) / 0.5); t.x = t.fromX + (out - t.fromX) * swing * (2 - swing); t.x += (t.tx - t.x) * home * home * (3 - 2 * home); t.z = z0 + (MEET.z - z0) * k; t.y = HAND + (MEET.y - HAND) * k + ARC * 4 * k * (1 - k);
        if (t.left <= -this.N.grace) { t.state = 'hit'; t.since = 0; this.hurt(); if (v.state !== 'play') return; }
      }
    }
    for (let i = this.things.length - 1; i >= 0; i--) { const t = this.things[i]!; if (t.state !== 'fly' && t.state !== 'back' && t.since > 0.3) this.things.splice(i, 1); }
  }
  private hurt() {
    const v = this.v, h = v.hero; if (h.safe) return; h.hearts--; v.stats.heartsLost++; h.act = 'hurt'; h.since = 0; h.safe = true; this.safe = SAFE; this.stopTo = this.at + STOP.hurt; this.judge(); this.emit({ type: 'hurt', hearts: h.hearts });
    if (h.hearts <= 0) { v.state = 'lost'; v.hint = null; this.emit({ type: 'lost' }); }
  }
  private heart() {
    const v = this.v, r = v.robot, p = r.pieces.heart, k = clamp(v.sceneSince / TIMES.kneel); r.z = PLACE.stage.z + (PLACE.kneel - PLACE.stage.z) * k; r.x = this.side * PLACE.beside * k * (2 - k); v.progress = 0.85;
    if (p.on) { if (p.since > 0.2) { this.scene('spark'); this.say(LINES.raise, 2400); this.raised = 0; } } else if (k >= 1 && !this.blocks.length) this.send(HEART);
  }
  private spark(dt: number) {
    const v = this.v, h = v.hero; v.progress = 0.95;
    if (this.ending > 0) { this.ending += dt; h.act = 'raise'; h.raise = 1; if (this.ending > TIMES.spark) { this.scene('light'); this.mood('alive'); h.act = 'won'; h.since = h.raise = 0; v.progress = 1; this.emit({ type: 'light' }); this.say(LINES.light, 2200, 'enemy'); } return; }
    const up = this.raising || v.sceneSince > TIMES.raise; if (up && h.act !== 'raise') { h.act = 'raise'; h.since = 0; this.emit({ type: 'raise' }); } if (!up && h.act === 'raise') { h.act = 'idle'; h.since = 0; }
    this.raised = up ? this.raised + dt : 0; h.raise = clamp(this.raised / TIMES.hold); if (this.raised >= TIMES.hold) { this.ending = 1e-6; this.stopTo = this.at + STOP.spark; this.emit({ type: 'spark' }); }
  }
  private won() { const v = this.v; this.judge(); v.progress = 1; v.hint = null; v.state = 'won'; this.emit({ type: 'won' }); }

  // ───────────────────────── the player
  private take(m: Move) { this.v.sword = m.sword; this.v.hero.lean = m.lean; this.raising = m.raise; if (m.slash) this.slash(m.slash.degrees, Math.min(this.N.agoMs, Math.max(0, m.slash.ago)) / 1000, !!m.plain, m.t); }
  private slash(degrees: number, ago: number, plain: boolean, t: number) {
    const v = this.v, h = v.hero, N = this.N; if (t - this.struck < N.gapMs || v.scene === 'spark' || v.scene === 'light') return; this.struck = t;
    // which line, and how far beside it; seen as it stood when the arm began to move
    let best: B | null = null, at = -1, err = 999;
    for (const b of this.blocks) if (b.state === 'float' || b.state === 'come' && b.k > 0.8) b.lines.forEach((l, i) => { if (l.cut) return; const e = plain ? 0 : between(degrees, lineAngle(b, l) - b.spin * ago); if (Math.abs(e) < Math.abs(err) - 0.5) { best = b; at = i; err = e; } });
    const b = best as B | null; if (plain && b) { err = (this.rnd() < 0.5 ? -1 : 1) * (PLAIN.from + (PLAIN.to - PLAIN.from) * this.rnd()); degrees = lineAngle(b, b.lines[at]!) + err; }
    h.act = 'slash'; h.since = 0; h.degrees = degrees; this.emit({ type: 'slash', degrees });
    const p = v.passer; if (p && p.hit < 0 && this.inWay(p.k - ago / N.pass)) { p.hit = 0; v.stats.oops++; this.judge(); this.stopTo = this.at + STOP.snip; this.emit({ type: 'oops', what: p.what, degrees }); this.say(p.what === 'helper' ? LINES.oops : LINES.oopsPot, 1500); return; }
    if (b) {
      if (Math.abs(err) > N.most) { this.emit({ type: 'slip', id: b.id, degrees }); this.once(LINES.slip, 1500); } else this.cut(b, at, Math.abs(err) <= N.clean ? 0 : err, 'you');
      return;
    }
    const near = this.things.filter((x) => x.state === 'fly' && x.left - ago <= N.reach).sort((x, y) => x.left - y.left), first = near[0]; if (!first) { this.emit({ type: 'whiff' }); return; }
    for (const x of near) if (x.left - first.left < 0.12) {
      const clean = x.mark !== null && !plain && Math.abs(between(degrees, x.mark)) <= N.clean; x.state = clean ? 'back' : 'cut'; x.since = 0; x.degrees = clean ? x.mark! : degrees; if (clean) x.at = [x.x, x.y, x.z]; v.stats.snips++; this.emit({ type: 'snip', id: x.id, degrees: x.degrees, marked: x.mark !== null, clean });
    }
    this.stopTo = this.at + STOP.snip;
  }
  /** One small sign at a time: only while a thing is new to him, or he waits too long. */
  private guide() {
    const v = this.v, p = v.passer, b = this.blocks.find((x) => x.state === 'float');
    v.hint = p && p.hit < 0 && Math.abs(p.k - 0.5) < 0.3 ? 'wait' : v.scene === 'spark' ? (this.ending ? null : 'raise') : b && (this.idle > 2.2 || v.stats.clean < 2) ? 'line' : v.stats.snips < 2 && this.things.some((x) => x.state === 'fly' && x.left < this.N.reach) ? 'any' : null;
  }
}
const clone = (p: Record<Piece, Fitted>) => Object.fromEntries(PIECES.map((k) => [k, { ...p[k], errs: p[k].errs.slice() }])) as unknown as Record<Piece, Fitted>;
