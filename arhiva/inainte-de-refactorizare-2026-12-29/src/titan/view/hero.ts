/**
 * The knight of the fight (src/act/art/hero.ts) on the back of the giant. That rig knows an ActView and a flat floor; here the TitanView is told to it in its own words, in a flat frame of its own,
 * and the finished figure is then set on the tilted plate: he leans against the tilt about his feet, hangs from the edge, is thrown through the air.
 * All points (hilt, tip, guard, chest, feet) are in plate coordinates. The act of the giant that he does not know:  throw = the third, mighty cut;  over, fly = falling with both arms up;  held lightning = light in blade and armour.
 */
import { Euler, Group, Matrix4, Mesh, Quaternion, Vector3, type MeshStandardMaterial, type PointLight } from 'three';
import { fakeView } from '../../act/fake.ts';
import { clamp, damp, ease } from '../../act/view/fx/glsl.ts';
import type { ActView, HeroActRig } from '../../act/types.ts';
import { PLATE } from '../frame.ts';
import type { TitanEvent, TitanHero, TitanView } from '../types.ts';

/** Share of the tilt he takes back by standing upright. */
const UPRIGHT = 0.55, MID = 0.8;
export interface Air { x: number; y: number; z: number; /** forwards, about the view, to the side */ flip: number; roll: number; yaw: number }
/** Where the figure is beside its place on the plate: 0 except when he hangs from the edge or flies. */
export function airOf(v: TitanView, t: number, out: Air): Air {
  const h = v.hero, k = clamp(h.k); out.x = out.y = out.z = out.flip = out.roll = out.yaw = 0;
  if (h.act === 'over') {
    // Slides off, hangs by one hand and swings, is pulled up in an arc and set down where the rules have him.
    const side = Math.sign(h.x || 1), out1 = side * (PLATE.half + 0.45) - h.x, fall = ease(k / 0.2), up = ease((k - 0.58) / 0.42); out.x = out1 * ease(k / 0.14) * (1 - up); out.y = -1.25 * fall * (1 - up) + 1.9 * Math.sin(Math.PI * up) * (1 - 0.4 * up);
    out.roll = side * (-0.35 * Math.sin(Math.PI * clamp(k / 0.2)) + 0.16 * Math.sin(t * 5) * fall * (1 - up)) + side * Math.PI * 2 * up * (up < 1 ? 1 : 0);
  } else if (v.lurch !== null || h.act === 'fly') {
    const l = clamp(v.lurch ?? k), a = Math.sin(Math.PI * l); out.y = Math.max(0, 5.2 * a - h.y); out.z = -1.4 * a; out.flip = -Math.PI * 4 * ease(clamp((l - 0.04) / 0.86)); out.yaw = 0.5 * Math.sin(l * 7) * a; out.x = 0.5 * Math.sin(l * 6) * a;
  }
  return out;
}
export class TitanHeroRig {
  /** Child of the plate. */
  readonly root = new Group(); readonly hilt = new Vector3(); readonly tip = new Vector3(); readonly guard = new Vector3(); readonly chest = new Vector3(); readonly feet = new Vector3();
  private readonly rig: HeroActRig; private readonly view: ActView = fakeView({ boss: { z: -20 }, hero: { r: 20 } }); private readonly paint: MeshStandardMaterial | null; private readonly lamp: PointLight | null; private readonly air: Air = { x: 0, y: 0, z: 0, flip: 0, roll: 0, yaw: 0 }; private readonly e = new Euler(); private readonly q = new Quaternion(); private readonly m = new Matrix4(); private readonly back = new Matrix4();
  private lean = 0; private power = 0; private thrown = -50;
  constructor(rig: HeroActRig) {
    this.rig = rig; this.root.add(rig.root); this.root.matrixAutoUpdate = false; let paint: MeshStandardMaterial | null = null, lamp: PointLight | null = null;
    rig.root.traverse((o) => { if (o.name === 'hero_paint') paint = (o as Mesh).material as MeshStandardMaterial; if ((o as PointLight).isPointLight) lamp ??= o as PointLight; }); this.paint = paint; this.lamp = lamp;
  }
  wear(ids: string[]) { this.rig.wear(ids); } hand(h: 'left' | 'right') { this.rig.hand(h); }
  react(e: TitanEvent) { if (e.type === 'throw') this.thrown = e.degrees; }

