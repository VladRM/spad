/**
 * What the three young guards have in common beyond the body of src/drum-nou/art/recruit-kit.ts: the face of the family (eyes, jaw, tongue, brows, frills), a tail that lags behind, small wings,
 * and what is in the air round a head: three stars when he is dizzy, a drop when he is afraid, small clouds of smoke. All of it bones of the one skinned mesh; only the eyes are drawn apart.
 */
import { Mesh, Quaternion, Vector3, type Bone } from 'three';
import { bump, clamp, clamp01, damp, flash, SIDES, Sway, type Figure } from '../../drum-nou/art/recruit-kit.ts';
import type { RoadView as OldView } from '../../drum-nou/types.ts';
import type { Recruit, RoadView } from '../types.ts';
import { Eyes, EYES, type EyeSet } from './recruit-eyes.ts';

/** The rules of the fight are those of level 4, only the things on the road have other names. */
export const old = (v: RoadView) => v as unknown as OldView;
export type Look = 'eager' | 'happy' | 'cross' | 'shock' | 'scared' | 'ouch' | 'dizzy' | 'tired' | 'sorry' | 'strain';
/** Beside the eyes: jaw open, tongue out, brows up and slanted (+ cross), frills up. */
interface Set_ extends EyeSet { jaw: number; tongue: number; brow: number; slant: number; ear: number }
const EAGER: Set_ = { lid: 1.3, tilt: 0, low: 0, arc: 0, wince: 0, spin: 0, off: 0, iris: 1, jaw: 0.16, tongue: 0, brow: 0.2, slant: -0.05, ear: 0.55 };
const LOOKS: Record<Look, Partial<Set_>> = {
  eager: {}, happy: { arc: 1, low: 0, jaw: 0.75, tongue: 0.15, brow: 0.6, slant: -0.1, ear: 0.9 }, cross: { lid: 0.52, tilt: 0.55, low: 0.22, iris: 0.9, jaw: 0.10, brow: -0.75, slant: 0.42, ear: -0.1 },
  shock: { iris: 0.62, jaw: 1, tongue: 0.1, brow: 1, slant: -0.15, ear: 1.1 }, scared: { iris: 0.66, tilt: -0.2, jaw: 0.3, brow: 0.9, slant: -0.55, ear: -0.7 }, ouch: { wince: 1, jaw: 1.05, tongue: 0.9, brow: -0.5, slant: 0.2, ear: 0.9 },
  dizzy: { spin: 1, jaw: 0.6, tongue: 1, brow: 0.7, slant: -0.3, ear: -0.5 }, tired: { lid: 0.12, tilt: -0.25, low: 0.12, jaw: 0.65, tongue: 1, brow: 0.2, slant: -0.4, ear: -0.95 },
  sorry: { lid: 0.85, tilt: -0.5, iris: 1.12, jaw: 0, brow: 0.7, slant: -0.6, ear: -0.8 }, strain: { wince: 1, jaw: 0.12, brow: -0.8, slant: 0.4, ear: 0.2 },
};
const FULL = Object.fromEntries(Object.entries(LOOKS).map(([k, s]) => [k, { ...EAGER, ...s }])) as Record<Look, Set_>;
export interface Features { /** width of the head, size of the eyes, as in the model */ wide: number; eye: number; skin: string; iris: string; /** where tail and wings begin: on the hips, on the chest */ tail: readonly [number, number]; link: number; wings: readonly [number, number, number]; /** height of the stars over the neck */ top: number; stars: number }
export const PARTS = { one: ['head', 'jaw', 'tongue', 'drop', 'star:0', 'star:1', 'star:2', 'puff:0', 'puff:1', 'puff:2', 'tl0', 'tl1', 'tl2', 'tl3'], pairs: ['brow', 'ear', 'wing'], thin: ['jaw', 'tongue', 'star', 'puff', 'brow', 'ear', 'wing', 'tl2', 'tl3'] } as const;
const NONE = 0.0001;

