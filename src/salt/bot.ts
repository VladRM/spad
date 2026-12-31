/** Plays the trial. `direct`: jumps at the second ring without a crouch, to show the other ending. */
import type { ActInput, Intent } from '../comun/input/types.ts';
import type { WalkView } from './walk.ts';
import { SPEED } from './walk.ts';

export class WalkBot implements ActInput {
  readonly kind = 'bot'; private duckFrom = Infinity; private duckTo = -Infinity; private jumpAt = Infinity; private busy = 0; private gap = -1;
  constructor(private readonly o: { direct?: boolean; /** ms down at a ring */ hold?: number } = {}) {}
  async start() {} stop() {}
  poll(now: number, view: unknown): Intent[] {
    const v = view as WalkView, l = v.leap, h = v.hero; if (v.state === 'play' && now > this.busy) {
      if (l.phase === 'near' && this.gap !== v.gap && l.waited > 0.35) { this.gap = v.gap; if (this.o.direct && v.gap === 1) this.jumpAt = now; else { this.duckFrom = now; this.duckTo = now + (this.o.hold ?? 750); this.jumpAt = this.duckTo + 170; } this.busy = this.duckTo + 400; }
      else if (!l.holds) for (const b of v.bars) if (b.state === 'coming') { const left = (b.z - h.z) / SPEED; if (left < 0.36) { if (b.kind === 'log') this.jumpAt = now; else { this.duckFrom = now; this.duckTo = now + 620; } this.busy = now + 700; } break; }
    }
    const jump = now >= this.jumpAt; if (jump) this.jumpAt = Infinity;
    return [{ t: now, lean: 0, move: 0, duck: now >= this.duckFrom && now < this.duckTo, shield: false, raise: false, dash: null, jump: jump ? { ago: 0 } : null, slash: null, sword: null, trouble: null }];
  }
}
