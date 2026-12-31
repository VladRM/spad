/** Small synthesised beeps. */
let ctx: AudioContext | null = null;
/** Call from a click, or browsers keep it silent. */
export function unlock() { try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* no sound */ } }
function tone(freq: number, dur: number, at = 0, gain = 0.14, type: OscillatorType = 'triangle') {
  if (!ctx || ctx.state !== 'running') return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
export const beep = {
  tick: () => tone(520, 0.09),
  go: () => tone(1040, 0.28, 0, 0.2),
  ok: () => { tone(660, 0.12); tone(880, 0.2, 0.09); },
  pause: () => { tone(330, 0.16); tone(262, 0.24, 0.14); },
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, i * 0.11)),
};
