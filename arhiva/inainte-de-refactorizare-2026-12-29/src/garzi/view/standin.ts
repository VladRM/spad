/** Simple figures of the prototype behind the contracts of look.ts: shown when a part of src/garzi/art is missing or broken, so that the fight can always be played. */
import { CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry } from 'three';
import { blend, Cape, clamp, Figure, GOLD, guardPose, heroPose, LIGHT, LOOK, smooth, untilBlow, type Pose } from '../figures.ts';
import { TALL, type GuardRig, type GuardsArena, type GuardsHeroRig } from '../look.ts';
import type { GuardsView, GuardView, Kind } from '../types.ts';

const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), CALM = new Color('#C9CEDA'), GOLDEN = new Color(GOLD);
export function noGuard(kind: Kind): GuardRig {
  const fig = new Figure(kind), size = TALL[kind] / 2.05; let from: Pose | null = null, shown: Pose | null = null, key = ''; fig.root.scale.setScalar(size);
  return {
    root: fig.root, reset() { from = shown = null; key = ''; },
    point(what, out) { return what === 'head' ? out.copy(fig.crown) : what === 'chest' ? out.copy(fig.chest) : what === 'grip' ? fig.weapon.getWorldPosition(out) : out.copy(kind === 'bow' ? fig.nock : fig.tip); },
    update(v: GuardsView, g: GuardView, t: number) {
      const d = Math.hypot(v.hero.x - g.x, v.hero.z - g.z) / size; let p = guardPose(g, t); const k = `${g.act}${g.blow}${g.nth}`; if (k !== key) { from = shown && { ...shown, turn: wrap(shown.turn) }; key = k; }
      const soft = g.act === 'strike' || g.act === 'after' ? 0 : g.act === 'hurt' || g.act === 'beaten' ? 0.05 : 0.14; if (from && g.since < soft) p = blend(from, p, smooth(g.since / soft)); shown = p;
      fig.root.position.set(g.x, 0, g.z); fig.root.rotation.y = g.yaw; if (fig.bolt) fig.bolt.visible = g.act === 'warn'; fig.pose(p, d); fig.plates.forEach((m, i) => { m.visible = i < g.plates; });
      const hit = clamp(1 - g.hurt.since / 160); fig.flash(hit > 0.35 ? 1 : hit * 1.6); fig.glow.color.copy(g.act === 'warn' || g.act === 'strike' ? GOLDEN : CALM); if (g.act === 'warn' && untilBlow(g) < 0.1) fig.glow.color.set('#fff'); fig.eye?.color.set(g.act === 'beaten' ? '#1a1a22' : LOOK[kind].eye);
    },
  };
}
export function noHero(): GuardsHeroRig {
  const fig = new Figure('hero'), cape = new Cape(), root = new Group(); root.add(fig.root, cape.mesh); let from: Pose | null = null, shown: Pose | null = null, key = '';
  const r: GuardsHeroRig = {
    root, hilt: fig.tip.clone(), tip: fig.tip, guard: fig.tip.clone(), chest: fig.chest, wear() {}, hand() {},
    update(v, t, dt) {
      const h = v.hero; let p = heroPose(h, t, v.sword); const k = `${h.act}${h.shield}`; if (k !== key) { from = shown && { ...shown, turn: wrap(shown.turn) }; key = k; } const soft = h.act === 'slash' || h.act === 'special' ? 0.03 : 0.09; if (from && h.since < soft) p = blend(from, p, smooth(h.since / soft)); shown = p;
      fig.root.position.set(h.x, h.y, h.z); fig.root.rotation.y = h.yaw; fig.shield!.visible = h.shield && h.act !== 'slash'; fig.pose(p, 3); fig.glow.color.set(LIGHT); fig.weapon.getWorldPosition(r.hilt); fig.shield!.getWorldPosition(r.guard); cape.update(fig.torso, 0.42, t, dt);
    },
  };
  return r;
}
export function noArena(): GuardsArena {
  const root = new Group(), floor = new Mesh(new CircleGeometry(60, 64).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#4A4E6C', roughness: 0.95 })), line = new MeshBasicMaterial({ color: '#5D5648' }); floor.receiveShadow = true; root.add(floor);
  for (const r of [2, 5, 8, 11, 14]) { const m = new Mesh(new RingGeometry(r - 0.06, r + 0.06, 80).rotateX(-Math.PI / 2), line); m.position.y = 0.01; root.add(m); }
  const key = new DirectionalLight('#FFE9CC', 2.4), rim = new DirectionalLight('#FFC772', 1.6), c = key.shadow.camera; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; c.left = c.bottom = -8; c.right = c.top = 8; c.far = 30; root.add(new HemisphereLight('#A3B2EA', '#3C3E58', 1), key, key.target, rim, rim.target);
  return { root, reset() {}, onEvent() {}, update(v) { const h = v.hero, s = Math.sin(h.yaw), k = Math.cos(h.yaw); key.target.position.set(h.x + s * 2, 0, h.z + k * 2); key.position.set(h.x - s * 5 + k * 5, 11, h.z - k * 5 - s * 5); rim.target.position.set(h.x, 1, h.z); rim.position.set(h.x + s * 12, 7, h.z + k * 12); } };
}
export const LOOKS: Record<Kind, { armour: string; light: string }> = { lance: { armour: '#1F9468', light: '#F1E6CC' }, hammer: { armour: '#9C2F45', light: '#D9A04A' }, bow: { armour: '#7A55C8', light: '#F1E6CC' } };
