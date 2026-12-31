/** Plain noises, all made on the spot, no music. The warning is one held tone per guard whose pitch hangs on the time that is left, so it ends exactly when the blow lands, in slow motion too. */
import type { Blow, GuardsEvent, GuardsView, Riposte } from './types.ts';

const KEY = 'cavaler.sunet'; // the same switch as in the game
/** Pitch at which the warning starts, how many octaves it climbs, its voice: high blows sing high, low ones growl. */
const WARN: Record<Blow, [number, number, OscillatorType]> = { low: [130, 1, 'sawtooth'], high: [420, 1, 'triangle'], thrust: [260, 1.4, 'square'], slam: [70, 1.6, 'sawtooth'], quake: [55, 2, 'square'], spin: [200, 1.5, 'sawtooth'], arrow: [560, 0.8, 'triangle'], heavy: [330, 1.6, 'sawtooth'] };
interface Held { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode }

export class GuardSounds {
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private held = new Map<number, Held>();
  unlock() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      const c = this.ctx, clip = c.createWaveShaper(), curve = new Float32Array(1025), press = c.createDynamicsCompressor(); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.6) * 0.78; clip.curve = curve;
      this.out = c.createGain(); this.out.gain.value = 0.55; press.threshold.value = -12; press.ratio.value = 6; press.attack.value = 0.002; press.release.value = 0.12; this.out.connect(press).connect(clip).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }
  private get off() { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } }
  /** A tone that slides from f to g. */
  private tone(f: number, g: number, long: number, loud: number, type: OscillatorType = 'sine', wait = 0) {
    const c = this.ctx!, t = c.currentTime + wait, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, g), t + long);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(loud, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0008, t + long); o.connect(a).connect(this.out); o.start(t); o.stop(t + long + 0.02);
  }
  /** Noise through a band that slides from f to g. */
  private hiss(f: number, g: number, long: number, loud: number, q = 1, rise = 0.004, wait = 0) {
    const c = this.ctx!, t = c.currentTime + wait, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(g, t + long);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(loud, t + rise); a.gain.exponentialRampToValueAtTime(0.0008, t + long); s.connect(b).connect(a).connect(this.out); s.start(t, Math.random() * 0.5); s.stop(t + long + 0.02);
  }
  private metal(f: number, long: number, loud: number) { for (const [r, g] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]]) this.tone(f * r, f * r * 0.99, long / Math.sqrt(r), loud * g, 'sine'); }
  private hit(by: Riposte | 'burst' | 'special' | 'friend', chain: number, power: number) {
    const up = 2 ** (Math.min(chain, 12) / 12), g = 0.7 + 0.3 * power;
    this.hiss(2600, 500, 0.09, 0.9 * g, 0.7); // the crack that all of them share
    if (by === 'smash') { this.tone(150, 38, 0.38, 1.1, 'sine'); this.hiss(500, 90, 0.3, 0.9, 0.8); this.metal(310 * up, 0.35, 0.16); }
    else if (by === 'legs') { this.hiss(900, 5200, 0.17, 0.7, 2); this.tone(240 * up, 90, 0.16, 0.8, 'triangle'); this.tone(420 * up, 640 * up, 0.12, 0.25, 'square', 0.06); }
    else if (by === 'flank') { this.hiss(5500, 1200, 0.2, 0.8, 1.5); this.tone(190, 60, 0.2, 0.9); this.metal(620 * up, 0.4, 0.2); }
    else if (by === 'return') { this.metal(880 * up, 0.8, 0.28); this.tone(120, 50, 0.22, 0.9); this.tone(440 * up, 1320 * up, 0.16, 0.25, 'triangle'); }
    else if (by === 'burst') { this.tone(200 * up, 65, 0.15, 0.9); this.metal(520 * up, 0.18, 0.13); }
    else if (by === 'friend') { this.tone(130, 45, 0.35, 1.1); this.metal(230, 0.7, 0.35); this.tone(500, 160, 0.4, 0.3, 'triangle', 0.08); this.tone(620, 200, 0.4, 0.25, 'triangle', 0.22); }
    else { this.tone(110, 28, 0.9, 1.3); this.hiss(3000, 90, 0.8, 1, 0.6); this.metal(660, 1.2, 0.25); }
  }
  private play(e: GuardsEvent) {
    switch (e.type) {
      case 'strike': if (e.blow === 'slam' || e.blow === 'quake') { this.tone(95, 30, 0.45, 1.1); this.hiss(400, 80, 0.35, 0.8, 0.7); } else if (e.blow === 'arrow' || e.blow === 'heavy') { this.tone(e.blow === 'heavy' ? 260 : 620, 90, 0.16, 0.6, 'triangle'); this.hiss(1800, 5000, 0.2, 0.5, 2); } else this.hiss(e.blow === 'low' ? 500 : 1100, e.blow === 'thrust' ? 4200 : 2400, e.blow === 'spin' ? 0.42 : 0.2, 0.8, 1.4, 0.03); break;
      case 'dash': this.hiss(700, 1700, 0.14, 0.35, 1.2, 0.03); break;
      case 'jump': this.tone(230, 480, 0.15, 0.3, 'triangle'); break;
      case 'land': this.tone(120, 60, 0.09, 0.4); break;
      case 'duck': this.tone(380, 170, 0.12, 0.28, 'triangle'); break;
      case 'shield': if (e.on) this.tone(500, 760, 0.12, 0.25, 'sine'); break;
      case 'evade': this.tone(e.perfect ? 1050 : 740, e.perfect ? 1580 : 880, 0.18, 0.35, 'sine'); if (e.perfect) this.tone(1580, 2110, 0.3, 0.28, 'sine', 0.08); if (e.answer === 'shield') this.metal(700, 0.4, 0.3); break;
      case 'slash': this.hiss(900, 3800, 0.16, 0.5, 1.6, 0.05); break;
      case 'hit': this.hit(e.by, e.chain, e.power); break;
      case 'clang': this.metal(1250, 0.35, 0.3); this.hiss(4500, 3000, 0.06, 0.4); break;
      case 'plate': this.metal(430, 0.7, 0.22); this.metal(390, 0.3, 0.12); break;
      case 'open': this.tone(520, 180, 0.4, 0.3, 'triangle'); this.hiss(700, 300, 0.45, 0.35, 1, 0.12, 0.1); break;
      case 'ready': [660, 880, 1320].forEach((f, i) => this.tone(f, f, 0.35, 0.3, 'triangle', i * 0.08)); break;
      case 'raise': this.tone(220, 880, 0.5, 0.35, 'triangle'); this.hiss(500, 4000, 0.5, 0.2, 3, 0.3); break;
      case 'special': this.hiss(400, 6000, 0.35, 0.9, 1, 0.1); this.tone(880, 110, 0.4, 0.4, 'sawtooth'); break;
      case 'hurt': this.tone(210, 70, 0.3, 0.9, 'square'); this.hiss(700, 200, 0.2, 0.6); break;
      case 'beaten': [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.3, 0.32, 'triangle', 0.15 + i * 0.09)); this.metal(150, 0.9, 0.3); break;
      case 'round': this.tone(98, 98, 0.7, 0.5, 'sawtooth'); this.tone(147, 147, 0.7, 0.4, 'sawtooth', 0.18); break;
      case 'won': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.6, 0.35, 'triangle', i * 0.13)); break;
      case 'lost': [330, 294, 247, 196].forEach((f, i) => this.tone(f, f * 0.98, 0.45, 0.35, 'triangle', i * 0.2)); break;
    }
  }
  render(v: GuardsView, events: readonly GuardsEvent[]) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (this.off) { this.quiet(); return; }
    for (const e of events) this.play(e);
    const live = new Set<number>();
    if (v.state === 'play') for (const g of v.guards) {
      if (g.act !== 'warn' || !g.blow || g.left <= 0) continue; live.add(g.id);
      let h = this.held.get(g.id); const [f, oct, type] = WARN[g.blow];
      if (!h) { h = { osc: c.createOscillator(), gain: c.createGain(), filter: c.createBiquadFilter() }; h.filter.type = 'lowpass'; h.filter.Q.value = 3; h.gain.gain.value = 0; h.osc.connect(h.filter).connect(h.gain).connect(this.out); h.osc.start(); this.held.set(g.id, h); }
      const k = g.k * g.k, pitch = f * 2 ** (oct * k), t = c.currentTime; h.osc.type = type; h.osc.frequency.setTargetAtTime(pitch, t, 0.012); h.filter.frequency.setTargetAtTime(500 + 3800 * k, t, 0.02);
      const beat = g.left < 0.32 ? 1 : 0.65 + 0.35 * Math.sin(g.since * 24); h.gain.gain.setTargetAtTime((type === 'triangle' ? 0.4 : 0.17) * (0.35 + 0.65 * k) * beat * (v.pace ? 1 : 0.3), t, 0.012);
    }
    for (const [id, h] of this.held) if (!live.has(id)) this.release(id, h);
  }
  private release(id: number, h: Held) { const t = this.ctx!.currentTime; h.gain.gain.setTargetAtTime(0, t, 0.008); h.osc.stop(t + 0.08); this.held.delete(id); }
  quiet() { if (this.ctx) for (const [id, h] of this.held) this.release(id, h); }
}
