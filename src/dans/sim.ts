/**
 * The rules of the dance duel (docs/DANSUL.md), without a picture: seeded, driven by push(intent) and tick(now). The clock is the beat: it runs on evenly through STAI and mistakes and stands still only in a pause, so whoever plays the music can hang it on `view.beat`.
 * The song is a chain of stretches (Seg) of whole beats, made one at a time shortly before they begin, because the next one depends on how the last one went.
 */
import { clamp, random, towards } from '../comun/util.ts';
import { ENOUGH, FIRST, FIRST_BODY, FLUBS, GRADE, HELP, LINES, LOWER, MUDDLE, OUTRO, PLAN, LATE, POOL, PUSH, RHYTHM, STILL, SWAY, tempo, TROUBLE, type Item, type Tempo } from './tuning.ts';
import type { Act, DanceEvent, DanceOptions, DanceView, Flub, Grade, Intent, Move, Note, Part, Seg, SegKind, Stats, Text } from './types.ts';

const HELD = new Set<Move>(['duck', 'shield', 'raise']), STEPS = new Set<Move>(['left', 'right']);
const LEGS = new Set<Move>(['jump', 'duck']);
const note = (move: Move, at: number, dark = false): Note => ({ move, at, state: 'wait', lit: false, dark, wrong: -99, hit: -99 });
const act = (move: Move, at: number, did: Move = move, flub: Flub | null = null): Act => ({ move, did, at, flub });
const wrap = (a: number) => ((a + 180) % 360 + 360) % 360 - 180;
const noStats = (): Stats => ({ notes: 0, perfect: 0, good: 0, phrases: 0, clean: 0, still: 0, caught: 0, tangled: 0, best: 0, retries: 0, seconds: 0, stars: 1 });

export class Dance {
  readonly view: DanceView;
  private readonly o: DanceOptions; private readonly T: Tempo; private readonly rnd: () => number;
  private out: DanceEvent[] = []; private last = 0; private ids = 0;
  /** what is still to come in this part */ private todo: (() => Seg)[] = []; private met = 0; private weak = 0; private repeat: Move[] | null = null; private was: Move[] = [];
  /** of this stretch: how far lamps and acts have been told, moves too many, is it judged */ private told = 0; private lamp = 0; private extras = 0; private done = false; private free = false; private along = new Set<number>(); private warned = 0; private back = true;
  private before: Intent | null = null; private raisedT = -1e9; private slashT = -1e9; private places: { t: number; x: number }[] = []; private stepT = -1e9;
  private readonly known = new Map<Move, number>(); private leads: (Move | null)[] = []; private rounds = 0; private slide = 0; private saidT = -99;
  private still = { ref: NaN, angle: NaN, now: NaN, off: 0, t: 0 }; private troubleT = NaN; private clearT = NaN;

  constructor(o: DanceOptions) {
    this.o = o; this.T = tempo(!!o.body); this.rnd = random(o.seed * 7907 + 11); const part = o.part ?? 0, seg = this.seg('intro', 4, 0, part);
    this.view = {
      state: 'ready', why: null, now: 0, time: 0, beat: 0, bpm: this.T.bpm[part], part, seg, next: null, mood: 'dance', lamps: [], pos: PUSH.start, goal: PUSH.start,
      hero: { move: null, at: -99, degrees: -90, duck: false, shield: false, raise: false, lean: 0, sword: null, oops: -99, shoved: -99 }, beetle: { muddle: 0, down: false, shoved: -99, drum: -99 },
      hint: null, combo: 0, stats: noStats(), body: !!o.body, help: 0,
    };
  }
  start(now: number) { this.view.now = this.last = now; this.view.state = 'play'; this.enter(this.view.part, false); }
  drain() { const e = this.out; this.out = []; return e; }
  pause(now: number, why: 'user' | 'missing' | 'close' = 'user') { const v = this.view; if (v.state !== 'play') { if (v.state === 'paused') v.why = why; return; } this.tick(now); if (v.state !== 'play') return; v.state = 'paused'; v.why = why; this.emit({ type: 'pause' }); }
  resume(now: number) { const v = this.view; if (v.state !== 'paused') return; v.state = 'play'; v.why = null; this.last = v.now = now; this.free = true; this.troubleT = this.clearT = NaN; this.places.length = 0; this.still.ref = this.still.angle = NaN; this.emit({ type: 'resume' }); }
  /** The part again, from a better place and with more help. */
  retry(now: number) { const v = this.view; if (v.state !== 'lost') return; this.last = v.now = now; v.state = 'play'; v.stats.retries++; v.help = Math.min(HELP.most, v.help + 1); this.emit({ type: 'retry' }); this.enter(v.part, true); }

