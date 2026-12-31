/**
 * The great dragon in this fight: the body of src/solar/art/dragon-rig.ts, half as big again, always the same size, on the wing all the time. The rules say what he is about to do and when it touches; this file is how he flies it.
 *   skim   low behind a wave of fire on the floor, back up, claws out: the hero goes OVER him
 *   over   level with the hero's head, belly bare, nothing on the floor: the hero goes UNDER him
 *   fire   hangs in the air out there and spits, or breathes
 *   free   from behind the camera out over one side, round, and there again, small and far: the time to breathe
 * Every way is a function of time; where one way ends and the next begins, what is left between them melts away (`gap`). World: he comes from +z, right on the screen is -x; the rig thinks in units of 1 / K.
 * PLATES: nine golden pieces of armour; one that flies off never comes back, a glowing crack stays in its place.
 */
import { BufferAttribute, BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, Vector3, type InstancedMesh, type Object3D, type SkinnedMesh } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { AHEAD, AIR, beat, live, OUCH, SKY, toward } from '../../pod/art/flyer-poses.ts';
import { bump } from '../../comun/load.ts';
import { Coat } from '../../pod/art/flyer-coat.ts';
import { def, I, makeRig, N, type Rig, type Want } from '../../solar/art/dragon-rig.ts';
import { slim } from '../../zbor/art/mount.ts';
import { HANG_AT } from './hero.ts';
import type { Ask, DawnEvent, DawnView, Plate } from '../types.ts';

/** His size; how fast he comes, units/s; so far beyond the hero is the point of his soles at the touch (the wave is at the hero then). */
export const K = 1.5, COME = 15, NOSE = { skim: 19.5, over: 8.5 } as const;
/** Seconds after the touch until he is behind the camera and nobody sees how he turns. */
const PAST = 0.95;
/** Flat like an arrow, head low and forward, claws open: over a floor. */
const SKIM = def(AIR, { bp: 0.92, cp: 0.1, cr: 0, hx: 0, hy: -0.75, hz: 3.2, hp: -0.12, look: 0.55, nx: 0, ny: 0.5, nz: 0.9, jaw: 0.85, lid: 0.34, brow: 0.42, rx: 3.5, ry: 1.5, rz: 3.0, rp: -0.35, rk: -0.7, lx: -3.5, ly: 1.5, lz: 3.0, lp: -0.35, lk: -0.7, uR: 0.36, fR: 0.18, sR: 0.1, pR: -0.1, uL: 0.36, fL: 0.18, sL: 0.1, pL: -0.1, tR: -1.2, tL: -1.2, Ax: 0, Ay: 1.7, Az: -3, Bx: 0, By: 2.2, Bz: -5, Cx: 0, Cy: 3.6, Cz: -7.2, wag: 0.7, sun: 0.9, mouth: 1.8 });
/** Met in the air: he rears before the blade, neck drawn in, face to the picture, claws open on both sides. */
const MET = def(SKIM, { bp: 0.55, cp: -0.1, hx: 0, hy: 0.9, hz: 1.9, hp: 0.12, look: 1, nx: 0, ny: 0.8, nz: 0.2, jaw: 0.5, rx: 3.9, ry: 1.2, rz: 2.6, lx: -3.9, ly: 1.2, lz: 2.6, uR: 0.62, fR: 0.4, uL: 0.62, fL: 0.4 });
/** Where the struck plate stands, from the hanging hero. */
const BEFORE = { x: 0.2, y: 7.0, z: 4.6 };
/** Level, neck stretched, arms and legs drawn aside: the whole belly is seen. */
const OVER = def(AIR, { bp: 1.02, cp: -0.12, cr: 0, hx: 0, hy: 0.35, hz: 3.1, hp: 0.1, look: 0.6, nx: 0, ny: 0.7, nz: 0.8, jaw: 0.55, lid: 0.3, brow: 0.42, rx: 3.5, ry: 2.9, rz: 1.9, rp: 0.2, rk: -0.5, lx: -3.5, ly: 2.9, lz: 1.9, lp: 0.2, lk: -0.5, uR: 0.62, fR: 0.42, sR: -0.02, uL: 0.62, fL: 0.42, sL: -0.02, tR: -1.35, tL: -1.35, Ax: 0, Ay: 1.8, Az: -3, Bx: 0, By: 2.0, Bz: -5, Cx: 0, Cy: 2.6, Cz: -7.4, wag: 0.9, sun: 1.3, mouth: 0.8 });
const FAR = def(AHEAD, { bp: 0.95 });
const WOOZY = def(AIR, { bp: 0.5, hy: 0.6, hr: 0.45, jaw: 0.6, lid: 0.75, brow: -0.35, uR: 0.9, fR: 0.6, uL: 0.4, fL: 0.3, wag: 3 });
/** From behind, as a road: flat wings, neck up. */
const ROAD = def(AHEAD, { bp: 1.1, cp: 0.05, hx: -1.5, hy: 1.5, hz: 2.0, hp: 0.05, hw: -0.95, look: 0, nx: 0, ny: 1.2, nz: 0.1, jaw: 0.15, rx: 1.5, ry: 0.9, rz: 1.6, lx: -1.5, ly: 0.9, lz: 1.6, uR: 0.5, fR: 0.34, sR: 0.05, pR: -0.3, uL: 0.5, fL: 0.34, sL: 0.05, pL: -0.3, tR: -1.2, tL: -1.2, Ax: 0, Ay: 0.6, Az: -2.6, Bx: 0, By: 0.4, Bz: -4, Cx: 0, Cy: 0.3, Cz: -5, wag: 0 });
/** Looks back over his shoulder at who stands on him. */
const FRIEND = def(ROAD, { hx: 2.9, hy: 2.3, hz: 1.0, hp: -0.05, hw: 0, look: 0.86, nx: 1.0, ny: 1.0, jaw: 0.75, lid: 0.1, low: 0.55, brow: -0.2, browY: 0.12 });

