/**
 * The stolen copper pot the thief throws (nodes `pot`, `lid` of blender/cast_centipede.py): fat, tumbling, upright again at every bounce, where it squashes and claps its lid.
 * sim.ts moves it. Once it is over (lifted shield, his helmet, stepped aside) it flies on by itself: back onto the thief's head as a hat, or rolling away.
 */
import { Quaternion } from 'three';
import { BOUNCE } from '../../types.ts';
import { clamp, mix, COPPER, DUST, GOLD, HOT, type Tone } from '../things-ink.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { POT, WHEN } from '../thief-acts.ts';
import { CROWN } from '../thief.ts';

/** how long it flies back to the thief, how long it stays on him */
const FLY = 0.75, HAT = 1.1;
/** Deepens the pale peach of rim and haze to copper. */
const SKIN: Tone = [1.06, 0.74, 0.56];
const X = V(1, 0, 0), Z = V(0, 0, 1), P = V(), G = V(), L = V(), Q = new Quaternion(), QB = new Quaternion();
interface Mine { from: number; hit: number; taken: boolean }
/** One that no longer belongs to the rules: `z` is from the hero. */
interface Loose { on: boolean; back: boolean; age: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number }

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-centipede');
  const pot = kit.shape(model, 'pot', 8, true), lid = kit.shape(model, 'lid', 8);
  const mem = new Memory<Mine>(() => ({ from: 0, hit: -1, taken: false }), (m, o) => { m.from = o.k; m.hit = -1; m.taken = false; });
  const loose: Loose[] = Array.from({ length: 4 }, () => ({ on: false, back: false, age: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0 })); let next = 0;
  // the rules may say 'evaded with the shield' when it is already down again
  let shielded = -9;

  /** The pot at `p`: `squash` 1..0 after a knock, `clap` = how far the lid has jumped. */
  function put(p: typeof P, q: Quaternion, size: number, squash: number, clap: number) {
    const wide = size * (1 + 0.3 * squash), tall = size * (1 - 0.36 * squash), i = pot.put(p, q, wide, tall); pot.light(i, 0, 0, 0.6); /* copper stays copper, also when it is squashed and shows its bright rim */ pot.color(i, SKIN, 1 - 0.22 * squash);
    L.set(0, 0.25 * tall + clap * size, 0).applyQuaternion(q).add(p); QB.copy(q).multiply(Q2.setFromAxisAngle(Z, clap * 2.4)); lid.color(lid.put(L, QB, wide, size), SKIN, 0.92 - 0.16 * squash);
  }
  const Q2 = new Quaternion();
  /** A knock on the ground: dust to both sides and a few copper sparks. */
  function knock(x: number, z: number, on: number, size = 1) {
    for (const s of [-1, 1]) for (let i = 0; i < (size > 1.5 ? 2 : 1); i++) { P.set(x + s * 0.25 * size, 0.12, z - i * 0.2); kit.bits.puff(P, s * (1.6 + i) * Math.min(1.5, size), 0.6 + i * 0.5, on, DUST, 0.44 * Math.min(1.7, size), 0.55); }
    P.set(x, 0.1, z); kit.bits.burst(P, 11, [HOT, GOLD, COPPER], 4.5, 2.6, on, 0.055, 0.4);
  }
  function free(o: Thing, f: Frame, back: boolean) {
    const u = loose[next = (next + 1) % loose.length]; u.on = true; u.back = back; u.age = 0; u.x = o.x; u.y = Math.max(0.3, o.y); u.z = o.z - f.hero.z; u.turn = 0;
    return u;
  }

  return {
    kinds: ['loot'],
    draw(o, f) {
      const m = mem.of(o, f); if (m.taken) return;
      // while he still holds it, it is his to draw
      if (o.since < WHEN.there && o.state === 'coming' && f.v.things.some((x) => x.kind === 'thief' && x.mood !== 'down')) { m.from = o.k; return; }
      if (o.state === 'passed' || o.state === 'hit') {
        m.taken = true; const shield = o.state === 'passed' && (f.v.hero.shield || f.clock - shielded < 0.5), u = free(o, f, shield);
        if (shield) { u.z = Math.max(u.z, 0.55); u.y = 1.05; u.spin = 17; P.set(u.x, u.y, f.hero.z + u.z); kit.bits.burst(P, 16, [HOT, GOLD, COPPER], 5, 1.5, f.speed, 0.05, 0.35); }
        else if (o.state === 'hit') { const s = o.id % 2 ? 1 : -1; u.z = 0.35; u.y = 1.55; u.vx = s * 2.6; u.vy = 3.6; u.vz = f.speed * 0.8; u.spin = 13; P.set(u.x, u.y, f.hero.z + u.z); kit.bits.burst(P, 12, [HOT, GOLD, COPPER], 4, 2, f.speed, 0.05, 0.35); }
        else { u.vx = 0; u.vy = 2.2; u.vz = -1.5; u.spin = -11; }
        return;
      }
      // it only rocks: turning over it would be a ball, upright it is a pot with a lid that claps
      const [a, b] = BOUNCE, k = o.k, lo = k < a ? m.from : k < b ? a : b, hi = k < a ? Math.max(a, m.from + 0.05) : k < b ? b : 1.02, w = clamp((k - lo) / (hi - lo)), turn = -Math.sin(w * Math.PI * 2) * 0.42 * (1 - 0.4 * w);
      const bounced = k >= b ? 2 : k >= a ? 1 : 0; if (bounced !== Math.max(0, m.hit)) { m.hit = bounced; knock(o.x, o.z, f.speed * 0.2, bounced === 1 ? 2 : 1.3); }
      // squash by how near the ground it is, on its way down and up
      const near = Math.min(Math.abs(k - a), Math.abs(k - b)), squash = clamp(1 - near / 0.045) * (Math.abs(k - a) < 0.1 ? 1.35 : 1), since = k >= b ? k - b : k >= a ? k - a : 9, clap = since < 0.09 ? Math.sin(since / 0.09 * Math.PI) * 0.3 : 0;
      // a little larger while it is far, so that it is not a speck
      const size = POT.size(o.z - f.hero.z), far = clamp((size - 1.3) / 2.9);
      P.set(o.x, Math.max(o.y + POT.lift(k, a, b), 0.29 * size * (1 - 0.36 * squash)), o.z); Q.setFromAxisAngle(X, turn).multiply(Q2.setFromAxisAngle(Z, Math.sin(w * Math.PI * 2) * 0.45));
      kit.shade(P.x, P.z, 0.3 * size, 0.3 * size, P.y - 0.3, 0.7); G.copy(P); if (far > 0) kit.hush(P, 0.42 * size, 0.42 * size, far, 0.55); put(P, Q, size, squash, clap);
      // the lantern in his other hand lights the side that is turned to him
      let to: Thing | undefined; for (const x of f.v.things) if (x.kind === 'thief') to = x;
      if (to && far > 0) { const s = Math.sign(to.x - G.x) || 1; for (let i = 0; i < 3; i++) { P.set(G.x + s * 0.27 * size * Math.cos(i * 0.6 - 0.2), G.y + 0.27 * size * Math.sin(i * 0.6 - 0.2), G.z - 0.2 * size); kit.shine(P, 0.17 * size, HOT, 0.32 * far); } }
    },
    onEvent(e, _o, f) { if (e.type === 'evade' && e.ask === 'shield') shielded = f.clock; },
    after(f) {
      mem.sweep(f);
      for (const u of loose) {
        if (!u.on) continue; u.age += f.g; let thief: Thing | undefined; for (const x of f.v.things) if (x.kind === 'thief') thief = x;
        if (u.back) {
          // onto the crown of his head, wherever he is drawn now
          let tx = u.x, ty = 0.3, tz = 6, size = 1; if (thief && CROWN.live) { size = CROWN.size; tx = CROWN.at.x; ty = CROWN.at.y; tz = CROWN.at.z - f.hero.z; } else thief = undefined;
          const w = clamp(u.age / FLY), squash = u.age > FLY ? clamp(1 - (u.age - FLY) / 0.25) : 0;
          if (u.age < FLY) { P.set(mix(u.x, tx, w), mix(u.y, ty, w) + Math.sin(w * Math.PI) * 2.6, f.hero.z + mix(u.z, tz, w)); Q.setFromAxisAngle(X, w * Math.PI * 3); put(P, Q, mix(1, size * 0.95, w), 0, Math.sin(w * Math.PI) * 0.1); continue; }
          if (thief && u.age < FLY + HAT) { // upside down over his eyes, rocking
            P.set(tx, ty, f.hero.z + tz); Q.copy(CROWN.turn).multiply(Q2.setFromAxisAngle(X, Math.PI)).multiply(Q2.setFromAxisAngle(Z, Math.sin(u.age * 9) * 0.16 * (1 + squash))); put(P, Q, size * 0.95, squash, 0); continue;
          }
          u.back = false; u.x = tx; u.y = ty; u.z = tz; u.vx = (tx < 0 ? -1 : 1) * 1.8; u.vy = 3; u.vz = thief ? f.speed * 0.7 : 0; u.spin = 9; u.turn = Math.PI; u.age = 0;
        }
        u.vy -= 14 * f.g; u.x += u.vx * f.g; u.y += u.vy * f.g; u.z += (u.vz - f.speed) * f.g; u.turn += u.spin * f.g;
        if (u.y < 0.29 && u.vy < 0) { u.y = 0.29; if (u.vy < -2) knock(u.x, f.hero.z + u.z, f.speed * 0.3); u.vy *= -0.45; u.vz *= 0.75; u.spin *= 0.8; }
        if (u.z < -9 || u.age > 2.4 || Math.abs(u.x) > 5) { u.on = false; continue; }
        P.set(u.x, u.y, f.hero.z + u.z); Q.setFromAxisAngle(X, u.turn).multiply(Q2.setFromAxisAngle(Z, u.vx * 0.25)); kit.shade(P.x, P.z, 0.3, 0.3, u.y - 0.3, 0.6); put(P, Q, 1, 0, u.vy > 1.5 ? 0.08 : 0);
      }
    },
    reset() { shielded = -9; mem.clear(); for (const u of loose) u.on = false; },
  };
};
export default make;