  private emit(e: DanceEvent) { this.out.push(e); }
  private say(text: Text, ms = 1900, who: 'enemy' | 'helper' = 'enemy') { this.saidT = this.view.time; this.emit({ type: 'say', who, text, ms }); }
  private pick<X>(a: readonly X[]): X { return a[Math.floor(this.rnd() * a.length) % a.length]; }
  private seg(kind: SegKind, len: number, at: number, part: Part, o: Partial<Seg> = {}): Seg { return { id: this.ids++, kind, part, at, len, bpm: this.T.bpm[part], notes: [], acts: [], cut: Infinity, sneeze: Infinity, poc: Infinity, back: Infinity, step: this.T.gap, ...o }; }

  // ───────────────────────── the song
  private enter(part: Part, again: boolean) {
    const v = this.view; v.part = part; v.beat = 0; v.bpm = this.T.bpm[part]; v.lamps = []; v.combo = 0; v.mood = 'dance'; v.next = null; v.goal = again ? PUSH.again : PUSH.start; v.pos = again ? PUSH.again : v.pos; v.beetle.down = false; v.beetle.muddle = 0; v.beetle.shoved = v.beetle.drum = -99; v.hero.at = v.hero.oops = v.hero.shoved = -99; v.hero.move = null;
    this.met = 0; this.weak = 0; this.repeat = null; this.rounds = 0; this.leads = []; this.list(part, again); this.emit({ type: 'part', part }); this.go(this.make(0));
  }
  private list(part: Part, again: boolean) { this.todo = []; for (const x of this.T.program[part]) if (!(again && x.k === 'intro')) this.add(x, part); if (again && part === 0) this.todo.unshift(() => this.charge(part, true)); }
  private at = 0;
  private make(at: number): Seg { this.at = at; const f = this.todo.shift(); return f ? f() : this.after(); }
  /** The part is over: the next one, or the end. */
  private after(): Seg {
    const v = this.view, n = (v.seg.part + 1) as Part; if (v.seg.part === 2 || this.o.only) return this.seg('outro', this.o.only && v.seg.part < 2 ? 4 : OUTRO, this.at, v.seg.part);
    this.met = 0; this.repeat = null; this.weak = 0; this.list(n, false); return this.todo.shift()!();
  }
  private charge(part: Part, _again = false) { return this.seg('charge', 4, this.at, part); }
  private add(x: Item, part: Part) {
    const to = this.todo, g = this.T.gap, body = !!this.o.body;
    switch (x.k) {
      case 'intro': to.push(() => { const a = this.at; return this.seg('intro', 8, a, part, { acts: [0, 2, 4, 6].map((b) => act('slash', a + b)), notes: [4, 6].map((b) => note('slash', a + b)) }); }); break;
      case 'charge': to.push(() => this.charge(part)); break;
      case 'phrase': case 'mid': {
        let moves: Move[] = [], beats: readonly number[] = [], len = 4;
        to.push(() => {
          moves = this.phrase(x.n - (this.view.help > 1 && x.n > 2 ? 1 : 0), part, x.k === 'mid'); beats = body ? moves.map((_, i) => i * g) : this.met < 3 ? RHYTHM[moves.length][0] : this.pick(RHYTHM[moves.length]); len = Math.ceil((beats[beats.length - 1] + 1) / 4) * 4; const a = this.at;
          return this.seg('call', len, a, part, { acts: moves.map((m, i) => act(m, a + beats[i])) });
        });
        if (x.k === 'phrase') to.push(() => { const a = this.at; return this.seg('answer', len, a, part, { notes: this.lamps(moves, beats, a, part) }); });
        else to.push(() => { const a = this.at, all = this.lamps(moves, beats, a, part), n = moves.length; for (const q of all) q.dark = false; const cut = a + (n - 1) * g + (body ? -1 : 0) + (n < 3 ? 1 : 0), sneeze = cut + this.T.still, poc = Math.ceil(sneeze + 1.1); all[n - 1].at = poc; return this.seg('freeze', poc - a + (body ? 2 : 1), a, part, { notes: all, cut, sneeze, poc, back: poc + 1 }); });
        break;
      }
      case 'freeze': to.push(() => { const a = this.at, cut = a + 2, sneeze = cut + this.T.still, poc = Math.ceil(sneeze + 1.1); return this.seg('freeze', 8, a, part, { notes: [note('slash', poc)], cut, sneeze, poc, back: poc + 1 }); }); break;
      case 'together': to.push(() => { const a = this.at, moves = this.phrase(x.n, part), beats = body ? moves.map((_, i) => i * g) : RHYTHM[x.n][0]; return this.seg('together', 8, a, part, { notes: moves.map((m, i) => note(m, a + beats[i])), acts: moves.map((m, i) => act(m, a + beats[i])) }); }); break;
      case 'lead': this.round(part); break;
      case 'hold': to.push(() => { const a = this.at; return this.seg('hold', 8, a, part, { notes: [note('raise', a + 2)], sneeze: a + 6, back: a + 7 }); }); break;
      case 'finale':
        to.push(() => { // he is not far enough back yet: one more round, else he gives up all the same
          if (this.view.goal < ENOUGH.pos && this.rounds < ENOUGH.more) { this.rounds++; const rest = this.todo; this.todo = []; this.round(part); this.add({ k: 'finale' }, part); this.todo.push(...rest); return this.todo.shift()!(); }
          const a = this.at, b = body ? [1, 3, 5] : [1, 2, 3, 5]; return this.seg('finale', 8, a, part, { notes: b.map((x) => note('slash', a + x)), acts: b.map((x) => act('slash', a + x)) });
        }); break;
    }
  }
  private lamps(moves: Move[], beats: readonly number[], a: number, part: Part) {
    const n = moves.length, easy = this.view.help > 0; const old = this.view.lamps;
    return moves.map((m, i) => { const q = note(m, a + beats[i], !easy && (part === 1 ? i === n - 1 && this.met > 2 : part === 2 ? i % 2 === 1 : false)); q.lit = old[i]?.lit ?? true; return q; });
  }
  /** What he shows: no two phrases alike, no move more than twice in a row, and a held one never twice. */
  private phrase(n: number, part: Part, blow = false): Move[] {
    const first = (this.o.body ? FIRST_BODY : FIRST)[part][this.met]; this.met++; if (this.repeat && this.repeat.length <= n && !blow) { const r = this.repeat; this.repeat = null; return r; } if (first && first.length === n && !blow) return this.was = [...first];
    for (let tries = 0; ; tries++) {
      const m: Move[] = [], pool = POOL[part]; let legs = 0;
      while (m.length < n) {
        let sum = 0; for (const [, w] of pool) sum += w; let r = this.rnd() * sum, x: Move = 'slash'; for (const [k, w] of pool) if ((r -= w) <= 0) { x = k; break; }
        const l = m[m.length - 1]; if (x === l && (HELD.has(x) || x === 'jump' || m[m.length - 2] === x)) continue; if (LEGS.has(x) && (LEGS.has(l) || legs > 1)) continue; if (LEGS.has(x)) legs++; m.push(x);
      }
      if (blow) { m[n - 1] = 'slash'; if (m[n - 2] === 'slash') m[n - 2] = 'raise'; }
      if (tries < 20 && (m.join() === this.was.join() || new Set(m).size < Math.min(n, 2))) continue; return this.was = m;
    }
  }
  /** One round of the part in which the player leads: he invents, the beetle copies, and when he falls his drum is free. */
  private round(part: Part) {
    const step = this.T.lead / 4;
    this.todo.push(() => { const a = this.at; return this.seg('lead', this.T.lead, a, part, { step, notes: [0, 1, 2, 3].map((i) => note('slash', a + i * step)) }); }, () => this.copy(part));
  }
  private confuse(notes: Note[]) {
    let k = this.extras * MUDDLE.extra; const kinds = new Set<Move>(), old = new Set(this.leads); let last: Move | null = null;
    notes.forEach((q, i) => { if (!q.lit) return; if (!kinds.has(q.move)) { k += MUDDLE.kind; if (!old.has(q.move)) k += MUDDLE.fresh; } if (q.move === last) k += MUDDLE.again; if (this.leads[i] === q.move) k += MUDDLE.same; if (q.state === 'perfect') k += MUDDLE.onBeat; kinds.add(q.move); last = q.move; });
    return clamp(k);
  }
  private muddle = 0;
  private copy(part: Part): Seg {
    const a = this.at, from = this.view.seg.kind === 'lead' ? this.view.seg.notes : [], got = from.filter((q) => q.lit), k = this.muddle = got.length > 1 ? this.confuse(from) : 0; this.leads = from.map((q) => (q.lit ? q.move : null));
    const falls = k >= MUDDLE.falls, trips = !falls && k >= MUDDLE.trips, n = got.length;
    const acts = got.map((q, i) => { const bad = falls ? i > 0 : trips ? i === n - 2 || (n < 3 && i === n - 1) : false; if (!bad) return act(q.move, a + i); const flub: Flub = falls && i === n - 1 ? 'flop' : this.pick(FLUBS[q.move]); const did: Move = flub === 'wrongway' ? (q.move === 'left' ? 'right' : 'left') : q.move; return act(q.move, a + i, did, flub); });
    if (falls) this.todo.unshift(() => { const b = this.at; return this.seg('belly', 4, b, part, { notes: (this.o.body ? [1, 3] : [1, 2, 3]).map((x) => note('slash', b + x)) }); });
    return this.seg('copy', 4, a, part, { acts });
  }