// ───────────────────────── armour
type Where = 'head' | 'chest' | 'body' | 'hand_R' | 'hand_L' | 'thigh_R' | 'thigh_L';
interface Spec { at: Where; p: readonly [number, number, number]; r?: readonly [number, number, number]; s: readonly [number, number, number]; how: 'crown' | 'shield' | 'scale' | 'band'; two?: Where }
/** Places in units of the model, from the middle of the node. */
const SPEC: Record<Plate, Spec> = {
  horn: { at: 'head', p: [0, 1.35, 0.55], r: [-0.95, 0, 0], s: [1.05, 1.0, 1], how: 'crown' }, left: { at: 'head', p: [1.15, 1.05, 0.3], r: [-0.55, 0.45, -0.55], s: [0.58, 0.8, 1], how: 'shield' }, right: { at: 'head', p: [-1.15, 1.05, 0.3], r: [-0.55, -0.45, 0.55], s: [0.58, 0.8, 1], how: 'shield' },
  crest: { at: 'head', p: [0, 1.5, -0.1], r: [-0.75, 0, 0], s: [0.9, 1.15, 1.2], how: 'crown' }, spine: { at: 'chest', p: [0, 2.05, 0.35], r: [-0.7, 0, 0], s: [1.25, 1.1, 1.2], how: 'crown' }, breast: { at: 'chest', p: [0, 0.55, 1.5], r: [0.1, 0, 0], s: [1.35, 1.15, 1], how: 'shield' }, belt: { at: 'body', p: [0, 0.25, 1.15], r: [0.12, 0, 0], s: [1.5, 0.62, 1], how: 'scale' },
  cuffs: { at: 'hand_R', two: 'hand_L', p: [0, 0.3, -0.85], r: [-1.57, 0, 0], s: [0.85, 0.7, 1.1], how: 'band' }, greaves: { at: 'thigh_R', two: 'thigh_L', p: [0, -0.45, 0.85], r: [0.2, 0, 0], s: [0.8, 0.95, 1], how: 'shield' },
};
const OUTLINE: Record<Spec['how'], readonly (readonly [number, number])[]> = {
  crown: [[-1, -0.5], [-1.15, 0.75], [-0.55, 0.15], [0, 1.25], [0.55, 0.15], [1.15, 0.75], [1, -0.5], [0, -0.85]], shield: [[-0.9, 0.7], [0, 1], [0.9, 0.7], [0.95, -0.1], [0, -1.05], [-0.95, -0.1]], scale: [[-1, 0.7], [1, 0.7], [1.05, -0.3], [0, -0.95], [-1.05, -0.3]], band: [[-1, 0.5], [0, 0.72], [1, 0.5], [1, -0.5], [0, -0.72], [-1, -0.5]],
};
const slab = (pts: readonly (readonly [number, number])[], k: number, deep: number, bevel: number) => { const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); s.closePath(); return new ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 }); };
/** A jagged star of light with arms: what is left where a plate was. */
function crack(seed: number) {
  const p: number[] = [], c: number[] = []; let s = seed * 97 + 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, tri = (...a: [number, number, number][]) => { for (const [x, y, k] of a) { p.push(x, y, 0.04); c.push(1, 0.36 + 0.6 * k, 0.05 + 0.65 * k); } };
  for (let i = 0; i < 6; i++) { let a = (i + 0.3 * r()) * Math.PI / 3, x = 0, y = 0, w = 0.2; for (let j = 0; j < 4; j++) { const l = 0.26 + 0.18 * r(), nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l, ox = -Math.sin(a), oy = Math.cos(a), w2 = w * 0.62; tri([x + ox * w, y + oy * w, 0], [nx + ox * w2, ny + oy * w2, 0], [x, y, 1], [x, y, 1], [nx + ox * w2, ny + oy * w2, 0], [nx, ny, 1], [x - ox * w, y - oy * w, 0], [x, y, 1], [nx - ox * w2, ny - oy * w2, 0], [x, y, 1], [nx, ny, 1], [nx - ox * w2, ny - oy * w2, 0]); x = nx; y = ny; w = w2 * (j === 2 ? 0.2 : 1); a += (r() - 0.5) * 1.5; } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); return g;
}
interface Piece { plate: Plate; mount: Group; gold: Mesh; wound: Mesh }

