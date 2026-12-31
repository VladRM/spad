/** Figures of the prototype behind the contracts of look.ts: shown when a part of src/pod/art is missing or broken, so that the road can always be played. */
import { Color, Group, MeshBasicMaterial, PerspectiveCamera, Vector3, type Scene } from 'three';
import { Effects } from '../../garzi/effects.ts';
import { blend, Cape, Figure, LIGHT, smooth, type Pose } from '../../garzi/figures.ts';
import type { Kind } from '../../garzi/types.ts';
import type { RecruitRig, RoadHeroRig, RoadThings, RoadTown, FlyerRig } from '../look.ts';
import { Recruits } from '../../drum/simplu/recruits.ts';
import { roadPose } from '../../drum/simplu/run.ts';
import { Things } from '../../drum/simplu/things.ts';
import type { RoadView as OldView, ThingKind as OldKind } from '../../drum/simplu/types.ts';
import type { Recruit, RoadEvent, RoadView, Thing } from '../types.ts';
import { World } from '../../drum/simplu/world.ts';

/** The figures of the prototype know only the things of the prototype: each new one is shown by the old one with the same answer. */
const OLD: Record<Thing['kind'], OldKind> = { pup: 'globe', puff: 'web', dragon: 'thief', wheel: 'bolt', trolley: 'bolt', column: 'cable', girder: 'blade', blaze: 'cable' };
const old = (v: RoadView, things: readonly Thing[] = v.things) => ({ ...v, things: things.map((x) => ({ ...x, kind: OLD[x.kind] })) }) as OldView, past = (e: RoadEvent) => ('kind' in e && e.kind in OLD ? { ...e, kind: OLD[e.kind as keyof typeof OLD] } : e) as Parameters<Things['update']>[1][number];
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), CAM = new PerspectiveCamera();
export function noTown(): RoadTown {
  const root = new Group(), world = new World(root as unknown as Scene), fog = (root as unknown as Scene).fog as unknown as { color: Color };
  return {
    root, haze: fog.color, fog: { near: 26, far: 88 }, get bright() { return world.bright; }, set bright(on) { world.bright = on; }, get open() { return world.open; },
    update(v, camera, dt) { if (v.at === 'gate') world.open = Math.min(1, world.open + dt * 0.62); world.update(old(v), dt, camera); },
    onEvent(e, v) { if (e.type === 'part' && e.index === 0 && v.at === 'run' && v.stats.seconds < 1) world.dusk(); else if (e.type === 'hit') world.cheer(); else if (e.type === 'lamp') world.flare(e.index); },
    bulb(i, out) { const p = world.bulb(i); if (p) out.copy(p); return !!p; }, reset() { world.reset(); },
  };
}
export function noThings(): RoadThings {
  const things = new Things(), told: RoadEvent[] = [];
  return { root: things.root, onEvent(e) { if (!('kind' in e && e.kind === 'dragon')) told.push(e); }, reset() { told.length = 0; things.reset(); }, update(v, _t, dt, camera) { things.update(old(v, v.things.filter((x) => x.kind !== 'dragon')), told.map(past), dt, camera as PerspectiveCamera); told.length = 0; } };
}
export function noFlyer(): FlyerRig {
  const things = new Things(), told: RoadEvent[] = [], at = new Vector3();
  return {
    root: things.root, onEvent(e) { if ('kind' in e && e.kind === 'dragon') told.push(e); }, reset() { told.length = 0; things.reset(); }, point(what, out) { return out.set(at.x, at.y + (what === 'head' ? 0.5 : what === 'lantern' ? -0.35 : 0), at.z); },
    update(v: RoadView, flyer: Thing | null, _t, dt) { if (flyer) at.set(flyer.x, flyer.y, flyer.z); CAM.position.set(v.hero.x, 2.6, v.hero.z - 4.4); CAM.lookAt(v.hero.x, 1.2, v.hero.z + 8); things.update(old(v, flyer ? [flyer] : []), told.map(past), dt, CAM); told.length = 0; },
  };
}
export function noRecruit(kind: Kind): RecruitRig {
  const all = new Recruits(new Effects(), new MeshBasicMaterial({ color: '#10143A', transparent: true, opacity: 0.45, depthWrite: false })), at = new Vector3(); let id = -1;
  return {
    root: all.root, tall: kind === 'hammer' ? 2.1 : 1.8, reset() { all.reset(); id = -1; },
    point(what, out) { const a = all.actors.get(id); if (!a) return out.copy(at).setY(1); const f = a.fig; return what === 'head' ? out.copy(f.crown) : what === 'chest' ? out.copy(f.chest) : what === 'grip' ? f.weapon.getWorldPosition(out) : out.copy(kind === 'bow' ? f.nock : f.tip); },
    update(v: RoadView, g: Recruit, _t, dt) { id = g.id; at.set(g.x, 0, g.z); const was = all.actors.get(id); if (was) was.near = 0; all.update({ ...old(v), recruits: [g] }, dt, CAM); const a = all.actors.get(id)!; a.beam.visible = a.dart.visible = a.glint.visible = a.trail.mesh.visible = false; if (a.sign) a.sign.mesh.visible = false; a.fig.root.updateMatrixWorld(true); },
  };
}
export function noHero(): RoadHeroRig {
  const fig = new Figure('hero'), cape = new Cape(8, 0.14), root = new Group(); root.add(fig.root, cape.mesh); let from: Pose | null = null, shown: Pose | null = null, key = '', phase = 0, running = 0, was = NaN;
  const r: RoadHeroRig = {
    root, hilt: new Vector3(), tip: fig.tip, guard: new Vector3(), chest: fig.chest, wear() {}, hand() {},
    update(v, t, dt) {
      const h = v.hero, bent = Number.isNaN(was) ? dt : Math.min(0.1, Math.max(0, t - was)); was = t; running += ((h.speed > 1.2 ? 1 : 0) - running) * (1 - Math.exp(-9 * dt)); phase += h.speed * bent * 2 * Math.PI / 3.1;
      let p = roadPose(h, phase, v.state === 'won' ? 0 : running, t, v.sword); const k = `${h.act}${h.shield}`; if (k !== key) { from = shown && { ...shown, turn: wrap(shown.turn) }; key = k; } const soft = h.act === 'slash' || h.act === 'special' ? 0.03 : 0.09; if (from && h.since < soft) p = blend(from, p, smooth(h.since / soft)); shown = p;
      fig.root.position.set(h.x, h.y, h.z); fig.root.rotation.y = h.yaw; fig.shield!.visible = h.shield && h.act !== 'slash'; fig.weapon.scale.set(1.25 + 0.5 * v.light, 1 + 0.28 * v.light, 1.25 + 0.5 * v.light); fig.pose(p, 3); fig.glow.color.set(LIGHT); fig.flash(h.safe && Math.sin(v.now / 38) > 0.2 ? 0.7 : 0); fig.weapon.getWorldPosition(r.hilt); fig.shield!.getWorldPosition(r.guard); cape.update(fig.torso, 0.42, t, bent);
    },
  };
  return r;
}