  /** A stretch begins. */
  private go(s: Seg) {
    const v = this.view, from = v.seg; v.seg = s; v.next = null; v.bpm = s.bpm; this.told = this.lamp = this.extras = this.warned = 0; this.done = false; this.free = false; this.back = true; this.along.clear(); this.still = { ref: NaN, angle: NaN, now: NaN, off: 0, t: 0 }; v.mood = s.kind === 'outro' ? 'over' : 'dance'; v.hint = null;
    if (s.part !== v.part) { v.part = s.part; this.leads = []; this.emit({ type: 'part', part: s.part }); }
    this.emit({ type: 'seg', kind: s.kind });
    if (s.kind !== 'belly') v.beetle.down = false; if (s.kind !== 'copy' && s.kind !== 'belly') v.beetle.muddle = 0;
    switch (s.kind) {
      case 'intro': v.lamps = s.notes; this.say(LINES.hello, 2600); break;
      case 'charge': v.lamps = []; this.shove('beetle', 0, true); this.say(s.part === 1 ? LINES.whole : s.part === 2 ? LINES.lead : LINES.belly, 2200); break;
      case 'call': v.lamps = s.acts.map((q) => note(q.move, q.at + s.len)); break;
      case 'answer': case 'freeze': if (from.kind === 'call' && s.kind === 'freeze') s.notes[s.notes.length - 1].lit = true; v.lamps = s.kind === 'freeze' && from.kind !== 'call' ? [] : s.notes; break;
      case 'together': for (const q of s.notes) q.lit = true; v.lamps = s.notes; this.say(LINES.together, 1200); break;
      case 'lead': v.lamps = s.notes; v.hint = 'lead'; break;
      case 'copy': if (s.acts.length < 2) this.say(LINES.idle, 1800); break;
      case 'belly': v.lamps = s.notes; break;
      case 'hold': v.lamps = s.notes; this.say(LINES.hold, 2000); break;
      case 'finale': v.lamps = s.notes; this.say(LINES.last, 1800); break;
      case 'outro': v.lamps = []; if (s.part === 2 && s.len > 4) this.say(LINES.think, 2600); break;
    }
  }

