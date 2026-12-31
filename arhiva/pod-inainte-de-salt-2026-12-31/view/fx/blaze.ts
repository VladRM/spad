/**
 * The stolen fire: the blaze of the great dragon on the shield, the burning sword, the swing that takes a whole streak.
 *   held     the wave itself is a thing of the road (src/pod/art/cast); where it meets the shield it becomes the great fire of the terrace (Jet of src/solar): it breaks on the ball of light and goes past him in two streams
 *   caught   the ends of both streams turn round, wind up along the blade ('ignite') and burn there as long as hero.fire says, in single sculpted tongues (tongues.ts); 'cool' = a last wisp
 *   swing    a crescent flies from one to the next at the times of the rules (`cut` every STEP seconds) and opens a ball of fire at each of them
 * Everything goes along with the runner: what is remembered is stored without his way (`ride`), or it would fly into the lens.
 */
import { Group, Vector3, type IUniform, type ShaderMaterial } from 'three';
import { clamp, damp, ease, HUE, lerp, RAD, rnd } from '../../../comun/fx/glsl.ts';
import type { Sparks } from '../../../comun/fx/sparks.ts';
import { Halos } from '../../../solar/view/fx/blast.ts';
import { Jet } from '../../../solar/view/fx/breath.ts';
import type { RoadHeroRig } from '../../look.ts';
import type { RoadView, Thing } from '../../types.ts';
import { FLAME } from './flame-look.ts';
import { Fan } from './flames.ts';
import { Tongues } from './tongues.ts';

/** Seconds between two of a streak; metres from which the streams come; seconds the shield holds them. */
const STEP = 0.09, FAR = 7.5, HOLD = 0.27, MOST = 9;
export class Blaze {
  readonly root = new Group(); /** 0..1: fire breaks on the shield now; the sword burns; a burning swing is on its way */ held = 0; burn = 0; swing = 0;
  private readonly jet = new Jet(); private readonly fan = new Fan(); /** all single flames: on the blade, behind the crescent, the bursts */ private readonly tongues: Tongues; private readonly halos = new Halos(14);
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly c = new Vector3(); private readonly d = new Vector3(); private readonly side = new Vector3(); private readonly mouth = new Vector3();
  private age = 9; private climb = 9; private lit = false; private owed = 0; private lick = 0;
  /** The streak: who, where he was seen last. */ private readonly who = new Int32Array(MOST); private readonly at = Array.from({ length: MOST }, () => new Vector3()); private n = 0; private t = 9; private turn = 0; private first = true; private readonly from = new Vector3(); private readonly now = new Vector3(); private scorch = 0;
  constructor(private readonly time: IUniform<number>, private readonly sparks: Sparks) {
    this.tongues = new Tongues(time);
    // the breath of the road in the same clear layers
    const j = this.jet.volume.mesh.material as ShaderMaterial; j.fragmentShader = j.fragmentShader.replace('void main()', `${FLAME} void main()`).replace('vec3 c = fire(sum > 0. ? heat / sum : 0.);', 'float H1 = sum > 0. ? heat / sum : 0.; vec3 c = flame(clamp(H1 * 1.12, 0., 1.));')
      // only its large lumps bend it, and no grain in its edges
      .replace('fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))', '(.35 + .3 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))))').replace('1.6 * (m - .5) * smoothstep(.2, 1.4, s)', '.5 * (m - .5) * smoothstep(.2, 1.4, s)').replace('1.5 * (n.g - .5) + 1.1 * (m - .5) + .5 * smoothstep(2.6', '1.1 * (n.g - .5) + .3 * (m - .5) + .5 * smoothstep(2.6').replace('1.1 * (texture(lumps, vec3(o * .55', '.4 * (texture(lumps, vec3(o * .55');
    this.root.add(this.jet.volume.mesh, this.jet.embers, this.fan.line, this.fan.mesh, this.tongues.mesh, this.halos.mesh);
  }
  reset() { this.jet.off(); this.fan.clear(); this.tongues.clear(); this.halos.begin(); this.halos.end(); this.held = this.burn = this.swing = this.scorch = 0; this.age = this.climb = this.t = 9; this.lit = false; }
  warm() { for (const o of this.root.children) o.visible = true; }