  /** burst 0..1: lightning has just struck him or his blade. */
  update(v: TitanView, t: number, dt: number, burst = 0) {
    this.tell(v); const { rig, view } = this, up = rig.root.parent; rig.root.parent = null; try { rig.update(view, t, dt); } finally { rig.root.parent = up; }          // his cape lives in the world: for him the world is the flat plate
    const h = v.hero, a = airOf(v, t, this.air), stands = h.act !== 'over' && v.lurch === null; this.lean = damp(this.lean, stands ? v.tilt * UPRIGHT + clamp(h.slip * 0.05, -0.1, 0.1) : 0, 9, dt);
    // About the feet while he stands (the plate turns by -tilt, he turns back), about his middle in the air.
    const pivot = stands ? 0 : view.hero.y + MID, x = h.x; this.q.setFromEuler(this.e.set(a.flip, a.yaw, this.lean + a.roll)); this.m.makeRotationFromQuaternion(this.q).setPosition(x + a.x, pivot + a.y, a.z); this.root.matrix.copy(this.m.multiply(this.back.makeTranslation(-x, -pivot, 0))); this.root.updateWorldMatrix(true, true);
    for (const k of ['hilt', 'tip', 'guard', 'chest'] as const) this[k].copy(rig[k]).applyMatrix4(this.root.matrix); this.feet.set(x, h.y, 0).applyMatrix4(this.root.matrix);
    // ── lightning in blade and armour
    const s = v.storm, want = s.held / 3; this.power = damp(this.power, want, want > this.power ? 18 : 7, dt); const hum = 1 + 0.12 * Math.sin(t * 37) * this.power;
    if (this.paint && h.act !== 'hurt') { const own = (0.05 * this.power + 0.22 * burst) * hum; this.paint.emissiveIntensity = h.act === 'raise' ? 0.02 + own : Math.max(this.paint.emissiveIntensity, own); }          // a breath of blue: his orange and red must stay
    if (this.lamp) { this.lamp.intensity = this.lamp.intensity * (h.act === 'raise' ? 0.45 : 1 + 0.35 * this.power) * hum + 1.8 * burst; this.lamp.distance = 5 + 3 * Math.max(this.power, burst); }
  }
  /** The TitanView in the words of the ActView. */
  private tell(v: TitanView) {
    const a = this.view, h = v.hero, H = a.hero, s = v.storm; a.now = v.now; a.time = v.time; a.pace = v.pace; a.state = v.state === 'play' ? 'fight' : v.state; a.sword = v.sword; a.boss.x = h.x;          // the far boss moves along: he always looks ahead
    H.x = h.x; H.y = h.y; H.z = 0; H.v = h.v; H.since = h.since; H.k = h.k; H.lean = h.lean; H.shield = h.shield; H.safe = h.safe; H.hearts = h.hearts; H.slash = h.slash; H.epic.charge = s.sky; H.epic.ready = false; H.epic.raised = 0; H.act = MAP[h.act];
    if (h.act === 'raise') H.epic.raised = 0.1 + (s.held + 0.6 * s.next) / 3 * 0.62;
    else if (h.act === 'throw') { MIGHTY.degrees = h.slash?.degrees ?? this.thrown; H.slash = MIGHTY; }
    else if (h.act === 'over' || h.act === 'fly' || v.lurch !== null && h.act !== 'hurt') { H.act = 'intro'; H.k = 0.2999; H.y = Math.max(0.06, h.y); H.v = 0; if (h.act === 'over' && h.k > 0.97) H.act = 'move'; }          // the pose of falling, arms up; the way is ours (airOf)
  }
}
const MIGHTY: { n: 3; degrees: number } = { n: 3, degrees: -50 };
const MAP: Record<TitanHero['act'], ActView['hero']['act']> = { intro: 'intro', move: 'move', dash: 'dash', jump: 'jump', duck: 'duck', slash: 'slash', raise: 'raise', throw: 'slash', hurt: 'hurt', over: 'intro', fly: 'intro', down: 'down', won: 'won' };
