/** Light of a level: one key light with the only shadow map, a rim light from behind, soft sky light, one point light that follows the sword. */
import { Color, DirectionalLight, HemisphereLight, PointLight, type Object3D, type Scene } from 'three';
import type { ArenaId } from '../types.ts';
import { COLORS, DUEL_CENTRE, FLOOR } from '../../comun/frame.ts';

interface Mood { key: [string, number, number, number, number]; rim: [string, number, number, number, number]; sky: [string, string, number]; env: number; exposure: number }
/** key and rim: colour, strength, position seen from the middle of the floor. The hues follow the sky picture of each arena. */
const MOODS: Record<ArenaId, Mood> = {
  workshop: { key: ['#FFE4C4', 2.5, 6, 10, 6], rim: ['#FFB890', 2.0, -6, 7, -14], sky: ['#FFE6D8', '#7A5A52', 0.6], env: 0.3, exposure: 1 },
  falls: { key: ['#FFF3DC', 2.8, 7, 11, 5], rim: ['#A9E6FF', 1.9, -7, 8, -14], sky: ['#D2EEFF', '#6FA8A0', 0.65], env: 0.32, exposure: 1 },
  hill: { key: ['#FFCFA6', 2.6, 9, 8, 5], rim: ['#FF9F8C', 2.2, 7, 6, -14], sky: ['#E9C6DA', '#66505F', 0.65], env: 0.3, exposure: 1.02 },
  storm: { key: ['#D3DEFF', 2.3, 5, 11, 6], rim: ['#FFC772', 2.0, -7, 8, -13], sky: ['#A3B2EA', '#3C3E58', 0.7], env: 0.3, exposure: 1.05 },
  bridge: { key: ['#FFD8A6', 2.6, 8, 9, 6], rim: ['#FF9A5C', 2.2, -8, 6, -13], sky: ['#FFDCC2', '#6E4640', 0.65], env: 0.3, exposure: 1 },
};

export interface Lights {
  /** Follows the sword; replaced by the hero's own light when he carries one (adopt), so that there is only one in the scene. */
  sword: PointLight;
  env: number; exposure: number;
  adopt(hero: Object3D): void;
  /** gold 0..1: share of the attack's colour in the sword light; flash 0..1: short extra strength. */
  update(gold: number, flash: number): void;
  dispose(): void;
}
export function setupLights(scene: Scene, arena: ArenaId, shadowSize = 2048): Lights {
  const m = MOODS[arena] ?? MOODS.workshop, light = (d: Mood['key']) => {
    const l = new DirectionalLight(d[0], d[1]); l.position.set(d[2], d[3], d[4] + FLOOR.z); l.target.position.set(0, 1, FLOOR.z); return l;
  };
  const key = light(m.key), rim = light(m.rim), sky = new HemisphereLight(m.sky[0], m.sky[1], m.sky[2]);
  key.castShadow = true; key.shadow.mapSize.set(shadowSize, shadowSize); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 0.5, far: 40 });
  const own = new PointLight(COLORS.light, 1.6, 5, 1.8), all = [key, key.target, rim, rim.target, sky, own];
  own.position.set(...DUEL_CENTRE); own.position.z += 0.5;
  for (const l of all) scene.add(l);
  const cool = new Color(COLORS.light), warm = new Color(COLORS.block); let base = own.intensity, put = NaN;
  const out: Lights = {
    sword: own, env: m.env, exposure: m.exposure,
    adopt(hero) {
      let found: PointLight | null = null;
      hero.traverse((o) => { if ((o as PointLight).isPointLight) found ??= o as PointLight; });
      if (found) { scene.remove(own); out.sword = found; base = (found as PointLight).intensity; put = NaN; }
    },
    update(gold, flash) {
      const l = out.sword;
      if (!Number.isNaN(put) && l.intensity !== put) base = l.intensity;      // the hero changed it himself (a reward)
      l.color.lerpColors(cool, warm, gold); l.intensity = put = base * (1 + 0.8 * gold + 3 * flash);
    },
    dispose() {
      for (const l of all) scene.remove(l);
      if (!Number.isNaN(put)) out.sword.intensity = base;
      key.shadow.dispose(); key.dispose(); rim.dispose(); own.dispose();
    },
  };
  return out;
}