  // ───────────────────────── time
  tick(now: number) {
    const v = this.view; if (v.state === 'paused' && v.why !== 'user') { v.now = now; return; } v.now = now;
    if (v.state !== 'play') { this.last = now; return; }
    let dt = Math.min(1, Math.max(0, now - this.last) / 1000); this.last = now; v.time += dt; v.stats.seconds += dt;
    for (let n = 0; n < 40 && dt > 1e-9 && v.state === 'play'; n++) { // never past the end of a stretch: the next one may have another tempo
      const bps = v.bpm / 60, end = v.seg.at + v.seg.len, d = Math.min(dt, Math.max(0, (end - v.beat) / bps), 0.05); v.beat = d * bps >= end - v.beat - 1e-9 ? end : v.beat + d * bps; dt -= d; this.moment(d); if (v.state !== 'play') break;
      if (v.beat >= end) { if (v.seg.kind === 'outro') { this.finish(); break; } const s = v.next ?? this.make(end); this.go(s); this.moment(0); }
    }
  }
  private finish() { const v = this.view, s = v.stats, all = Math.max(1, s.notes), share = (s.perfect + s.good) / all; s.stars = share >= 0.85 && s.caught < 2 && !s.retries ? 3 : share >= 0.6 ? 2 : 1; v.state = 'won'; this.emit({ type: 'won' }); }
  private get wide() { return this.view.help * HELP.wide; }
  /** Seconds beside its beat in which a note still counts. */
  private reach(s: Seg, q: Note) { return (q.at === s.poc ? this.T.poc : this.T.good) + this.wide; }
  private moment(d: number) {
    const v = this.view, s = v.seg, b = v.beat, spb = 60 / v.bpm;
    // the shove is carried out
    if (v.pos !== v.goal) v.pos = towards(v.pos, v.goal, Math.max(0.0005, this.slide * d));
    const left = s.at + s.len - b; if (!v.next && s.kind !== 'outro' && left <= PLAN && (left <= LATE || (s.kind !== 'lead' && s.kind !== 'copy' && (this.done || !s.notes.length)))) v.next = this.make(s.at + s.len);
    while (this.told < s.acts.length && b >= s.acts[this.told].at) { const i = this.told++, a = s.acts[i]; if (s.kind === 'call' && v.lamps[i]) v.lamps[i].lit = true; if (a.flub) { v.beetle.muddle = clamp(v.beetle.muddle + 0.34); if (a.flub === 'flop') v.beetle.down = true; } if (a.did === 'slash') v.beetle.drum = a.at; this.emit({ type: 'act', move: a.move, did: a.did, flub: a.flub, index: i }); if (s.kind === 'copy' && i === s.acts.length - 1) this.outcome(); }
    if (s.kind === 'copy' && !s.acts.length && !this.done && b >= s.at + 1) this.outcome();
    if (s.kind === 'intro' || s.kind === 'belly' || s.kind === 'finale') for (const q of s.notes) if (!q.lit && b >= q.at - 1.5) q.lit = true;
    if (s.kind === 'hold' && !s.notes[0].lit && b >= s.at + 0.5) s.notes[0].lit = true;
    if (s.kind === 'intro' && !this.warned && b >= s.at + 2.4) { this.warned = 1; this.say(LINES.belly, 2400); }
    if (s.kind === 'outro' && s.len > 4 && !this.warned && b >= s.at + 6.5) { this.warned = 1; this.say(LINES.morrow, 2600); }
    if (s.kind === 'freeze') this.freezing(s, b); if (s.kind === 'hold') this.holding(s, b);
    // notes nobody played
    const poc = s.kind === 'freeze';
    for (let i = 0; i < s.notes.length; i++) { const q = s.notes[i]; if (q.state !== 'wait' || s.kind === 'lead' || s.kind === 'hold' || (b - q.at) * spb <= this.reach(s, q)) continue; q.state = 'miss'; if (!(poc && q.at === s.poc && v.mood === 'caught')) { v.combo = 0; this.emit({ type: 'miss', index: i }); } }
    if (!this.done && s.notes.length && s.kind !== 'lead' && s.kind !== 'hold' && s.notes.every((q) => q.state !== 'wait')) this.judge(s);
    this.hints(s, b);
  }
  private hints(s: Seg, b: number) {
    const v = this.view; let h: DanceView['hint'] = null;
    if (v.mood === 'still') h = 'still'; else if (s.kind === 'lead') h = this.leads.length ? null : 'lead';
    else if (s.kind !== 'call' && s.kind !== 'copy') { const q = s.notes.find((x) => x.state === 'wait'); if (q && (s.kind !== 'freeze' || q.at !== s.poc || b >= s.sneeze) && (s.kind !== 'intro' || b > s.at + 2.4) && ((this.known.get(q.move) ?? 0) < 2 || v.help > 1 || s.kind === 'hold')) h = q.move; }
    if (h !== v.hint) v.hint = h;
  }

