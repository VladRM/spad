/**
 * Everything of light and air round the flight that belongs to nobody else: the lights to collect, the mark of the aim, the flying cuts and the trail of the blade, the ray, the wind, and what is seen where something is hit.
 * One clear shape for each event, a quarter of a second, a few sparks: strong but short. Light blue is his and what he may take; warm light only where he is hurt.
 *   fx-gems   lights, mark      fx-cuts   crescents, blade      fx-hits   hit, bloom, guard      fx-ray      fx-wind
 * Chapter 2, the tower (`tower` below; nothing of it is seen before):
 *   fx-gale   the wind of the fall, diamonds of the rise      fx-hoop   rings of a clean hole, crown of water      fx-ribbon   bands from the blade to the jaws, ribbons of the rise, threads from the wings      fx-works   fireworks      fx-stones   slabs of a broken floor
 * Things that happen beside him are carried along with him (he flies 26 units in a second), things that hang in the air stay where they are.
 */
import { Group, Vector3 } from 'three';
import { clamp, HUE, rnd } from '../../comun/fx/glsl.ts';
import type { TownUniforms } from '../../pod/art/town-look.ts';
import { Swirl } from '../../pod/view/fx/impact.ts';
import { RAY } from '../tuning.ts';
import type { Ball, FlightEvent, FlightView } from '../types.ts';
import { seen } from '../art/flock-fall.ts';
import { Crescents, Swoosh } from './fx-cuts.ts';
import { Gale } from './fx-gale.ts';
import { Gems, Mark } from './fx-gems.ts';
import { Hits } from './fx-hits.ts';
import { Crown, Hoops } from './fx-hoop.ts';
import { Ray } from './fx-ray.ts';
import { Ribbons, Slings, Tips } from './fx-ribbon.ts';
import { Stones } from './fx-stones.ts';
import { Wind } from './fx-wind.ts';
import { Works } from './fx-works.ts';
import { LIFT, type Air, type Part } from './part.ts';

const P = new Vector3(), A = new Vector3(), W = new Vector3(), DARK = HUE.blue.clone().multiplyScalar(0.45), RUST = HUE.deep.clone().multiplyScalar(0.55);
export class Fx implements Part {
  readonly root = new Group(); private readonly time = { value: 0 }; private readonly gems = new Gems(this.time); private readonly mark = new Mark(); private readonly cuts = new Crescents(this.time); private readonly blade = new Swoosh(); private readonly hits = new Hits(this.time); private readonly beam = new Ray(this.time); private readonly swirl = new Swirl(); private readonly wind = new Wind();
  private readonly gale = new Gale(); private readonly hoops = new Hoops(this.time); private readonly crown = new Crown(this.time); private readonly slings = new Slings(); private readonly ribbons = new Ribbons(this.time); private readonly tips = new Tips(); private readonly works = new Works(this.time); private readonly stones = new Stones(); /** when the jaws were last round the sun: the last blow comes when they have already let go */ private jaws = -9; private last = 0;
  private ray = 0; private rayT = 0; private gather = 0; private stop = 60; private hitting = false; private boss = false; private lift = 0; /** the balls that were close to him in the last picture: one that is gone has been caught, if the shield was up */ private readonly close: { id: number; x: number; y: number; z: number; on: boolean }[] = Array.from({ length: 6 }, () => ({ id: -1, x: 0, y: 0, z: 0, on: false })); private hurtNow = false;
  constructor(s: TownUniforms) { void s; this.root.name = 'fx'; this.root.add(this.gems.mesh, this.mark.mesh, this.cuts.mesh, this.blade.mesh, this.hits.mesh, this.beam.tube, this.beam.rings, this.swirl.mesh, this.wind.mesh, this.gale.mesh, this.hoops.mesh, this.crown.mesh, this.slings.mesh, this.ribbons.mesh, this.tips.mesh, this.works.mesh, this.stones.mesh); }

