/**
 * Walks the road like a person: sees, understands (a new move only by its word), moves one thing at a time, errs, forgets, gets tired. Seeded.
 * As a body in front of a camera it is read late and must find its balance again (cf. src/garzi/body-bot.ts); with keys its moves are there at once.
 */
import { clamp, random } from '../comun/util.ts';
import type { Intent, Place, RoadView, Thing } from './types.ts';

type Range = readonly [number, number];
type Move = 'side' | 'jump' | 'duck' | 'shield' | 'slash' | 'raise';
export interface RoadSkill {
  /** false = keys. */ camera: boolean;
  /** ms from the word to knowing what to do / from seeing a known thing. */ understand: Range;
  /** ms until a move has happened / until he stands well again. */ move: Range; balance: Range;
  /** Shares: demands overlooked, answered with another move, lights and chances not used; moves the camera does not read. */ forget: number; wrong: number; miss: number; unread: number;
  /** Share of the demands answered at once instead of at the right moment; error of that moment, ms. */ eager: number; jitter: number;
  /** ms between two slashes; until he thinks of the special; what a jump costs. */ every: number; special: number; legs: number;
  /** Always the same, without a look. `slash` = strikes without end. */ only?: 'nothing' | 'slash' | 'jump' | 'duck' | 'side' | 'shield';
}
export const GOOD: RoadSkill = { camera: false, understand: [380, 260], move: [30, 60], balance: [60, 130], forget: 0.02, wrong: 0.01, miss: 0.02, unread: 0, eager: 0.15, jitter: 45, every: 380, special: 700, legs: 0.03 };
/** An adult / 6-8 years / a slow child, before the camera. */
export const ADULT: RoadSkill = { camera: true, understand: [450, 260], move: [240, 330], balance: [220, 340], forget: 0.03, wrong: 0.03, miss: 0.05, unread: 0.03, eager: 0.3, jitter: 70, every: 560, special: 900, legs: 0.08 };
export const KID: RoadSkill = { camera: true, understand: [580, 350], move: [300, 450], balance: [300, 500], forget: 0.07, wrong: 0.05, miss: 0.15, unread: 0.05, eager: 0.5, jitter: 130, every: 700, special: 2500, legs: 0.13 };
export const SLOW: RoadSkill = { camera: true, understand: [800, 560], move: [380, 520], balance: [420, 640], forget: 0.13, wrong: 0.1, miss: 0.3, unread: 0.1, eager: 0.5, jitter: 190, every: 900, special: 5000, legs: 0.18 };

const FRAME = 1000 / 30, LAG = 14, REST = 0.035;
/** What the camera needs after a move, and how much of it it knows about (measured, `ago`); ms before the touch at which it should be there. */
const READ: Record<Move, number> = { side: 125, duck: 170, jump: 280, shield: 320, slash: 280, raise: 400 }, AGO = { side: 70, jump: 210, slash: 140 }, AHEAD: Record<Move, number> = { side: 200, duck: 180, jump: 120, shield: 200, slash: 330, raise: 0 };
const NEED: Partial<Record<Thing['kind'], Move>> = { wheel: 'side', trolley: 'side', column: 'jump', girder: 'duck', pup: 'slash', puff: 'slash', blaze: 'shield' };
interface Plan { move: Move | null; places: readonly Place[] | null; /** understood at */ at: number; eager: boolean; off: number; done: boolean; left: number; from: -1 | 1 }
interface Edge { at: number; put: (i: Intent) => void }

export class RoadBot {
  readonly kind = 'bot';
  private readonly k: RoadSkill; private readonly cam: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private edges: Edge[] = []; private held = { duck: [0, 0], shield: [0, 0], raise: [0, 0], move: [0, 0] }; private dir: -1 | 1 = 1;
  private free = 0; private side = 0; private legs = 0; private blowAt = 0; private known = new Set<string>(); private plans = new Map<string, Plan>(); private swings = 0; private lean = 0;
  private had = false; private hadLeft = 0; private chanceAt = Infinity; private readyAt = 0; private ringAt = NaN;
  readonly count: Record<Move | 'unread', number> = { jump: 0, duck: 0, side: 0, shield: 0, slash: 0, raise: 0, unread: 0 };
  constructor(o: { seed: number; skill?: RoadSkill; /** instead of what the skill says */ camera?: boolean }) { this.k = o.skill ?? KID; this.cam = o.camera ?? this.k.camera; this.rnd = random(o.seed * 7919 + 41); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.edges.length = 0; this.plans.clear(); for (const k in this.held) this.held[k as 'duck'] = [0, 0]; this.free = this.side = this.blowAt = this.readyAt = 0; }
  poll(now: number, v: RoadView): Intent[] {
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; this.legs = Math.max(0, this.legs - REST * FRAME / 1000); if (v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); }
    const ready = now - (this.cam ? LAG : 0) + 0.01; let n = 0; while (n < this.out.length && this.out[n].t <= ready) n++; return this.out.splice(0, n);
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private get slow() { return 1 + 0.35 * clamp(this.legs); }