  // ───────────────────────── STAI, his and yours
  private freezing(s: Seg, b: number) {
    const v = this.view;
    if (!this.warned) { this.warned = 1; v.mood = 'warn'; this.emit({ type: 'warn' }); }
    if (v.mood === 'warn' && b >= s.cut) { v.mood = 'still'; this.emit({ type: 'cut', by: 'beetle' }); this.say(LINES.still, 900); }
    if (v.mood === 'still' && b >= s.sneeze) { v.mood = 'sneeze'; v.stats.still++; s.notes[s.notes.length - 1].lit = true; v.lamps = s.notes; this.emit({ type: 'sneeze' }); this.say(LINES.sneeze, 1000); }
    if (this.back && b >= s.back) { this.back = false; v.mood = 'dance'; this.emit({ type: 'music' }); }
  }
  private caught(s: Seg, b: number) { const v = this.view; v.mood = 'caught'; v.stats.caught++; v.hero.oops = b; s.back = Math.ceil(b + 0.6); for (const q of s.notes) if (q.at === s.poc) q.state = 'miss'; this.emit({ type: 'caught' }); this.say(LINES.seen, 1400); this.shove('beetle', PUSH.caught); }
  private holding(s: Seg, b: number) {
    const v = this.view, q = s.notes[0];
    if (q.state === 'wait' && b >= s.at + 4.6) { q.state = 'miss'; this.done = true; s.back = s.at; this.emit({ type: 'miss', index: 0 }); this.say(LINES.idle, 1500); }
    if (v.mood === 'still' && b >= s.sneeze) { v.mood = 'sneeze'; v.beetle.muddle = 1; v.stats.tangled++; this.emit({ type: 'sneeze' }); this.say(LINES.sneeze, 1000); this.shove('hero', PUSH.hold); }
    if (q.state !== 'miss' && this.back && b >= s.back) { this.back = false; v.mood = 'dance'; this.emit({ type: 'music' }); }
  }
  /** Has he moved? With keys only a new press counts, never the mouse; with a body also a change of place or of the sword that lasts. */
  private moved(i: Intent, edges: number): boolean {
    if (edges) return true; if (!this.o.body) return false; const S = this.still, dt = S.t ? Math.min(0.2, (i.t - S.t) / 1000) : 0; S.t = i.t;
    if (Number.isNaN(S.ref)) S.ref = i.lean; if (Math.abs(i.lean - S.ref) > STILL.lean) return true; S.ref += (i.lean - S.ref) * (1 - Math.exp(-dt / STILL.settle));
    const w = i.sword; if (!w || w.trouble || !w.ok) { S.off = 0; return false; }
    if (Number.isNaN(S.now)) S.now = S.angle = w.angle; S.now = wrap(S.now + wrap(w.angle - S.now) * (1 - Math.exp(-dt / STILL.smooth))); S.off = Math.abs(wrap(S.now - S.angle)) > STILL.turn ? S.off + dt : 0; if (S.off > STILL.turnS) return true; S.angle = wrap(S.angle + wrap(S.now - S.angle) * (1 - Math.exp(-dt / STILL.settle / 2))); return false;
  }

