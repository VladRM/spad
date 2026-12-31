/**
 * Plays like a person: sees a thing, understands it, moves when it is time, one thing at a time, errs. Knows only the view and answers only with Intents. Seeded.
 * Keys: a move is known at once. Body: the move takes its time, the camera knows it later (`ago` where it can tell), a step is walked back.
 */
import type { ActInput } from '../comun/input/types.ts';
import { random } from '../comun/util.ts';
import type { BridgeView, Intent } from './types.ts';

type Range = readonly [number, number];
type Move = 'jump' | 'duck' | 'side' | 'shield' | 'slash';
export interface BridgeSkill { /** ms until a thing is understood; from the wish to the move */ see: Range; move: Range; /** ms error of the moment; shares: overlooked, wrong move, shield at once */ jitter: number; forget: number; wrong: number; eager: number; /** share of the leaps made without a crouch; ms he stays down at a ring */ straight: number; charge: Range; only?: 'nothing' | 'slash' | 'shield' }
export const GOOD: BridgeSkill = { see: [180, 320], move: [30, 80], jitter: 35, forget: 0.02, wrong: 0.01, eager: 0.03, straight: 0, charge: [700, 1000] };
export const KID: BridgeSkill = { see: [300, 550], move: [60, 160], jitter: 85, forget: 0.07, wrong: 0.05, eager: 0.25, straight: 0.15, charge: [350, 1100] };
export const SLOW: BridgeSkill = { see: [450, 800], move: [120, 260], jitter: 130, forget: 0.13, wrong: 0.08, eager: 0.4, straight: 0.3, charge: [500, 1600] };
/** s before the touch at which the move should happen; ms after which the camera knows it; ms it can say it was earlier. */
const LEAD: Record<Move, number> = { jump: 0.36, duck: 0.32, side: 0.34, shield: 0.32, slash: 0.3 }, SEEN: Record<Move, number> = { jump: 280, duck: 170, side: 125, shield: 320, slash: 280 }, AGO = { jump: 210, side: 70, slash: 140 }, FRAME = 1000 / 30;
interface Plan { move: Move | null; at: number; off: number; eager: boolean; done: boolean }

export class BridgeBot implements ActInput {
  readonly kind = 'bot'; private readonly k: BridgeSkill; private readonly body: boolean; private readonly rnd: () => number; readonly count: Record<Move | 'leap', number> = { jump: 0, duck: 0, side: 0, shield: 0, slash: 0, leap: 0 };
  private t = NaN; private out: Intent[] = []; private plans = new Map<number, Plan>(); private free = 0; private edges: { at: number; put: (i: Intent) => void }[] = []; private held = { duck: [0, 0], shield: [0, 0], move: [0, 0] }; private dir: -1 | 1 = 1; private strokes = 0; private leapt = -1; private leapAt = 0; private blind = 0;
  constructor(o: { seed: number; skill?: BridgeSkill; body?: boolean }) { this.k = o.skill ?? KID; this.body = !!o.body; this.rnd = random(o.seed * 7919 + 71); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.edges.length = 0; this.plans.clear(); this.held = { duck: [0, 0], shield: [0, 0], move: [0, 0] }; this.free = 0; this.leapt = -1; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as BridgeView; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); } const o = this.out; this.out = []; return o;
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private think(t: number, v: BridgeView) {
    const k = this.k, l = v.leap; if (k.only === 'slash' && t > this.blind) { this.blind = t + 300; this.go(t, 'slash', 0, 0); }
    if (l.holds) { if (l.phase === 'near' && l.waited > 0.05 && this.leapt !== v.part + v.stats.retries * 3) { this.leapt = v.part + v.stats.retries * 3; this.count.leap++; this.leapAt = t + this.in(k.see); if (this.rnd() < k.straight) this.edges.push({ at: this.leapAt + (this.body ? 500 : 0), put: (i) => { i.jump = { ago: 0 }; } }); else this.held.duck = [this.leapAt + (this.body ? 350 : 0), this.leapAt + (this.body ? 350 : 0) + this.in(k.charge)]; } return; }
    if (k.only) { if (k.only === 'shield') this.held.shield = [0, t + 200]; return; }
    const see = (id: number, left: number, move: Move, places: readonly number[]) => {
      let p = this.plans.get(id); if (!p) { const r = this.rnd(); p = { move: r < k.forget ? null : r < k.forget + k.wrong ? (['jump', 'duck', 'side', 'shield'] as const)[Math.floor(this.rnd() * 4)]! : move, at: t + this.in(k.see), off: this.gauss() * k.jitter, eager: move === 'shield' && this.rnd() < k.eager, done: false }; this.plans.set(id, p); }
      if (p.done || !p.move || t < p.at || t < this.free) return; if (!(p.eager) && left * 1000 > LEAD[p.move] * 1000 + (this.body ? 330 : 40) + p.off) return; p.done = true; this.dir = places.includes(1) ? -1 : places.includes(-1) ? 1 : this.rnd() < 0.5 ? 1 : -1; this.go(t, p.move, left * 1000, this.in(k.move));
    };
    for (const o of v.things) if (o.kind !== 'thief' && (o.state === 'coming' || o.state === 'near')) see(o.id, o.left, o.kind === 'bug' ? 'slash' : o.kind === 'log' ? 'jump' : o.kind === 'beam' ? 'duck' : 'side', o.places);
    if (v.shot?.act === 'come') see(v.shot.id + v.stats.retries * 1e4, v.shot.left, 'shield', []);
  }
  private go(t: number, what: Move, left: number, move: number) {
    this.count[what]++; const B = this.body, done = t + move + (B ? 230 : 0), seen = B ? done + SEEN[what] : done; this.free = done + (B ? 200 : 60);
    if (what === 'jump') this.edges.push({ at: seen, put: (i) => { i.jump = { ago: B ? AGO.jump : 0 }; } });
    else if (what === 'slash') { const degrees = this.strokes++ % 2 ? -140 : -40; this.edges.push({ at: seen, put: (i) => { i.slash = { degrees, power: 0.7, ago: B ? AGO.slash : 0 }; } }); }
    else if (what === 'side') { const dir = this.dir; this.edges.push({ at: seen, put: (i) => { i.dash = { dir, ago: B ? AGO.side : 0 }; } }); this.held.move = [seen, B ? Math.max(done + 400, t + left + 150) + 120 : Math.max(seen + 120, t + left + 120)]; }
    else this.held[what] = [seen, Math.max(seen + 350, t + left + 160)];
  }
  private sample(t: number): Intent {
    const h = this.held, on = (a: number[]) => t >= a[0]! && t < a[1]!, i: Intent = { t, lean: 0, move: on(h.move) ? this.dir : 0, duck: on(h.duck), shield: on(h.shield), raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }; i.lean = i.move * 0.8;
    for (let n = 0; n < this.edges.length; n++) if (this.edges[n]!.at <= t) this.edges.splice(n--, 1)[0]!.put(i); return i;
  }
}
