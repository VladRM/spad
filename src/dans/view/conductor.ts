/**
 * Hangs the band on the beat of the rules: which time of the audio clock belongs to a beat, and which sixteenths are due. Pure, without Web Audio, so that it can be tested.
 * The rules are asked once per picture and their answer trembles by some ms; the conductor follows softly, and jumps only when the beat really is somewhere else (a pause, a new try).
 */
/** Seconds: from here on it is no trembling any more. */
const JUMP = 0.045, FOLLOW = 0.08;
export interface Change { beat: number; bpm: number }
export class Conductor {
  private b0 = 0; private t0 = 0; private bpm = 0; private turn: Change | null = null;
  /** the next sixteenth to be played, counted from beat 0 */ step = 0; private heard = -99;
  get on() { return this.bpm > 0; }
  /** The band stops; what had been scheduled but not heard will be asked for again. */
  stop(t: number) { this.mark(t); this.bpm = 0; this.turn = null; }
  /** Remembers the last sixteenth that was heard before time `t`. */
  private mark(t: number) { if (!this.bpm) return; let n = this.step - 1; while (n > this.step - 32 && this.timeOf(n / 4) > t) n--; this.heard = n; }
  /** Now it is `beat`; `next`: a new tempo, known in advance. */
  feed(t: number, beat: number, bpm: number, next: Change | null = null) {
    if (this.bpm && this.turn && beat >= this.turn.beat && bpm === this.turn.bpm) { this.t0 = this.timeOf(this.turn.beat); this.b0 = this.turn.beat; this.bpm = bpm; }
    if (!this.bpm || bpm !== this.bpm) { this.jump(t, beat, bpm); this.turn = next; return; }
    this.turn = next && next.bpm !== bpm ? next : null;
    const off = t - (this.t0 + (beat - this.b0) * 60 / bpm);
    if (Math.abs(off) > JUMP) this.jump(t, beat, bpm); else this.t0 += off * FOLLOW;
  }
  private jump(t: number, beat: number, bpm: number) {
    this.mark(t); this.b0 = beat; this.t0 = t; this.bpm = bpm; this.step = Math.ceil(beat * 4 - 0.12);
    if (this.step === this.heard) this.step++; this.heard = -99; // it came some ms before its beat: not twice
  }
  /** When this beat is, in seconds of the audio clock. */
  timeOf(beat: number) { const n = this.turn; return n && beat > n.beat ? this.t0 + (n.beat - this.b0) * 60 / this.bpm + (beat - n.beat) * 60 / n.bpm : this.t0 + (beat - this.b0) * 60 / this.bpm; }
  /** Calls `play(step, time)` for every sixteenth up to time `until`. */
  due(until: number, play: (step: number, t: number) => void) { if (!this.bpm) return; for (let n = 0; n < 32; n++) { const t = this.timeOf(this.step / 4); if (t >= until) return; play(this.step++, t); } }
}