  // ───────────────────────── what he does
  push(i: Intent) {
    const v = this.view, h = v.hero, was = this.before; this.trouble(i); this.before = i; h.lean = i.lean; h.sword = i.sword; h.duck = i.duck; h.shield = i.shield; h.raise = i.raise;
    if (v.state !== 'play') return;
    const all: [Move, number][] = [], held = this.T.heldMs; if (i.raise) this.raisedT = i.t;
    if (i.dash) { all.push([i.dash.dir < 0 ? 'left' : 'right', i.dash.ago]); this.stepT = i.t; } if (i.jump) all.push(['jump', i.jump.ago]); if (i.duck && !was?.duck) all.push(['duck', held]); if (i.shield && !was?.shield) all.push(['shield', held]); if (i.raise && !was?.raise) all.push(['raise', held]);
    if (i.slash) { const lower = i.t - this.raisedT < LOWER && !!was; h.degrees = i.slash.degrees; if (!lower || this.wants('slash', i.t)) { all.push(['slash', i.slash.ago]); this.slashT = i.t; } }
    const s = v.seg, spb = 60 / v.bpm;
    if (v.mood === 'still' && s.kind === 'freeze') { const after = (this.beatOf(i.t) - s.cut) * spb, late = all.filter(([, ago]) => (this.beatOf(i.t - ago) - s.cut) * spb > this.T.grace); if (after > this.T.grace && this.moved(i, late.length)) this.caught(s, v.beat); for (const [m] of all) this.made(m, v.beat); return; }
    for (const [m, ago] of all) this.play(m, this.beatOf(i.t - ago));
    if (this.o.body) this.sway(i);
  }
  private beatOf(t: number) { const v = this.view; return v.beat + (t - this.last) / 1000 * v.bpm / 60; }
  private made(m: Move, b: number) { const h = this.view.hero; h.move = m; h.at = b; this.emit({ type: 'move', move: m }); }
  private wants(m: Move, t: number) { const b = this.beatOf(t), spb = 60 / this.view.bpm; return this.open().some(([s, q]) => q.move === m && Math.abs(b - q.at) * spb <= this.reach(s, q)); }
  /** The notes that may be played now: of this stretch and, a little early, of the next. */
  private open(): [Seg, Note, number][] {
    const v = this.view, out: [Seg, Note, number][] = [];
    for (const s of [v.seg, v.next]) if (s && s.kind !== 'lead' && s.kind !== 'hold') s.notes.forEach((q, i) => { if (q.state === 'wait' && !(s.kind === 'freeze' && q.at === s.poc && (v.seg !== s || v.beat < s.sneeze))) out.push([s, q, i]); }); return out;
  }
  private play(m: Move, b: number) {
    const v = this.view, spb = 60 / v.bpm, s = v.seg; this.made(m, b);
    if (s.kind === 'lead') { this.take(s, m, b, spb); return; }
    if (s.kind === 'hold') { const q = s.notes[0]; if (m === 'raise' && q.state === 'wait') { q.state = 'perfect'; q.hit = b; this.done = true; s.cut = v.beat; v.mood = 'still'; v.stats.perfect++; v.stats.notes++; this.emit({ type: 'hit', move: m, grade: 'perfect', index: 0, at: b, combo: v.combo }); this.emit({ type: 'cut', by: 'hero' }); } return; }
    let best: [Seg, Note, number] | null = null, near: [Seg, Note, number] | null = null, d0 = Infinity, d1 = Infinity;
    for (const x of this.open()) { const d = Math.abs(b - x[1].at) * spb; if (d > this.reach(x[0], x[1])) continue; if (x[1].move === m && d < d0) { best = x; d0 = d; } if (d < d1) { near = x; d1 = d; } }
    if (best) { this.hit(best, m, b, d0); return; }
    if (s.kind === 'call') { const i = s.acts.findIndex((a, i) => a.move === m && !this.along.has(i) && Math.abs(b - a.at) * spb <= this.T.good); if (i >= 0) { this.along.add(i); v.goal = Math.min(PUSH.edge, v.goal + PUSH.along); this.slide = Math.max(this.slide, 0.05); this.emit({ type: 'along', move: m, at: s.acts[i].at }); } return; }
    // a body on its way back makes steps nobody meant
    if (this.o.body && STEPS.has(m)) return; if (v.mood === 'sneeze' || s.kind === 'belly' || s.kind === 'finale' || s.kind === 'intro') return;
    if (near && near[0] === s || s.kind === 'answer' || s.kind === 'together') { this.extras++; if (near) { near[1].wrong = b; v.hero.oops = b; this.emit({ type: 'wrong', move: m, index: near[2] }); } }
  }
  private hit([s, q, i]: [Seg, Note, number], m: Move, b: number, d: number) {
    const v = this.view, x = v.stats, grade = d <= this.T.perfect + this.wide / 2 ? 'perfect' : 'good'; q.state = grade; q.hit = b; q.lit = true; x.notes++; x[grade]++; v.combo++; x.best = Math.max(x.best, v.combo); this.known.set(m, (this.known.get(m) ?? 0) + 1);
    this.emit({ type: 'hit', move: m, grade, index: i, at: q.at, combo: v.combo });
    if (s.kind === 'freeze' && q.at === s.poc) { v.beetle.drum = b; this.emit({ type: 'poc', big: true, perfect: grade === 'perfect' }); this.shove('hero', PUSH.poc); }
    else if (s.kind === 'belly') { v.beetle.drum = b; this.emit({ type: 'poc', big: false, perfect: grade === 'perfect' }); this.shove('hero', PUSH.belly); }
    else if (s.kind === 'intro') { v.beetle.drum = b; this.emit({ type: 'poc', big: false, perfect: grade === 'perfect' }); }
    else if (s.kind === 'finale') { const end = i === s.notes.length - 1; v.beetle.drum = b; this.emit({ type: 'poc', big: end, perfect: grade === 'perfect' }); this.shove('hero', end ? 1 : 0.04); }
  }
  /** Body: stepping back to the middle is the step to the other side, too. */
  private sway(i: Intent) {
    const P = this.places; P.push({ t: i.t, x: i.lean }); while (P.length && i.t - P[0].t > SWAY.within * 1000) P.shift(); if (i.t - this.stepT < 500) return; let lo = Infinity, hi = -Infinity; for (const q of P) { lo = Math.min(lo, q.x); hi = Math.max(hi, q.x); }
    const m: Move | null = i.lean - lo > SWAY.by && this.wants('right', i.t - 250) ? 'right' : hi - i.lean > SWAY.by && this.wants('left', i.t - 250) ? 'left' : null; if (m) { this.stepT = i.t; P.length = 0; this.play(m, this.beatOf(i.t - 250)); }
  }
  private take(s: Seg, m: Move, b: number, spb: number) {
    if (this.view.next) return; // the beetle has already begun to think
    const i = Math.round((b - s.at) / s.step), q = s.notes[clamp(i, 0, 3)]; if (this.o.body && STEPS.has(m) && q.lit) return; if (q.lit) { this.extras++; return; }
    q.move = m; q.lit = true; q.hit = b; q.state = Math.abs(b - q.at) * spb <= this.T.perfect ? 'perfect' : 'good'; this.emit({ type: 'took', index: clamp(i, 0, 3), move: m, fresh: !this.leads.includes(m) });
  }