  /** The sword has caught it. */
  ignite() { this.climb = 0; }
  cool(hero: RoadHeroRig, speed: number) { const a = this.a, s = this.sparks; for (let i = 0; i < 9; i++) { a.lerpVectors(hero.hilt, hero.tip, (i + rnd()) / 9); s.one(a.x, a.y, a.z, rnd(-0.4, 0.4), rnd(0.8, 1.6), speed * 0.8, rnd(0.5, 0.9), HUE.smoke, 0.2, 0, 1, -0.6); s.one(a.x, a.y, a.z, rnd(-1.5, 1.5), rnd(0.5, 2.5), speed + rnd(-1, 1), 0.45, HUE.gold, 0.04, 0.03, 0, 4); } }
  /** The first of a streak is struck with the burning sword: the crescent is on its way to all of them. */
  launch(first: Thing, of: number, degrees: number, v: RoadView) {
    this.n = 0; for (const o of v.things) if (this.n < Math.min(of, MOST) && o.kind === 'pup' && (o.id === first.id || o.group === first.group && o.state !== 'passed' && !(o.state === 'cut' && o.since > 0.06))) { this.who[this.n] = o.id; this.at[this.n++].set(o.x, o.y, o.z); }
    for (let i = 1; i < this.n; i++) for (let j = i; j > 0 && this.at[j].z < this.at[j - 1].z; j--) { const w = this.who[j]; this.who[j] = this.who[j - 1]; this.who[j - 1] = w; const p = this.at[j]; this.at[j] = this.at[j - 1]; this.at[j - 1] = p; }
    this.t = 0; this.first = true; this.turn = degrees * RAD; if (Math.cos(this.turn) < 0) this.turn += Math.PI; this.turn = Math.atan2(Math.sin(this.turn), Math.cos(this.turn)) * 0.42; this.from.set(v.hero.x, 1.1, v.hero.z + 0.7);
  }
  pop(p: Vector3, size: number, along: number) { this.tongues.burst(p, size, along); const s = this.sparks; for (let i = 0; i < 12; i++) { const a = rnd(Math.PI * 2), q = rnd(2.5, 6.5); s.one(p.x, p.y, p.z, Math.cos(a) * q, Math.sin(a) * q + 1, along + rnd(-2, 5), rnd(0.3, 0.55), i % 3 ? HUE.gold : HUE.cream, 0.045, 0.026, 0, 8); } }