  /** The body begins to move at `t`; when the camera says so. */
  private go(t: number, what: Move, till = 0) {
    const k = this.k, cam = this.cam, move = this.in(k.move) * this.slow * (what === 'slash' ? 0.9 : 1), done = t + move, seen = done + (cam ? READ[what] : 0), lost = this.rnd() < k.unread, ago = (a: number) => (cam ? a : 0);
    this.free = done + this.in(k.balance) * (what === 'slash' ? 0.4 : what === 'shield' ? 0.6 : 1) * this.slow; this.count[what]++; if (lost) this.count.unread++;
    if (what === 'jump') { this.legs += k.legs; this.free = Math.max(this.free, cam ? 0 : t + 500); } else if (what === 'duck') this.legs += k.legs * 0.66;
    if (what === 'side') { const dir = this.dir, back = Math.max(done + (cam ? 250 : 120), till); this.side = back + this.in(k.move) + 150; if (!lost) { this.edges.push({ at: seen, put: i => { i.dash = { dir, ago: ago(AGO.side) }; } }); this.held.move = [seen, back + (cam ? 150 : 0)]; } }
    else if (what === 'jump') { if (!lost) this.edges.push({ at: seen, put: i => { i.jump = { ago: ago(AGO.jump) }; } }); }
    else if (what === 'slash') { const degrees = [-140, -40, -90][this.swings++ % 3]; if (!lost) this.edges.push({ at: seen, put: i => { i.slash = { degrees, power: 0.6, ago: ago(AGO.slash) }; } }); }
    else { const to = Math.max(seen + 450, till + (cam ? 150 : 0)); if (!lost) this.held[what] = [seen, to]; this.free = Math.max(this.free, to); if (what === 'raise') { this.free = to + 400; if (!lost) this.edges.push({ at: to - FRAME * 0.6, put: i => { i.slash = { degrees: -90, power: 0.9, ago: 0 }; } }); } }
  }
  /** At the ring of an epic leap: down, and up again; sometimes only a jump. Nothing else as long as he flies. */
  private vault(t: number, v: RoadView): boolean {
    const l = v.leap, k = this.k; if (!l || l.phase === 'far' || l.phase === 'done') { this.ringAt = NaN; return false; }
    if (l.phase !== 'near' || t < this.free || l.pace > 0.6) return true;
    if (Number.isNaN(this.ringAt)) this.ringAt = this.rnd() < k.forget * 2 ? Infinity : t + this.in(k.understand); if (v.hint) this.ringAt = Math.min(this.ringAt, t + this.in(k.understand)); if (t < this.ringAt) return true;
    this.ringAt = t + 1500; if (this.rnd() < k.wrong * 2) this.go(t, 'jump'); else this.go(t, 'duck', t + 500 + 900 * this.rnd() + (this.cam ? 500 : 0)); return true;
  }
  private think(t: number, v: RoadView) {
    const k = this.k; if (this.vault(t, v)) return;
    if (k.only) { if (k.only !== 'nothing' && t >= this.free && t >= this.side && t >= this.blowAt) { if (k.only === 'side') this.dir = this.dir > 0 ? -1 : 1; this.go(t, k.only, t + 300); this.blowAt = t + k.every; } return; }
    const soon = this.defend(t, v), flyer = v.things.find(o => o.kind === 'dragon' && o.state === 'near'), left = v.chance?.left ?? flyer?.left ?? 0, open = !!v.chance || !!flyer;
    if (open !== this.had || (open && left > this.hadLeft + 0.2)) { const more = open && this.had && !!v.chance; this.had = open; this.chanceAt = !open || (!more && this.rnd() < k.miss * 0.7) ? Infinity : t + (more ? 0.4 : 1) * k.understand[1] * (0.8 + 0.4 * this.rnd()); }
    this.hadLeft = left; if (open && this.chanceAt === Infinity && v.hint === 'slash') this.chanceAt = t + this.in(k.understand); if (t < this.free) return;
    if (open && t >= this.chanceAt && t >= this.blowAt && soon > 350) { this.go(t, 'slash'); this.blowAt = t + k.every * (0.85 + 0.3 * this.rnd()); return; }
    if (v.hint !== 'special') { this.readyAt = 0; return; } if (!this.readyAt) this.readyAt = t + k.special * (0.6 + 0.8 * this.rnd());
    if (t > this.readyAt) { this.go(t, 'raise', t + 700); this.readyAt = t + 2500; }
  }
  /** Looks at everything that comes; ms until it has to begin the next move. */
  private defend(t: number, v: RoadView) {
    let soon = Infinity; const k = this.k, groups = new Set<string>(), now = new Set<string>(); let first = true;
    const see = (key: string, move: Move, name: string, places: readonly Place[] | null, left: number, from: -1 | 1) => {
      now.add(key); let p = this.plans.get(key); const mine = first; if (!(p?.done && move === 'slash')) first = false; /* the swing is on its way: the eye is on the next one */
      if (!p) {
        const r = this.rnd(), tiring = move === 'jump' || move === 'duck' ? 0.4 * Math.max(0, this.legs - 0.5) : 0, forget = (move === 'slash' ? k.miss : k.forget) + tiring;
        p = { move: r < forget ? null : r < forget + k.wrong ? (['jump', 'duck', 'side', 'shield'] as const)[Math.floor(this.rnd() * 4)] : move, places, at: this.known.has(name) ? t + k.understand[1] * (0.8 + 0.5 * this.rnd()) : Infinity, eager: this.rnd() < k.eager, off: this.gauss() * k.jitter, done: false, left, from }; this.known.add(name); this.plans.set(key, p);
      }
      p.left = left; if (p.done || !mine) return;
      // The word helps: what is new is understood by it, what was overlooked comes back to mind (mostly).
      const word = v.hint && v.hint !== 'special'; if (word && p.at === Infinity) p.at = t + this.in([k.understand[0] * 0.8, k.understand[0] * 1.2]);
      if (!p.move) return; if (p.move === 'side' && places && !places.includes(v.hero.place)) return;
      const lead = (k.move[0] + k.move[1]) / 2 * this.slow + (this.cam ? READ[p.move] : 0) + AHEAD[p.move] + (this.cam ? 0 : 130), start = p.eager && p.move !== 'jump' && p.move !== 'slash' && left < (this.cam ? 2 : 1.1) ? 0 : left * 1000 - lead + p.off; soon = Math.min(soon, Math.max(start, p.at - t));
      if (t < p.at || start > 0 || t < this.free || (p.move === 'side' && t < this.side) || (p.move === 'slash' && t < this.blowAt)) return;
      p.done = true; if (p.move === 'slash') this.blowAt = t + k.every * (0.85 + 0.3 * this.rnd()); if (p.move === 'side') { const free = ([-1, 1] as const).filter(d => !places?.includes(d)); this.dir = free.length === 1 ? free[0] : this.rnd() < 0.7 ? -p.from as -1 | 1 : p.from; }
      this.go(t, p.move, this.rnd() < 0.7 ? t + left * 1000 + 100 : 0);
    };
    for (const o of [...v.things].sort((a, b) => a.left - b.left)) { const m = NEED[o.kind], key = o.kind === 'pup' ? 'b' + o.id : 'g' + o.group; if (!m || (o.state !== 'coming' && o.state !== 'near') || o.left < -0.1 || groups.has(key)) continue; groups.add(key); see(key, m, o.kind, m === 'side' ? o.places : null, o.left, o.id % 2 ? 1 : -1); }
    for (const g of v.recruits) if (g.blow && (g.act === 'warn' || g.act === 'strike')) { const m = ({ low: 'jump', high: 'duck', thrust: 'side', slam: 'side', arrow: 'shield' } as Partial<Record<string, Move>>)[g.blow] ?? 'side'; see('r' + g.id, m, 'f' + m, null, g.left, g.from); }
    for (const key of this.plans.keys()) if (!now.has(key)) this.plans.delete(key);
    return soon;
  }
  private sample(t: number): Intent {
    const h = this.held, on = (a: number[]) => t >= a[0] && t < a[1], i: Intent = { t, lean: 0, move: on(h.move) ? this.dir : 0, duck: on(h.duck), shield: on(h.shield), raise: on(h.raise), dash: null, jump: null, slash: null, sword: null, trouble: null };
    this.lean += (i.move * 0.8 - this.lean) * 0.35; i.lean = this.lean;
    for (let n = 0; n < this.edges.length; n++) if (this.edges[n].at <= t) this.edges.splice(n--, 1)[0].put(i); return i;
  }
}