  // ───────────────────────── how it went
  private shove(by: 'hero' | 'beetle', k: number, home = false) {
    const v = this.view, to = home ? PUSH.start : clamp(v.goal + k, 0, k >= 1 ? 1 : PUSH.edge), d = to - v.goal; v.goal = to; this.slide = Math.max(0.12, Math.abs(v.goal - v.pos)) / PUSH.slide; if (by === 'hero') v.beetle.shoved = v.beat; else v.hero.shoved = v.beat; if (home && d >= 0 && v.pos >= to) v.hero.shoved = v.beat;
    this.emit({ type: 'push', by, k: Math.abs(home ? Math.max(0.05, v.pos - to) : k) });
    if (v.goal <= 0 && v.state === 'play') { v.state = 'lost'; v.pos = 0; v.mood = 'dance'; v.lamps = []; v.hint = null; this.emit({ type: 'fall' }); this.emit({ type: 'lost' }); }
  }
  private judge(s: Seg) {
    this.done = true; const v = this.view, x = v.stats; for (const q of s.notes) if (q.state === 'miss') x.notes++;
    if (s.kind !== 'answer' && s.kind !== 'together' && !(s.kind === 'freeze' && s.notes.length > 1)) return;
    const real = s.kind === 'freeze' ? s.notes.slice(0, -1) : s.notes; let sum = 0; for (const q of real) sum += q.state === 'perfect' ? 1 : q.state === 'good' ? GRADE.good : 0;
    const share = sum / real.length - this.extras * this.T.extra / real.length * (s.kind === 'together' ? 0.7 : 1), all = real.every((q) => q.state !== 'miss'), grade: Grade = share >= GRADE.perfectAt ? 'perfect' : share >= GRADE.goodAt ? 'good' : share >= GRADE.halfAt ? 'half' : 'weak';
    x.phrases++; if (all && !this.extras) x.clean++; this.emit({ type: 'phrase', grade, combo: v.combo });
    if (grade === 'weak') { if (this.free) return; this.weak++; if (this.weak >= HELP.weak && v.help < HELP.most) { v.help++; this.weak = 0; } if (s.part === 0) this.repeat = s.notes.map((q) => q.move); this.talk(LINES.weak); this.shove('beetle', real.every((q) => q.state === 'miss') ? PUSH.none : v.help ? PUSH.weakHelp : PUSH.weak); }
    else { this.weak = 0; const k = PUSH[grade] * (s.kind === 'together' ? 1.25 : 1); if (k) this.shove('hero', k); if (grade !== 'half') this.talk(LINES.good); }
  }
  /** Now and then: he does not comment on everything. */
  private talk(from: readonly Text[]) { if (this.view.time - this.saidT > 5) this.say(this.pick(from), 1500); }
  /** The copy is over: how badly did he do? */
  private outcome() {
    this.done = true; const v = this.view, k = this.muddle;
    if (k >= MUDDLE.falls) { v.stats.tangled++; this.emit({ type: 'tangle', k }); this.shove('hero', PUSH.tangled); this.say(this.pick(LINES.muddle), 1700); }
    else if (k >= MUDDLE.trips) { this.emit({ type: 'tangle', k }); this.shove('hero', PUSH.muddled); }
    else { this.emit({ type: 'copied' }); if (v.seg.acts.length > 1) this.say(LINES.copied, 1500); this.shove('beetle', PUSH.copied); }
  }

  /** The camera does not see him: the dance waits, and goes on by itself. */
  private trouble(i: Intent) {
    const v = this.view; if (!this.o.body) return;
    if (i.trouble) { this.clearT = NaN; if (Number.isNaN(this.troubleT)) this.troubleT = i.t; if (v.state === 'play' && v.seg.kind !== 'outro' && i.t - this.troubleT > TROUBLE.off) this.pause(this.last, i.trouble); else if (v.state === 'paused' && v.why !== 'user') v.why = i.trouble; }
    else { this.troubleT = NaN; if (v.state === 'paused' && v.why !== 'user') { if (Number.isNaN(this.clearT)) this.clearT = i.t; else if (i.t - this.clearT > TROUBLE.on) this.resume(i.t); } }
  }
}