export class Young {
  readonly eyes: Eyes; mood: Look = 'eager'; lookX = 0; lookY = 0; /** 0..1 */ talk = 0; flap = 0; /** wags with joy or fear */ wag = 0.4; /** tail lifted -1..1 */ lift = 0.2; /** jaw held by a blow, null = his mood */ jaw: number | null = null; /** a drop beside his head also without fear */ sweat = false; /** 0 = no brows: they are under a helmet */ bare = 1;
  private readonly b: Record<string, Bone>; private last: Look = 'eager'; private x = { jaw: 0.1, tongue: 0, brow: 0, slant: 0, ear: 0.5, jv: 0, ev: 0 }; private dizzy = 0; private drop = 0; private wing = 0; private clock = 0; private beat = 0; /** plates that jump when he is struck */ private jump = 0; private jumpV = 0;
  private readonly tail = new Sway(); private readonly T = new Vector3(); private readonly D = new Vector3(); private readonly A = new Vector3(); private readonly q = new Quaternion(); private readonly ax = new Vector3(); private readonly smokes = [0, 1, 2].map(() => ({ age: 9, life: 1, size: 1, at: new Vector3(), v: new Vector3() })); private next = 0;
  constructor(readonly f: Figure, readonly o: Features) {
    this.b = f.bones; f.look.uRim.value = 0.62; f.look.uLift.value = 0.07;
    this.eyes = new Eyes((f.model.part('eyes') as Mesh).geometry, { at: new Vector3(0.15 * o.wide, 0.375, 0.175), r: new Vector3(0.135, 0.165, 0.125).multiplyScalar(o.eye), skin: o.skin, iris: o.iris }); this.b.head.add(this.eyes.mesh);
  }
  reset() { this.eyes.reset(); this.mood = this.last = 'eager'; this.dizzy = this.drop = this.wing = this.jump = this.jumpV = 0; for (const s of this.smokes) s.age = 9; this.x.jaw = 0.1; }
  /** Struck: everything loose on him jumps. */
  knock(power: number) { this.jumpV += 2.6 * power; }
  /** A small cloud from a place in the space of `figure`. */
  smoke(at: Vector3, x: number, y: number, z: number, size: number, life = 0.7) { const s = this.smokes[this.next = (this.next + 1) % 3]; s.at.copy(at); s.v.set(x, y, z); s.age = 0; s.life = life; s.size = size; }
  /** After Figure.lay(): `at`, `q` = where the head is (the neck of the second one is long). */
  update(g: Recruit, at: Vector3, q: Quaternion, hot: number, dt: number) {
    const { b, f, o, x, eyes: e, T, D, A, ax } = this, to = FULL[this.mood]; dt = Math.min(dt, 0.1); this.clock += dt; const c = this.clock;
    if (this.mood !== this.last) { if (this.mood === 'shock' || this.mood === 'scared') e.pop(); this.last = this.mood; } EYES.forEach((k, i) => { e.to[i] = to[k]; }); e.stare = this.mood === 'shock' || this.mood === 'dizzy' || this.mood === 'ouch' || this.mood === 'happy' || this.mood === 'strain'; e.lookX = this.lookX; e.lookY = this.lookY; e.flash = flash(g.hurt.since); e.danger = hot; e.update(dt);
    // jaw and frills swing a little, the rest follows
    const pant = this.mood === 'tired' ? 0.22 * Math.sin(c * 9.5) : this.mood === 'happy' ? 0.2 * Math.sin(c * 21) : this.mood === 'scared' ? 0.09 * Math.sin(c * 58) : 0, jaw = this.jaw ?? to.jaw + pant + this.talk * (0.35 + 0.35 * Math.sin(c * 27));
    for (let n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; n-- > 0;) { x.jv += ((jaw - x.jaw) * 700 - 30 * x.jv) * h; x.jaw += x.jv * h; x.ev += ((to.ear - x.ear) * 260 - 13 * x.ev) * h; x.ear += x.ev * h; this.jumpV += (-this.jump * 420 - 13 * this.jumpV) * h; this.jump += this.jumpV * h; }
    x.tongue = damp(x.tongue, to.tongue, 14, dt); x.brow = damp(x.brow, to.brow, 20, dt); x.slant = damp(x.slant, to.slant, 20, dt);
    if (b.head.parent === f.figure) { b.head.position.copy(at); b.head.quaternion.copy(q); } const open = clamp(x.jaw, 0, 1.25);
    f.put(b.jaw, at, q, 0, 0.10 - 0.015 * open, 0.08); b.jaw.quaternion.multiply(this.q.setFromAxisAngle(ax.set(1, 0, 0), 0.62 * open));
    A.set(0, 0.012, 0.03).applyQuaternion(b.jaw.quaternion).add(b.jaw.position); b.tongue.position.copy(A); b.tongue.quaternion.copy(b.jaw.quaternion).multiply(this.q.setFromAxisAngle(ax.set(0, 1, 0), 0.38 * x.tongue * clamp(1 + 0.3 * Math.sin(c * 5), 0, 1.3))).multiply(this.q.setFromAxisAngle(ax.set(1, 0, 0), -0.10 + 0.10 * Math.sin(c * 9.5) * x.tongue)); b.tongue.scale.set(o.wide, 1, 0.55 + 0.62 * x.tongue);
    for (let i = 0; i < 2; i++) {
      const s = SIDES[i], brow = b['brow' + i], ear = b['ear' + i], w = b['wing' + i];
      f.put(brow, at, q, s * 0.155 * o.wide, 0.375 + 0.165 * o.eye + 0.028 * x.brow - 0.005, 0.225 + (x.brow < 0 ? 0.03 : 0)); brow.quaternion.multiply(this.q.setFromAxisAngle(ax.set(0, 0, 1), s * x.slant)); brow.scale.setScalar(Math.max(NONE, this.bare));
      f.put(ear, at, q, s * 0.30 * o.wide, 0.30, -0.02); ear.quaternion.multiply(this.q.setFromAxisAngle(ax.set(0, 0, 1), s * (0.62 * x.ear - 0.10 + clamp(f.fall * -0.05, -0.5, 0.6)) - f.push.x * 0.12)).multiply(this.q.setFromAxisAngle(ax.set(0, 1, 0), s * (0.35 + 0.05 * Math.sin(c * 3 + i))));
      // wings: folded behind him, or beating
      if (!i) { this.wing = damp(this.wing, this.flap, 13, dt); this.beat += dt * (3 + 30 * this.wing); } const k = this.wing, up = Math.sin(this.beat) * k; w.position.set(s * o.wings[0], o.wings[1], o.wings[2]).applyQuaternion(f.qChest).add(f.waist);
      w.quaternion.copy(f.qChest).multiply(this.q.setFromAxisAngle(ax.set(0, 1, 0), s * (0.62 - 0.42 * k + 0.25 * Math.cos(this.beat) * k))).multiply(this.q.setFromAxisAngle(ax.set(0, 0, 1), s * (0.42 + 0.1 * k + 0.95 * up + 0.05 * Math.sin(c * 2.6 + i) + this.jump * 1.5)));
      const pad = b['pad' + i]; if (pad.parent === f.figure) pad.position.y += Math.max(0, this.jump) * 1.3;
    }
    // the tail: back, down, and up again at the end, never into the floor
    const wag = Math.sin(c * (this.wag > 0.7 ? 17 : 5)) * this.wag; T.set(wag * 0.55, -0.32 + 0.5 * this.lift, -1).applyQuaternion(f.qHips).addScaledVector(f.push, 0.7); this.tail.to(T, 90, 7, dt, f.changed && g.act === 'enter' && g.since < 0.03); A.set(0, o.tail[0], o.tail[1]).applyQuaternion(f.qHips).add(f.hips); D.set(0, -0.35, -1).applyQuaternion(f.qHips).normalize();
    for (let i = 0; i < 4; i++) { const l = b['tl' + i]; T.copy(D).lerp(this.tail.d, 0.25 + 0.32 * i); T.x += wag * 0.16 * i; T.y += (0.05 + 0.24 * this.lift + 0.2) * i; T.normalize(); const y = A.y + T.y * o.link; if (y < 0.1 - f.now.lift && f.now.lift < 0.05) { T.y = Math.max(T.y, (0.1 - A.y) / o.link); T.y = clamp(T.y, -0.95, 0.95); } l.position.copy(A); f.basis(l.quaternion, T, ax.set(0, -1, 0.3)); A.addScaledVector(T.normalize(), o.link); }
    // in the air round him
    this.dizzy = damp(this.dizzy, this.mood === 'dizzy' ? 1 : 0, this.mood === 'dizzy' ? 12 : 9, dt); T.set(0, o.top, 0).applyQuaternion(q).add(at); for (let i = 0; i < 3; i++) { const s = b['star' + i], a = c * 5.2 + i * Math.PI * 2 / 3; s.position.set(T.x + Math.sin(a) * o.stars, T.y + 0.05 * Math.sin(a * 2), T.z + Math.cos(a) * o.stars); s.quaternion.setFromAxisAngle(ax.set(0, 1, 0), Math.sin(a) * 0.5).multiply(this.q.setFromAxisAngle(ax.set(0, 0, 1), c * 3 + i)); s.scale.setScalar(Math.max(NONE, this.dizzy * 1.15)); }
    const fear = this.sweat || this.mood === 'scared' || this.mood === 'tired' || this.mood === 'sorry'; this.drop = fear ? (this.drop + dt * 1.25) % 1 : 0; const w = this.drop; f.put(b.drop, at, q, 0.40 * o.wide + 0.16 * w, 0.44 + 0.5 * w - w * w, 0.16); b.drop.scale.setScalar(fear ? Math.max(NONE, bump(w)) : NONE);
    for (let i = 0; i < 3; i++) { const s = this.smokes[i], p = b['puff' + i]; s.age += dt; const k = clamp01(s.age / s.life); s.at.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 2.2)); s.v.y += dt * 0.9; p.position.copy(s.at); p.quaternion.setFromAxisAngle(ax.set(0, 0, 1), k * 2 + i); p.scale.setScalar(Math.max(NONE, k < 1 ? s.size * (0.35 + 0.9 * Math.sqrt(k)) * Math.min(1, (1 - k) * 2.2) : 0)); }
  }
  /** Tip of the snout, space of `figure`. */
  mouth(out: Vector3, ahead = 0.1) { return out.set(0, 0.1, 0.5 + ahead).applyQuaternion(this.b.head.quaternion).add(this.b.head.position); }
}