  /** Sparks from a place that is carried along. */
  private spray(a: Air, p: Vector3, n: number, speed: number, c = HUE.ice, on = 0, size = 0.055, life = 0.45, fall = 6) { for (let i = 0; i < n; i++) { const w = rnd(Math.PI * 2), h = rnd(-1, 1), s = Math.sqrt(1 - h * h), k = speed * rnd(0.35, 1.15); a.sparks.one(p.x, p.y, p.z, Math.cos(w) * s * k, h * k + 0.2 * speed, Math.sin(w) * s * k * 0.6 + on * 2.2, life * rnd(0.6, 1.2), c, size * rnd(0.7, 1.3), 0.02, 0, fall); } }
  private flakes(a: Air, p: Vector3, n: number, speed: number, c = HUE.ice, on = 0, size = 0.08) { for (let i = 0; i < n; i++) a.sparks.one(p.x, p.y, p.z, rnd(-speed, speed), rnd(-0.3, 1) * speed, rnd(-0.4, 0.4) * speed + on * 1.1, rnd(0.4, 0.8), c, size * rnd(0.6, 1.4), 0, 2, 7); }

  /** What happens only in the tower; true = nothing more is to be done for it. */
  private tower(e: FlightEvent, v: FlightView, a: Air): boolean {
    const f = v.flyer, on = f.speed, h = this.hits; if (v.gulp || v.dragon.act === 'gulp') this.jaws = a.t; const jaws = a.t - this.jaws < 0.5; switch (e.type) {
      // the joy of it: a ring opens round him and rushes back past the eye, the air tears, threads from the wings
      case 'clean': { const k = Math.min(3, e.row); P.copy(a.hero.chest); P.y -= 0.3; if (!jaws) this.hoops.open(P, 0.9, 7.5 + k, 2.5, -4.6, 0.46, on, HUE.ice, 1, 3 + k); if (k > 1 && !jaws) this.hoops.open(P, 0.7, 7 + k, 3.5, -4.6, 0.46, on, HUE.white, 0.8, 2.5, 0.09); if (k > 2 && !jaws) this.hoops.open(P, 0.6, 7 + k, 4.5, -4.6, 0.46, on, HUE.ice, 0.8, 2.5, 0.18); this.gale.burst(0.7 + 0.2 * k); this.tips.glow(0.9 + 0.3 * k); for (let i = 0; i < 8 + 4 * k; i++) { const w = rnd(Math.PI * 2), x = Math.cos(w), y = Math.sin(w); a.sparks.one(P.x + x * 2, P.y + y * 2, P.z + rnd(0, 3), x * rnd(6, 12), y * rnd(6, 12), on * 0.6, rnd(0.3, 0.55), HUE.ice, 0.05, 0.03, 0, 0); } return true; }
      case 'join': for (const m of v.mates) if (m.id === e.id) { seen(m, P); h.bloom(P, 0.95, HUE.ice, DARK, 0.5, on); this.spray(a, P, 6, 3, HUE.ice, on * 0.5, 0.05, 0.5, 2); } return true;
      case 'crash': P.copy(a.hero.chest); P.z += 1.2; this.stones.fly(P); h.hit(P, 20, 4.2, HUE.gold, RUST, 0.36, on); this.hoops.open(P, 0.8, 7, 1, -4.6, 0.42, on, HUE.gold, 0.8, 2.5); for (let i = 0; i < 20; i++) { const w = i / 20 * Math.PI * 2 + rnd(0.3), x = Math.cos(w), y = Math.sin(w), k = rnd(4, 9); a.sparks.one(P.x + x * 1.8, P.y + y * 1.6, P.z + rnd(0, 3), x * k, y * k, on * 1.5, rnd(0.45, 0.8), i % 3 ? HUE.dust : HUE.glass, rnd(1.5, 2.6), 0, 1, 0); } this.spray(a, P, 14, 13, HUE.gold, on * 0.5); return true;
      case 'hurt': this.hurtNow = true; if (e.by !== 'block') return false; /* the crash has shown it */ a.flash = Math.max(a.flash, 0.3); return true;
      case 'struck': if (!jaws || e.by === 'ball') return false; this.front(a, P); P.x += rnd(-0.7, 0.7); P.y += rnd(-0.6, 0.6); h.hit(P, e.by === 'ray' ? rnd(360) : f.degrees, 0.95, HUE.ice, DARK, 0.22, on); this.spray(a, P, 4, 12, HUE.ice, on * 0.45); return true;
      // each blow on the jaws is greater than the last
      case 'jaw': { const k = clamp(1 - e.needs / 4); this.front(a, P); h.star(P, 1.2 + 0.5 * k, HUE.ice, DARK, 0.2, on); /* the ring round the jaws answers (ui/hud.ts): no second one here */ this.spray(a, P, 12 + 10 * k, 14, HUE.ice, on * 0.45, 0.07); return true; }
      case 'freed': this.front(a, P); h.bloom(P, 4.2, HUE.ice, DARK, 0.45, on); h.star(P, 3.0, HUE.ice, DARK, 0.24, on); this.hoops.open(P, 0.8, 9, 0, -7, 0.55, on, HUE.ice, 1, 3); this.gale.burst(0.8); this.spray(a, P, 34, 18, HUE.ice, on * 0.45, 0.09, 0.6); this.flakes(a, P, 14, 11, HUE.gold, on, 0.14); return true;
      case 'splash': this.crown.rise(a.hero.chest.x, a.hero.chest.y - 0.4); P.copy(a.hero.chest); P.z += 5; for (let i = 0; i < 46; i++) { const w = rnd(Math.PI * 2), k = rnd(5, 17), x = Math.cos(w), y = Math.sin(w); a.sparks.one(P.x + x * rnd(1.5, 4), P.y + y * rnd(1.5, 4), P.z + rnd(-4, 3), x * k, y * k, on * 1.6 - rnd(0, 14), rnd(0.6, 1.3), i % 5 ? HUE.ice : HUE.glass, rnd(0.07, 0.15), 0.02, i % 2 ? 0 : 3, 0, rnd(0, 0.35)); } return true;
      case 'scene': return e.what === 'caught';
      // a crescent flies up, and where it arrives it opens
      case 'firework': { P.set(e.x, e.y + LIFT, e.z); const c = a.camera.position; /* large and near, beside the sword, not behind his back */ P.z = f.z + 14; W.lerpVectors(a.hero.hilt, a.hero.tip, 0.7); const x = clamp(P.x - c.x, -8, 8), y = clamp(P.y - c.y + 2, 3, 7); P.x = c.x + (this.last++ % 2 ? 1 : -1) * Math.max(5.5, Math.abs(x)); P.y = c.y + y; this.slings.send(W, f.z, P, f.degrees, 0.26); P.z += on * 0.26; this.works.open(P, on * 0.93, 9, 0.24); return true; }
    } return false;
  }
  /** Before the jaws, on our side of the sun. */
  private front(a: Air, o: Vector3) { o.copy(a.sun.at); o.z -= a.sun.r + 0.4; if (a.dragon.shown) { W.copy(a.dragon.mouth).sub(a.sun.at); const l = W.length(); if (l > 0.01) o.addScaledVector(W, Math.min(0.4, a.sun.r * 0.5 / l)); } }

