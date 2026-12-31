/** The last stand of the scorpion (director.ts, `stand`) has no event of its own; the view tells it: the core stays at exactly that much until the storm is over. Used by the words and by the music. */
import { DIRECTOR } from '../sim/tuning.ts';
import type { ActView } from '../types.ts';

export class Stand {
  /** It throws everything it has. */
  on = false;
  /** Over, or going on: the fight will not calm down any more. */
  begun = false;
  private spent = false;
  /** Once per picture. True at the moment it begins. */
  update(v: ActView): boolean {
    const was = this.on, core = v.boss.parts.core, { from } = DIRECTOR.stand, { act } = v.boss;
    this.begun = v.phase === 2 && core <= from;
    if (!this.begun || v.state === 'lost') this.on = this.spent = false;
    else if (core < from || act === 'stunned' || act === 'final' || act === 'defeated') { this.on = false; this.spent = true; }
    else if (!this.spent) this.on = true;
    return this.on && !was;
  }
}