  update(v: RoadView, hero: RoadHeroRig, ride: number, ahead: number, dt: number) {
    const h = v.hero, t = this.time.value, P = hero.root.position, s = this.sparks, flick = 0.92 + 0.08 * Math.sin(t * 47); this.halos.begin(); this.tongues.frame(ride, h.speed); this.tongues.blade(hero.hilt, hero.tip, dt);
    // ── on the shield
    if (this.age > 1.2 && h.shield) for (const o of v.things) if (o.kind === 'blaze' && o.left < 0.13 && o.left > -0.15 && o.state !== 'hit') this.age = 0;
    this.age += dt; if (this.age < 1.2) {
      const front = FAR - 2.6 + this.age * 26, tail = Math.max(-1, (this.age - HOLD) * 24); this.mouth.set(P.x * 0.6, 1.5, P.z + FAR); this.jet.set(this.mouth, 0, -1, FAR, 3, 1.05, front, tail, P, true, true, t, dt); const on = this.held = clamp((front - FAR + 1.2) / 1.2) * clamp(1 - (tail - FAR + 1.5) / 2);
      if (on > 0) {
        const g = this.a.set(P.x, P.y + 1.1, P.z + 1.25); this.halos.add(g, 1.5 * flick, 0.6 * on, 0.95); this.owed += dt * 110 * on; while (this.owed > 1) { this.owed--; const e = rnd() < 0.5 ? -1 : 1; s.one(g.x + e * rnd(0.2, 0.7), g.y + rnd(-0.6, 0.6), g.z, e * rnd(3, 8), rnd(-0.5, 4.5), h.speed - rnd(1, 6), rnd(0.25, 0.5), rnd() < 0.25 ? HUE.ice : HUE.gold, 0.045, 0.03, 0, 7); }
      }
    } else { this.held = 0; this.jet.off(); }
    // ── up the blade: four ribbons come in from where the streams have gone, wind round it and are gone at its tip
    const { hilt, tip } = hero, lit = h.fire > 0 && h.act !== 'special'; if (this.climb < 0.6) {
      this.climb += dt; const k = clamp(this.climb / 0.52); this.side.copy(tip).sub(hilt).normalize(); this.c.set(this.side.y, -this.side.x, 0.3).cross(this.side).normalize(); this.d.crossVectors(this.side, this.c); const up = clamp((k - 0.35) / 0.65), wide = lerp(1.0, 0.13, ease(k * 1.25)), come = ease(k / 0.42);
      for (let i = 0; i < 4; i++) { const e = i % 2 ? 1 : -1, w = i * Math.PI / 2 + k * 13; this.b.lerpVectors(hilt, tip, up * (0.98 - 0.08 * i)).addScaledVector(this.c, Math.cos(w) * wide).addScaledVector(this.d, Math.sin(w) * wide); this.a.set(P.x + e * (2.3 - 0.4 * (i >> 1)), 0.8 + 0.7 * (i >> 1), P.z - 0.2 - 0.5 * (i >> 1)).lerp(this.b, come); this.halos.add(this.a, 0.55, 0.65 * (1 - 0.5 * up), 0.85); }
    }
    // ── it burns: weaker in the last moments, with a flutter that says so
    const low = clamp(h.fire * 5), strong = (0.62 + 0.38 * low) * (low < 1 ? 0.88 + 0.12 * Math.sin(t * 34) : 1); this.burn = damp(this.burn, lit && this.climb > 0.24 ? strong : 0, lit ? 14 : 12, dt); if (this.burn < 0.02) this.burn = 0;
    if (this.burn > 0.1) {
      const p = this.burn; this.a.lerpVectors(hilt, tip, 0.55); this.halos.add(this.a, 1.05, 0.30 * p * flick, 0.7);
      // tongues grow out of the whole blade and stay on it; they lick up, and back from its way
      for (this.lick += dt * 105 * p; this.lick > 1; this.lick--) { const y = rnd(0.06, 1); this.tongues.onBlade(y, rnd(-0.15, 0.15), rnd(0.5, 1), rnd(-0.9, -0.3), (0.36 - 0.17 * y) * rnd(0.8, 1.2) * (0.6 + 0.4 * p), rnd(0.22, 0.34), 1.3); }
      this.owed += dt * 26 * p; while (this.owed > 1) { this.owed--; this.a.lerpVectors(hilt, tip, rnd(0.2, 1)); s.one(this.a.x, this.a.y, this.a.z, rnd(-0.6, 0.6), rnd(0.8, 2.4), h.speed * rnd(0.45, 0.8), rnd(0.3, 0.6), rnd() < 0.3 ? HUE.cream : HUE.gold, 0.035, 0.028, 0, -1.5); }
    }
    // ── the swing down the road
    if (this.t < 3) {
      this.t += dt; const n = this.n, x = this.t / STEP; for (let i = 0; i < n; i++) for (const o of v.things) if (o.id === this.who[i] && o.state !== 'cut') this.at[i].set(o.x, o.y, o.z);
      this.from.z = Math.max(this.from.z, h.z + 0.35); /* he runs over it: behind him it is out */ const i = Math.floor(x), end = n - 1, gone = clamp((x - end) / 2.2); if (n && gone < 1) {
        if (x < 1 && n > 0) { const z = this.at[0].z; this.now.set(lerp(this.from.x, this.at[0].x, 0.4 * x), 1.15, lerp(Math.min(this.from.z, z), n > 1 ? this.at[1].z : z + 5, x)); } else if (i < end) this.now.lerpVectors(this.at[i], this.at[i + 1], x - i).setX(lerp(this.at[i].x, this.at[i + 1].x, ease(x - i)) * 0.4); else { this.now.copy(this.at[end]); this.now.x *= 0.4; this.now.z += (x - end) * 4.5; }
        this.now.y = 1.2; this.fan.set(this.now, this.from, this.turn, 1 - ease(gone), this.first, t); this.first = false; this.halos.add(this.now, 2.2, 0.5 * (1 - gone), 0.7); this.scorch = 1; this.owed += dt * 60; while (this.owed > 1) { this.owed--; s.one(this.now.x + rnd(-2, 2), rnd(0.7, 1.8), this.now.z - rnd(0, 2), rnd(-1.5, 1.5), rnd(0.5, 3.5), h.speed * 0.6 + rnd(4), rnd(0.35, 0.7), rnd() < 0.3 ? HUE.cream : HUE.gold, 0.05, 0.03, 0, 3); }
      } else { this.fan.hide(); this.scorch = damp(this.scorch, 0, 5, dt); if (this.scorch < 0.03) this.scorch = 0; }
      this.swing = gone < 1 ? 1 : 0; this.fan.burn(this.scorch, t);
    } else { this.swing = 0; if (this.scorch) { this.scorch = 0; this.fan.burn(0, t); } }
    this.tongues.flush(); this.halos.end();
  }
}