  onEvent(e: FlightEvent, v: FlightView, a: Air) {
    const f = v.flyer, on = f.speed, h = this.hits; this.time.value = a.t; if (v.chapter === 2 && this.tower(e, v, a)) return;
    switch (e.type) {
      case 'retry': this.reset(); break;
      case 'cage': for (const c of v.cages) if (c.id === e.id) { P.set(c.x, c.y + LIFT, c.z); h.hit(P, f.degrees, 2.6, HUE.ice, DARK, 0.34, 6); this.spray(a, P, 14, 11, HUE.ice, 6); this.flakes(a, P, 8, 6, HUE.gold, 6, 0.09); } break;
      // the blade has been drawn back within one picture: its trail begins here
      case 'slash': this.blade.clear(); break;
      case 'join': for (const m of v.mates) if (m.id === e.id) { P.set(m.x + (m.slot % 2 ? 1.6 : -1.6), m.y + LIFT - 0.8, m.z * 0.35 + f.z * 0.65 - 0.4); h.bloom(P, 0.95, HUE.ice, DARK, 0.5, on); this.spray(a, P, 6, 3, HUE.ice, on * 0.5, 0.05, 0.5, 2); } break;
      case 'return': for (const b of v.balls) if (b.id === e.id) { P.set(b.x, b.y + LIFT, b.z); h.hit(P, f.degrees, 2.7, HUE.ice, DARK, 0.32, on); this.spray(a, P, 14, 12, HUE.ice, on * 0.5); this.spray(a, P, 8, 9, HUE.gold, on * 0.5); a.shake(0.3); } break;
      case 'struck': P.set(e.x, e.y + LIFT, e.z - 1.4); if (e.by === 'ray') { P.x += rnd(-0.8, 0.8); P.y += rnd(-0.6, 0.6); } h.hit(P, e.by === 'ray' ? rnd(360) : f.degrees, e.by === 'ball' ? 3.8 : e.by === 'ray' ? 2.2 : 2.4, HUE.ice, DARK, 0.3, on); this.spray(a, P, e.by === 'ball' ? 20 : 8, 12, HUE.ice, on * 0.45); if (e.by === 'ball') this.spray(a, P, 12, 10, HUE.gold, on * 0.45); break;
      case 'chain': { const c = v.chains[e.id]; if (!c) break; P.set(c.x, c.y + LIFT, c.z - 0.5); h.hit(P, f.degrees, e.hp ? 2.8 : 4.2, HUE.ice, DARK, e.hp ? 0.3 : 0.4, on); if (!e.hp) h.bloom(P, 3.2, HUE.ice, DARK, 0.5, on); this.spray(a, P, e.hp ? 12 : 26, 13, HUE.ice, on * 0.45); this.spray(a, P, e.hp ? 6 : 14, 10, HUE.gold, on * 0.45); if (!e.hp) { this.flakes(a, P, 10, 7, HUE.gold, on, 0.12); a.flash = Math.max(a.flash, 0.4); } break; }
      case 'spark': P.lerpVectors(a.hero.hilt, a.hero.tip, 0.7); h.bloom(P, 0.3 + 0.02 * Math.min(8, e.row), HUE.ice, DARK, 0.24, on); a.sparks.one(P.x, P.y, P.z, rnd(-2, 2), rnd(1, 3), on * 1.5, 0.35, HUE.ice, 0.09, 0, 3, 0); break;
      case 'near': { let x = 0, y = 0; for (const b of v.blocks) if (b.id === e.id) { const gate = b.kind === 'arch', dx = f.x - b.x, dy = f.y - b.y; if (gate) { if (b.hx - Math.abs(dx) < b.hy - Math.abs(dy)) x = Math.sign(dx) || 1; else y = Math.sign(dy) || 1; } else if (Math.abs(dx) - b.hx > Math.abs(dy) - b.hy) x = -Math.sign(dx); else y = -Math.sign(dy); } if (!x && !y) x = 1; if (v.chapter === 2) this.gale.burst(0.45); else this.wind.gust(x, y); P.copy(a.hero.chest); P.x += x * 2.4; P.y += y * 1.4; for (let i = 0; i < 5; i++) a.sparks.one(P.x + rnd(-0.4, 0.4), P.y + rnd(-1, 1), P.z + rnd(0, 6), -x * rnd(0.5, 2), rnd(-0.5, 0.5), rnd(-6, 2), 0.4, HUE.white, 0.045, 0.05, 0, 0); break; }
      case 'bump': P.copy(a.hero.chest); { let x = 0; for (const b of v.blocks) if (b.id === e.id) x = clamp((b.x - f.x) / 2, -1, 1); P.x += x * 1.3; } P.y -= 0.2; P.z += 0.9; h.hit(P, 90, 1.7, HUE.cream, RUST, 0.28, on); this.spray(a, P, 12, 8, HUE.gold, on * 0.4); break;
      case 'hurt': this.hurtNow = true; P.copy(a.hero.chest); P.z += 0.7; h.hit(P, 35, 3.0, HUE.gold, RUST, 0.36, on); h.hit(P, -50, 2.0, HUE.cream, RUST, 0.26, on); this.spray(a, P, 18, 10, HUE.gold, on * 0.45); this.flakes(a, P, 12, 6, HUE.ice, on, 0.1); a.flash = Math.max(a.flash, 0.3); break;
      case 'ready': this.swirl.gain(1); P.copy(a.hero.tip); h.bloom(P, 1.2, HUE.ice, DARK, 0.5, on); break;
      case 'ray': if (e.on) { P.copy(a.hero.tip); h.bloom(P, 1.5, HUE.ice, DARK, 0.36, on); this.spray(a, P, 18, 9, HUE.ice, on * 0.6); a.flash = Math.max(a.flash, 0.5); a.shake(0.4); } break;
      // wings laid close: torn cloud from both tips
      case 'dive': if (e.on) for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; a.sparks.one(a.hero.feet.x + s * rnd(1.6, 3), a.hero.feet.y + rnd(-0.2, 0.7), a.hero.feet.z + rnd(-0.5, 1), s * rnd(0.5, 2), rnd(0.5, 2), on * 1.3, rnd(0.35, 0.6), HUE.white, rnd(0.25, 0.45), 0, 1, -0.5); } break;
      case 'scene': if (e.what === 'caught') { P.set(v.sun.x, v.sun.y + LIFT, v.sun.z); h.bloom(P, 5, HUE.ice, DARK, 0.7, on); } break;
    }
  }
  /** How far the ray goes: to the first wall, piece or creature in its way. */
  private reach(v: FlightView) {
    const f = v.flyer; let l: number = RAY.range; this.hitting = this.boss = false; const see = (z: number) => { const d = z - f.z - 1.5; if (d > 2 && d < l) { l = d; this.hitting = true; } };
    for (const b of v.blocks) { if (b.broken !== undefined || b.z < f.z || b.kind === 'falling' && b.tip < 0.8) continue; const x = Math.abs(b.x - f.x), y = Math.abs(b.y - f.y - 0.6), inside = x < b.hx + 0.3 && y < b.hy + 0.3; if (b.kind === 'arch' ? !(x < b.hx && y < b.hy) : inside) see(b.z - b.hz); }
    const d = v.dragon; if (d.mood !== 'gone' && ((v.chapter === 1 && Math.abs(d.x - f.x) < 5) || d.act === 'bite') && d.z > f.z) { const was = l; see(d.z - 1); this.boss = l < was; } return l;
  }
  private light(v: FlightView, a: Air, dt: number) {
    const f = v.flyer, want = f.ray > 0 ? Math.min(1, f.ray * 7) : 0; this.ray += (want - this.ray) * (1 - Math.exp(-dt * (want > this.ray ? 18 : 12))); if (want === 0 && this.ray < 0.02) { this.ray = 0; this.beam.clear(); return; }
    // from the tip of the blade to where the rules strike: straight ahead of him
    const l = this.reach(v); this.stop += (l - this.stop) * (1 - Math.exp(-dt * (l < this.stop ? 40 : 7))); A.copy(a.hero.tip).lerp(a.hero.hilt, 0.12); /* while he strikes the blade points anywhere: then it comes from before his chest */ W.copy(a.hero.chest); W.y += 0.5; W.z += 1.3; A.lerp(W, clamp((1.1 - (a.hero.tip.z - a.hero.hilt.z)) / 0.5)); P.set(f.x, f.y + LIFT + 0.5, f.z + Math.max(8, this.stop)); /* the great dragon is struck wherever he hangs before him: the ray looks for him */ const up = this.boss ? 1 : 0; this.lift += (up - this.lift) * (1 - Math.exp(-dt * 9)); if (a.dragon.shown && this.lift > 0.01) P.lerp(a.dragon.chest, this.lift); W.subVectors(P, A); const len = W.length(); W.divideScalar(len); this.beam.update(this.ray, A, W, len, this.hitting); if (dt <= 0) return;
    this.rayT -= dt; if (this.rayT > 0) return; this.rayT = 0.045; a.sparks.one(A.x, A.y, A.z, rnd(-3, 3), rnd(-2, 3), f.speed * 2.4, 0.35, HUE.ice, 0.06, 0.03, 0, 0); if (!this.hitting) return; P.copy(A).addScaledVector(W, len - 0.5); this.spray(a, P, 3, 13, HUE.ice, 4, 0.09, 0.4); if (Math.random() < 0.25) this.hits.hit(P, rnd(360), rnd(2, 2.8), HUE.ice, DARK, 0.24, 0);
  }
  /** A ball that was beside him and is gone, without a wound: the shield has it. */
  private guard(v: FlightView, a: Air) {
    const f = v.flyer, has = (id: number) => { for (const b of v.balls) if (b.id === id) return true; return false; }; for (const c of this.close) { if (!c.on) continue; if (!has(c.id)) { c.on = false; if (f.shield && !this.hurtNow) { P.copy(a.hero.chest); P.z += 1; this.hits.guard(P, 1.7, HUE.ice, DARK, f.speed); this.spray(a, P, 10, 8, HUE.gold, f.speed * 0.45); a.shake(0.2); } } }
    const put = (b: Ball) => { for (const c of this.close) if (c.on && c.id === b.id) { c.x = b.x; return; } for (const c of this.close) if (!c.on) { c.on = true; c.id = b.id; return; } }; for (const b of v.balls) if (!b.back && Math.abs(b.z - f.z) < 7) put(b); this.hurtNow = false;
  }

  update(v: FlightView, a: Air, dt: number) {
    this.time.value = a.t; const f = v.flyer; this.gems.update(v, a); this.mark.update(v, dt, a.t, v.chapter === 2 && v.aim?.kind === 'dragon' && (v.gulp || v.dragon.act === 'gulp') ? a.sun : null); this.slings.update(v, a, !!v.gulp || a.t - this.jaws < 0.3, dt); this.cuts.update(v, this.slings); this.blade.update(a, f.slash > 0.45 ? 1 : 0, dt); /* not on its way home */ this.guard(v, a); this.light(v, a, dt);
    // the sword is full: slow light round it; held up, everything runs into it
    const full = v.light >= 1; this.gather = full && f.raise ? Math.min(1, this.gather + dt * 6) : Math.max(0, this.gather - dt * 5); this.swirl.update(a.hero.hilt, a.hero.tip, Math.max(full ? 0.45 : 0, this.gather), 0, 1 + 0.5 * this.gather, dt);
    if (this.gather > 0.1 && dt > 0) for (let i = 0; i < 2; i++) { P.lerpVectors(a.hero.hilt, a.hero.tip, rnd(0.2, 1)); A.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1, 1.8)); a.sparks.one(P.x + A.x, P.y + A.y, P.z + A.z, -A.x * 4.5, -A.y * 4.5, -A.z * 4.5 + f.speed * 1.2, 0.25, HUE.ice, 0.06, 0.03, 0, 0); }
    const falling = v.chapter === 2, start = v.chapter === 0 && v.scene > 0 ? Math.sin(Math.PI * clamp(v.scene)) * 0.9 : 0, quiet = v.state === 'won'; if (v.gulp) this.jaws = a.t; this.wind.update(a.camera.position, f.z, quiet || falling ? 0 : Math.max(0.14 + 0.62 * f.dive, start), dt);
    // the faster he falls, the more of it: 30 units a second are a third, 46 nearly all
    this.gale.update(a.camera.position, quiet || !falling ? 0 : clamp(0.30 + (f.speed - 30) / 34 + 0.35 * (f.rush ?? 0)) * (1 - 0.7 * a.way.out), a.way.turn * (1 - a.way.out), a.t, dt);
    this.crown.update(a.hero.chest.x, a.hero.chest.y - 0.4, f.z, dt); this.ribbons.update(v, a, dt); this.tips.update(v, a, dt); this.stones.update(f.z, dt); this.hoops.flush(); this.works.flush(a.way.out); this.hits.flush();
  }
  reset() { this.gems.clear(); this.mark.clear(); this.cuts.clear(); this.blade.clear(); this.hits.clear(); this.beam.clear(); this.swirl.clear(); this.wind.clear(); for (const x of [this.gale, this.hoops, this.crown, this.slings, this.ribbons, this.tips, this.works, this.stones]) x.clear(); this.jaws = -9; this.last = 0; this.ray = this.gather = this.lift = 0; this.stop = RAY.range; this.hurtNow = false; for (const c of this.close) c.on = false; }
}
