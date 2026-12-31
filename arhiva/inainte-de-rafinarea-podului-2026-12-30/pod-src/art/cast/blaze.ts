/**
 * 'blaze': the breath of the great dragon, a breaker of golden fire over the whole road, a little higher than the hero, that rushes at him: shield. The volume is Wave in things-fire.ts; here is its way.
 * On the shield it bursts, parts and runs past him on both sides; without it, it washes round his legs in a moment and never hides him. Behind it the paving glows in cracks and cools.
 * Breathed from above (thrown) it falls as a ball of fire and spreads over the road where it lands. No eyes, no light in anybody's arms, never still.
 */
import { AMBER, clamp, GOLD, hash, HOT, Ink, mix, rnd, smooth, V, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { LANDS } from '../../types.ts';
import { HALF, LONG, Wave } from '../things-fire.ts';
import { Memory, type Frame, type MakeActor, type Thing } from './kit.ts';

/** units a second at which it runs past him; seconds until nothing is left of it; how long the paving glows */
const PAST = 11, GONE = 0.62, COOLS = 2.6, STEP = 1.5, FLAME: Tone = [1, 0.22, 0.03];
interface Mind { seed: number; held: number; z: number; v: number; last: number; mark: number; burst: boolean; came: number }
interface Scorch { x: number; z: number; age: number; size: number; seed: number }
const A = V(), H = V();

const make: MakeActor = async (kit) => {
  /* two can be on the road at once */ const waves = [new Wave(), new Wave()]; for (const w of waves) kit.root.add(w.volume.mesh); let shown = 0;
  const minds = new Memory<Mind>(() => ({ seed: 0, held: 0, z: 0, v: 9, last: 0, mark: 0, burst: false, came: 0 }), (m, o) => { m.seed = hash(o.id, 4); m.held = 0; m.z = m.last = m.mark = o.z; m.v = 9; m.burst = false; m.came = 0; });
  const marks: Scorch[] = Array.from({ length: 30 }, () => ({ x: 0, z: 0, age: 99, size: 1, seed: 0 })); let next = 0;
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), over = o.state === 'passed' || o.state === 'hit', s = o.since, air = o.thrown && o.k < LANDS && !over ? 1 - o.k / LANDS : 0; if (over && s > GONE) return;
    m.came += f.g; const up = f.v.hero.shield || o.state === 'passed' ? 1 : 0; m.held += (up - m.held) * (1 - Math.exp(-f.dt * 22));
    // until the touch where the rules have it; from there on through him at its own speed
    if (!over && o.left > 0) { m.z = o.z - 0.35; if (o.left > 0.05) m.v = Math.max(PAST, (o.z - f.hero.z) / o.left); } else m.z -= f.g * m.v; const rel = m.z - f.hero.z, after = over ? smooth(s, GONE * 0.45, GONE) : 0;
    const wide = air > 0 ? mix(HALF, 0.9, smooth(air, 0, 0.55)) : HALF, lift = air > 0 ? Math.max(0, o.y - 1) : 0, born = clamp(m.came / 0.3); if (shown < waves.length) { waves[shown++].set(m.z, H.copy(f.hero), m.held, Math.max(after, (1 - born) * 0.9), lift, wide, f.t, m.seed); }
    // its light runs before it over the wet road, and stands behind it
    const beat = 0.86 + 0.14 * Math.sin(f.t * 19 + m.seed), k = (1 - after) * born * beat, near = smooth(rel, -3, 0); kit.under.floor(Ink.glow, 0, m.z - 1.6, wide * 3.2, 8.5, AMBER, 0.85 * k * near * (1 - 0.5 * clamp(lift / 3)), 0.15, 0, 0, 0.062); kit.under.floor(Ink.glow, 0, m.z + 1.5, wide * 3, 6, GOLD, 0.6 * k * near, 0.3, 0, 0, 0.064); if (rel > 1) kit.under.spot(Ink.glow, A.set(0, 1.4 + lift, m.z + 2.5), 5.2, AMBER, 0.42 * k * smooth(rel, 1, 5), 0.1);
    // sparks that fly ahead of it
    if (f.g > 0 && !over) for (let n = f.g * 70; n > 0; n--) if (Math.random() < n) kit.bits.one(A.set(rnd(-wide, wide), lift + rnd(0.3, 2.3), m.z + rnd(-0.2, 0.6)), rnd(-1.2, 1.2), rnd(0.5, 4), -rnd(2, 8), Math.random() < 0.4 ? HOT : Math.random() < 0.6 ? GOLD : FLAME, rnd(0.03, 0.075), rnd(0.35, 0.7), 3, 0.8);
    // on the shield: it breaks
    if (!m.burst && rel < 1.2 && up) { m.burst = true; for (let i = 0; i < 34; i++) { const e = i % 2 ? 1 : -1; kit.bits.one(A.set(f.hero.x + e * rnd(0.3, 1), f.hero.y + rnd(0.4, 2), f.hero.z + 1.1), e * rnd(2, 9), rnd(0, 6), f.speed + rnd(-4, 2), i % 3 ? GOLD : HOT, rnd(0.04, 0.1), rnd(0.35, 0.7), 5, 1.2); } }
    // where it has been the paving glows
    if (air === 0 && f.g > 0) while (m.mark > m.z + 1.2) { m.mark -= STEP; if (m.mark > m.z + LONG * 2 || m.mark < f.hero.z - 5) continue; for (let e = -1; e <= 1; e += 2) { const q = marks[next = (next + 1) % marks.length]; q.x = e * rnd(0.8, 2.1); q.z = m.mark + rnd(-0.4, 0.4); q.age = 0; q.size = rnd(2.6, 3.6); q.seed = rnd(0, 40); } }
  };
  return {
    kinds: ['blaze'],
    draw(o, f) { draw(o, f); },
    after(f) { while (shown < waves.length) waves[shown++].off(); shown = 0; for (const q of marks) if (q.age < COOLS) { q.age += f.g; const k = 1 - q.age / COOLS; kit.under.floor(Ink.scar, q.x, q.z, q.size, q.size, GOLD, 0.62 * smooth(k, 0.1, 0.7), q.seed, mix(0.6, 1, k), 1, 0.05); kit.under.floor(Ink.glow, q.x, q.z, q.size * 1.3, q.size * 1.3, AMBER, 0.34 * k * k, 0, 0, 0, 0.055); } minds.sweep(f); },
    reset() { minds.clear(); for (const w of waves) w.off(); shown = 0; for (const q of marks) q.age = 99; },
  };
};
export default make;
