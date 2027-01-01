/** All light of level 5. Gold and fire come at you, light blue is yours. Pools from src/comun/fx and src/garzi/view/fx; shards of armour of its own: they are real pieces that tumble, bounce and are gone. */
import { Color, ExtrudeGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Shape, Vector3, type Material, type Mesh, type PerspectiveCamera } from 'three';
import { clamp, damp, HUE, RAD, rnd, TAU } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { Ribbon } from '../../garzi/view/fx/ribbon.ts';
import { Crescents } from '../../garzi/view/fx/shapes.ts';
import type { Dragon } from '../art/dragon.ts';
import type { Fire } from '../art/fire.ts';
import type { Hero } from '../art/hero.ts';
import { TIME } from '../tuning.ts';
import type { DawnEvent, DawnView } from '../types.ts';

const hex = (s: string) => new Color(s).convertLinearToSRGB(), NIGHT = hex('#0A1438'), BLUE = hex('#1F9EFF'), DUST = hex('#C9A08E'), CLOUD = hex('#E8C8D8'), RED = hex('#C23048'), { floor, face } = LIE, SHARDS = 60;
const P = new Vector3(), A = new Vector3(), F = new Vector3(), W = new Vector3(), M = new Matrix4(), Q = new Quaternion(), S = new Vector3();
interface Shard { at: Vector3; v: Vector3; axis: Vector3; turn: number; age: number; life: number; size: number }
export class Fx {
  readonly root = new Group(); readonly time = { value: 0 }; readonly sparks = new Sparks(this.time, 1100); readonly marks = new Marks(this.time, 64); /** 1 = usual */ light = 1; sword = 1;
  private readonly cuts = new Crescents(6); /** the one whole arc of a blow in the air: over everything */ private readonly arc = new Crescents(2); private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.3); private readonly shards: Shard[] = Array.from({ length: SHARDS }, () => ({ at: new Vector3(), v: new Vector3(), axis: new Vector3(0, 1, 0), turn: 0, age: 9, life: 1, size: 1 })); private readonly bits: InstancedMesh; private next = 0; private flash = 0; private owed = 0; private wind = 0; private party = 0; private arcIn = 9; private readonly from = new Vector3(); private readonly eye = new Vector3();
  constructor() {
    const s = new Shape(); s.moveTo(-0.5, -0.3); s.lineTo(0.1, -0.5); s.lineTo(0.5, 0.05); s.lineTo(0.15, 0.5); s.lineTo(-0.4, 0.3); s.closePath(); this.bits = new InstancedMesh(new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }), new MeshStandardMaterial({ color: '#F2AE3E', metalness: 0.6, roughness: 0.28, emissive: new Color('#8A4600'), emissiveIntensity: 0.6 }), SHARDS); this.bits.frustumCulled = false; this.bits.castShadow = true; this.bits.count = 0;
    this.arc.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) { (m.material as Material).depthTest = false; m.renderOrder = 9; } }); this.root.add(this.arc.root, this.marks.mesh, this.sparks.mesh, this.cuts.root, this.blade.mesh, this.bits);
  }
  clear() { this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.arc.clear(); this.arcIn = 9; this.blade.clear(); for (const s of this.shards) s.age = 9; this.flash = this.party = this.wind = 0; this.light = this.sword = 1; }
  warm(c = HUE.ice) { this.cuts.warm(c); this.arc.warm(c); this.blade.warm(); this.bits.count = 1; this.bits.visible = true; }
  /** Pieces of gold fly from p. */
  burst(p: Vector3, n: number, speed: number, size: number, up = 0.5, back = 0) { for (let i = 0; i < n; i++) { const s = this.shards[this.next = (this.next + 1) % SHARDS]!, a = rnd(TAU), v = speed * rnd(0.4, 1.1); s.at.copy(p); s.v.set(Math.cos(a) * v, (Math.sin(a) * 0.7 + up) * v, -back * v + rnd(-0.4, 0.4) * v); s.axis.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); s.turn = rnd(5, 14); s.age = 0; s.life = rnd(0.8, 1.5); s.size = size * rnd(0.45, 1.1); } }

  update(v: DawnView, events: readonly DawnEvent[], hero: Hero, dragon: Dragon, fire: Fire, target: Vector3, camera: PerspectiveCamera, dt: number, bent: number, /** of the clock on the wall */ real: number) {
    this.time.value += dt; const s = this.sparks, rig = hero.rig, back = v.part === 2, r = v.ride; this.flash = damp(this.flash, 0, 9, dt); for (const e of events) this.react(e, v, hero, dragon, target, fire);
    // ── the arc begins when the blade leaves the crest (hero-rig, CLEAVE_AT)
    this.eye.copy(camera.position); if (this.arcIn < 1) { this.arcIn -= real; if (this.arcIn <= 0) { this.arcIn = 9; this.whole(this.from, hero.at, !back); } }
    // ── the blade
    P.lerpVectors(rig.hilt, rig.tip, 0.28); const high = !!r && (r.ask === 'skim' || r.ask === 'up'), fast = high ? 0 : r ? (r.struck >= 0 && r.struck < 0.4 ? 1 : 0.45) : v.hero.act === 'slash' ? 0.9 : 0.12; this.blade.push(P, rig.tip, fast); this.blade.flush(); this.sword = damp(this.sword, high ? 0.7 : r ? 2.4 : 1, 10, dt);
    if (r && r.struck < 0) { const k = r.k; this.marks.live(0, MARK.glow, rig.tip.x, rig.tip.y, rig.tip.z, HUE.ice, 0.3, face, high ? 0.3 : 0.55 + 0.25 * Math.sin(r.since * 30), 0.5); this.owed += dt * 40; while (this.owed > 1) { this.owed--; s.one(rig.tip.x, rig.tip.y, rig.tip.z, rnd(-1.5, 1.5), rnd(-1, 1.5), rnd(-1, 1), 0.4, HUE.ice, 0.05, 0.03, 0, 1); } void k; }
    // ── under him: the blade runs through all of his belly
    if (r && (r.ask === 'over' || r.ask === 'down')) { const c = r.struck; if (r.ask === 'over' && c >= 0 && c < 0.55) { this.owed += dt * 420; while (this.owed > 1) { this.owed--; s.one(rig.tip.x + rnd(-0.1, 0.1), rig.tip.y, rig.tip.z, rnd(-5, 5), rnd(-4.5, 1), rnd(-9, -1), rnd(0.3, 0.7), rnd() < 0.35 ? HUE.ice : rnd() < 0.5 ? HUE.cream : HUE.gold, rnd(0.05, 0.1), 0.04, 0, 9); } this.marks.live(1, MARK.star, rig.tip.x, rig.tip.y, rig.tip.z, HUE.cream, 0.2, face, 1.5 + rnd(0, 0.6), 0.6, rnd(0, 3), 9); }
      const f = hero.at; this.wind += dt * 130 * (r.since < 0.7 ? 1 : 0); while (this.wind > 1) { this.wind--; s.one(f.x + rnd(-0.35, 0.35), 0.06, f.z + rnd(-0.2, 0.4), rnd(-3.4, 3.4), rnd(0.4, 2.6), rnd(-5, -1), rnd(0.25, 0.5), HUE.gold, 0.045, 0.035, 0, 9); } }
    // ── he is near: his wind sweeps the bridge
    const d = v.dragon, l = d.ask === 'skim' || d.ask === 'over' ? d.left : d.was === 'skim' || d.was === 'over' ? -d.gone : 9; if (!back && l < 0.9 && l > -0.9) { this.wind += bent * 90 * (1 - Math.abs(l)); while (this.wind > 1) { this.wind--; const x = rnd(-3.4, 3.4); s.one(x, rnd(0.1, 0.7), rnd(2, 14), rnd(-1, 1), rnd(0.2, 1.4), rnd(-19, -11), rnd(0.4, 0.8), DUST, rnd(0.2, 0.5), 0, 1, -0.5); } }
    if (!Number.isNaN(fire.waveZ) && fire.waveZ > -4) { this.owed += bent * 90; while (this.owed > 1) { this.owed--; s.one(rnd(-3.6, 3.6), rnd(0.2, 1), fire.waveZ, rnd(-0.6, 0.6), rnd(1.5, 4), rnd(-5, -11), rnd(0.35, 0.7), rnd() < 0.4 ? HUE.cream : HUE.gold, 0.06, 0.03, 0, -1); } }
    // ── the breath breaks on him: embers fly off along both wings
    if (fire.split) { this.owed += bent * 70; while (this.owed > 1) { this.owed--; const e = rnd() < 0.5 ? -1 : 1; s.one(hero.at.x + e * rnd(1.1, 1.7), rnd(0.3, 1.9), hero.at.z + rnd(0, 1.4), e * rnd(2, 6), rnd(0.5, 4), rnd(-9, -3), rnd(0.3, 0.6), rnd() < 0.4 ? HUE.cream : rnd() < 0.6 ? HUE.gold : HUE.deep, rnd(0.03, 0.06), 0.02, 0, 1); } }
    // ── on his back: mist and light stream by on both sides
    if (back && v.state === 'play') { this.wind += bent * 26; while (this.wind > 1) { this.wind--; const e = rnd() < 0.5 ? -1 : 1; s.one(e * rnd(3.5, 9), rnd(0, 7), rnd(14, 26), 0, rnd(-0.3, 0.3), -rnd(18, 26), rnd(0.9, 1.3), rnd() < 0.5 ? HUE.cream : CLOUD, 0.05, 0.05, 0, 0); } if (v.hero.act === 'move' && v.scene !== 'intro' && Math.random() < bent * 9) s.dust(hero.at.x, hero.at.z, 1, 0.8, DUST, 0.3, 0.4, 0.1); }
    if (v.dragon.dizzy < 2.2 && v.part < 2) { dragon.head(P); this.marks.live(2, MARK.stun, P.x, P.y + 2.6, P.z, HUE.gold, clamp(v.dragon.dizzy / 2.2, 0.02, 0.98), LIE.stand, 2.6, 0); }
    if (v.hero.shield) { P.set(hero.at.x, hero.at.y + 1.15, hero.at.z + 0.85); this.marks.live(3, MARK.shield, P.x, P.y, P.z, HUE.ice, 0.3, face, 1.15, 0.2); }
    if (this.party > 0) { this.party -= dt; if (Math.random() < dt * 26) { P.set(rnd(-9, 9), rnd(6, 10), rnd(5, 16)); s.flakes(P, 5, 2.2, [HUE.gold, HUE.ice, RED, HUE.cream][Math.floor(rnd(4))]!, 0.14, 2.6, 2.2); } }
    // ── pieces of armour
    let n = 0; for (const o of this.shards) { if (o.age >= o.life) continue; const h = Math.max(bent, real * 0.6); o.age += h; o.v.y -= 13 * h; o.at.addScaledVector(o.v, h); if (back) o.at.z -= TIME.speed * 0.6 * bent; if (o.at.y < 0.1 && o.v.y < 0 && Math.abs(o.at.x) < 4.5) { o.at.y = 0.1; o.v.y *= -0.45; o.v.x *= 0.7; o.v.z *= 0.7; } Q.setFromAxisAngle(o.axis, o.turn * o.age); this.bits.setMatrixAt(n++, M.compose(o.at, Q, S.setScalar(o.size * clamp((o.life - o.age) * 5)))); } this.bits.count = n; this.bits.instanceMatrix.needsUpdate = true;
    this.cuts.update(dt); this.arc.update(real); this.marks.flush(); s.flush(); this.light = 1 + 0.5 * this.flash; void camera; void damp;
  }
  private slash(at: Vector3, degrees: number, size: number, z = 0) { const a = degrees * RAD; W.set(-Math.cos(a), Math.sin(a), 0); F.set(Math.sin(a) * Math.sign(Math.cos(a) || 1), Math.abs(Math.cos(a)) + 0.05, 0.3).normalize(); P.copy(at); P.z -= 0.9 - z; this.cuts.add(P, F, W, size, size * 0.42, 1.35, 0.36, HUE.ice, BLUE, NIGHT, 0.9, 0.7, 0.5); }
  /** A blow in the air: one arc from the plate, out over the side of his sword and down past his feet. */
  private whole(from: Vector3, hero: Vector3, big: boolean) { const r = big ? 1.5 : 1.4, half = 1.5, tilt = 0.12; F.set(-Math.cos(tilt), -Math.sin(tilt), -0.1).normalize(); W.set(-Math.sin(tilt) * -1, -Math.cos(tilt), -0.15).normalize(); P.lerpVectors(this.eye, from, (hero.z + 0.9 - this.eye.z) / Math.max(1, from.z - this.eye.z)); P.addScaledVector(F, -Math.cos(half) * r).addScaledVector(W, Math.sin(half) * r); this.arc.add(P, F, W, r, r * 0.4, half, 0.6, HUE.ice, BLUE, NIGHT, 0.12, 0, 0); }
  private react(e: DawnEvent, v: DawnView, hero: Hero, dragon: Dragon, target: Vector3, fire: Fire) {
    const s = this.sparks, m = this.marks, h = hero.at; switch (e.type) {
      case 'slash': if (!v.ride && h.y < 0.3 && v.hero.act !== 'jump') this.slash(A.set(h.x, h.y + 1.25, h.z + 1.2), e.degrees, 1.7); break;
      case 'hit': { 
        const p = A.copy(target), big = v.part < 2; const air = e.ask === 'skim' || e.ask === 'up'; this.flash = air ? 0.15 : 1; if (air) { this.from.copy(p); this.arcIn = 0.12; } else this.slash(p, e.degrees, big ? 3.0 : 2.1); this.burst(air && big ? P.copy(p).setZ(p.z - 1.2) : p, big ? 18 : 8, big ? 8 : 6, big ? (air ? 1.05 : 0.75) : 0.42, 0.55, air ? 0.8 : 0.5); s.burst(p, 60, 12, HUE.gold, 0.1, 0.8, 0.3, 0, -0.3); s.burst(p, 30, 9, HUE.ice, 0.08, 0.6, 0.2, 0, -0.2); s.burst(p, 18, 15, HUE.white, 0.06, 0.45);
        if (air) { m.add(MARK.star, p.x, p.y, p.z, HUE.cream, 0.34, { lie: face, from: 0.6, to: big ? 2.1 : 1.5, near: big ? 3.2 : 1.8, par: 9 }); m.add(MARK.glow, p.x, p.y, p.z, HUE.gold, 0.4, { lie: face, from: 1.1, to: 1.7, near: big ? 3.1 : 1.6 }); break; }
        m.add(MARK.star, p.x, p.y, p.z, HUE.cream, 0.32, { lie: face, from: 1.2, to: big ? 5.5 : 3.4, near: 1.2, par: 9 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.gold, 0.28, { lie: face, from: 0.4, to: big ? 2.4 : 1.7, near: 0.8 }); m.add(MARK.glow, p.x, p.y, p.z, HUE.gold, 0.5, { lie: face, from: 3.2, to: 5, near: 0.4 });
        if (e.perfect) m.add(MARK.time, h.x, h.y + 0.05, h.z, HUE.ice, 0.6, { lie: floor, from: 0.6, to: 3 }); break;
      }
      case 'loose': if (e.plate) { dragon.plate(e.plate, P); this.burst(P, 6, 4, 0.7, 0.3); s.burst(P, 20, 6, HUE.gold, 0.08); } break;
      case 'evade': m.add(MARK.shock, h.x, 0.06, h.z, HUE.ice, 0.5, { lie: floor, from: 0.5, to: e.perfect ? 2.4 : 1.8 }); s.dust(h.x, h.z, 9, 4, DUST, 0.5, 0.7); break;
      case 'board': this.arc.clear(); this.arcIn = 9; this.blade.clear(); this.cuts.clear(); break;
      case 'jump': s.dust(h.x, h.z, 7, 2.6, DUST, 0.4, 0.6); break; case 'land': s.dust(h.x, h.z, 10, 3.2, DUST, 0.45, 0.6); break;
      case 'return': P.set(h.x, 1.3, h.z + 1); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.3, { lie: face, from: 0.8, to: 3.4, near: 0.5, par: 8 }); s.burst(P, 34, 9, HUE.ice, 0.08, 0.6, 0.2, 0, 0.5); this.flash = 0.7; break;
      case 'dizzy': dragon.head(P); s.burst(P, 50, 11, HUE.gold, 0.12, 0.9); s.burst(P, 24, 9, HUE.ice, 0.1, 0.7); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.6, { lie: face, from: 1, to: 8, near: 2 }); this.flash = 0.8; break;
      case 'stop': if (e.ask === 'ball') { P.copy(fire.ballAt).setZ(h.z + 1.1); s.burst(P, 40, 7, HUE.gold, 0.09, 0.6, 0.2, 0, -0.2); s.dust(P.x, P.z, 8, 3, HUE.smoke, 0.6, 0.9); } break;
      case 'spared': P.set(h.x, 1.3, h.z + 1.1); this.whole(P.setY(2.3), h, false); P.set(h.x, 1.2, h.z + 1.4); s.burst(P, 60, 10, HUE.gold, 0.1, 0.7, 0.3); s.burst(P, 24, 8, HUE.ice, 0.08, 0.6); s.dust(P.x, h.z, 12, 3, HUE.smoke, 0.55, 1); break;
      case 'hurt': P.set(h.x, 1.1, h.z + 0.3); s.burst(P, 34, 6, HUE.deep, 0.08, 0.6); s.dust(P.x, P.z, 12, 3, HUE.smoke, 0.55, 1.1); break;
      case 'free': this.flash = 1.6; this.party = 9; P.copy(target); this.slash(P, -20, 3.2); this.burst(P, 22, 9, 0.55, 0.6, 0.2); s.burst(P, 80, 13, HUE.gold, 0.11, 1); s.burst(P, 40, 10, HUE.ice, 0.09, 0.8); m.add(MARK.star, P.x, P.y, P.z, HUE.cream, 0.5, { lie: face, from: 1.5, to: 8, near: 1, par: 10 }); break;
    }
  }
}