const V = new Vector3(), W = new Vector3(), X = new Vector3();
type Way = 'intro' | 'free' | 'fire' | 'pass' | 'road';
export class Dragon {
  readonly root = new Group(); /** where the point of his soles is, in the world; how fast it moves */ readonly at = new Vector3(); readonly vel = new Vector3(); /** the plate that is struck next, by the way he comes */ next: Plate = 'horn'; /** 0..1: he breathes fire */ breath = 0; heat = 0;
  private readonly p = new Float64Array(N); private readonly last = new Float64Array(N); private readonly soft = new Float64Array(N); private readonly pieces: Piece[] = []; private readonly coat: Coat; private readonly gap = new Vector3(); private readonly was = new Vector3(); private way: Way = 'intro'; private key = ''; private since = 0; private first = true; private phase = 0; private yaw = Math.PI; private roll = 0; private pain = 0; private lift = 0; private gapT = 1; private gapLen = 0.5; private readonly glow: MeshBasicMaterial; private sideAt = 1;
  private readonly want: Want = { x: 0, y: 0, z: 40, yaw: Math.PI, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: false, L: false }, feet: false }, look: new Vector3(), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: () => 0, far: 8.4, y: 5, lift: 0, arch: 0.5 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1.6 };
  constructor(private readonly rig: Rig) {
    this.root.name = 'dragon-of-the-sun'; this.root.scale.setScalar(K); slim(rig.root); this.coat = new Coat(rig.root); this.coat.seal(); this.root.add(rig.root);
    // the joined meshes of the coat stand in the world; inside a group that is scaled they have to know it
    rig.root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; if ((m as SkinnedMesh).isSkinnedMesh) (m as SkinnedMesh).bindMode = 'attached'; const n = (m.material as { name: string }).name; if (/dragon_(gold|cells|cracks|flame)$/.test(n)) m.visible = false; m.castShadow = /web|i_seg|dragon_body/.test(n); if ((m as InstancedMesh).isInstancedMesh && /cells|cracks/.test(n)) m.visible = false; });
    const gold = new MeshStandardMaterial({ color: '#F0A838', metalness: 0.55, roughness: 0.3, emissive: new Color('#7A3E00'), emissiveIntensity: 0.55 }), dark = new MeshStandardMaterial({ color: '#8A4A14', metalness: 0.4, roughness: 0.5 }); this.glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: 2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });
    let i = 0; for (const plate of Object.keys(SPEC) as Plate[]) { const s = SPEC[plate]; for (const where of [s.at, s.two]) { if (!where) continue; const node = rig.root.getObjectByName(where); if (!node) { console.error(`zori dragon: no node ${where}`); continue; } const mount = new Group(); mount.position.set(...s.p); mount.rotation.set(...(s.r ?? [0, 0, 0])); mount.scale.set(...s.s);
      const g = new Mesh(slab(OUTLINE[s.how], 1, 0.14, 0.07), gold), inner = new Mesh(slab(OUTLINE[s.how], 0.7, 0.1, 0.05), dark), boss = new Mesh(slab(OUTLINE[s.how], 0.42, 0.12, 0.07), gold); inner.position.z = 0.14; boss.position.z = 0.24; g.add(inner, boss); g.castShadow = true; const w = new Mesh(crack(++i), this.glow); w.visible = false; mount.add(g, w); node.add(mount); this.pieces.push({ plate, mount, gold: g, wound: w }); } }
  }
  static async make() { return new Dragon(await makeRig()); }
  reset() { this.first = true; this.rig.reset(); this.dock.on = false; this.dock.w = 0; this.pain = this.lift = this.roll = this.phase = 0; this.key = ''; this.gap.set(0, 0, 0); this.gapT = 1; for (const o of this.pieces) { o.gold.visible = true; o.wound.visible = false; } }
  /** Between the wings, where the chain of the cage is fixed. */ hook(o: Vector3) { const n = this.node ??= this.rig.root.getObjectByName('chest')!; return n.localToWorld(o.set(0, 2.4, -1.5)); }
  private node: Object3D | null = null;
  /** Middle of a plate in the world. */
  plate(name: Plate, out: Vector3, nth = 0) { const o = this.pieces.filter((x) => x.plate === name)[nth] ?? this.pieces[0]!; o.mount.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.mount.matrixWorld); }
  head(o: Vector3) { return this.rig.head(o); }
  mouth(o: Vector3) { return this.rig.mouth(o); }
  chest(o: Vector3) { return this.rig.chest(o); }
  onEvent(e: DawnEvent, v: DawnView) {
    const j = this.rig.jolt;
    if (e.type === 'hit') { this.pain = 1; if (e.ask === 'skim') { j.pitch.hit(0, -3.5); j.hy.hit(0, 9); j.nod.hit(0, -5); j.roll.hit(0, Math.cos(e.degrees * Math.PI / 180) * 5); } else if (e.ask === 'over') { j.pitch.hit(0, 2.5); j.y.hit(0, 7); j.roll.hit(0, Math.cos(e.degrees * Math.PI / 180) * 6); } }
    else if (e.type === 'dizzy') { this.pain = 1; j.hz.hit(0, -14); j.nod.hit(0, -9); j.hroll.hit(0, 8); } else if (e.type === 'spit') { j.hz.hit(0, 7); j.nod.hit(0, 3); } else if (e.type === 'free') { this.pain = 0.6; j.nod.hit(0, -4); }
    void v;
  }
  /** Which plate this way of coming offers. */
  private offered(ask: Ask, v: DawnView): Plate { for (const p of ask === 'skim' ? ['horn', 'left', 'right', 'crest', 'spine'] as const : ['greaves', 'cuffs', 'breast', 'belt'] as const) if (!v.dragon.off[p]) return p; return ask === 'skim' ? 'spine' : 'belt'; }

  /** The way itself: place at this moment; pose into p. Returns how far he turns to us (PI) or away (0), or NaN: along his way. */
  private go(v: DawnView, t: number, x: number, out: Vector3): number {
    const d = v.dragon, p = this.p, s = -this.sideAt; /* right on the screen is -x */ this.breath = 0; this.heat = 0;
    switch (this.way) {
      case 'intro': { const k = v.sceneSince; out.set(1.2 * Math.sin(t * 0.9), 4.2 + 0.5 * Math.sin(t * 1.3), 27 - 2 * ease(k / 2)); p.set(AIR); const r = bump((k - 0.5) / 1.7); toward(p, SKY, ease(r * 1.6)); if (r > 0.2) { p[I.jaw] += 0.08 * Math.sin(t * 50); } return Math.PI; }
      case 'fire': { out.set(1.0 * Math.sin(t * 0.8), 1.9 + 0.4 * Math.sin(t * 1.4), 25); p.set(AIR); const jet = d.ask === 'jet' || v.jet >= 0, k = clamp(1 - d.left / Math.max(0.1, d.warn)), draw = ease((k - 0.15) / 0.4); p[I.hz] += 0.9 * (1 - draw); p[I.hy] += 0.5 * draw - 0.7 * (1 - draw); p[I.jaw] = 0.3 + 0.6 * draw; p[I.swell] += 0.16 * draw; p[I.cp] -= 0.25 * draw; this.heat = v.ball.act === 'none' && v.jet < 0 && d.ask ? draw : 0; if (jet && (v.jet >= 0 || d.left < 0.35)) { this.breath = 1; p[I.jaw] = 1.05; p[I.hz] = 2.6; p[I.hy] = 0; } if (d.dizzy < 2.4) toward(p, WOOZY, ease(d.dizzy / 0.3) * ease((2.4 - d.dizzy) / 0.6)); return Math.PI; }
      case 'pass': {
        const ask = d.ask ?? d.was ?? 'skim', l = d.ask ? d.left : -d.gone, back = l < 0 ? -l : 0, sk = ask === 'skim', z = (sk ? NOSE.skim : NOSE.over) + COME * l * (l > 0 ? 1 : 1 + 0.9 * clamp(back / 0.4)) + this.slip; if (sk) { p.set(SKIM); out.set(0, lerp(-2.0, 1.2, clamp((l - 1.2) / 1.2)) + (this.struck ? 0.5 * this.lift : 0), z); p[I.hy] += 0.6 * clamp(back * 2); } else { p.set(OVER); out.set(0, lerp(0.55, 4.6, ease((l - 0.35) / 1.5)) + 1.2 * this.lift, z); }
        p[I.hy] += 0.1 * Math.sin(t * 9); return Math.PI;
      }
      case 'road': { const f = v.scene === 'friend' ? ease(v.sceneSince / 0.8) : v.scene === 'last' ? 0.8 * bump((v.sceneSince - 0.2) / 2.2) ** 0.5 : 0; p.set(ROAD); toward(p, FRIEND, f); if (v.scene === 'friend') { p[I.hy] += 0.18 * Math.abs(Math.sin(t * 5)); p[I.jaw] += 0.15 * Math.sin(t * 10); } return 0; }
      default: {
        // out over one side, up, round; and there he hangs, small, until he comes again
        const u = 1 - Math.exp(-1.55 * x), a = u * Math.PI; out.set(s * (13 * Math.sin(a) ** 0.8 + 3 + 6 * u), lerp(2, 13, u) + 0.6 * Math.sin(t * 1.2), lerp(-16, 58, u)); p.set(FAR); if (x > 1.5) toward(p, AIR, ease((x - 1.5) / 0.6)); return x > 1.3 ? Math.PI : NaN;
      }
    }
  }
  /** Halted before the hero: how much; how far he is thrown off again; where; which plate. */ private readonly dock = { w: 0, off: 0, on: false, side: 1, plate: 'horn' as Plate, to: new Vector3() };
  private struck = false; /** in a ride he waits in the picture a little (skim), or his belly is there at once (over) */ private slip = 0;

  /** The blow stops him: he is held so that the struck plate is before the hero, then thrown off over one side and past the picture. */
  private halt(v: DawnView, k: Dragon['dock'], dt: number) {
    if (!k.on) return; const r = v.ride, held = !!r && r.ask === 'skim', c = held ? r.struck : 9; k.off = held && c < 0.42 ? 0 : held ? Math.max(k.off, ease((c - 0.42) / 0.62)) : Math.min(1, k.off + dt / 0.55); k.w = k.off >= 1 && !held ? k.w - dt / 0.3 : Math.min(1, held ? Math.max(k.w, r.since / 0.2) : k.w); if (k.w <= 0) { k.on = false; return; }
    if (!this.first && c < 0.36) { this.plate(k.plate, W).sub(this.was); const side = k.plate === 'left' || k.plate === 'right' ? Math.sign(W.x) : 0; X.set(BEFORE.x + side * 0.35, HANG_AT.y + BEFORE.y - (side ? 0.5 : k.plate === 'spine' ? 1.6 : 0), HANG_AT.z + BEFORE.z).sub(W); k.to.lerp(X, 1 - Math.exp(-14 * Math.max(dt, 0.012))); }
    const o = k.off, kick = c >= 0 && c < 0.5 ? 0.5 * bump(c / 0.5) : 0; V.copy(k.to); V.x += k.side * 24 * o ** 1.3; V.y += 8 * o + 0.3 * kick; V.z += 2.2 * kick + 8 * o ** 0.6; this.at.lerp(V, ease(k.w));
  }

  update(v: DawnView, t: number, dt: number) {
    const d = v.dragon, w = this.want, p = this.p, struck = !!v.ride && v.ride.struck >= 0 || !!d.was && d.gone < 3 && d.hit < d.gone + 0.05; this.struck = struck; { const r = v.ride, w = r && r.struck < 0; void w; if (d.ask || d.gone > PAST || r?.ask === 'skim') this.slip = 0; else if (r?.ask === 'over') this.slip = -4.2 * ease(r.since / 0.32); } if (dt > 0) this.pain = Math.max(0, this.pain - dt / 0.8); this.lift = damp(this.lift, struck && d.gone < PAST + 0.4 ? 1 : 0, struck ? 7 : 2, dt);
    // ── which way
    const fire = (a: Ask | null) => a === 'ball' || a === 'jet', pass = (a: Ask | null) => a === 'skim' || a === 'over'; let way: Way, key: string;
    if (v.part === 2) way = 'road'; else if (d.ask && pass(d.ask)) way = 'pass'; else if (d.ask && fire(d.ask) || v.ball.act !== 'none' || v.jet >= 0 || fire(d.was) && d.gone < 1.4 || d.dizzy < 2.4 && fire(d.was)) way = 'fire'; else if (d.was && pass(d.was) && d.gone < PAST) way = 'pass'; else if (v.scene === 'intro' || !d.was) way = 'intro'; else way = 'free';
    key = way === 'pass' ? `pass${d.ask ?? d.was}${d.ask ? '' : ''}` : way; if (key !== this.key) { if (way === 'free') this.sideAt = d.side; this.key = key; this.since = 0; this.way = way; this.go(v, t, 0, V); if (this.first || way === 'road') { this.gap.set(0, 0, 0); this.gapT = 1; } else { this.gap.copy(this.at).sub(V); this.gapT = 0; this.gapLen = way === 'pass' ? Math.min(0.9, Math.max(0.3, d.left - 1.35)) : way === 'fire' ? 0.8 : 0.5; } if (!this.first) for (let i = 0; i < N; i++) this.soft[i] = way === 'road' ? 0 : this.last[i]! - this.p[i]!; if (way === 'road') this.dock.on = false; }
    this.since += dt; this.gapT = Math.min(1, this.gapT + dt / this.gapLen); if (d.ask && pass(d.ask)) this.next = this.offered(d.ask, v);
    const turn = this.go(v, t, this.since, V), g = 1 - ease(this.gapT), k = this.dock, r0 = v.ride; if (v.part < 2 && r0?.ask === 'skim' && !k.on && r0.struck < 0) { k.on = true; k.off = 0; k.side = -d.side; k.w = 0; k.plate = this.next; k.to.copy(this.at); }
    if (k.on) { const e = ease(k.w) * (1 - 0.6 * k.off); toward(p, MET, e); const aside = k.plate === 'left' ? -0.5 : k.plate === 'right' ? 0.5 : k.plate === 'spine' ? -1.1 : 0; p[I.hx]! += aside * e; if (aside) p[I.hz]! -= 0.5 * e; } this.was.copy(this.at); this.at.copy(V).addScaledVector(this.gap, g); this.halt(v, k, dt); if (dt > 1e-4 && !this.first) this.vel.copy(this.at).sub(this.was).divideScalar(dt).clampLength(0, 90);
    if (!this.first && this.at.distanceTo(this.was) > 60) this.rig.reset();
    // ── turn, lean, wings
    const along = Math.atan2(this.vel.x, this.vel.z), yawTo = this.dock.on && this.dock.off < 0.75 ? Math.PI : Number.isNaN(turn) || g > 0.5 && this.vel.length() > 25 && this.vel.z > 0 ? along : turn, dy = Math.atan2(Math.sin(yawTo - this.yaw), Math.cos(yawTo - this.yaw)); if (this.first || way === 'road') this.yaw = yawTo; else this.yaw += dy * (1 - Math.exp(-(way === 'pass' ? 9 : 6) * dt)); this.roll = damp(this.roll, clamp(dy, -1, 1) * -0.7, 5, dt);
    for (let i = 0; i < N; i++) { this.soft[i]! *= Math.exp(-7 * dt); p[i]! += this.soft[i]!; } this.last.set(p); if (this.pain > 0 && way !== 'road') { const k = ease(this.pain) * (d.was === 'skim' && d.gone < PAST ? 0.35 : 0.6); for (const k2 of ['jaw', 'lid', 'brow', 'browY', 'hr', 'low'] as const) p[I[k2]]! += (OUCH[I[k2]]! - p[I[k2]]!) * Math.min(1, k * 2); }
    if (this.dock.on && this.dock.off < 0.5) p[I.jaw] = Math.min(p[I.jaw]!, 0.42);
    const calm = way === 'pass' ? 0.3 : way === 'road' ? 0.34 : 0.95; this.phase += dt * (way === 'free' ? 9 : way === 'road' ? 2.6 : way === 'pass' ? 4 : 5.2); beat(p, this.phase, calm); live(p, t, way === 'pass' ? 0.25 : way === 'road' ? 0.2 : 0.8); p[I.roll]! += this.roll; if (way === 'pass') p[I.Y]! *= 0.3;
    // ── the rig works in units of its own
    const big = way === 'road' ? ROAD_K : K, r = this.root; r.scale.setScalar(big); if (way === 'road') { r.position.copy(this.seat); w.x = w.z = 0; w.y = 8; } else { r.position.set(0, -6 * K, 0); w.x = this.at.x / K; w.y = this.at.y / K + 6; w.z = this.at.z / K; } w.yaw = this.yaw; w.look.set(0, way === 'road' ? 2.5 : lerp(1.4, 3.4, this.dock.on ? this.dock.w : 0), way === 'road' ? 0 : lerp(0.5, -4, this.dock.on ? this.dock.w : 0)).sub(r.position).divideScalar(big); r.updateMatrixWorld(true);
    this.rig.update(p, w, t, dt); this.first = false; r.updateMatrixWorld(true); this.rig.chest(V); this.rig.mouth(W); this.coat.update(V, W, 0.6 + 0.5 * this.breath, t);
    // ── armour
    for (const o of this.pieces) { const off = d.off[o.plate]; o.gold.visible = !off; o.wound.visible = off; } this.glow.color.setScalar(0.92 + 0.18 * Math.sin(t * 5) + 0.6 * this.pain);
  }
  /** Part 2: where his figure hangs, so that his back goes on from the one under the hero (stage). */ readonly seat = new Vector3();
}
/** On his back one sees him from so near that only his shoulders fit into the picture. */
export const ROAD_K = 2.3;
