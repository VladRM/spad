/**
 * The whole course with a simulated body before a simulated camera (src/comun/input/player.synth.ts), through the reader and the rules of the game. No page.
 *   node --experimental-transform-types scripts/salt/body.ts
 */
import { BodyReader } from '../../src/comun/input/body.ts';
import { ADULT, CHILD, film, Script } from '../../src/comun/input/player.synth.ts';
import { misread } from '../../src/salt/leap.ts';
import { SPEED, Walk } from '../../src/salt/walk.ts';

const q = (v: number[], k = 0.5) => v.length ? [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * k))] : NaN, T0 = 1.7e12;
for (const jump of [0, 0.1, 0.2]) for (const hold of [0.25, 0.6, 1.2]) {
  let leaps = 0, epic = 0, wrong = 0, evaded = 0, stumbles = 0, slides = 0, runs = 0, ended = 0; const late: number[] = [], after: number[] = [], why = { early: 0, again: 0, knees: 0 };
  for (const [who, dist] of [[CHILD, 2.6], [ADULT, 3]] as const) for (const fps of [15, 24, 30]) for (const seed of [1, 2]) {
    const s = new Script('right'), r = new BodyReader(), w = new Walk(), deep = 0.32 * who.u / 0.27; let busy = 0, rise = 0, gap = -1; const told = new Set<unknown>(); w.start(T0); s.squat(0.5, 0, 0.1); s.jump(200, 0.001, 0); runs++;
    for (const f of film(s, { who, dist, fps, seed })) {
      const t = (f.t - T0) / 1000; if (t > 130) break; w.push(r.push(f)); for (let k = 0; k < Math.round(60 / fps); k++) w.tick(f.t + k * 1000 / 60); const v = w.view, l = v.leap;
      for (const e of w.drain()) { if (e.type === 'launch') { leaps++; if (e.kind === 'epic') { epic++; if (rise) late.push((t - rise) * 1000); } } if (e.type === 'duck' && !v.bars.some((b) => b.kind === 'beam' && Math.abs(b.z - v.hero.z) < 1.6 * SPEED)) slides++; if (e.type === 'report') { wrong += misread(e.report); why.early += e.report.early; why.again += e.report.again; why.knees += e.report.knees; if (e.report.jumpMs !== null) after.push(e.report.jumpMs); } }
      if (v.state === 'won') { ended++; evaded += v.evaded; stumbles += v.stumbles; break; } if (t < busy) continue;
      // he answers what he sees: at the ring after 0.4 s of standing; the log and the timber at their time
      if (l.phase === 'near' && l.waited > 0.4 && gap !== v.gap) { gap = v.gap; s.squat(t, deep, 0.3); rise = t + 0.3 + hold; s.squat(rise, 0, 0.25); if (jump) s.jump(rise + 0.12, jump, 0); busy = rise + 1.2; }
      else if (!l.holds) for (const b of v.bars) { const left = (b.z - v.hero.z) / SPEED; if (b.state !== 'coming' || left < 0 || left > 0.75 || told.has(b)) continue; if (b.kind === 'beam') { told.add(b); s.squat(t, deep, 0.3); s.squat(t + 0.95, 0, 0.3); busy = t + 1.3; } else if (left < 0.6) { told.add(b); s.jump(t, 0.15, 0.09); busy = t + 0.8; } }
    }
  }
  console.log(`crouch held ${hold} s, jump ${jump * 100} cm: ends ${ended}/${runs}, epic ${epic}/${leaps}, off ${q(late).toFixed(0)} ms (95%: ${q(late, 0.95).toFixed(0)}) after he begins to rise, jump read ${after.length}/${epic} after ${q(after).toFixed(0)} ms, misread ${wrong} ${JSON.stringify(why)}, slides out of place ${slides}, dodges ${evaded}, stumbles ${stumbles}`);
}
